CREATE TYPE public.app_role AS ENUM ('admin','moderator','user');
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_roles_read_own ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE TABLE public.devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  device_id text NOT NULL CHECK (char_length(device_id) BETWEEN 8 AND 128),
  name text NOT NULL DEFAULT 'Computer' CHECK (char_length(name) <= 80),
  active boolean NOT NULL DEFAULT true,
  last_seen timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, device_id)
);
GRANT SELECT ON public.devices TO authenticated;
GRANT UPDATE (active) ON public.devices TO authenticated;
GRANT ALL ON public.devices TO service_role;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY devices_read_own ON public.devices FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY devices_deactivate_own ON public.devices FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND active = false);

CREATE TABLE public.credit_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  admin_id uuid NOT NULL,
  amount integer NOT NULL CHECK (amount <> 0),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 300),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.credit_adjustments TO service_role;
ALTER TABLE public.credit_adjustments ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.admin_adjust_credits(_admin uuid, _user uuid, _amount integer, _reason text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_bal integer;
BEGIN
  IF NOT public.has_role(_admin, 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT purchased_balance INTO v_bal FROM public.credit_wallets WHERE user_id = _user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'User not found'; END IF;
  IF v_bal + _amount < 0 THEN RAISE EXCEPTION 'Balance cannot go below zero (has %)', v_bal; END IF;
  UPDATE public.credit_wallets SET purchased_balance = purchased_balance + _amount WHERE user_id = _user;
  INSERT INTO public.credit_adjustments(user_id, admin_id, amount, reason) VALUES (_user, _admin, _amount, _reason);
  INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (_user, _amount, 'Adjustment by support: ' || _reason);
  RETURN v_bal + _amount;
END; $$;
REVOKE ALL ON FUNCTION public.admin_adjust_credits(uuid,uuid,integer,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_credits(uuid,uuid,integer,text) TO service_role;
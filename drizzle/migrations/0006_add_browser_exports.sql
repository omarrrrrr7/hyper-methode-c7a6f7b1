CREATE TABLE public.exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  preset text NOT NULL,
  height integer NOT NULL CHECK (height > 0 AND height <= 1920),
  fps integer NOT NULL CHECK (fps IN (30, 60)),
  paid_with text NOT NULL CHECK (paid_with IN ('free','premium','credits')),
  credits_charged integer NOT NULL DEFAULT 0 CHECK (credits_charged >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.exports TO authenticated;
GRANT ALL ON public.exports TO service_role;
ALTER TABLE public.exports ENABLE ROW LEVEL SECURITY;
CREATE POLICY exports_read ON public.exports FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX exports_user_day_idx ON public.exports(user_id, created_at DESC);

CREATE FUNCTION public.has_premium(_user uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.polar_orders WHERE user_id = _user AND plan = 'premium_lifetime' AND status = 'paid')
      OR EXISTS (SELECT 1 FROM public.polar_subscriptions WHERE user_id = _user AND plan LIKE 'premium_%' AND revoked_at IS NULL
                 AND status IN ('active','trialing','canceled') AND (current_period_end IS NULL OR current_period_end > now()));
$$;
REVOKE ALL ON FUNCTION public.has_premium(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_premium(uuid) TO authenticated, service_role;

CREATE FUNCTION public.record_export(_preset text, _height integer, _fps integer, _free_per_day integer, _free_max_height integer, _cost_hd integer, _cost_fps60 integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid(); v_used integer; v_cost integer;
  v_trial_end timestamptz; v_t integer; v_s integer; v_p integer; v_rem integer; v_us integer; v_up integer; v_ut integer;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _fps NOT IN (30,60) OR _height <= 0 OR _height > 1920 THEN RAISE EXCEPTION 'Unsupported export settings'; END IF;
  -- Server-side constants guard against a tampered client sending a cheaper policy.
  IF _free_per_day <> 2 OR _free_max_height <> 720 OR _cost_hd <> 6 OR _cost_fps60 <> 6 THEN RAISE EXCEPTION 'Outdated app version, please reload'; END IF;
  PERFORM 1 FROM public.credit_wallets WHERE user_id = v_user FOR UPDATE;
  IF public.has_premium(v_user) THEN
    INSERT INTO public.exports(user_id, preset, height, fps, paid_with) VALUES (v_user, _preset, _height, _fps, 'premium');
    RETURN jsonb_build_object('ok', true, 'paid_with', 'premium', 'credits', 0);
  END IF;
  SELECT count(*) INTO v_used FROM public.exports WHERE user_id = v_user AND paid_with = 'free' AND created_at >= date_trunc('day', now() AT TIME ZONE 'utc') AT TIME ZONE 'utc';
  IF _height <= _free_max_height AND v_used < _free_per_day THEN
    INSERT INTO public.exports(user_id, preset, height, fps, paid_with) VALUES (v_user, _preset, _height, _fps, 'free');
    RETURN jsonb_build_object('ok', true, 'paid_with', 'free', 'credits', 0, 'free_left', _free_per_day - v_used - 1);
  END IF;
  v_cost := _cost_hd + CASE WHEN _fps = 60 THEN _cost_fps60 ELSE 0 END;
  SELECT trial_end INTO v_trial_end FROM public.profiles WHERE id = v_user;
  SELECT trial_balance, subscription_balance, purchased_balance INTO v_t, v_s, v_p FROM public.credit_wallets WHERE user_id = v_user;
  v_rem := v_cost;
  v_us := least(v_s, v_rem); v_rem := v_rem - v_us;
  v_up := least(v_p, v_rem); v_rem := v_rem - v_up;
  v_ut := CASE WHEN v_trial_end > now() THEN least(v_t, v_rem) ELSE 0 END; v_rem := v_rem - v_ut;
  IF v_rem > 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', CASE WHEN _height <= _free_max_height THEN 'free_limit' ELSE 'credits' END, 'needed', v_cost, 'missing', v_rem);
  END IF;
  UPDATE public.credit_wallets SET subscription_balance = subscription_balance - v_us, purchased_balance = purchased_balance - v_up, trial_balance = trial_balance - v_ut WHERE user_id = v_user;
  INSERT INTO public.exports(user_id, preset, height, fps, paid_with, credits_charged) VALUES (v_user, _preset, _height, _fps, 'credits', v_cost);
  INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (v_user, -v_cost, 'Browser export · ' || _preset);
  RETURN jsonb_build_object('ok', true, 'paid_with', 'credits', 'credits', v_cost);
END; $$;
REVOKE ALL ON FUNCTION public.record_export(text,integer,integer,integer,integer,integer,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_export(text,integer,integer,integer,integer,integer,integer) TO authenticated, service_role;
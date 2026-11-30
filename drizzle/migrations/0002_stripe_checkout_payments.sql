CREATE TABLE public.payments (stripe_session_id text PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, plan text NOT NULL, credits integer NOT NULL DEFAULT 0 CHECK (credits >= 0), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.payments TO authenticated; GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY payments_read ON public.payments FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX payments_user_idx ON public.payments(user_id);
CREATE FUNCTION public.record_checkout(_session text, _user uuid, _plan text, _credits integer, _bucket text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.payments(stripe_session_id, user_id, plan, credits) VALUES (_session, _user, _plan, _credits) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _credits > 0 THEN
    IF _bucket = 'subscription' THEN UPDATE public.credit_wallets SET subscription_balance = subscription_balance + _credits WHERE user_id = _user;
    ELSE UPDATE public.credit_wallets SET purchased_balance = purchased_balance + _credits WHERE user_id = _user; END IF;
    INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (_user, _credits, CASE WHEN _bucket = 'subscription' THEN 'Plus subscription credits' ELSE 'Purchased credits' END);
  END IF;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.record_checkout(text, uuid, text, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_checkout(text, uuid, text, integer, text) TO service_role;
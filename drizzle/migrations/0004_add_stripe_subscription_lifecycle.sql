CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stripe_customer_id text NOT NULL,
  stripe_subscription_id text NOT NULL UNIQUE,
  plan text NOT NULL,
  status text NOT NULL,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscriptions_read ON public.subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX subscriptions_user_idx ON public.subscriptions(user_id);
CREATE INDEX subscriptions_plus_active_idx ON public.subscriptions(status, current_period_end) WHERE plan LIKE 'plus_%';

CREATE TABLE public.stripe_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.stripe_events TO service_role;
ALTER TABLE public.stripe_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payments ADD COLUMN stripe_payment_intent text,
  ADD COLUMN status text NOT NULL DEFAULT 'complete',
  ADD COLUMN refunded_at timestamptz,
  ADD COLUMN credits_revoked integer NOT NULL DEFAULT 0 CHECK (credits_revoked >= 0);
CREATE UNIQUE INDEX payments_payment_intent_idx ON public.payments(stripe_payment_intent) WHERE stripe_payment_intent IS NOT NULL;

CREATE FUNCTION public.grant_plus_weekly(_user uuid, _week_start date)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_key text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.subscriptions WHERE user_id = _user AND plan LIKE 'plus_%' AND status IN ('active','trialing') AND (current_period_end IS NULL OR current_period_end > now())) THEN RETURN false; END IF;
  v_key := 'plus-weekly:' || _user::text || ':' || _week_start::text;
  INSERT INTO public.payments(stripe_session_id, user_id, plan, credits) VALUES (v_key, _user, 'plus_weekly', 100) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.credit_wallets SET subscription_balance = subscription_balance + 100 WHERE user_id = _user;
  INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (_user, 100, 'Plus weekly credits · ' || _week_start::text);
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.grant_plus_weekly(uuid,date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_plus_weekly(uuid,date) TO service_role;

CREATE FUNCTION public.refund_payment(_payment_intent text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v record; v_revoke integer;
BEGIN
  SELECT * INTO v FROM public.payments WHERE stripe_payment_intent = _payment_intent FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF v.refunded_at IS NOT NULL THEN RETURN false; END IF;
  IF v.credits > 0 THEN
    IF v.plan LIKE 'plus_%' THEN
      SELECT least(subscription_balance, v.credits) INTO v_revoke FROM public.credit_wallets WHERE user_id = v.user_id FOR UPDATE;
      UPDATE public.credit_wallets SET subscription_balance = subscription_balance - v_revoke WHERE user_id = v.user_id;
    ELSE
      SELECT least(purchased_balance, v.credits) INTO v_revoke FROM public.credit_wallets WHERE user_id = v.user_id FOR UPDATE;
      UPDATE public.credit_wallets SET purchased_balance = purchased_balance - v_revoke WHERE user_id = v.user_id;
    END IF;
    IF v_revoke > 0 THEN INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (v.user_id, -v_revoke, 'Refund credit reversal'); END IF;
  ELSE v_revoke := 0; END IF;
  UPDATE public.payments SET status = 'refunded', refunded_at = now(), credits_revoked = v_revoke WHERE stripe_session_id = v.stripe_session_id;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.refund_payment(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_payment(text) TO service_role;
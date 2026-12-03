CREATE TABLE public.polar_orders (
  order_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan text NOT NULL,
  credits integer NOT NULL DEFAULT 0 CHECK (credits >= 0),
  amount integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'usd',
  subscription_id text,
  status text NOT NULL DEFAULT 'paid' CHECK (status IN ('paid','refunded')),
  refunded_at timestamptz,
  credits_revoked integer NOT NULL DEFAULT 0 CHECK (credits_revoked >= 0),
  flagged boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.polar_orders TO authenticated;
GRANT ALL ON public.polar_orders TO service_role;
ALTER TABLE public.polar_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY polar_orders_read ON public.polar_orders FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX polar_orders_user_idx ON public.polar_orders(user_id, created_at DESC);

CREATE TABLE public.polar_subscriptions (
  subscription_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan text NOT NULL,
  status text NOT NULL,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  revoked_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.polar_subscriptions TO authenticated;
GRANT ALL ON public.polar_subscriptions TO service_role;
ALTER TABLE public.polar_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY polar_subscriptions_read ON public.polar_subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX polar_subscriptions_user_idx ON public.polar_subscriptions(user_id);

CREATE TABLE public.polar_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  user_id uuid,
  note text,
  processed_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.polar_events TO service_role;
ALTER TABLE public.polar_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.plus_weekly_grants (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  credits integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, week_start)
);
GRANT ALL ON public.plus_weekly_grants TO service_role;
ALTER TABLE public.plus_weekly_grants ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.record_polar_order(_order text, _user uuid, _plan text, _credits integer, _amount integer, _currency text, _subscription text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.polar_orders(order_id, user_id, plan, credits, amount, currency, subscription_id)
  VALUES (_order, _user, _plan, _credits, _amount, coalesce(_currency,'usd'), _subscription) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  IF _credits > 0 THEN
    UPDATE public.credit_wallets SET purchased_balance = purchased_balance + _credits WHERE user_id = _user;
    INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (_user, _credits, 'Purchased credits');
  END IF;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.record_polar_order(text,uuid,text,integer,integer,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_polar_order(text,uuid,text,integer,integer,text,text) TO service_role;

CREATE FUNCTION public.refund_polar_order(_order text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v record; v_bal integer; v_revoke integer := 0; v_flag boolean := false;
BEGIN
  SELECT * INTO v FROM public.polar_orders WHERE order_id = _order FOR UPDATE;
  IF NOT FOUND THEN RETURN 'unknown'; END IF;
  IF v.status = 'refunded' THEN RETURN 'duplicate'; END IF;
  IF v.credits > 0 THEN
    SELECT purchased_balance INTO v_bal FROM public.credit_wallets WHERE user_id = v.user_id FOR UPDATE;
    v_revoke := least(coalesce(v_bal,0), v.credits);
    v_flag := v_revoke < v.credits;
    UPDATE public.credit_wallets SET purchased_balance = purchased_balance - v_revoke WHERE user_id = v.user_id;
    IF v_revoke > 0 THEN INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (v.user_id, -v_revoke, 'Refund: purchased credits removed'); END IF;
  END IF;
  UPDATE public.polar_orders SET status = 'refunded', refunded_at = now(), credits_revoked = v_revoke, flagged = v_flag WHERE order_id = _order;
  RETURN CASE WHEN v_flag THEN 'flagged' ELSE 'refunded' END;
END; $$;
REVOKE ALL ON FUNCTION public.refund_polar_order(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_polar_order(text) TO service_role;

CREATE FUNCTION public.grant_polar_plus_weekly(_user uuid, _week_start date, _credits integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.polar_subscriptions WHERE user_id = _user AND plan LIKE 'plus_%' AND status IN ('active','trialing') AND revoked_at IS NULL AND (current_period_end IS NULL OR current_period_end > now())) THEN RETURN false; END IF;
  INSERT INTO public.plus_weekly_grants(user_id, week_start, credits) VALUES (_user, _week_start, _credits) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.credit_wallets SET subscription_balance = subscription_balance + _credits WHERE user_id = _user;
  INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (_user, _credits, 'Plus weekly credits · week of ' || _week_start::text);
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.grant_polar_plus_weekly(uuid,date,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_polar_plus_weekly(uuid,date,integer) TO service_role;

COMMENT ON TABLE public.payments IS 'DEPRECATED: Stripe checkouts; replaced by polar_orders';
COMMENT ON TABLE public.subscriptions IS 'DEPRECATED: Stripe subscriptions; replaced by polar_subscriptions';
COMMENT ON TABLE public.stripe_events IS 'DEPRECATED: Stripe webhook log; replaced by polar_events';
COMMENT ON TABLE public.processing_jobs IS 'DEPRECATED: cloud processing removed; exports run in the browser';
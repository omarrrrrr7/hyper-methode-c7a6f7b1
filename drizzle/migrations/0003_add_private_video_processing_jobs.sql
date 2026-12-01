CREATE TABLE public.processing_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_id uuid NOT NULL REFERENCES public.videos(id),
  provider text NOT NULL DEFAULT 'replicate',
  provider_job_id text UNIQUE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','processing','done','failed')),
  resolution text NOT NULL CHECK (resolution IN ('HD','4K')),
  frame_rate text NOT NULL CHECK (frame_rate IN ('30 FPS','60 FPS','120 FPS')),
  credit_cost integer NOT NULL CHECK (credit_cost > 0),
  trial_used integer NOT NULL DEFAULT 0 CHECK (trial_used >= 0),
  subscription_used integer NOT NULL DEFAULT 0 CHECK (subscription_used >= 0),
  purchased_used integer NOT NULL DEFAULT 0 CHECK (purchased_used >= 0),
  output_storage_key text UNIQUE,
  error_message text,
  credits_refunded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT SELECT ON public.processing_jobs TO authenticated;
GRANT ALL ON public.processing_jobs TO service_role;
ALTER TABLE public.processing_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY processing_jobs_read ON public.processing_jobs FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE INDEX processing_jobs_user_idx ON public.processing_jobs(user_id, created_at DESC);
CREATE INDEX processing_jobs_status_idx ON public.processing_jobs(status) WHERE status IN ('queued','processing');

CREATE FUNCTION public.create_processing_job(_video uuid, _resolution text, _frame_rate text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_user uuid := auth.uid();
  v_trial_end timestamptz;
  v_trial integer; v_subscription integer; v_purchased integer;
  v_cost integer; v_remaining integer;
  v_trial_used integer := 0; v_subscription_used integer := 0; v_purchased_used integer := 0;
  v_job uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _resolution NOT IN ('HD','4K') OR _frame_rate NOT IN ('30 FPS','60 FPS','120 FPS') THEN RAISE EXCEPTION 'Choose HD or 4K and 30, 60, or 120 FPS'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.videos WHERE id = _video AND user_id = v_user) THEN RAISE EXCEPTION 'Video not found'; END IF;
  v_cost := (CASE _resolution WHEN '4K' THEN 10 ELSE 6 END) + (CASE _frame_rate WHEN '60 FPS' THEN 6 WHEN '120 FPS' THEN 8 ELSE 0 END);
  SELECT trial_end INTO v_trial_end FROM public.profiles WHERE id = v_user;
  SELECT trial_balance, subscription_balance, purchased_balance INTO v_trial, v_subscription, v_purchased FROM public.credit_wallets WHERE user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Credit wallet not found'; END IF;
  v_remaining := v_cost;
  IF v_trial_end > now() THEN v_trial_used := least(v_trial, v_remaining); v_remaining := v_remaining - v_trial_used; END IF;
  v_subscription_used := least(v_subscription, v_remaining); v_remaining := v_remaining - v_subscription_used;
  v_purchased_used := least(v_purchased, v_remaining); v_remaining := v_remaining - v_purchased_used;
  IF v_remaining > 0 THEN RAISE EXCEPTION 'You need % more credits', v_remaining; END IF;
  UPDATE public.credit_wallets SET trial_balance = trial_balance - v_trial_used, subscription_balance = subscription_balance - v_subscription_used, purchased_balance = purchased_balance - v_purchased_used WHERE user_id = v_user;
  INSERT INTO public.processing_jobs(user_id, video_id, resolution, frame_rate, credit_cost, trial_used, subscription_used, purchased_used) VALUES (v_user, _video, _resolution, _frame_rate, v_cost, v_trial_used, v_subscription_used, v_purchased_used) RETURNING id INTO v_job;
  INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (v_user, -v_cost, 'Video processing · ' || _resolution || ' · ' || _frame_rate);
  RETURN v_job;
END; $$;
REVOKE ALL ON FUNCTION public.create_processing_job(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_processing_job(uuid,text,text) TO authenticated, service_role;

CREATE FUNCTION public.fail_processing_job(_job uuid, _error text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v record;
BEGIN
  SELECT * INTO v FROM public.processing_jobs WHERE id = _job FOR UPDATE;
  IF NOT FOUND OR v.status NOT IN ('queued','processing') THEN RETURN false; END IF;
  UPDATE public.processing_jobs SET status = 'failed', error_message = left(coalesce(nullif(_error,''),'Processing failed'),500), credits_refunded = true, updated_at = now(), completed_at = now() WHERE id = _job;
  UPDATE public.credit_wallets SET trial_balance = trial_balance + v.trial_used, subscription_balance = subscription_balance + v.subscription_used, purchased_balance = purchased_balance + v.purchased_used WHERE user_id = v.user_id;
  INSERT INTO public.credit_transactions(user_id, amount, description) VALUES (v.user_id, v.credit_cost, 'Automatic processing refund');
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.fail_processing_job(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_processing_job(uuid,text) TO service_role;

CREATE FUNCTION public.complete_processing_job(_job uuid, _output_key text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.processing_jobs SET status = 'done', output_storage_key = _output_key, error_message = NULL, updated_at = now(), completed_at = now() WHERE id = _job AND status = 'processing' AND output_storage_key IS NULL;
  RETURN FOUND;
END; $$;
REVOKE ALL ON FUNCTION public.complete_processing_job(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_processing_job(uuid,text) TO service_role;

CREATE POLICY processed_video_storage_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'processed-videos' AND (storage.foldername(name))[1] = auth.uid()::text);
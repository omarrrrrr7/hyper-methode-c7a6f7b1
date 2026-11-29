ALTER TABLE public.credit_wallets ALTER COLUMN trial_balance SET DEFAULT 30;

CREATE OR REPLACE FUNCTION public.initialize_account()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.profiles(id, full_name)
  VALUES (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  INSERT INTO public.credit_wallets(user_id)
  VALUES (new.id);
  INSERT INTO public.credit_transactions(user_id, amount, description)
  VALUES (new.id, 30, 'Welcome trial credits');
  RETURN new;
END;
$$;

WITH adjusted_wallets AS (
  UPDATE public.credit_wallets
  SET trial_balance = 30
  WHERE trial_balance = 100
  RETURNING user_id
)
INSERT INTO public.credit_transactions(user_id, amount, description)
SELECT user_id, -70, 'Trial allowance updated to 30 credits'
FROM adjusted_wallets;
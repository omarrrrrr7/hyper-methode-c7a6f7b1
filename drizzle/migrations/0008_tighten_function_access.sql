REVOKE EXECUTE ON FUNCTION public.create_processing_job(uuid,text,text) FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.create_processing_job(uuid,text,text) IS 'DEPRECATED: cloud processing removed';
REVOKE EXECUTE ON FUNCTION public.initialize_account() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.has_premium(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.has_premium(uuid) TO service_role;
CREATE INDEX IF NOT EXISTS credit_adjustments_user_idx ON public.credit_adjustments(user_id);
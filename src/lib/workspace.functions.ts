import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const getWorkspace = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context}) => {
  const [profile,wallet,videos,transactions,jobs] = await Promise.all([
    context.supabase.from('profiles').select('*').eq('id',context.userId).single(),
    context.supabase.from('credit_wallets').select('*').eq('user_id',context.userId).single(),
    context.supabase.from('videos').select('*').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(100),
    context.supabase.from('credit_transactions').select('*').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(100),
    context.supabase.from('processing_jobs').select('*').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(100),
  ]);
  for(const result of [profile,wallet,videos,transactions,jobs]) if(result.error) throw new Error(result.error.message);
  if(!profile.data || !wallet.data) throw new Error('Account setup is incomplete.');
  return {profile:profile.data,wallet:wallet.data,videos:videos.data ?? [],transactions:transactions.data ?? [],jobs:jobs.data ?? []};
});

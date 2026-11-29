export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;
export const TRIAL_CREDITS = 30;
export function validateVideoFile(file: { name: string; size: number; type: string }) {
  if (!/\.(mp4|mov)$/i.test(file.name) || !['video/mp4', 'video/quicktime'].includes(file.type)) return 'Choose an MP4 or MOV video.';
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) return 'Videos must be between 1 byte and 100 MB.';
  return null;
}
export function availableCredits(wallet: { trial_balance: number; purchased_balance: number; subscription_balance: number }, trialEnd: string, now = Date.now()) {
  return wallet.purchased_balance + wallet.subscription_balance + (new Date(trialEnd).getTime() > now ? wallet.trial_balance : 0);
}

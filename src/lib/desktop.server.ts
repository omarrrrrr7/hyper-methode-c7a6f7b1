import { createHmac } from 'node:crypto';
import { DESKTOP_APP } from './plans';
import { getMembershipFor } from './membership.server';

function b64url(buf: Buffer | string) { return Buffer.from(buf).toString('base64url'); }

/** Short-lived licence token: base64url(payload).base64url(HMAC-SHA256). */
export function signLicense(payload: Record<string, unknown>) {
  const secret = process.env['DESKTOP_LICENSE_SECRET'];
  if (!secret) throw new Error('Licensing is not configured.');
  const body = b64url(JSON.stringify(payload));
  return `${body}.${b64url(createHmac('sha256', secret).update(body).digest())}`;
}

type Admin = (typeof import('@/integrations/supabase/client.server'))['supabaseAdmin'];
export type LicenseResult = { ok: true; token: string; expiresAt: string; plan: string } | { ok: false; status: number; error: string; code: string };

export async function issueLicense(admin: Admin, userId: string, deviceId: string, deviceName: string): Promise<LicenseResult> {
  const membership = await getMembershipFor(admin, userId);
  if (!DESKTOP_APP.allowedTiers.includes(membership.tier)) {
    return { ok: false, status: 403, code: 'plan_inactive', error: 'Your plan does not include the desktop app, or it has expired. Upgrade to Premium or Plus.' };
  }
  const existing = await admin.from('devices').select('id,active').eq('user_id', userId).eq('device_id', deviceId).maybeSingle();
  if (!existing.data?.active) {
    const { count } = await admin.from('devices').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true);
    if ((count ?? 0) >= DESKTOP_APP.maxActiveDevices) {
      return { ok: false, status: 409, code: 'device_limit', error: `Device limit reached (${DESKTOP_APP.maxActiveDevices}). Deactivate a device from your account page first.` };
    }
  }
  const now = new Date();
  const saved = await admin.from('devices').upsert({ user_id: userId, device_id: deviceId, name: deviceName, active: true, last_seen: now.toISOString() }, { onConflict: 'user_id,device_id' });
  if (saved.error) return { ok: false, status: 500, code: 'error', error: 'Could not register this device.' };
  const exp = new Date(now.getTime() + DESKTOP_APP.tokenHours * 3600_000);
  const token = signLicense({ sub: userId, dev: deviceId, plan: membership.tier, iat: Math.floor(now.getTime() / 1000), exp: Math.floor(exp.getTime() / 1000) });
  return { ok: true, token, expiresAt: exp.toISOString(), plan: membership.tier };
}

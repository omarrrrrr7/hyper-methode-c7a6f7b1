import { describe, expect, it } from 'vitest';
import { availableCredits, MAX_UPLOAD_BYTES, validateVideoFile } from '@/lib/video-rules';
import { aspectRatio, browserVideoRecommendations, TOOL_CREDIT_COSTS } from '@/lib/tool-rules';

describe('Video upload rules', () => {
  it('accepts an MP4 at exactly 100 MB', () => {
    expect(validateVideoFile({ name: 'original.mp4', size: MAX_UPLOAD_BYTES, type: 'video/mp4' })).toBeNull();
  });

  it('rejects a video above 100 MB', () => {
    expect(validateVideoFile({ name: 'original.mp4', size: MAX_UPLOAD_BYTES + 1, type: 'video/mp4' })).toBe('Videos must be between 1 byte and 100 MB.');
  });
});

describe('Trial wallet rules', () => {
  const wallet = { trial_balance: 100, purchased_balance: 20, subscription_balance: 30 };
  it('includes 100 trial credits before the trial ends', () => {
    expect(availableCredits(wallet, '2026-11-29T00:00:00Z', Date.parse('2026-11-28T00:00:00Z'))).toBe(150);
  });

  it('excludes trial credits after expiry while preserving paid balances', () => {
    expect(availableCredits(wallet, '2026-11-27T00:00:00Z', Date.parse('2026-11-28T00:00:00Z'))).toBe(50);
  });
});

describe('Tool credit costs', () => {
  it('uses the brief’s configured processing estimates', () => {
    expect(TOOL_CREDIT_COSTS).toEqual({ checker: 2, basicOptimization: 10, tiktokHd: 15, advancedEnhancement: 30, aiEnhancement: 50 });
  });
});

describe('Browser inspection', () => {
  it('reduces dimensions to a simple aspect ratio', () => {
    expect(aspectRatio(1080, 1920)).toBe('9:16');
  });

  it('recommends intentional cropping for landscape videos', () => {
    expect(browserVideoRecommendations({ width: 1920, height: 1080, duration: 20 })).toContain('This is a landscape video. Crop intentionally before using a vertical social preset.');
  });
});

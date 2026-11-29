import { describe, expect, it } from 'vitest';
import { availableCredits, MAX_UPLOAD_BYTES, TRIAL_CREDITS, validateVideoFile } from '@/lib/video-rules';
import { aspectRatio, browserVideoRecommendations, PROCESSING_CREDIT_COSTS, processingCreditEstimate } from '@/lib/tool-rules';

describe('Video upload rules', () => {
  it('accepts an MP4 at exactly 100 MB', () => {
    expect(validateVideoFile({ name: 'original.mp4', size: MAX_UPLOAD_BYTES, type: 'video/mp4' })).toBeNull();
  });

  it('rejects a video above 100 MB', () => {
    expect(validateVideoFile({ name: 'original.mp4', size: MAX_UPLOAD_BYTES + 1, type: 'video/mp4' })).toBe('Videos must be between 1 byte and 100 MB.');
  });
});

describe('Trial wallet rules', () => {
  const wallet = { trial_balance: TRIAL_CREDITS, purchased_balance: 20, subscription_balance: 30 };
  it('grants exactly 30 trial credits', () => {
    expect(TRIAL_CREDITS).toBe(30);
  });

  it('includes 30 trial credits before the trial ends', () => {
    expect(availableCredits(wallet, '2026-11-29T00:00:00Z', Date.parse('2026-11-28T00:00:00Z'))).toBe(80);
  });

  it('excludes trial credits after expiry while preserving paid balances', () => {
    expect(availableCredits(wallet, '2026-11-27T00:00:00Z', Date.parse('2026-11-28T00:00:00Z'))).toBe(50);
  });
});

describe('Tool credit costs', () => {
  it('charges 10 credits for 4K', () => {
    expect(PROCESSING_CREDIT_COSTS.fourK).toBe(10);
    expect(processingCreditEstimate('4K', 'Original FPS')).toBe(10);
  });

  it('charges 6 credits for HD', () => {
    expect(PROCESSING_CREDIT_COSTS.hd).toBe(6);
    expect(processingCreditEstimate('HD', 'Original FPS')).toBe(6);
  });

  it('charges 6 credits for 60 fps', () => {
    expect(PROCESSING_CREDIT_COSTS.fps60).toBe(6);
    expect(processingCreditEstimate('Original', '60 FPS')).toBe(6);
  });

  it('charges 8 credits for 120 fps', () => {
    expect(PROCESSING_CREDIT_COSTS.fps120).toBe(8);
    expect(processingCreditEstimate('Original', '120 FPS')).toBe(8);
  });

  it('adds selected resolution and frame-rate charges', () => {
    expect(processingCreditEstimate('4K', '120 FPS')).toBe(18);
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

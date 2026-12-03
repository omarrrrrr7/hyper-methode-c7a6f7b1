import { describe, expect, it } from 'vitest';
import { availableCredits, MAX_UPLOAD_BYTES, TRIAL_CREDITS, validateVideoFile } from '@/lib/video-rules';
import { aspectRatio, browserVideoRecommendations } from '@/lib/tool-rules';
import { EXPORT_PRESETS, outputSize, targetFps, percentSaved, ffmpegArgs, parseSourceFps } from '@/lib/export-presets';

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

describe('Browser export presets', () => {
  const best = EXPORT_PRESETS.find((p) => p.id === 'tiktok_best')!;
  const sixty = EXPORT_PRESETS.find((p) => p.id === 'tiktok_60')!;
  it('exports 1080x1920 for paid exports and caps free exports at 720p', () => {
    expect(outputSize(best, null)).toEqual({ width: 1080, height: 1920 });
    expect(outputSize(best, 720)).toEqual({ width: 406, height: 720 });
  });
  it('keeps 60 fps only when the source has it', () => {
    expect(targetFps(sixty, 59.94)).toBe(60);
    expect(targetFps(sixty, 29.97)).toBe(30);
    expect(targetFps(best, 60)).toBe(30);
  });
  it('encodes H.264 + AAC with faststart', () => {
    const args = ffmpegArgs(best, 'pad', { width: 1080, height: 1920 }, 30, 'in.mp4', 'out.mp4').join(' ');
    expect(args).toContain('-c:v libx264');
    expect(args).toContain('-c:a aac');
    expect(args).toContain('+faststart');
  });
  it('reads source fps and computes percent saved', () => {
    expect(parseSourceFps('Stream #0:0: Video: h264, yuv420p, 1920x1080, 29.97 fps, 30 tbr')).toBe(29.97);
    expect(percentSaved(100, 25)).toBe(75);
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

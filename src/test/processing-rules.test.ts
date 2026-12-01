import { describe, expect, it } from 'vitest';
import { processingTarget } from '@/lib/processing-rules';
import { processingCreditEstimate } from '@/lib/tool-rules';

describe('processing export rules', () => {
  it('maps 4K and 120 FPS to the exact provider settings and charges 18 credits', () => {
    expect(processingTarget('4K', '120 FPS')).toEqual({ target_resolution: '4k', target_fps: 120 });
    expect(processingCreditEstimate('4K', '120 FPS')).toBe(18);
  });
  it('maps HD and 60 FPS to the exact provider settings and charges 12 credits', () => {
    expect(processingTarget('HD', '60 FPS')).toEqual({ target_resolution: '1080p', target_fps: 60 });
    expect(processingCreditEstimate('HD', '60 FPS')).toBe(12);
  });
  it('allows HD and 30 FPS for 6 credits', () => {
    expect(processingTarget('HD', '30 FPS')).toEqual({ target_resolution: '1080p', target_fps: 30 });
    expect(processingCreditEstimate('HD', '30 FPS')).toBe(6);
  });
});

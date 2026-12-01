import type { OutputFrameRate, OutputResolution } from './tool-rules';

export const REPLICATE_VIDEO_MODEL_VERSION = '68f727640ef8cfd64af98c1c929baf5f768d1c82c388a0d0151fb3767e9613c2';
export const MAX_PROCESSED_BYTES = 100 * 1024 * 1024;

export function processingTarget(resolution: OutputResolution, frameRate: OutputFrameRate) {
  if (resolution !== 'HD' && resolution !== '4K') throw new Error('Choose HD or 4K for a processed export.');
  if (frameRate !== '30 FPS' && frameRate !== '60 FPS' && frameRate !== '120 FPS') throw new Error('Choose 30, 60, or 120 FPS for a processed export.');
  return {
    target_resolution: resolution === '4K' ? '4k' : '1080p',
    target_fps: Number.parseInt(frameRate, 10),
  } as const;
}

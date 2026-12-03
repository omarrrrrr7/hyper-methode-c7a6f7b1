// Editable browser-export presets (ffmpeg.wasm). Wording rule: never promise "no quality loss" —
// TikTok re-compresses every upload; these presets keep your quality as high as possible.

export type ExportPreset = {
  id: 'tiktok_best' | 'tiktok_small' | 'tiktok_60';
  label: string;
  description: string;
  width: number;
  height: number;
  /** Target fps; 'source60' keeps 60 fps only when the source has it, otherwise 30. */
  fps: 30 | 'source60';
  crf: number;
  x264Preset: string;
  audioKbps: number;
};

export const EXPORT_PRESETS: ExportPreset[] = [
  { id: 'tiktok_best', label: 'TikTok Best Quality', description: '1080×1920, 30 fps, high-quality encoding. Keeps your quality as high as possible.', width: 1080, height: 1920, fps: 30, crf: 18, x264Preset: 'veryfast', audioKbps: 192 },
  { id: 'tiktok_small', label: 'TikTok Smaller File', description: '1080×1920, 30 fps, lower bitrate for faster uploads.', width: 1080, height: 1920, fps: 30, crf: 26, x264Preset: 'veryfast', audioKbps: 128 },
  { id: 'tiktok_60', label: 'TikTok 60 fps', description: '1080×1920, keeps 60 fps when your video has it.', width: 1080, height: 1920, fps: 'source60', crf: 20, x264Preset: 'veryfast', audioKbps: 192 },
];

export type FitMode = 'pad' | 'crop';

/** Output size: free exports are capped at 720p (720×1280). */
export function outputSize(preset: ExportPreset, maxHeight: number | null) {
  if (!maxHeight || preset.height <= maxHeight) return { width: preset.width, height: preset.height };
  const scale = maxHeight / preset.height;
  return { width: Math.round((preset.width * scale) / 2) * 2, height: maxHeight };
}

export function targetFps(preset: ExportPreset, sourceFps: number | null): 30 | 60 {
  if (preset.fps === 30) return 30;
  return sourceFps !== null && sourceFps >= 50 ? 60 : 30;
}

export function ffmpegArgs(preset: ExportPreset, fit: FitMode, size: { width: number; height: number }, fps: 30 | 60, input: string, output: string) {
  const { width: w, height: h } = size;
  const geometry = fit === 'pad'
    ? `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=black`
    : `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`;
  return [
    '-i', input,
    '-vf', `${geometry},setsar=1,fps=${fps}`,
    '-c:v', 'libx264', '-preset', preset.x264Preset, '-crf', String(preset.crf),
    '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', `${preset.audioKbps}k`, '-ar', '44100',
    '-movflags', '+faststart',
    output,
  ];
}

/** Reads "29.97 fps" from ffmpeg's input log. */
export function parseSourceFps(log: string): number | null {
  const m = /Video:.*?([\d.]+) fps/.exec(log);
  return m ? Number(m[1]) : null;
}

export function percentSaved(before: number, after: number) {
  if (before <= 0) return 0;
  return Math.round(((before - after) / before) * 100);
}

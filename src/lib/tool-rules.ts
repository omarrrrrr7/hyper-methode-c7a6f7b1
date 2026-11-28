export const TOOL_CREDIT_COSTS = {
  checker: 2,
  basicOptimization: 10,
  tiktokHd: 15,
  advancedEnhancement: 30,
  aiEnhancement: 50,
} as const;

export type BrowserVideoMetadata = {
  width: number;
  height: number;
  duration: number;
};

export function aspectRatio(width: number, height: number) {
  if (width <= 0 || height <= 0) return 'Unknown';
  const divisor = greatestCommonDivisor(width, height);
  return `${width / divisor}:${height / divisor}`;
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b);
}

export function browserVideoRecommendations(metadata: BrowserVideoMetadata) {
  const recommendations: string[] = [];
  if (Math.min(metadata.width, metadata.height) < 720) {
    recommendations.push('The shortest edge is below 720 px. Start with a higher-resolution original when possible.');
  }
  if (metadata.width > metadata.height) {
    recommendations.push('This is a landscape video. Crop intentionally before using a vertical social preset.');
  }
  if (metadata.duration > 600) {
    recommendations.push('This video is over 10 minutes. Confirm the duration limits of your destination platform.');
  }
  if (recommendations.length === 0) {
    recommendations.push('No browser-detectable compatibility concerns. Full codec, bitrate, color, and audio checks still require the inspection service.');
  }
  return recommendations;
}

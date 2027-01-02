export const IMAGE_QUALITY_FLAGS = ["low_res", "blurry", "artefacts", "upscaled"] as const;
export type ImageQualityFlag = (typeof IMAGE_QUALITY_FLAGS)[number];

/** Meta Ad Library files top out at 600px on the short side. Other platforms need 1000. */
export function shortSideLimit(platform: string): number {
  return platform === "Meta" ? 600 : 1000;
}

export function isLowResolution(platform: string, width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return false;
  return Math.min(width, height) < shortSideLimit(platform);
}

/** Variance of a 4-neighbour Laplacian. Call this on a long-side-256 sample. */
export function laplacianVariance(gray: Uint8Array, width: number, height: number): number {
  if (width < 3 || height < 3) return 0;
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = y * width + x;
      const value = gray[index - width] + gray[index - 1] - 4 * gray[index] + gray[index + 1] + gray[index + width];
      sum += value;
      sumSq += value * value;
      count += 1;
    }
  }
  if (!count) return 0;
  const mean = sum / count;
  return sumSq / count - mean * mean;
}

export const BLUR_VARIANCE_MAX = 90;

/** Mean edge difference on the 8px grid divided by the difference inside blocks. */
export function jpegBlockiness(gray: Uint8Array, width: number, height: number): number {
  let edge = 0;
  let edgeCount = 0;
  let inside = 0;
  let insideCount = 0;
  const add = (difference: number, boundary: boolean) => {
    if (boundary) {
      edge += difference;
      edgeCount += 1;
    } else {
      inside += difference;
      insideCount += 1;
    }
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 1; x < width; x += 1) {
      add(Math.abs(gray[y * width + x] - gray[y * width + x - 1]), x % 8 === 0);
    }
  }
  for (let y = 1; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      add(Math.abs(gray[y * width + x] - gray[(y - 1) * width + x]), y % 8 === 0);
    }
  }
  if (!edgeCount || !insideCount || inside === 0) return 1;
  return (edge / edgeCount) / (inside / insideCount);
}

export const ARTEFACT_BLOCKINESS_MIN = 1.6;

/** 16px grid stronger than the 8px grid suggests a doubled JPEG (cheap upscale). */
export function upscaleRatio(gray: Uint8Array, width: number, height: number): number {
  const strength = (period: number) => {
    let total = 0;
    let count = 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = period; x < width; x += period) {
        total += Math.abs(gray[y * width + x] - gray[y * width + x - 1]);
        count += 1;
      }
    }
    return count ? total / count : 0;
  };
  const eight = strength(8);
  if (eight <= 0) return 1;
  return strength(16) / eight;
}

export const UPSCALE_RATIO_MIN = 1.25;

export function resizeGray(gray: Uint8Array, width: number, height: number, longSide = 256): { gray: Uint8Array; width: number; height: number } {
  const scale = Math.min(1, longSide / Math.max(width, height));
  const nextWidth = Math.max(3, Math.round(width * scale));
  const nextHeight = Math.max(3, Math.round(height * scale));
  if (nextWidth === width && nextHeight === height) return { gray, width, height };
  const next = new Uint8Array(nextWidth * nextHeight);
  for (let y = 0; y < nextHeight; y += 1) {
    const sourceY = Math.min(height - 1, Math.floor((y + 0.5) * height / nextHeight));
    for (let x = 0; x < nextWidth; x += 1) {
      const sourceX = Math.min(width - 1, Math.floor((x + 0.5) * width / nextWidth));
      next[y * nextWidth + x] = gray[sourceY * width + sourceX];
    }
  }
  return { gray: next, width: nextWidth, height: nextHeight };
}

export function scoreGray(options: {
  platform: string;
  width: number;
  height: number;
  gray?: Uint8Array;
  jpeg?: boolean;
}): { score: number; flags: ImageQualityFlag[] } {
  const flags: ImageQualityFlag[] = [];
  if (isLowResolution(options.platform, options.width, options.height)) flags.push("low_res");
  if (options.gray && options.gray.length === options.width * options.height) {
    const sample = resizeGray(options.gray, options.width, options.height);
    if (laplacianVariance(sample.gray, sample.width, sample.height) < BLUR_VARIANCE_MAX) flags.push("blurry");
    if (options.jpeg && jpegBlockiness(options.gray, options.width, options.height) >= ARTEFACT_BLOCKINESS_MIN) flags.push("artefacts");
    if (Math.min(options.width, options.height) >= 800 && upscaleRatio(options.gray, options.width, options.height) >= UPSCALE_RATIO_MIN) {
      flags.push("upscaled");
    }
  }
  const penalties: Record<ImageQualityFlag, number> = { low_res: 40, blurry: 30, artefacts: 20, upscaled: 15 };
  const score = Math.max(0, Math.min(100, 100 - flags.reduce((sum, flag) => sum + penalties[flag], 0)));
  return { score, flags };
}

export function isLowQuality(flags: readonly string[]): boolean {
  return flags.some((flag) => (IMAGE_QUALITY_FLAGS as readonly string[]).includes(flag));
}

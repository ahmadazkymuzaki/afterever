import type { GraphicsQualityPreset } from "@/lib/invitations/types";

export type ResolvedQualityTier = "low" | "medium" | "high";

export interface QualityProfile {
  preset: ResolvedQualityTier;
  dpr: [number, number];
  shadows: boolean;
  shadowMapSize: number;
  maxPointLights: number;
  enableReflections: boolean;
  lodHighDistance: number;
  lodMediumDistance: number;
  particleCount: number;
  antialias: boolean;
}

export interface DeviceCapabilityInfo {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  innerWidth?: number;
  userAgent?: string;
}

export const QUALITY_PROFILES: Record<ResolvedQualityTier, QualityProfile> = {
  low: {
    preset: "low",
    dpr: [0.75, 1],
    shadows: false,
    shadowMapSize: 512,
    maxPointLights: 2,
    enableReflections: false,
    lodHighDistance: 14,
    lodMediumDistance: 24,
    particleCount: 0,
    antialias: false,
  },
  medium: {
    preset: "medium",
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 1024,
    maxPointLights: 5,
    enableReflections: false,
    lodHighDistance: 22,
    lodMediumDistance: 36,
    particleCount: 18,
    antialias: true,
  },
  high: {
    preset: "high",
    dpr: [1, 2],
    shadows: true,
    shadowMapSize: 2048,
    maxPointLights: 8,
    enableReflections: true,
    lodHighDistance: 34,
    lodMediumDistance: 56,
    particleCount: 40,
    antialias: true,
  },
};

export function detectWebGLSupport(): { supported: boolean; reason?: string } {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: false, reason: "ssr" };
  }
  try {
    const canvas = document.createElement("canvas");
    const gl2 = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    if (gl2) return { supported: true };
    const gl1 =
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("experimental-webgl");
    if (gl1) return { supported: true };
    return { supported: false, reason: "no-webgl-context" };
  } catch {
    return { supported: false, reason: "webgl-exception" };
  }
}

export function resolveInitialQualityPreset(
  preferred: GraphicsQualityPreset,
  device?: DeviceCapabilityInfo
): ResolvedQualityTier {
  if (preferred === "low" || preferred === "medium" || preferred === "high") {
    return preferred;
  }

  const info: DeviceCapabilityInfo = device ?? {
    hardwareConcurrency:
      typeof navigator !== "undefined" ? navigator.hardwareConcurrency : 4,
    deviceMemory:
      typeof navigator !== "undefined"
        ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory
        : 4,
    innerWidth: typeof window !== "undefined" ? window.innerWidth : 1280,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
  };

  const cores = info.hardwareConcurrency ?? 4;
  const mem = info.deviceMemory ?? 4;
  const width = info.innerWidth ?? 1280;
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(info.userAgent || "") || width < 768;

  if (cores <= 2 || mem <= 2 || (isMobile && cores <= 4)) {
    return "low";
  }
  if (!isMobile && cores >= 8 && mem >= 8 && width >= 1024) {
    return "high";
  }
  return "medium";
}

export function getQualityProfile(tier: ResolvedQualityTier): QualityProfile {
  return QUALITY_PROFILES[tier] ?? QUALITY_PROFILES.medium;
}

/**
 * Tracks frame timings and recommends a safe step-down (`high -> medium -> low`)
 * if sustained FPS falls below target on entry-level GPUs when `auto` quality is enabled.
 */
export class AdaptiveFpsMonitor {
  private samples: number[] = [];
  private lowFpsDurationMs = 0;
  private downgradedOnce = false;

  recordFrame(deltaSec: number, currentTier: ResolvedQualityTier): ResolvedQualityTier | null {
    if (this.downgradedOnce || currentTier === "low") return null;
    if (!Number.isFinite(deltaSec) || deltaSec <= 0 || deltaSec > 1) return null;

    const fps = 1 / deltaSec;
    this.samples.push(fps);
    if (this.samples.length > 45) {
      this.samples.shift();
    }

    if (this.samples.length >= 25) {
      const avg = this.samples.reduce((s, v) => s + v, 0) / this.samples.length;
      if (avg < 26) {
        this.lowFpsDurationMs += deltaSec * 1000;
        if (this.lowFpsDurationMs >= 3500) {
          this.downgradedOnce = true;
          this.samples = [];
          this.lowFpsDurationMs = 0;
          return currentTier === "high" ? "medium" : "low";
        }
      } else {
        this.lowFpsDurationMs = Math.max(0, this.lowFpsDurationMs - deltaSec * 500);
      }
    }
    return null;
  }

  reset() {
    this.samples = [];
    this.lowFpsDurationMs = 0;
    this.downgradedOnce = false;
  }
}

export function subscribeDocumentVisibility(onVisibleChange: (visible: boolean) => void): () => void {
  if (typeof document === "undefined") return () => {};
  const handler = () => {
    onVisibleChange(document.visibilityState !== "hidden");
  };
  document.addEventListener("visibilitychange", handler);
  return () => document.removeEventListener("visibilitychange", handler);
}

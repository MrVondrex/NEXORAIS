import * as THREE from 'three';

export type GraphicsPreset = 'auto' | 'ultra' | 'high' | 'low' | 'potato';

type RenderProfile = {
  maxDevicePixelRatio: number;
  resolutionScale: number;
  label: string;
  shadows: boolean;
};

const PROFILES: Record<Exclude<GraphicsPreset, 'auto'>, RenderProfile> = {
  ultra: { maxDevicePixelRatio: 2, resolutionScale: 1, label: 'ULTRA', shadows: true },
  high: { maxDevicePixelRatio: 1.5, resolutionScale: 1, label: 'HIGH', shadows: true },
  low: { maxDevicePixelRatio: 1, resolutionScale: 0.86, label: 'LOW', shadows: false },
  potato: { maxDevicePixelRatio: 0.8, resolutionScale: 0.68, label: 'POTATO', shadows: false },
};

export function resolveGraphicsPreset(
  requested: GraphicsPreset,
  maxTextureSize: number,
): Exclude<GraphicsPreset, 'auto'> {
  if (requested !== 'auto') return requested;

  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (cores <= 4 || memory <= 4 || maxTextureSize < 8192) return 'low';
  return 'high';
}

export function applyGraphicsPreset(
  renderer: THREE.WebGLRenderer,
  requested: GraphicsPreset,
  maxTextureSize: number,
): string {
  const resolved = resolveGraphicsPreset(requested, maxTextureSize);
  const profile = PROFILES[resolved];
  const deviceRatio = window.devicePixelRatio || 1;
  renderer.setPixelRatio(Math.min(deviceRatio, profile.maxDevicePixelRatio) * profile.resolutionScale);
  renderer.shadowMap.enabled = profile.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  return requested === 'auto' ? `AUTO · ${profile.label}` : profile.label;
}

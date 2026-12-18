import * as THREE from 'three';
export { WebGLRenderer } from 'three';
export { createArenaScene } from './arena.js';
export { createWeaponView } from './weapon-view.js';
export { CombatEffects } from './combat-effects.js';

export type GraphicsPreset = 'auto' | 'ultra' | 'high' | 'low' | 'potato';

type RenderProfile = {
  maxDevicePixelRatio: number;
  resolutionScale: number;
  label: string;
  shadows: boolean;
};

const PROFILES: Record<Exclude<GraphicsPreset, 'auto'>, RenderProfile> = {
  ultra: { maxDevicePixelRatio: 2, resolutionScale: 1, label: 'ULTRA', shadows: true },
  high: { maxDevicePixelRatio: 1.5, resolutionScale: 1, label: 'YÜKSEK', shadows: true },
  low: { maxDevicePixelRatio: 1, resolutionScale: 0.86, label: 'DÜŞÜK', shadows: false },
  potato: { maxDevicePixelRatio: 0.8, resolutionScale: 0.68, label: 'ÇOK DÜŞÜK', shadows: false },
};

export function resolveGraphicsPreset(
  requested: GraphicsPreset,
  maxTextureSize: number,
): Exclude<GraphicsPreset, 'auto'> {
  if (requested !== 'auto') return requested;

  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  if (cores <= 2 || memory <= 2 || maxTextureSize < 4096) return 'potato';
  if (matchMedia('(pointer:coarse)').matches || cores <= 4 || memory <= 4 || maxTextureSize < 8192) return 'low';
  return 'high';
}

export function applyGraphicsPreset(
  renderer: THREE.WebGLRenderer,
  requested: GraphicsPreset,
  maxTextureSize: number,
  width: number, height: number, scale=1,
): string {
  const resolved = resolveGraphicsPreset(requested, maxTextureSize);
  const profile = PROFILES[resolved];
  const deviceRatio = window.devicePixelRatio || 1;
  const budget=resolved==='potato'?245000:resolved==='low'?630000:resolved==='high'?2073600:4000000;
  renderer.setPixelRatio(Math.min(Math.sqrt(budget/(width*height)),Math.min(deviceRatio, profile.maxDevicePixelRatio)*profile.resolutionScale)*scale);
  renderer.shadowMap.enabled = profile.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setSize(width,height, false);
  return requested === 'auto' ? `OTOMATİK · ${profile.label}` : profile.label;
}

import * as THREE from 'three';
export { WebGLRenderer } from 'three';
export { createArenaScene, trackShadows } from './arena.js';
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

  if (matchMedia('(pointer:coarse)').matches) return maxTextureSize<4096?'potato':'low';
  return 'high';
}

export function applyGraphicsPreset(
  renderer: THREE.WebGLRenderer,
  requested: GraphicsPreset,
  maxTextureSize: number,
  width: number, height: number,
): string {
  const resolved = resolveGraphicsPreset(requested, maxTextureSize);
  const profile = PROFILES[resolved];
  const deviceRatio = window.devicePixelRatio || 1;
  const budget=resolved==='potato'?245000:resolved==='low'?630000:resolved==='high'?2073600:4000000;
  renderer.setPixelRatio(Math.min(Math.sqrt(budget/(width*height)),Math.min(deviceRatio, profile.maxDevicePixelRatio)*profile.resolutionScale));
  renderer.shadowMap.enabled = profile.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setSize(width,height, false);
  return requested === 'auto' ? `OTOMATİK · ${profile.label}` : profile.label;
}

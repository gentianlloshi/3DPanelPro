/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shërbimi për ruajtjen dhe menaxhimin e Preseteve të Materialeve (Material Presets)
 * për kombinimet e fronteve, karkasave, dorezave dhe banakëve.
 */

export interface MaterialPreset {
  id: string;
  name: string;
  frontStyle: string;
  frontMaterial: string;
  carcassMaterial: string;
  handle: string;
  worktopMaterial?: string;
  createdAt: string;
}

const STORAGE_KEY = '3dpanel.material.presets.v1';

const DEFAULT_PRESETS: MaterialPreset[] = [
  {
    id: 'preset_default_1',
    name: 'Standard Modern White',
    frontStyle: 'Flat',
    frontMaterial: 'WhiteMatte',
    carcassMaterial: 'WhiteMelamine',
    handle: 'LinearBar',
    worktopMaterial: 'stone',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'preset_default_2',
    name: 'Industrial Dark Oak & Anthracite',
    frontStyle: 'Flat',
    frontMaterial: 'Oak',
    carcassMaterial: 'Anthracite',
    handle: 'ProfileIncaso',
    worktopMaterial: 'concrete',
    createdAt: new Date().toISOString(),
  },
];

export function loadMaterialPresets(): MaterialPreset[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_PRESETS;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PRESETS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_PRESETS;
  } catch {
    return DEFAULT_PRESETS;
  }
}

export function saveMaterialPresets(presets: MaterialPreset[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
    }
  } catch {
    // Injoro gabimet e localStorage
  }
}

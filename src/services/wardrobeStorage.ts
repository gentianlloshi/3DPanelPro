/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { WardrobeConfig } from '../types/wardrobe';
import { validateWardrobe } from './wardrobeValidation';

export const WARDROBE_SCHEMA_V1 = '3dpanel.wardrobe.v1';
export const WARDROBE_STORAGE_KEY = '3dpanel.wardrobe.v1';

export function serializeWardrobeProject(config: WardrobeConfig): string {
  const report = validateWardrobe(config);
  if (!report.valid) {
    throw new Error(report.errors[0]);
  }
  const withProjectId: WardrobeConfig = {
    ...config,
    kind: 'wardrobe',
    projectId: config.projectId ?? crypto.randomUUID(),
  };
  return JSON.stringify(
    {
      schema: WARDROBE_SCHEMA_V1,
      kind: 'wardrobe',
      savedAt: new Date().toISOString(),
      config: withProjectId,
    },
    null,
    2
  );
}

export function parseWardrobeProject(text: string): WardrobeConfig {
  if (typeof text !== 'string' || text.length > 1024 * 1024) {
    throw new Error('Skedari i projektit të dollapit është tepër i madh (> 1 MB).');
  }
  const data: unknown = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Ky skedar nuk është projekt i vlefshëm i modulit Dollap (3dpanel.wardrobe.v1).');
  }
  const record = data as Record<string, unknown>;
  const schema = record.schema ?? record.schemaVersion;
  const rawConfig = record.config;
  if (
    schema !== WARDROBE_SCHEMA_V1 ||
    !rawConfig ||
    typeof rawConfig !== 'object' ||
    Array.isArray(rawConfig) ||
    (rawConfig as Partial<WardrobeConfig>).kind !== 'wardrobe'
  ) {
    throw new Error('Ky skedar nuk është projekt i vlefshëm i modulit Dollap (3dpanel.wardrobe.v1).');
  }
  const candidate = rawConfig as Partial<WardrobeConfig>;
  if (!Array.isArray(candidate.modulesA)) {
    throw new Error('Krahu A (modulesA) i dollapit mungon ose është i pavlefshëm.');
  }
  const config: WardrobeConfig = {
    ...(candidate as WardrobeConfig),
    modulesA: candidate.modulesA,
    modulesB: Array.isArray(candidate.modulesB) ? candidate.modulesB : [],
    modulesC: Array.isArray(candidate.modulesC) ? candidate.modulesC : [],
  };
  const report = validateWardrobe(config);
  if (!report.valid) {
    throw new Error(report.errors[0]);
  }
  return {
    ...config,
    kind: 'wardrobe',
    projectId: config.projectId ?? crypto.randomUUID(),
  };
}

export function readSavedWardrobeProject(): WardrobeConfig | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const saved = window.localStorage.getItem(WARDROBE_STORAGE_KEY);
    return saved ? parseWardrobeProject(saved) : null;
  } catch {
    return null;
  }
}

export function autosaveWardrobeProject(config: WardrobeConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(WARDROBE_STORAGE_KEY, serializeWardrobeProject(config));
  } catch {
    /* LocalStorage unavailable or validation pending; manual JSON save remains available. */
  }
}

export const WARDROBE_CUSTOM_PRESETS_KEY = '3dpanel.wardrobe.customPresets.v1';

export interface CustomWardrobePreset {
  id: string;
  title: string;
  description: string;
  savedAt: string;
  config: WardrobeConfig;
}

export function loadCustomWardrobePresets(): CustomWardrobePreset[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(WARDROBE_CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (item): item is CustomWardrobePreset =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        Boolean(item.config) &&
        typeof item.config === 'object' &&
        item.config.kind === 'wardrobe' &&
        Array.isArray(item.config.modulesA)
    );
  } catch {
    return [];
  }
}

export function saveCustomWardrobePreset(
  title: string,
  config: WardrobeConfig,
  description?: string
): CustomWardrobePreset {
  const cleanTitle = title.trim() || 'Preset Custom Dollapi';
  const totalWidth = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
  const autoDesc =
    description?.trim() ||
    `${config.layoutShape} · ${config.modulesA.length} module (${totalWidth} cm)`;

  const cloned =
    typeof structuredClone === 'function'
      ? structuredClone(config)
      : (JSON.parse(JSON.stringify(config)) as WardrobeConfig);

  const nextPreset: CustomWardrobePreset = {
    id: `custom_wrd_${crypto.randomUUID().slice(0, 8)}`,
    title: cleanTitle,
    description: autoDesc,
    savedAt: new Date().toISOString(),
    config: cloned,
  };

  const existing = loadCustomWardrobePresets();
  const updated = [nextPreset, ...existing];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WARDROBE_CUSTOM_PRESETS_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore */
  }
  return nextPreset;
}

export function deleteCustomWardrobePreset(id: string): CustomWardrobePreset[] {
  const updated = loadCustomWardrobePresets().filter((p) => p.id !== id);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WARDROBE_CUSTOM_PRESETS_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore */
  }
  return updated;
}

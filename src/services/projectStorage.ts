/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { KitchenBuildConfig } from './kitchenBuildRequest';
import { validateKitchen } from './kitchenValidation';
import { CATALOG_CONFIG } from '../types/kitchen';

export const PROJECT_SCHEMA_V2 = '3dpanel.kitchen.v2';
export const PROJECT_SCHEMA_LEGACY = '3dpanel-project-v1';
const STORAGE_KEY = '3dpanel.project.v2';
const LEGACY_STORAGE_KEY = '3dpanel.project.v1';

export function serializeProject(config: KitchenBuildConfig): string {
  const errors = validateKitchen(config);
  if (errors.length) throw new Error(errors[0]);
  const withProjectId: KitchenBuildConfig = {
    ...config,
    projectId: config.projectId ?? crypto.randomUUID(),
  };
  return JSON.stringify(
    {
      schemaVersion: PROJECT_SCHEMA_V2,
      schema: PROJECT_SCHEMA_V2,
      catalogVersion: CATALOG_CONFIG.catalogVersion,
      savedAt: new Date().toISOString(),
      config: withProjectId,
    },
    null,
    2
  );
}

export function parseProject(text: string): KitchenBuildConfig {
  if (typeof text !== 'string' || text.length > 1024 * 1024) {
    throw new Error('Skedari i projektit është tepër i madh (> 1 MB).');
  }
  const data: unknown = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Struktura e skedarit të projektit është e pavlefshme.');
  }
  const record = data as Record<string, unknown>;
  const schema = record.schema ?? record.schemaVersion;
  if (schema !== PROJECT_SCHEMA_V2 && schema !== PROJECT_SCHEMA_LEGACY) {
    throw new Error('Versioni i projektit nuk mbështetet.');
  }
  const rawConfig = record.config;
  if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) {
    throw new Error('Konfigurimi i projektit mungon ose është i pavlefshëm.');
  }
  const candidate = rawConfig as Partial<KitchenBuildConfig>;
  if (!Array.isArray(candidate.modulesA)) {
    throw new Error('Krahu A (modulesA) mungon ose nuk është listë e vlefshme.');
  }
  const config: KitchenBuildConfig = {
    ...(candidate as KitchenBuildConfig),
    modulesA: candidate.modulesA,
    modulesB: Array.isArray(candidate.modulesB) ? candidate.modulesB : [],
    modulesC: Array.isArray(candidate.modulesC) ? candidate.modulesC : [],
    islands: Array.isArray(candidate.islands) ? candidate.islands : [],
  };
  const errors = validateKitchen(config);
  if (errors.length) throw new Error(errors[0]);
  for (const run of ['modulesB', 'modulesC'] as const) {
    if (config[run].length > 0) {
      const check = validateKitchen({ ...config, layoutShape: 'Straight', modulesA: config[run] });
      if (check.length) throw new Error(`${run}: ${check[0]}`);
    }
  }
  return {
    ...config,
    projectId: config.projectId ?? crypto.randomUUID(),
  };
}

export function readSavedProject(): KitchenBuildConfig | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const saved =
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    return saved ? parseProject(saved) : null;
  } catch {
    return null;
  }
}

export function autosaveProject(config: KitchenBuildConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, serializeProject(config));
  } catch {
    /* Disk/quota unavailable: JSON save remains available. */
  }
}

export const KITCHEN_CUSTOM_PRESETS_KEY = '3dpanel.kitchen.customPresets.v1';

export interface CustomKitchenPreset {
  id: string;
  title: string;
  description: string;
  savedAt: string;
  config: KitchenBuildConfig;
}

export function loadCustomKitchenPresets(): CustomKitchenPreset[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(KITCHEN_CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (item): item is CustomKitchenPreset =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        Boolean(item.config) &&
        typeof item.config === 'object' &&
        Array.isArray(item.config.modulesA)
    );
  } catch {
    return [];
  }
}

function cloneKitchenConfig(config: KitchenBuildConfig): KitchenBuildConfig {
  if (typeof structuredClone === 'function') {
    return structuredClone(config);
  }
  return JSON.parse(JSON.stringify(config)) as KitchenBuildConfig;
}

export function saveCustomKitchenPreset(
  title: string,
  config: KitchenBuildConfig,
  description?: string
): CustomKitchenPreset {
  const cleanTitle = title.trim() || 'Preset Custom Kuzhine';
  const totalWidth = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
  const autoDesc =
    description?.trim() ||
    `${config.layoutShape} · ${config.modulesA.length} module (${totalWidth} cm)`;

  const nextPreset: CustomKitchenPreset = {
    id: `custom_kit_${crypto.randomUUID().slice(0, 8)}`,
    title: cleanTitle,
    description: autoDesc,
    savedAt: new Date().toISOString(),
    config: cloneKitchenConfig(config),
  };

  const existing = loadCustomKitchenPresets();
  const updated = [nextPreset, ...existing];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(KITCHEN_CUSTOM_PRESETS_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore quota errors */
  }
  return nextPreset;
}

export function deleteCustomKitchenPreset(id: string): CustomKitchenPreset[] {
  const updated = loadCustomKitchenPresets().filter((p) => p.id !== id);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(KITCHEN_CUSTOM_PRESETS_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore quota errors */
  }
  return updated;
}

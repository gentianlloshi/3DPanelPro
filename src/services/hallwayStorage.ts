/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HallwayConfig } from '../types/hallway';

export const HALLWAY_STORAGE_KEY = '3dpanel.hallway.v1' as const;
export const HALLWAY_CUSTOM_PRESETS_KEY = '3dpanel.hallway.customPresets.v1' as const;

export interface CustomHallwayPreset {
  id: string;
  label: string;
  description: string;
  savedAt: string;
  config: HallwayConfig;
}

export function serializeHallwayProject(config: HallwayConfig): string {
  return JSON.stringify(
    {
      schema: HALLWAY_STORAGE_KEY,
      savedAt: new Date().toISOString(),
      config,
    },
    null,
    2
  );
}

export function parseHallwayProject(raw: string): HallwayConfig | null {
  try {
    if (typeof raw !== 'string' || raw.length > 1024 * 1024) return null;
    const parsed = JSON.parse(raw) as { schema?: string; config?: HallwayConfig } | HallwayConfig;
    const cfg =
      parsed && typeof parsed === 'object' && 'config' in parsed && parsed.config
        ? parsed.config
        : (parsed as HallwayConfig);

    if (
      !cfg ||
      typeof cfg !== 'object' ||
      cfg.kind !== 'hallway' ||
      !Array.isArray(cfg.modulesA) ||
      typeof cfg.wallLengthCm !== 'number' ||
      !Number.isFinite(cfg.wallLengthCm) ||
      typeof cfg.roomHeightCm !== 'number' ||
      !Number.isFinite(cfg.roomHeightCm)
    ) {
      return null;
    }
    return {
      ...cfg,
      modulesB: Array.isArray(cfg.modulesB) ? cfg.modulesB : [],
    };
  } catch {
    return null;
  }
}

export function autosaveHallwayProject(config: HallwayConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HALLWAY_STORAGE_KEY, serializeHallwayProject(config));
    }
  } catch {
    /* ignore quota errors */
  }
}

export function readSavedHallwayProject(): HallwayConfig | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(HALLWAY_STORAGE_KEY);
    if (!raw) return null;
    return parseHallwayProject(raw);
  } catch {
    return null;
  }
}

export function loadCustomHallwayPresets(): CustomHallwayPreset[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(HALLWAY_CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (item): item is CustomHallwayPreset =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        Boolean(item.config) &&
        typeof item.config === 'object' &&
        item.config.kind === 'hallway' &&
        Array.isArray(item.config.modulesA)
    );
  } catch {
    return [];
  }
}

export function saveCustomHallwayPreset(
  label: string,
  config: HallwayConfig,
  description?: string
): CustomHallwayPreset {
  const cleanLabel = label.trim() || 'Preset Custom Korridori';
  const totalWidth = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
  const autoDesc =
    description?.trim() ||
    `${config.layoutShape === 'LShape' ? 'Formë L' : 'E Drejtë'} · ${config.modulesA.length} module (${totalWidth} cm)`;

  const cloned =
    typeof structuredClone === 'function'
      ? structuredClone(config)
      : (JSON.parse(JSON.stringify(config)) as HallwayConfig);

  const nextPreset: CustomHallwayPreset = {
    id: `custom_hrw_${crypto.randomUUID().slice(0, 8)}`,
    label: cleanLabel,
    description: autoDesc,
    savedAt: new Date().toISOString(),
    config: cloned,
  };

  const existing = loadCustomHallwayPresets();
  const updated = [nextPreset, ...existing];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HALLWAY_CUSTOM_PRESETS_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore quota errors */
  }
  return nextPreset;
}

export function deleteCustomHallwayPreset(id: string): CustomHallwayPreset[] {
  const updated = loadCustomHallwayPresets().filter((p) => p.id !== id);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(HALLWAY_CUSTOM_PRESETS_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore quota errors */
  }
  return updated;
}

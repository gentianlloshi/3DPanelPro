/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TvFurnitureConfig } from '../types/tvFurniture';

export const TV_FURNITURE_STORAGE_KEY = '3dpanel.tvFurniture.v1' as const;
export const TV_FURNITURE_CUSTOM_PRESETS_KEY = '3dpanel.tvFurniture.customPresets.v1' as const;

export interface CustomTvFurniturePreset {
  id: string;
  label: string;
  description: string;
  savedAt: string;
  config: TvFurnitureConfig;
}

export function serializeTvFurnitureProject(config: TvFurnitureConfig): string {
  return JSON.stringify(
    {
      schema: TV_FURNITURE_STORAGE_KEY,
      savedAt: new Date().toISOString(),
      config,
    },
    null,
    2
  );
}

export function parseTvFurnitureProject(raw: string): TvFurnitureConfig | null {
  try {
    if (typeof raw !== 'string' || raw.length > 1024 * 1024) return null;
    const parsed = JSON.parse(raw) as
      | { schema?: string; config?: TvFurnitureConfig }
      | TvFurnitureConfig;
    const cfg =
      parsed && typeof parsed === 'object' && 'config' in parsed && parsed.config
        ? parsed.config
        : (parsed as TvFurnitureConfig);

    if (
      !cfg ||
      typeof cfg !== 'object' ||
      cfg.kind !== 'tvFurniture' ||
      !Array.isArray(cfg.lowboardBays) ||
      typeof cfg.widthCm !== 'number' ||
      !Number.isFinite(cfg.widthCm) ||
      typeof cfg.heightCm !== 'number' ||
      !Number.isFinite(cfg.heightCm) ||
      typeof cfg.depthCm !== 'number' ||
      !Number.isFinite(cfg.depthCm) ||
      typeof cfg.lowboardHeightCm !== 'number' ||
      !Number.isFinite(cfg.lowboardHeightCm) ||
      typeof cfg.tvMountCenterYCm !== 'number' ||
      !Number.isFinite(cfg.tvMountCenterYCm) ||
      typeof cfg.upperCabinetDepthCm !== 'number' ||
      !Number.isFinite(cfg.upperCabinetDepthCm) ||
      typeof cfg.upperCabinetHeightCm !== 'number' ||
      !Number.isFinite(cfg.upperCabinetHeightCm)
    ) {
      return null;
    }

    return {
      ...cfg,
      upperBays: Array.isArray(cfg.upperBays) ? cfg.upperBays : [],
    };
  } catch {
    return null;
  }
}

export function autosaveTvFurnitureProject(config: TvFurnitureConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TV_FURNITURE_STORAGE_KEY, serializeTvFurnitureProject(config));
    }
  } catch {
    /* ignore quota errors */
  }
}

export function readSavedTvFurnitureProject(): TvFurnitureConfig | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(TV_FURNITURE_STORAGE_KEY);
    if (!raw) return null;
    return parseTvFurnitureProject(raw);
  } catch {
    return null;
  }
}

export function loadCustomTvFurniturePresets(): CustomTvFurniturePreset[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(TV_FURNITURE_CUSTOM_PRESETS_KEY);
    if (!raw || raw.length > 1024 * 1024) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (item): item is CustomTvFurniturePreset =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        Boolean(item.config) &&
        typeof item.config === 'object' &&
        item.config.kind === 'tvFurniture' &&
        Array.isArray(item.config.lowboardBays) &&
        typeof item.config.widthCm === 'number' &&
        Number.isFinite(item.config.widthCm)
    );
  } catch {
    return [];
  }
}

export function saveCustomTvFurniturePreset(
  label: string,
  config: TvFurnitureConfig,
  description?: string
): CustomTvFurniturePreset {
  const cleanLabel = label.trim() || 'Preset Custom Mobilje TV';
  const autoDesc =
    description?.trim() ||
    `${config.widthCm} cm · TV ${config.tvScreenSizeInch}" · ${config.lowboardBays.length} ndarje`;

  const cloned =
    typeof structuredClone === 'function'
      ? structuredClone(config)
      : (JSON.parse(JSON.stringify(config)) as TvFurnitureConfig);

  const nextPreset: CustomTvFurniturePreset = {
    id: `custom_tv_${crypto.randomUUID().slice(0, 8)}`,
    label: cleanLabel,
    description: autoDesc,
    savedAt: new Date().toISOString(),
    config: cloned,
  };

  const existing = loadCustomTvFurniturePresets();
  const updated = [nextPreset, ...existing];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TV_FURNITURE_CUSTOM_PRESETS_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore quota errors */
  }
  return nextPreset;
}

export function deleteCustomTvFurniturePreset(id: string): CustomTvFurniturePreset[] {
  const updated = loadCustomTvFurniturePresets().filter((p) => p.id !== id);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TV_FURNITURE_CUSTOM_PRESETS_KEY, JSON.stringify(updated));
    }
  } catch {
    /* ignore quota errors */
  }
  return updated;
}

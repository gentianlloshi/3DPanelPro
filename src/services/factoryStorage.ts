/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DEFAULT_FACTORY_PROFILE,
  FACTORY_PROFILE_PRESETS,
  type FactoryProfile,
} from '../types/factory';

export interface CustomBoardMaterial {
  id: string;
  name: string;
  code: string;
  thicknessMm: number;
  sheetLengthMm: number;
  sheetWidthMm: number;
  grainLocked: boolean;
  pricePerSheet: number;
  currency: 'EUR' | 'ALL';
}

export const FACTORY_PROFILE_STORAGE_KEY = '3dpanel.factoryProfiles.v1';
export const ACTIVE_FACTORY_PROFILE_ID_STORAGE_KEY = '3dpanel.activeFactoryProfileId.v1';
export const CUSTOM_BOARD_MATERIALS_STORAGE_KEY = '3dpanel.customBoardMaterials.v1';
export const MAX_FACTORY_STORAGE_BYTES = 1 * 1024 * 1024;

function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isFactoryProfile(value: unknown): value is FactoryProfile {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<FactoryProfile>;
  return typeof item.id === 'string' && typeof item.name === 'string'
    && isFinitePositive(item.sheetLengthMm) && isFinitePositive(item.sheetWidthMm)
    && isFinitePositive(item.sawKerfMm) && isFinitePositive(item.trimMarginMm)
    && isFinitePositive(item.kitchenHdfMm) && isFinitePositive(item.wardrobeHdfMm)
    && typeof item.deductEdgeBandingFromCutSize === 'boolean';
}

function isCustomBoardMaterial(value: unknown): value is CustomBoardMaterial {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CustomBoardMaterial>;
  return typeof item.id === 'string' && typeof item.name === 'string'
    && typeof item.code === 'string' && isFinitePositive(item.thicknessMm)
    && isFinitePositive(item.sheetLengthMm) && isFinitePositive(item.sheetWidthMm)
    && typeof item.grainLocked === 'boolean' && isFinitePositive(item.pricePerSheet)
    && (item.currency === 'EUR' || item.currency === 'ALL');
}

function readJson<T>(key: string, fallback: T, guard: (value: unknown) => value is T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw || raw.length > MAX_FACTORY_STORAGE_BYTES) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return guard(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(value);
  if (serialized.length > MAX_FACTORY_STORAGE_BYTES) {
    throw new Error('Konfigurimi i fabrikës tejkalon kufirin prej 1 MB.');
  }
  window.localStorage.setItem(key, serialized);
}

const isFactoryProfileList = (value: unknown): value is FactoryProfile[] =>
  Array.isArray(value) && value.every(isFactoryProfile);
const isMaterialList = (value: unknown): value is CustomBoardMaterial[] =>
  Array.isArray(value) && value.every(isCustomBoardMaterial);

export function listFactoryProfiles(): FactoryProfile[] {
  return readJson(FACTORY_PROFILE_STORAGE_KEY, [...FACTORY_PROFILE_PRESETS], isFactoryProfileList);
}

export function saveFactoryProfiles(profiles: FactoryProfile[]): void {
  if (!profiles.every(isFactoryProfile)) throw new Error('FactoryProfile është i pavlefshëm.');
  writeJson(FACTORY_PROFILE_STORAGE_KEY, profiles);
}

export function getDefaultFactoryProfile(): FactoryProfile {
  return listFactoryProfiles()[0] ?? DEFAULT_FACTORY_PROFILE;
}

export function getActiveFactoryProfileId(): string {
  try {
    if (typeof window === 'undefined') return DEFAULT_FACTORY_PROFILE.id;
    return window.localStorage.getItem(ACTIVE_FACTORY_PROFILE_ID_STORAGE_KEY) || DEFAULT_FACTORY_PROFILE.id;
  } catch {
    return DEFAULT_FACTORY_PROFILE.id;
  }
}

export function setActiveFactoryProfileId(profileId: string): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ACTIVE_FACTORY_PROFILE_ID_STORAGE_KEY, profileId);
  }
}

export function getActiveFactoryProfile(): FactoryProfile {
  const profiles = listFactoryProfiles();
  const activeId = getActiveFactoryProfileId();
  return profiles.find((p) => p.id === activeId) ?? profiles[0] ?? DEFAULT_FACTORY_PROFILE;
}

export function listCustomBoardMaterials(): CustomBoardMaterial[] {
  return readJson(CUSTOM_BOARD_MATERIALS_STORAGE_KEY, [], isMaterialList);
}

export function saveCustomBoardMaterials(materials: CustomBoardMaterial[]): void {
  if (!materials.every(isCustomBoardMaterial)) throw new Error('Material custom është i pavlefshëm.');
  writeJson(CUSTOM_BOARD_MATERIALS_STORAGE_KEY, materials);
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DEFAULT_STUDIO_PROFILE, type StudioProfile } from '../types/studio';

export const STUDIO_PROFILE_STORAGE_KEY = '3dpanel.studioProfile.v1';
export const MAX_STUDIO_LOGO_BYTES = 200 * 1024;

function isStudioProfile(value: unknown): value is StudioProfile {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<StudioProfile>;
  return typeof item.companyName === 'string' && typeof item.phone === 'string'
    && typeof item.email === 'string' && typeof item.address === 'string'
    && typeof item.taxId === 'string' && (item.currency === 'EUR' || item.currency === 'ALL')
    && typeof item.quoteFooterNote === 'string'
    && (item.logoDataUrl === undefined || (typeof item.logoDataUrl === 'string'
      && item.logoDataUrl.length <= MAX_STUDIO_LOGO_BYTES));
}

export function loadStudioProfile(): StudioProfile {
  try {
    if (typeof window === 'undefined') return DEFAULT_STUDIO_PROFILE;
    const raw = window.localStorage.getItem(STUDIO_PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_STUDIO_PROFILE;
    const parsed: unknown = JSON.parse(raw);
    return isStudioProfile(parsed) ? parsed : DEFAULT_STUDIO_PROFILE;
  } catch {
    return DEFAULT_STUDIO_PROFILE;
  }
}

export const getActiveStudioProfile = loadStudioProfile;

export function saveStudioProfile(profile: StudioProfile): void {
  if (!isStudioProfile(profile)) throw new Error('StudioProfile është i pavlefshëm.');
  if (profile.logoDataUrl && profile.logoDataUrl.length > MAX_STUDIO_LOGO_BYTES) {
    throw new Error('Logoja duhet të jetë PNG/JPEG dhe më e vogël se 200 KB.');
  }
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STUDIO_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  }
}

export function clearStudioProfile(): void {
  if (typeof window !== 'undefined') window.localStorage.removeItem(STUDIO_PROFILE_STORAGE_KEY);
}

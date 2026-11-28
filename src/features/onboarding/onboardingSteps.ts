/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const ONBOARDING_STORAGE_KEY = '3dpanel_onboarding_completed';

export interface OnboardingStep {
  id: string;
  selector: string;
  dataTour: string;
  title: string;
  description: string;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'step-1',
    selector: '#tour-module-selector',
    dataTour: 'step-1',
    title: 'Zgjedhja e Mobiljes',
    description:
      'Kaloni lirisht midis Kuzhinës, Dollapit, Garderobës, Mobiljes TV dhe Dyerve Pocket.',
  },
  {
    id: 'step-2',
    selector: '#tour-wall-dimensions',
    dataTour: 'step-2',
    title: 'Përmasat e Hapësirës',
    description:
      "Vendosni gjatësinë e murit dhe përdorni 'Puthit me Murin' për përshtatje automatike.",
  },
  {
    id: 'step-3',
    selector: '#tour-viewport-hud',
    dataTour: 'step-3',
    title: 'Shiriti 3D',
    description:
      'Kontrolloni hapjen e kanatave, ndërroni këndet e kamerës dhe provoni renderin fotorealist me AI.',
  },
  {
    id: 'step-4',
    selector: '#tour-sequence-rail',
    dataTour: 'step-4',
    title: 'Sekuenca e Moduleve',
    description:
      "Tërhiqni modulet për t'i renditur, shtoni elemente të reja ose modifikoni krahët L/U.",
  },
  {
    id: 'step-5',
    selector: '#tour-inspector-panel',
    dataTour: 'step-5',
    title: 'Inspektori Teknik',
    description:
      'Zgjidhni çdo modul për të ndryshuar sirtarët, dorezat, materialet dhe pajisjet elektroshtëpiake.',
  },
  {
    id: 'step-6',
    selector: '#tour-footer-actions',
    dataTour: 'step-6',
    title: 'Eksporti & Prodhimi',
    description:
      'Gjeneroni skicat teknike 2D PDF, listën e prerjeve (BOM) me nesting dhe dërgoni modelin në 3ds Max.',
  },
];

export function isOnboardingCompleted(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function resetOnboardingCompleted(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

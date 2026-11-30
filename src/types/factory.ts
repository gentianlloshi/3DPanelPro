/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CurvedPanelMethod = 'kerf_mdf_18' | 'flex_mdf_2x8';

export interface FactoryProfile {
  id: string;
  name: string;
  sheetLengthMm: number;
  sheetWidthMm: number;
  sawKerfMm: number;
  trimMarginMm: number;
  kitchenHdfMm: number;
  wardrobeHdfMm: number;
  deductEdgeBandingFromCutSize: boolean;
  preferredCurvedMethod?: CurvedPanelMethod;
  vendorSkuMap?: Record<string, string>;
}

export const FACTORY_PROFILE_PRESETS: FactoryProfile[] = [
  {
    id: 'standard-eu-2800-2070',
    name: 'Standard EU 2800×2070 · Pa zbritje kanti',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    sawKerfMm: 4,
    trimMarginMm: 10,
    kitchenHdfMm: 3,
    wardrobeHdfMm: 3,
    deductEdgeBandingFromCutSize: false,
  },
  {
    id: 'workshop-pre-milling-2800-2070',
    name: 'Punishte Pa Para-Frezim · Zbrit 2mm ABS',
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    sawKerfMm: 4,
    trimMarginMm: 10,
    kitchenHdfMm: 3,
    wardrobeHdfMm: 3,
    deductEdgeBandingFromCutSize: true,
  },
  {
    id: 'compact-2440-1220',
    name: 'Kompakt 2440×1220',
    sheetLengthMm: 2440,
    sheetWidthMm: 1220,
    sawKerfMm: 4,
    trimMarginMm: 10,
    kitchenHdfMm: 3,
    wardrobeHdfMm: 3,
    deductEdgeBandingFromCutSize: false,
  },
];

export const DEFAULT_FACTORY_PROFILE = FACTORY_PROFILE_PRESETS[0];

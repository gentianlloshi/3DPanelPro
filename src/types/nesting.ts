/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CuttablePanelPart } from './cutList';

export interface FactorySheetPreset {
  id: string;
  name: string;
  lengthMm: number;
  widthMm: number;
  trimMarginMm: number;
  sawKerfMm: number;
}

export const FACTORY_SHEET_PRESETS: FactorySheetPreset[] = [
  {
    id: 'standard_eu_2800_2070',
    name: '2800 × 2070 mm (Standard EU)',
    lengthMm: 2800,
    widthMm: 2070,
    trimMarginMm: 10,
    sawKerfMm: 4,
  },
  {
    id: 'compact_2440_1220',
    name: '2440 × 1220 mm (Kompakt 8×4)',
    lengthMm: 2440,
    widthMm: 1220,
    trimMarginMm: 10,
    sawKerfMm: 4,
  },
];

export interface SheetStockConfig {
  sheetLengthMm: number;
  sheetWidthMm: number;
  trimMarginMm: number;
  sawKerfMm: number;
  respectGrain: boolean;
  minOffcutDimensionMm?: number;
}

export interface PlacedPart {
  instanceId: string;
  part: CuttablePanelPart;
  sheetIndex: number;
  xMm: number; // pozicioni X nga e majta e fletës (përfshin trim)
  yMm: number; // pozicioni Y nga lart e fletës (përfshin trim)
  placedLengthMm: number; // përmasa përgjatë X
  placedWidthMm: number; // përmasa përgjatë Y
  rotated90: boolean;
}

export interface SheetOffcut {
  xMm: number;
  yMm: number;
  lengthMm: number;
  widthMm: number;
  areaMm2: number;
}

export interface NestingSheet {
  sheetIndex: number;
  materialKey: string;
  thicknessMm: number;
  sheetLengthMm: number;
  sheetWidthMm: number;
  usableLengthMm: number;
  usableWidthMm: number;
  placedParts: PlacedPart[];
  usedAreaMm2: number;
  partsAreaM2: number;
  totalAreaMm2: number;
  usableAreaMm2: number;
  efficiencyPct: number;
  wastePct: number;
  offcuts: SheetOffcut[];
}

export interface NestingResult {
  sheets: NestingSheet[];
  oversizedParts: CuttablePanelPart[];
  unplacedParts: CuttablePanelPart[];
  nonSheetParts?: CuttablePanelPart[];
  totalSheets: number;
  totalPartsPlaced: number;
  totalPartsRequested: number;
  overallEfficiencyPct: number;
  overallWastePct: number;
  modelRevisionHash: string;
  timestamp: string;
}

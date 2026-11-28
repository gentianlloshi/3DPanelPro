/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CuttablePanelPart } from './cutList';
import type { NestingResult } from './nesting';

export interface CostingRates {
  sheetPrices: Record<string, number>;
  edgeBandingPricePerMl: { twoMm: number; zeroPointFourMm: number };
  hardwarePrices: Record<string, number>;
  laborCost: number;
  assemblyCost: number;
  transportCost: number;
  marginPercent: number;
  vatPercent: number;
  currency: 'EUR' | 'ALL';
}

export interface CostingInput {
  parts: CuttablePanelPart[];
  nestingResult: NestingResult;
  edgeBandingLinearMeters?: { twoMm: number; zeroPointFourMm: number };
  hardware?: Array<{ name: string; quantity: number; unitPrice?: number }>;
  rates: CostingRates;
}

export interface ProjectCosting {
  currency: 'EUR' | 'ALL';
  sheetsCost: number;
  edgeBandingCost: number;
  hardwareCost: number;
  laborCost: number;
  assemblyCost: number;
  transportCost: number;
  estimatedCost: number;
  profit: number;
  sellingPrice: number;
  marginPercent: number;
  vatAmount: number;
  grandTotal: number;
  sheetBreakdown: Array<{ materialKey: string; thicknessMm: number; sheetCount: number; unitPrice: number; total: number }>;
}

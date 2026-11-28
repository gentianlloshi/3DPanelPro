/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CostingInput, ProjectCosting } from '../types/costing';

const roundMoney = (value: number): number => Number(Math.max(0, value).toFixed(2));

/**
 * Çmimet default europiane sipas fjalës kyçe apo rolit të aksesorit/hardware-it.
 * Shërben si vlerë standarde që lista dhe fleta Excel e hardware-it të mos dalin kurrë 0.00 €.
 */
export function getDefaultHardwareUnitPrice(name: string): number {
  const n = (name || '').toLowerCase();
  if (n.includes('aventos')) return 45.0;
  if (n.includes('pasqyr')) return 45.0;
  if (n.includes('linkage') || n.includes('pivot')) return 35.0;
  if (
    n.includes('mekanizëm') ||
    n.includes('mekanizem') ||
    n.includes('shportë') ||
    n.includes('shporte') ||
    n.includes('pull-out') ||
    n.includes('kornizë') ||
    n.includes('kornize')
  ) {
    return 35.0;
  }
  if (n.includes('vesa')) return 25.0;
  if (n.includes('shin') || n.includes('runner') || n.includes('tandem') || n.includes('sirtar')) return 18.0;
  if (n.includes('amortizator')) return 15.0;
  if (n.includes('gola') || n.includes('j-pull') || n.includes('profil')) return 12.0;
  if (n.includes('led') || n.includes('ndriçim') || n.includes('ndricim') || n.includes('shirit')) return 12.0;
  if (n.includes('piston')) return 8.0;
  if (n.includes('shuf') || n.includes('varëse') || n.includes('varese') || n.includes('garderob')) return 6.0;
  if (n.includes('dorez') || n.includes('handle') || n.includes('pull')) return 5.0;
  if (n.includes('mentesh') || n.includes('hinge')) return 3.5;
  if (n.includes('këmb') || n.includes('kemb') || n.includes('kllap') || n.includes('suport') || n.includes('bracket')) return 1.5;
  if (
    n.includes('kunj') ||
    n.includes('raft') ||
    n.includes('konfirmat') ||
    n.includes('lidhës') ||
    n.includes('lidhes') ||
    n.includes('vid')
  ) {
    return 0.20;
  }
  return 4.0;
}

export function calculateProjectCosting(input: CostingInput): ProjectCosting {
  const { rates, nestingResult } = input;
  const sheetGroups = new Map<string, { materialKey: string; thicknessMm: number; sheetCount: number; unitPrice: number }>();
  for (const sheet of nestingResult.sheets) {
    const key = `${sheet.materialKey}__${sheet.thicknessMm}`;
    const current = sheetGroups.get(key);
    let unitPrice = rates.sheetPrices[sheet.materialKey];
    if (unitPrice === undefined || unitPrice <= 0) {
      const lower = sheet.materialKey.toLowerCase();
      if (lower.includes('hdf')) {
        unitPrice = rates.sheetPrices['HDF'] ?? rates.sheetPrices['hdf'] ?? rates.sheetPrices['default'] ?? 0;
      } else if (lower.includes('mdf')) {
        unitPrice = rates.sheetPrices['MDF'] ?? rates.sheetPrices['mdf'] ?? rates.sheetPrices['default'] ?? 0;
      } else {
        unitPrice = rates.sheetPrices['default'] ?? rates.sheetPrices['Melaminë'] ?? rates.sheetPrices['melamine'] ?? 0;
      }
    }
    if (current) current.sheetCount += 1;
    else sheetGroups.set(key, { materialKey: sheet.materialKey, thicknessMm: sheet.thicknessMm, sheetCount: 1, unitPrice });
  }
  const sheetBreakdown = [...sheetGroups.values()].map((row) => ({ ...row, total: roundMoney(row.sheetCount * row.unitPrice) }));
  const sheetsCost = roundMoney(sheetBreakdown.reduce((sum, row) => sum + row.total, 0));
  const edge = input.edgeBandingLinearMeters ?? { twoMm: 0, zeroPointFourMm: 0 };
  const edgeBandingCost = roundMoney(edge.twoMm * rates.edgeBandingPricePerMl.twoMm + edge.zeroPointFourMm * rates.edgeBandingPricePerMl.zeroPointFourMm);
  const hardwareCost = roundMoney(
    (input.hardware ?? []).reduce((sum, item) => {
      const unitPrice = item.unitPrice ?? rates.hardwarePrices[item.name] ?? getDefaultHardwareUnitPrice(item.name);
      return sum + Math.max(0, item.quantity) * unitPrice;
    }, 0)
  );
  const estimatedCost = roundMoney(sheetsCost + edgeBandingCost + hardwareCost + rates.laborCost + rates.assemblyCost + rates.transportCost);
  const sellingPrice = roundMoney(estimatedCost * (1 + Math.max(0, rates.marginPercent) / 100));
  const profit = roundMoney(sellingPrice - estimatedCost);
  const vatAmount = roundMoney(sellingPrice * Math.max(0, rates.vatPercent) / 100);
  return {
    currency: rates.currency,
    sheetsCost,
    edgeBandingCost,
    hardwareCost,
    laborCost: roundMoney(rates.laborCost),
    assemblyCost: roundMoney(rates.assemblyCost),
    transportCost: roundMoney(rates.transportCost),
    estimatedCost,
    profit,
    sellingPrice,
    marginPercent: Math.max(0, rates.marginPercent),
    vatAmount,
    grandTotal: roundMoney(sellingPrice + vatAmount),
    sheetBreakdown,
  };
}

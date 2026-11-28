/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, beforeEach, vi } from 'vitest';
import { applyFactoryCutCompensation } from '../src/services/cutListAdapter';
import { calculateProjectCosting, getDefaultHardwareUnitPrice } from '../src/services/costingEngine';
import { exportBomAndCostingToXlsx } from '../src/services/excelExport';
import { getActiveEntitlements } from '../src/services/entitlements';
import { FACTORY_PROFILE_PRESETS } from '../src/types/factory';
import { DEFAULT_STUDIO_PROFILE } from '../src/types/studio';
import { loadStudioProfile, saveStudioProfile } from '../src/services/studioStorage';
import { listCustomBoardMaterials, saveCustomBoardMaterials } from '../src/services/factoryStorage';
import type { CuttablePanelPart } from '../src/types/cutList';
import type { NestingResult } from '../src/types/nesting';

const capturedXlsx: { workbook?: { Sheets: Record<string, Record<string, { v: string | number }>> } } = {};

vi.mock('xlsx', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('xlsx');
  return {
    ...actual,
    writeFile: vi.fn((wb: unknown) => {
      capturedXlsx.workbook = wb as { Sheets: Record<string, Record<string, { v: string | number }>> };
    }),
  };
});

const part: CuttablePanelPart = {
  id: 'p1', moduleId: 'm1', moduleLabel: 'Bazë', partName: 'Anësore',
  lengthMm: 720, widthMm: 560, thicknessMm: 18, materialKey: 'Antracit Mat', grainLocked: false,
  edgeBandingMm: { top: 2, bottom: 2, left: 0, right: 2 }, quantity: 1,
};
const nesting: NestingResult = {
  sheets: [{ sheetIndex: 1, materialKey: 'Antracit Mat', thicknessMm: 18, sheetLengthMm: 2800, sheetWidthMm: 2070, usableLengthMm: 2780, usableWidthMm: 2050, placedParts: [], usedAreaMm2: 0, partsAreaM2: 0, totalAreaMm2: 5796000, usableAreaMm2: 5699000, efficiencyPct: 0, wastePct: 100, offcuts: [] }],
  oversizedParts: [], unplacedParts: [], totalSheets: 1, totalPartsPlaced: 0, totalPartsRequested: 1, overallEfficiencyPct: 0, overallWastePct: 100, modelRevisionHash: 'x', timestamp: '2026-01-01',
};

describe('v2.10.0 Factory, Costing & SaaS contracts', () => {
  beforeEach(() => localStorage.clear());
  it('ka tre presetet e fabrikës', () => expect(FACTORY_PROFILE_PRESETS).toHaveLength(3));
  it('preseti standard nuk zbrit kantin', () => expect(FACTORY_PROFILE_PRESETS[0].deductEdgeBandingFromCutSize).toBe(false));
  it('profili workshop zbrit 2mm ABS', () => expect(FACTORY_PROFILE_PRESETS[1].deductEdgeBandingFromCutSize).toBe(true));
  it('kompensimi -2mm prek vetëm dimensionin e prerjes', () => {
    const result = applyFactoryCutCompensation(part, FACTORY_PROFILE_PRESETS[1]);
    expect(result.lengthMm).toBe(716); expect(result.widthMm).toBe(558); expect(result.finishedLengthMm).toBe(720);
  });
  it('pa profil ruan dimensionet prapa', () => expect(applyFactoryCutCompensation(part).lengthMm).toBe(720));
  it('kostoja përdor numrin real të fletëve', () => {
    const result = calculateProjectCosting({ parts: [part], nestingResult: nesting, rates: { sheetPrices: { 'Antracit Mat': 100 }, edgeBandingPricePerMl: { twoMm: 2, zeroPointFourMm: 1 }, hardwarePrices: {}, laborCost: 20, assemblyCost: 10, transportCost: 5, marginPercent: 25, vatPercent: 20, currency: 'EUR' } });
    expect(result.sheetsCost).toBe(100); expect(result.estimatedCost).toBe(135);
  });
  it('llogarit çmimin e shitjes dhe fitimin', () => {
    const result = calculateProjectCosting({ parts: [], nestingResult: nesting, rates: { sheetPrices: { 'Antracit Mat': 100 }, edgeBandingPricePerMl: { twoMm: 0, zeroPointFourMm: 0 }, hardwarePrices: {}, laborCost: 0, assemblyCost: 0, transportCost: 0, marginPercent: 25, vatPercent: 20, currency: 'EUR' } });
    expect(result.sellingPrice).toBe(125); expect(result.profit).toBe(25);
  });
  it('llogarit TVSH dhe totalin', () => {
    const result = calculateProjectCosting({ parts: [], nestingResult: nesting, rates: { sheetPrices: {}, edgeBandingPricePerMl: { twoMm: 0, zeroPointFourMm: 0 }, hardwarePrices: {}, laborCost: 100, assemblyCost: 0, transportCost: 0, marginPercent: 0, vatPercent: 20, currency: 'EUR' } });
    expect(result.vatAmount).toBe(20); expect(result.grandTotal).toBe(120);
  });
  it('entitlements i aktivizon të gjitha aftësitë', () => expect(Object.values(getActiveEntitlements()).every(Boolean)).toBe(true));
  it('StudioProfile ka fallback të sigurt', () => expect(loadStudioProfile()).toEqual(DEFAULT_STUDIO_PROFILE));
  it('StudioProfile ruhet dhe ngarkohet', () => { saveStudioProfile({ ...DEFAULT_STUDIO_PROFILE, companyName: 'Studio Test' }); expect(loadStudioProfile().companyName).toBe('Studio Test'); });
  it('materialet custom ruhen lokalisht', () => { saveCustomBoardMaterials([{ id: 'm1', name: 'MDF', code: 'MDF18', thicknessMm: 18, sheetLengthMm: 2800, sheetWidthMm: 2070, grainLocked: false, pricePerSheet: 45, currency: 'EUR' }]); expect(listCustomBoardMaterials()).toHaveLength(1); });
  it('getDefaultHardwareUnitPrice kthen çmime standarde > 0 për fjalë kyçe', () => {
    expect(getDefaultHardwareUnitPrice('Mentesha Blum')).toBe(3.5);
    expect(getDefaultHardwareUnitPrice('Aventos HF')).toBe(45);
    expect(getDefaultHardwareUnitPrice('Shina Tandem')).toBe(18);
    expect(getDefaultHardwareUnitPrice('Kllapë VESA')).toBe(25);
    expect(getDefaultHardwareUnitPrice('Pasqyrë 4mm')).toBe(45);
    expect(getDefaultHardwareUnitPrice('Shirit LED')).toBe(12);
    expect(getDefaultHardwareUnitPrice('Kunja Rafti')).toBe(0.2);
    expect(getDefaultHardwareUnitPrice('Mbajtëse Rafti')).toBe(0.2);
    expect(getDefaultHardwareUnitPrice('Konfirmat 7x50')).toBe(0.2);
    expect(getDefaultHardwareUnitPrice('Vidë 4x16')).toBe(0.2);
    expect(getDefaultHardwareUnitPrice('Lidhëse Korpusi')).toBe(0.2);
  });
  it('llogarit koston e hardware-it me çmime default kur rates.hardwarePrices është bosh', () => {
    const result = calculateProjectCosting({
      parts: [part],
      nestingResult: nesting,
      hardware: [
        { name: 'Mentesha Blum 110', quantity: 4 },
        { name: 'Shina Sirtari 500mm', quantity: 2 },
      ],
      rates: {
        sheetPrices: { 'Antracit Mat': 100 },
        edgeBandingPricePerMl: { twoMm: 0, zeroPointFourMm: 0 },
        hardwarePrices: {},
        laborCost: 0,
        assemblyCost: 0,
        transportCost: 0,
        marginPercent: 0,
        vatPercent: 0,
        currency: 'EUR',
      },
    });
    expect(result.hardwareCost).toBe(50); // 4*3.5 + 2*18 = 50
    expect(result.estimatedCost).toBe(150);
  });
  it('exportBomAndCostingToXlsx mbush fletën 3 me çmime hardware > 0', async () => {
    capturedXlsx.workbook = undefined;
    const costing = calculateProjectCosting({
      parts: [part],
      nestingResult: nesting,
      hardware: [{ name: 'Aventos HF Blum', quantity: 1 }],
      rates: {
        sheetPrices: { 'Antracit Mat': 100 },
        edgeBandingPricePerMl: { twoMm: 0, zeroPointFourMm: 0 },
        hardwarePrices: {},
        laborCost: 0,
        assemblyCost: 0,
        transportCost: 0,
        marginPercent: 0,
        vatPercent: 0,
        currency: 'EUR',
      },
    });
    await exportBomAndCostingToXlsx({
      costing,
      parts: [part],
      hardware: [{ name: 'Aventos HF Blum', quantity: 1 }],
      filename: 'test.xlsx',
    });
    expect(capturedXlsx.workbook).toBeDefined();
    const sheet3 = capturedXlsx.workbook!.Sheets['3. Hardware & Aksesorë'];
    expect(sheet3).toBeDefined();
    expect(sheet3['A2'].v).toBe('Aventos HF Blum');
    expect(sheet3['B2'].v).toBe(1);
    expect(sheet3['C2'].v).toBe(45);
    expect(sheet3['D2'].v).toBe(45);
  });
});

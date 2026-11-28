/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CuttablePanelPart, EdgeBandingSidesMm } from '../src/types/cutList';
import { SheetStockConfig } from '../src/types/nesting';
import {
  runSheetNesting,
  calculateSheetNestingKpis,
} from '../src/services/sheetNestingEngine';
import {
  isWoodGrainMaterial,
  computeCutListRevisionHash,
  kitchenPartSpecsToCuttableParts,
  wardrobeCuttingPiecesToCuttableParts,
  hallwayCuttingPiecesToCuttableParts,
  normalizeMaterialKey,
  isNestableSheetMaterial,
} from '../src/services/cutListAdapter';
import { exportNestingPlanToPdf } from '../src/services/nestingVectorPdf';
import { NestingViewer } from '../src/components/bom/NestingViewer';
import { BomModal } from '../src/components/BomModal';
import { BomReport } from '../src/services/bomCalculator';
import { PartSpec } from '../src/types/kitchen';
import { WardrobeCuttingPiece } from '../src/services/wardrobeBom';
import { HallwayCuttingPiece } from '../src/services/hallwayBom';

const ZERO_EDGES: EdgeBandingSidesMm = { top: 0, bottom: 0, left: 0, right: 0 };

const { jsPdfCalls, jsPdfConstructorMock, resetJsPdfCalls } = vi.hoisted(() => {
  const calls = {
    rect: [] as unknown[][],
    text: [] as unknown[][],
    save: [] as unknown[][],
    line: [] as unknown[][],
  };

  const reset = () => {
    calls.rect.length = 0;
    calls.text.length = 0;
    calls.save.length = 0;
    calls.line.length = 0;
  };

  const ctor = vi.fn().mockImplementation(function MockJsPDF() {
    const instance = {
      setFillColor: vi.fn(() => instance),
      setDrawColor: vi.fn(() => instance),
      setTextColor: vi.fn(() => instance),
      setLineWidth: vi.fn(() => instance),
      setFont: vi.fn(() => instance),
      setFontSize: vi.fn(() => instance),
      rect: vi.fn((...args: unknown[]) => {
        calls.rect.push(args);
        return instance;
      }),
      roundedRect: vi.fn(() => instance),
      setLineDashPattern: vi.fn(() => instance),
      line: vi.fn((...args: unknown[]) => {
        calls.line.push(args);
        return instance;
      }),
      text: vi.fn((...args: unknown[]) => {
        calls.text.push(args);
        return instance;
      }),
      save: vi.fn((...args: unknown[]) => {
        calls.save.push(args);
        return Promise.resolve();
      }),
    };
    return instance;
  });

  return {
    jsPdfCalls: calls,
    jsPdfConstructorMock: ctor,
    resetJsPdfCalls: reset,
  };
});

vi.mock('jspdf', () => ({
  jsPDF: jsPdfConstructorMock,
}));

describe('Sprint 1 — 2D Sheet Nesting Engine, CuttablePanelPart & Adaptorët', () => {
  beforeEach(() => {
    resetJsPdfCalls();
  });

  const standardStock: SheetStockConfig = {
    sheetLengthMm: 2800,
    sheetWidthMm: 2070,
    trimMarginMm: 10,
    sawKerfMm: 4,
    respectGrain: true,
  };

  describe('1. Zero Mbivendosje & Kufijtë e Fletës', () => {
    it('garanton zero mbivendosje midis të gjitha pjesëve të vendosura në të njëjtën fletë', () => {
      const parts: CuttablePanelPart[] = [
        {
          id: 'p1',
          moduleId: 'm1',
          moduleLabel: 'Baza 60',
          partName: 'Anësore e Majtë',
          lengthMm: 820,
          widthMm: 560,
          thicknessMm: 18,
          materialKey: 'melamine_white',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 4,
        },
        {
          id: 'p2',
          moduleId: 'm1',
          moduleLabel: 'Baza 60',
          partName: 'Fundi',
          lengthMm: 564,
          widthMm: 560,
          thicknessMm: 18,
          materialKey: 'melamine_white',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 3,
        },
        {
          id: 'p3',
          moduleId: 'm2',
          moduleLabel: 'Dollap 90',
          partName: 'Raft',
          lengthMm: 864,
          widthMm: 540,
          thicknessMm: 18,
          materialKey: 'melamine_white',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 5,
        },
      ];

      const result = runSheetNesting(parts, standardStock);
      expect(result.sheets.length).toBeGreaterThanOrEqual(1);

      for (const sheet of result.sheets) {
        for (const part of sheet.placedParts) {
          expect(part.xMm).toBeGreaterThanOrEqual(standardStock.trimMarginMm);
          expect(part.yMm).toBeGreaterThanOrEqual(standardStock.trimMarginMm);
          expect(part.xMm + part.placedLengthMm).toBeLessThanOrEqual(
            sheet.sheetLengthMm - standardStock.trimMarginMm
          );
          expect(part.yMm + part.placedWidthMm).toBeLessThanOrEqual(
            sheet.sheetWidthMm - standardStock.trimMarginMm
          );
        }

        for (let i = 0; i < sheet.placedParts.length; i++) {
          for (let j = i + 1; j < sheet.placedParts.length; j++) {
            const a = sheet.placedParts[i];
            const b = sheet.placedParts[j];

            const overlapX = a.xMm < b.xMm + b.placedLengthMm && a.xMm + a.placedLengthMm > b.xMm;
            const overlapY = a.yMm < b.yMm + b.placedWidthMm && a.yMm + a.placedWidthMm > b.yMm;
            expect(overlapX && overlapY).toBe(false);
          }
        }
      }
    });

    it('respekton kufijtë e trimMarginMm dhe sawKerfMm: dy panele 1400mm nuk hyjnë në një rresht 2800mm', () => {
      const parts: CuttablePanelPart[] = [
        {
          id: 'wide-1',
          moduleId: 'm1',
          moduleLabel: 'Test',
          partName: 'Panel Gjatë 1',
          lengthMm: 1400,
          widthMm: 500,
          thicknessMm: 18,
          materialKey: 'white',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
        {
          id: 'wide-2',
          moduleId: 'm1',
          moduleLabel: 'Test',
          partName: 'Panel Gjatë 2',
          lengthMm: 1400,
          widthMm: 500,
          thicknessMm: 18,
          materialKey: 'white',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];

      const result = runSheetNesting(parts, standardStock);
      expect(result.sheets.length).toBe(1);

      const placed = result.sheets[0].placedParts;
      expect(placed.length).toBe(2);

      const sameRow = placed[0].yMm === placed[1].yMm;
      if (sameRow) {
        const minDistance = Math.min(placed[0].xMm, placed[1].xMm) + 1400 + standardStock.sawKerfMm;
        const secondStart = Math.max(placed[0].xMm, placed[1].xMm);
        expect(secondStart).toBeGreaterThanOrEqual(minDistance);
        expect(secondStart + 1400).toBeLessThanOrEqual(2800 - standardStock.trimMarginMm);
      } else {
        expect(Math.abs(placed[0].yMm - placed[1].yMm)).toBeGreaterThanOrEqual(
          500 + standardStock.sawKerfMm
        );
      }
    });
  });

  describe('2. Grain Lock (Fijet e Drurit) & Rotacioni', () => {
    it('kur grainLocked është true, paneli nuk rrotullohet kurrë (rotated90 === false)', () => {
      const parts: CuttablePanelPart[] = [
        {
          id: 'door-grain',
          moduleId: 'm-grain',
          moduleLabel: 'Dollap',
          partName: 'Derë me Fije Lis',
          lengthMm: 2200,
          widthMm: 600,
          thicknessMm: 18,
          materialKey: 'oak_natural',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];

      const result = runSheetNesting(parts, standardStock);
      expect(result.sheets.length).toBe(1);
      const placed = result.sheets[0].placedParts[0];

      expect(placed.rotated90).toBe(false);
      expect(placed.placedLengthMm).toBe(2200);
      expect(placed.placedWidthMm).toBe(600);
    });

    it('kur grainLocked është false, paneli mund të rrotullohet nëse kjo optimizon prerjen', () => {
      const smallStock: SheetStockConfig = {
        sheetLengthMm: 700,
        sheetWidthMm: 1000,
        trimMarginMm: 10,
        sawKerfMm: 4,
        respectGrain: false,
      };

      const parts: CuttablePanelPart[] = [
        {
          id: 'shelf-no-grain',
          moduleId: 'm-white',
          moduleLabel: 'Kuti',
          partName: 'Raft i Bardhë',
          lengthMm: 800,
          widthMm: 400,
          thicknessMm: 18,
          materialKey: 'white_melamine',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];

      const result = runSheetNesting(parts, smallStock);
      expect(result.sheets.length).toBe(1);
      expect(result.oversizedParts.length).toBe(0);

      const placed = result.sheets[0].placedParts[0];
      expect(placed.rotated90).toBe(true);
      expect(placed.placedLengthMm).toBe(400);
      expect(placed.placedWidthMm).toBe(800);
    });

    it('nëse i njëjti panel ka grainLocked: true në të njëjtën fletë të vogël, del tek oversizedParts dhe nuk vendoset', () => {
      const smallStock: SheetStockConfig = {
        sheetLengthMm: 700,
        sheetWidthMm: 1000,
        trimMarginMm: 10,
        sawKerfMm: 4,
        respectGrain: true,
      };

      const parts: CuttablePanelPart[] = [
        {
          id: 'shelf-grain-blocked',
          moduleId: 'm-grain',
          moduleLabel: 'Kuti',
          partName: 'Raft me Fije',
          lengthMm: 800,
          widthMm: 400,
          thicknessMm: 18,
          materialKey: 'walnut_wood',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];

      const result = runSheetNesting(parts, smallStock);
      expect(result.oversizedParts.length).toBe(1);
      expect(result.oversizedParts[0].id).toBe('shelf-grain-blocked');
      expect(result.sheets.length).toBe(0);
    });
  });

  describe('3. Ndarja strikte e Materialeve & Trashësive', () => {
    it('materiale të ndryshme dhe trashësi të ndryshme vendosen në fletë të veçanta', () => {
      const parts: CuttablePanelPart[] = [
        {
          id: 'p-white-18',
          moduleId: 'm1',
          moduleLabel: 'Kuzhinë',
          partName: 'Karkasë',
          lengthMm: 700,
          widthMm: 500,
          thicknessMm: 18,
          materialKey: 'white_melamine',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
        {
          id: 'p-oak-18',
          moduleId: 'm1',
          moduleLabel: 'Kuzhinë',
          partName: 'Front Lis',
          lengthMm: 700,
          widthMm: 500,
          thicknessMm: 18,
          materialKey: 'oak_wood',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
        {
          id: 'p-hdf-3',
          moduleId: 'm1',
          moduleLabel: 'Kuzhinë',
          partName: 'Shpinë HDF',
          lengthMm: 700,
          widthMm: 500,
          thicknessMm: 3,
          materialKey: 'hdf_white',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];

      const result = runSheetNesting(parts, standardStock);
      expect(result.sheets.length).toBe(3);

      const sheetGroups = result.sheets.map((s) => `${s.materialKey}_${s.thicknessMm}`);
      expect(sheetGroups).toContain('white_melamine_18');
      expect(sheetGroups).toContain('oak_wood_18');
      expect(sheetGroups).toContain('hdf_white_3');
    });
  });

  describe('4. Invalitimi Deterministik i Hash-it (Job Invalidation)', () => {
    it('gjeneron të njëjtin hash për të njëjtat pjesë dhe hash të ndryshëm kur ndryshon një dimension', () => {
      const partsA: CuttablePanelPart[] = [
        {
          id: 'p1',
          moduleId: 'm1',
          moduleLabel: 'Moduli 1',
          partName: 'Paneli 1',
          lengthMm: 800,
          widthMm: 600,
          thicknessMm: 18,
          materialKey: 'mat_white',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
      ];

      const partsB: CuttablePanelPart[] = [
        {
          id: 'p1',
          moduleId: 'm1',
          moduleLabel: 'Moduli 1',
          partName: 'Paneli 1',
          lengthMm: 800,
          widthMm: 600,
          thicknessMm: 18,
          materialKey: 'mat_white',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
      ];

      const partsC: CuttablePanelPart[] = [
        {
          id: 'p1',
          moduleId: 'm1',
          moduleLabel: 'Moduli 1',
          partName: 'Paneli 1',
          lengthMm: 850,
          widthMm: 600,
          thicknessMm: 18,
          materialKey: 'mat_white',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
      ];

      const hashA = computeCutListRevisionHash(partsA);
      const hashB = computeCutListRevisionHash(partsB);
      const hashC = computeCutListRevisionHash(partsC);

      expect(hashA).toBe(hashB);
      expect(hashA).not.toBe(hashC);
    });
  });

  describe('5. Përputhshmëria e Adaptorëve (Kitchen, Wardrobe, Hallway)', () => {
    it('detekton saktë fije druri me isWoodGrainMaterial', () => {
      expect(isWoodGrainMaterial('oak_natural')).toBe(true);
      expect(isWoodGrainMaterial('Arrë Amerikane')).toBe(true);
      expect(isWoodGrainMaterial('lis')).toBe(true);
      expect(isWoodGrainMaterial('druri_i_larte')).toBe(true);
      expect(isWoodGrainMaterial('white_matte')).toBe(false);
      expect(isWoodGrainMaterial('hdf_3mm')).toBe(false);
      expect(isWoodGrainMaterial('antracit')).toBe(false);
    });

    it('konverton PartSpec[] të Kuzhinës në CuttablePanelPart[] me kanto dhe grain saktë', () => {
      const specs: PartSpec[] = [
        {
          id: 'spec-1',
          moduleId: 'kit-base-60',
          moduleIndex: 1,
          moduleName: 'Baza 60',
          partName: 'Anësore e Majtë',
          role: 'side',
          materialId: 'Melaminë e Bardhë 18mm',
          grain: 'none',
          lengthMm: 720,
          widthMm: 560,
          thicknessMm: 18,
          quantity: 1,
          edgeBandsMm: { front: 2, back: 0, left: 2, top: 0.4, bottom: 0.4, right: 0 },
          boundsCm: { x: 0, y: 0, z: 0, w: 1.8, d: 56, h: 72 },
          operations: [],
          notes: '',
        },
        {
          id: 'spec-2',
          moduleId: 'kit-base-60',
          moduleIndex: 1,
          moduleName: 'Baza 60',
          partName: 'Front Lis Natyral',
          role: 'panel',
          materialId: 'Lis Natyral 18mm',
          grain: 'vertical',
          lengthMm: 716,
          widthMm: 596,
          thicknessMm: 18,
          quantity: 1,
          edgeBandsMm: { front: 2, back: 2, left: 2, top: 2, bottom: 2, right: 2 },
          boundsCm: { x: 0, y: 0, z: 56, w: 59.6, d: 1.8, h: 71.6 },
          operations: [],
          notes: '',
        },
      ];

      const kitchenParts = kitchenPartSpecsToCuttableParts(specs);

      expect(kitchenParts.length).toBe(2);
      expect(kitchenParts[0].grainLocked).toBe(false);
      expect(kitchenParts[0].edgeBandingMm.left).toBe(2);
      expect(kitchenParts[1].grainLocked).toBe(true);
      expect(kitchenParts[1].edgeBandingMm.top).toBe(2);
    });

    it('konverton listën e prerjeve të Dollapit në CuttablePanelPart[] me kanto', () => {
      const pieces: WardrobeCuttingPiece[] = [
        {
          id: 'w-p1',
          moduleIndex: 1,
          moduleName: 'Dollap Rrobash',
          partName: 'Anësore',
          role: 'side',
          material: 'Melaminë 18mm',
          finishType: 'melamine',
          shape: 'rect',
          lengthMm: 2400,
          widthMm: 580,
          thicknessMm: 18,
          quantity: 2,
          edgeL1Mm: 0,
          edgeL2Mm: 0,
          edgeW1Mm: 2,
          edgeW2Mm: 0,
          edgeBanding2mm: '1 gjatësi (Ballore)',
          edgeBanding04mm: '1 gjatësi + 1 gjerësi',
          edge2mmMeters: 4.8,
          edge04mmMeters: 2.98,
          notes: '',
        },
      ];

      const wardrobeParts = wardrobeCuttingPiecesToCuttableParts(pieces);

      expect(wardrobeParts.length).toBe(1);
      expect(wardrobeParts[0].lengthMm).toBe(2400);
      expect(wardrobeParts[0].widthMm).toBe(580);
      expect(wardrobeParts[0].quantity).toBe(2);
      expect(wardrobeParts[0].edgeBandingMm.left).toBe(2);
    });

    it('konverton listën e prerjeve të Korridorit në CuttablePanelPart[]', () => {
      const pieces: HallwayCuttingPiece[] = [
        {
          id: 'h-p1',
          moduleIndex: 1,
          moduleName: 'Mobilje Korridori',
          partName: 'Brinjë Druri Dekorative',
          role: 'slat',
          material: 'Lis Natyral',
          lengthMm: 1400,
          widthMm: 40,
          thicknessMm: 18,
          quantity: 12,
          edgeBanding2mm: '2L',
          edgeBanding04mm: '2W',
          edge2mmMeters: 33.6,
          edge04mmMeters: 0.96,
          notes: 'CNC Chamfer',
        },
      ];

      const hallwayParts = hallwayCuttingPiecesToCuttableParts(pieces);

      expect(hallwayParts.length).toBe(1);
      expect(hallwayParts[0].quantity).toBe(12);
      expect(hallwayParts[0].grainLocked).toBe(true);
    });
  });

  describe('6. Llogaritja e KPI-ve dhe Eksporti Vektorial PDF', () => {
    it('llogarit saktë efikasitetin, sipërfaqen dhe mbetjet e fletës', () => {
      const parts: CuttablePanelPart[] = [
        {
          id: 'p-kpi',
          moduleId: 'm1',
          moduleLabel: 'Test',
          partName: 'Pllakë e Madhe',
          lengthMm: 2000,
          widthMm: 1000,
          thicknessMm: 18,
          materialKey: 'mdf_raw',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];

      const result = runSheetNesting(parts, standardStock);
      expect(result.sheets.length).toBe(1);
      const sheet = result.sheets[0];

      expect(sheet.partsAreaM2).toBeCloseTo(2.0, 2);
      expect(sheet.efficiencyPct).toBeGreaterThan(30);
      expect(sheet.wastePct).toBeLessThan(70);
      expect(sheet.offcuts.length).toBeGreaterThanOrEqual(1);

      const kpis = calculateSheetNestingKpis(result.sheets);
      expect(kpis.totalSheetsCount).toBe(1);
      expect(kpis.totalUsedPartsAreaM2).toBeCloseTo(2.0, 2);
      expect(kpis.totalSheetStockAreaM2).toBeCloseTo(5.796, 2);
    });

    it('eksporton planin e nesting-ut në PDF vektorial A4 Landscape me jsPDF pa gabime', async () => {
      const parts: CuttablePanelPart[] = [
        {
          id: 'part-pdf-1',
          moduleId: 'm1',
          moduleLabel: 'Kuzhinë',
          partName: 'Baza 60 Anësore',
          lengthMm: 820,
          widthMm: 560,
          thicknessMm: 18,
          materialKey: 'Melaminë e Bardhë',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
      ];

      const nestingResult = runSheetNesting(parts, standardStock);
      await exportNestingPlanToPdf(nestingResult);

      expect(jsPdfConstructorMock).toHaveBeenCalled();
      expect(jsPdfCalls.rect.length).toBeGreaterThanOrEqual(1);
      expect(jsPdfCalls.text.length).toBeGreaterThanOrEqual(1);
      expect(jsPdfCalls.save.length).toBe(1);
    });
  });

  describe('7. Renderimi i UI të NestingViewer & BomModal', () => {
    it('shfaq kontrollet e nesting-ut, preset-et e fletës dhe skicën SVG në NestingViewer', () => {
      const parts: CuttablePanelPart[] = [
        {
          id: 'ui-p1',
          moduleId: 'm1',
          moduleLabel: 'Kuzhinë',
          partName: 'Fundi i Bazës',
          lengthMm: 600,
          widthMm: 560,
          thicknessMm: 18,
          materialKey: 'white',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
      ];

      const hash = computeCutListRevisionHash(parts);
      const { container } = render(
        <NestingViewer parts={parts} currentRevisionHash={hash} />
      );

      expect(screen.getByTestId('nesting-viewer')).toBeTruthy();
      expect(screen.getByText(/Formati i Fletës:/i)).toBeTruthy();
      expect(screen.getAllByText(/2800 × 2070 mm/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/2440 × 1220 mm/i)).toBeTruthy();

      const svg = container.querySelector('svg');
      expect(svg).toBeTruthy();
    });

    it('shfaq paralajmërimin "I skaduar — Rillogarit" kur ndryshon hash-i i projektit', () => {
      const partsInitial: CuttablePanelPart[] = [
        {
          id: 'ui-p2',
          moduleId: 'm1',
          moduleLabel: 'Kuzhinë',
          partName: 'Fundi i Bazës',
          lengthMm: 600,
          widthMm: 560,
          thicknessMm: 18,
          materialKey: 'white',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];
      const initialHash = computeCutListRevisionHash(partsInitial);

      const { rerender } = render(
        <NestingViewer parts={partsInitial} currentRevisionHash={initialHash} />
      );

      expect(screen.queryByTestId('nesting-stale-alert')).toBeNull();

      const partsUpdated: CuttablePanelPart[] = [
        ...partsInitial,
        {
          id: 'ui-p3',
          moduleId: 'm1',
          moduleLabel: 'Kuzhinë',
          partName: 'Pllakë e Re',
          lengthMm: 800,
          widthMm: 400,
          thicknessMm: 18,
          materialKey: 'white',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];
      const updatedHash = computeCutListRevisionHash(partsUpdated);

      rerender(<NestingViewer parts={partsUpdated} currentRevisionHash={updatedHash} />);

      expect(screen.getByTestId('nesting-stale-alert')).toBeTruthy();
      expect(screen.getByText(/I skaduar — Rillogarit/i)).toBeTruthy();

      const recalcBtn = screen.getByRole('button', { name: /Rillogarit Prerjet/i });
      expect(recalcBtn).toBeTruthy();

      fireEvent.click(recalcBtn);
      expect(screen.queryByTestId('nesting-stale-alert')).toBeNull();
    });

    it('integron tab-in "Plani i Prerjes (Nesting)" brenda BomModal', () => {
      const dummyBom: BomReport = {
        baseModulesCount: 1,
        wallModulesCount: 0,
        totalRunLengthCm: 180,
        totalBoardAreaM2: 5.2,
        totalEdgeBandingM: 14.5,
        totalEdgeBanding04M: 8.2,
        totalWorktopAreaM2: 1.08,
        cuttingList: [
          {
            id: 'c-1',
            moduleIndex: 1,
            moduleName: 'Baza 60',
            partName: 'Anësore',
            material: 'Melaminë 18mm',
            thicknessMm: 18,
            lengthMm: 720,
            widthMm: 560,
            quantity: 2,
            edgeBanding2mm: '1L',
            notes: '',
          },
        ],
        hardwareList: [],
        appliancesList: [],
        source: 'browser-preliminary',
      };

      render(<BomModal isOpen={true} onClose={vi.fn()} bom={dummyBom} />);

      const nestingTabBtn = screen.getByRole('button', {
        name: /Plani i Prerjes \(Nesting\)/i,
      });
      expect(nestingTabBtn).toBeTruthy();

      fireEvent.click(nestingTabBtn);

      expect(screen.getByTestId('nesting-viewer')).toBeTruthy();
      expect(screen.getByText(/Shkarko PDF \(Prerjet\)/i)).toBeTruthy();
    });
  });

  describe('7. Hotfix v2.9.2: Nesting i Bashkuar (Normalizimi i Materialeve & Filtrimi Jo-Drusor)', () => {
    it('materialet jo-drusore (stone, glass_clear, alu_black, plinth_pvc) NUK prodhojnë fletë 2800×2070', () => {
      const nonSheetParts: CuttablePanelPart[] = [
        {
          id: 'part-stone-1',
          moduleId: 'k1',
          moduleLabel: 'Kuzhinë',
          partName: 'Banak Kuarc / Stone',
          lengthMm: 2400,
          widthMm: 600,
          thicknessMm: 20,
          materialKey: 'stone',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
        {
          id: 'part-glass-1',
          moduleId: 'k1',
          moduleLabel: 'Kuzhinë',
          partName: 'Xham Vitrine',
          lengthMm: 720,
          widthMm: 450,
          thicknessMm: 4,
          materialKey: 'glass_clear',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
        {
          id: 'part-alu-1',
          moduleId: 'k1',
          moduleLabel: 'Kuzhinë',
          partName: 'Profil Alumini Gola',
          lengthMm: 2400,
          widthMm: 50,
          thicknessMm: 20,
          materialKey: 'alu_black',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
        {
          id: 'part-plinth-1',
          moduleId: 'k1',
          moduleLabel: 'Kuzhinë',
          partName: 'Zokël PVC',
          lengthMm: 2400,
          widthMm: 100,
          thicknessMm: 12,
          materialKey: 'plinth_pvc',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];

      expect(isNestableSheetMaterial('stone')).toBe(false);
      expect(isNestableSheetMaterial('glass_clear')).toBe(false);
      expect(isNestableSheetMaterial('alu_black')).toBe(false);
      expect(isNestableSheetMaterial('plinth_pvc')).toBe(false);

      const result = runSheetNesting(nonSheetParts, standardStock);
      expect(result.sheets.length).toBe(0);
      expect(result.nonSheetParts?.length).toBe(4);
    });

    it('MatteAnthracite (nga Kuzhina) dhe Antracit Mat (nga Mobilje TV) grupohen në të njëjtin grup materialesh në runSheetNesting', () => {
      expect(normalizeMaterialKey('MatteAnthracite')).toBe('Antracit Mat');
      expect(normalizeMaterialKey('Antracit Mat')).toBe('Antracit Mat');

      const parts: CuttablePanelPart[] = [
        {
          id: 'kitchen-front-1',
          moduleId: 'k1',
          moduleLabel: 'Kuzhinë',
          partName: 'Front Kuzhine',
          lengthMm: 720,
          widthMm: 597,
          thicknessMm: 18,
          materialKey: 'MatteAnthracite',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
        {
          id: 'tv-front-1',
          moduleId: 'tv1',
          moduleLabel: 'Mobilje TV',
          partName: 'Front Sirtari TV',
          lengthMm: 900,
          widthMm: 400,
          thicknessMm: 18,
          materialKey: 'Antracit Mat',
          grainLocked: false,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];

      const result = runSheetNesting(parts, standardStock);
      expect(result.sheets.length).toBe(1);
      expect(result.sheets[0].materialKey).toBe('Antracit Mat');
      expect(result.sheets[0].placedParts.length).toBe(2);
      expect(result.sheets[0].placedParts.some((p) => p.part.id === 'kitchen-front-1')).toBe(true);
      expect(result.sheets[0].placedParts.some((p) => p.part.id === 'tv-front-1')).toBe(true);
    });

    it('BUG-032: Asnjë copë e vendosur nuk del jashtë kufirit të fletës (trim & kerf) edhe me kombinim 2220 + 558 mm', () => {
      const stock: SheetStockConfig = {
        sheetLengthMm: 2800,
        sheetWidthMm: 2070,
        trimMarginMm: 10,
        sawKerfMm: 4,
        respectGrain: true,
      };

      const testParts: CuttablePanelPart[] = [
        {
          id: 'side-wardrobe',
          moduleId: 'w1',
          moduleLabel: 'Dollap',
          partName: 'Anësore Dollapi',
          lengthMm: 2220,
          widthMm: 560,
          thicknessMm: 18,
          materialKey: 'Lisi Natyral (Oak)',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
        {
          id: 'drawer-front',
          moduleId: 'h1',
          moduleLabel: 'Korridor',
          partName: 'Ballinë Sirtari',
          lengthMm: 558,
          widthMm: 180,
          thicknessMm: 18,
          materialKey: 'Lisi Natyral (Oak)',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 2,
        },
      ];

      const result = runSheetNesting(testParts, stock);
      const maxX = stock.sheetLengthMm - stock.trimMarginMm; // 2790 mm
      const maxY = stock.sheetWidthMm - stock.trimMarginMm; // 2060 mm

      for (const sheet of result.sheets) {
        for (const p of sheet.placedParts) {
          expect(p.xMm).toBeGreaterThanOrEqual(stock.trimMarginMm);
          expect(p.yMm).toBeGreaterThanOrEqual(stock.trimMarginMm);
          expect(p.xMm + p.placedLengthMm).toBeLessThanOrEqual(maxX);
          expect(p.yMm + p.placedWidthMm).toBeLessThanOrEqual(maxY);
        }
      }
    });

    it('BUG-033: Unifikon çelësat e materialeve me prapashtesa të gjata', () => {
      expect(normalizeMaterialKey('Lisi Natyral (Oak) (Melaminë 18 mm (Fletë))')).toBe('Lisi Natyral (Oak)');
      expect(normalizeMaterialKey('HDF e Bardhë 4mm')).toBe('HDF 4mm');
      expect(normalizeMaterialKey('Melaminë 18mm')).toBe('Melaminë e Bardhë 18mm');
    });

    it('BUG-031: Eksporti i Nesting PDF zëvendëson simbolet Unicode me [Rrot 90] dhe [Fije]', async () => {
      resetJsPdfCalls();
      const parts: CuttablePanelPart[] = [
        {
          id: 'p-grain',
          moduleId: 'm1',
          moduleLabel: 'Modul',
          partName: 'Panel Fije',
          lengthMm: 800,
          widthMm: 400,
          thicknessMm: 18,
          materialKey: 'Lisi Natyral (Oak)',
          grainLocked: true,
          edgeBandingMm: ZERO_EDGES,
          quantity: 1,
        },
      ];
      const nestingRes = runSheetNesting(parts, standardStock);
      await exportNestingPlanToPdf(nestingRes, standardStock, 'test-nesting.pdf');

      const texts = jsPdfCalls.text.map((c) => String(c[0]));
      const allText = texts.join(' ');
      expect(allText).not.toContain('↻');
      expect(allText).not.toContain('⇄');
      expect(allText).toContain('[Fije]');
    });
  });
});

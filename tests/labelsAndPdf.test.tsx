/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import type { CuttablePanelPart, PanelOverride } from '../src/types/cutList';
import type { SheetStockConfig } from '../src/types/nesting';
import { computeCutListRevisionHash } from '../src/services/cutListAdapter';
import { runSheetNesting } from '../src/services/sheetNestingEngine';
import {
  buildPanelQrPayload,
  buildPanelLabelsPdfDocument,
  exportPanelLabelsToPdf,
} from '../src/services/panelLabelPdf';
import {
  buildKitchenBomPdfDocument,
  buildLinkageBomPdfDocument,
} from '../src/services/pdfExport';
import {
  buildWardrobeBomPdfDocument,
  generateWardrobeBom,
} from '../src/services/wardrobeBom';
import {
  buildHallwayBomPdfDocument,
  generateHallwayBom,
} from '../src/services/hallwayBom';
import { generateBomFromConfig } from '../src/services/bomCalculator';
import { REFERENCE_SCENARIOS } from '../src/config/referenceScenarios';
import { solveLinkageSystem, generateLinkageBom } from '../src/services/linkageDoorSolver';
import { WARDROBE_PRESETS } from '../src/config/wardrobePresets';
import { createHallwayModule, type HallwayConfig } from '../src/types/hallway';
import { NestingViewer } from '../src/components/bom/NestingViewer';

const { spyLog, resetSpyLog } = vi.hoisted(() => {
  const log = {
    rect: [] as unknown[][],
    line: [] as unknown[][],
    setLineWidth: [] as unknown[][],
    text: [] as unknown[][],
    addImage: [] as unknown[][],
    save: [] as unknown[][],
  };
  return {
    spyLog: log,
    resetSpyLog: () => {
      log.rect.length = 0;
      log.line.length = 0;
      log.setLineWidth.length = 0;
      log.text.length = 0;
      log.addImage.length = 0;
      log.save.length = 0;
    },
  };
});

vi.mock('jspdf', async () => {
  const actual = await vi.importActual<typeof import('jspdf')>('jspdf');
  const RealJsPDF = actual.jsPDF;

  function InstrumentedJsPDF(...args: ConstructorParameters<typeof actual.jsPDF>) {
    const doc = new RealJsPDF(...args);

    const origRect = doc.rect.bind(doc);
    doc.rect = ((...rArgs: unknown[]) => {
      spyLog.rect.push(rArgs);
      return (origRect as (...a: unknown[]) => typeof doc)(...rArgs);
    }) as typeof doc.rect;

    const origLine = doc.line.bind(doc);
    doc.line = ((...lArgs: unknown[]) => {
      spyLog.line.push(lArgs);
      return (origLine as (...a: unknown[]) => typeof doc)(...lArgs);
    }) as typeof doc.line;

    const origSetLineWidth = doc.setLineWidth.bind(doc);
    doc.setLineWidth = ((...wArgs: unknown[]) => {
      spyLog.setLineWidth.push(wArgs);
      return (origSetLineWidth as (...a: unknown[]) => typeof doc)(...wArgs);
    }) as typeof doc.setLineWidth;

    const origText = doc.text.bind(doc);
    doc.text = ((...tArgs: unknown[]) => {
      spyLog.text.push(tArgs);
      return (origText as (...a: unknown[]) => typeof doc)(...tArgs);
    }) as typeof doc.text;

    const origAddImage = doc.addImage.bind(doc);
    doc.addImage = ((...iArgs: unknown[]) => {
      spyLog.addImage.push(iArgs);
      return (origAddImage as (...a: unknown[]) => typeof doc)(...iArgs);
    }) as typeof doc.addImage;

    doc.save = ((filename?: string) => {
      spyLog.save.push([filename]);
      return doc;
    }) as typeof doc.save;

    return doc;
  }

  // Ruaj API për jspdf-autotable
  (InstrumentedJsPDF as unknown as { API: unknown }).API = RealJsPDF.API;

  return {
    ...actual,
    jsPDF: InstrumentedJsPDF,
  };
});

const STOCK_EU: SheetStockConfig = {
  sheetLengthMm: 2800,
  sheetWidthMm: 2070,
  trimMarginMm: 10,
  sawKerfMm: 4,
  respectGrain: true,
};

function makePart(overrides: Partial<CuttablePanelPart> = {}): CuttablePanelPart {
  return {
    id: 'kit_m1_side',
    moduleId: 'm1',
    moduleLabel: 'Baza 60',
    partName: 'Anësore e Majtë',
    lengthMm: 720,
    widthMm: 560,
    thicknessMm: 18,
    materialKey: 'Melaminë e Bardhë',
    grainLocked: false,
    edgeBandingMm: { top: 2, bottom: 0.4, left: 2, right: 0 },
    quantity: 1,
    ...overrides,
  };
}

describe('Sprint 2 — Etiketat QR Vektoriale & Unifikimi i BOM PDF', () => {
  beforeEach(() => {
    resetSpyLog();
  });

  describe('1. Payload-i QR Kompakt & Deterministik', () => {
    it('gjeneron JSON deterministik < 180 karaktere me fusha të shkurta dhe referencë fletë/pjesë', () => {
      const part = makePart({
        id: 'very_long_panel_identifier_from_wardrobe_module_01',
        moduleLabel: 'Dollap Dhome Gjumi me Katër Kanata dhe Sirtarë',
        partName: 'Anësore Vertikale Kryesore me Prerje CNC Poligonale',
        materialKey: 'Lis Natyral Kronospan K003 Premium',
        edgeBandingMm: { top: 2, bottom: 0.4, left: 2, right: 0 },
      });

      const payloadA = buildPanelQrPayload(part, {
        sheetIndex: 2,
        pieceIndex: 7,
        rotated90: false,
      });
      const payloadB = buildPanelQrPayload(part, {
        sheetIndex: 2,
        pieceIndex: 7,
        rotated90: false,
      });

      expect(payloadA).toBe(payloadB);
      expect(payloadA.length).toBeLessThan(180);

      const parsed = JSON.parse(payloadA);
      expect(parsed).toMatchObject({
        dim: '720x560x18',
        edge: '2/0.4/2/0',
        sh: 'F2-P7',
      });
      expect(typeof parsed.id).toBe('string');
      expect(typeof parsed.mod).toBe('string');
      expect(typeof parsed.p).toBe('string');
      expect(typeof parsed.mat).toBe('string');
    });

    it('shënon sh: "-" kur nuk ka vendosje valide në nesting', () => {
      const payload = buildPanelQrPayload(makePart(), null);
      const parsed = JSON.parse(payload);
      expect(parsed.sh).toBe('-');
    });
  });

  describe('2. Pagination & Vizatimi Vektorial i Etiketave (pa <canvas>)', () => {
    it('gjeneron > 1 faqe A4 Portrait (10 etiketa/faqe) për > 10 panele fizike dhe vizaton QR vektorial me rect()', async () => {
      const parts: CuttablePanelPart[] = [
        makePart({ id: 'p_a', quantity: 6 }),
        makePart({
          id: 'p_b',
          partName: 'Derë Lis CNC Poligonale',
          grainLocked: true,
          materialKey: 'oak_natural',
          edgeBandingMm: { top: 2, bottom: 2, left: 2, right: 2 },
          quantity: 7,
        }),
      ]; // Gjithsej 13 etiketa -> 2 faqe (10 në faqen 1, 3 në faqen 2)

      const nesting = runSheetNesting(parts, STOCK_EU);
      const doc = await buildPanelLabelsPdfDocument(parts, nesting, {
        projectName: 'Kuzhina Test',
        modelRevisionHash: nesting.modelRevisionHash,
      });

      expect(doc.getNumberOfPages()).toBe(2);
      // Zero imazhe raster (<canvas>/toDataURL)
      expect(spyLog.addImage).toHaveLength(0);
      // Katrorët e QR-së (qindra module) vizatohen me rect(..., 'F')
      expect(spyLog.rect.length).toBeGreaterThan(200);
      expect(spyLog.line.length).toBeGreaterThan(20);

      const allText = spyLog.text.map((c) => String(c[0])).join(' | ');
      expect(allText).toContain('Faqja 1 / 2');
      expect(allText).toContain('Faqja 2 / 2');
      expect(allText).toContain('Fleta #1');
      expect(allText).toContain('CNC Poligonale');
    });

    it('vizaton saktë kantimin 4-anësor: 2mm (trashësi 1.0), 0.4mm (0.35), dhe 0mm (asnjë vijë)', async () => {
      const partOnlyTop2Left04 = makePart({
        id: 'edge_test',
        quantity: 1,
        edgeBandingMm: { top: 2, bottom: 0, left: 0.4, right: 0 },
      });

      await buildPanelLabelsPdfDocument([partOnlyTop2Left04], undefined, {
        projectName: 'Kant Test',
      });

      const texts = spyLog.text.map((c) => String(c[0])).join(' | ');
      expect(texts).toContain('Kant: T2 / B0 / L0.4 / R0');
      // Vetëm 2 brinjë aktive (top=2mm, left=0.4mm), zero për bottom/right=0mm
      expect(spyLog.line).toHaveLength(2);
      expect(spyLog.setLineWidth).toContainEqual([1.0]);
      expect(spyLog.setLineWidth).toContainEqual([0.35]);
    });

    it('nuk printon numër flete kur nestingResult është i skaduar (isNestingStale ose hash mismatch)', async () => {
      const part = makePart({ id: 'stale_part', quantity: 1 });
      const nesting = runSheetNesting([part], STOCK_EU);

      await buildPanelLabelsPdfDocument([part], nesting, {
        projectName: 'Stale Check',
        modelRevisionHash: 'ffffffff', // hash i ndryshëm nga nestingResult
        isNestingStale: true,
      });

      const texts = spyLog.text.map((c) => String(c[0])).join(' | ');
      expect(texts).not.toContain('Fleta #1');
      expect(texts).toContain('Plan i skaduar');
    });
  });

  describe('3. Invalidimi me PanelOverride & NestingViewer UI', () => {
    it('computeCutListRevisionHash ndryshon kur aplikohen PanelOverride (grainLocked / materialKey / edgeBandingMm)', () => {
      const parts = [makePart()];
      const baseHash = computeCutListRevisionHash(parts);

      const grainOverride: Record<string, PanelOverride> = {
        kit_m1_side: { grainLocked: true },
      };
      const matOverride: Record<string, PanelOverride> = {
        kit_m1_side: { materialKey: 'oak_natural' },
      };
      const edgeOverride: Record<string, PanelOverride> = {
        kit_m1_side: { edgeBandingMm: { top: 2, bottom: 2, left: 2, right: 2 } },
      };

      expect(computeCutListRevisionHash(parts, grainOverride)).not.toBe(baseHash);
      expect(computeCutListRevisionHash(parts, matOverride)).not.toBe(baseHash);
      expect(computeCutListRevisionHash(parts, edgeOverride)).not.toBe(baseHash);
    });

    it('bllokon butonin "Printo Etiketat (QR)" në NestingViewer kur plani është i skaduar dhe e aktivizon pas rillogaritjes', async () => {
      const initialParts = [makePart({ id: 'nv_1', quantity: 2 })];
      const initialHash = computeCutListRevisionHash(initialParts);

      const { rerender } = render(
        <NestingViewer
          parts={initialParts}
          currentRevisionHash={initialHash}
          projectName="Kuzhinë Test"
        />
      );

      const printBtn = screen.getByTestId('nesting-export-labels-button') as HTMLButtonElement;
      expect(printBtn.disabled).toBe(false);

      // Ndryshimi i pjesëve e bën planin të skaduar
      const updatedParts = [
        ...initialParts,
        makePart({ id: 'nv_2', partName: 'Raft i Ri', quantity: 1 }),
      ];
      rerender(
        <NestingViewer
          parts={updatedParts}
          currentRevisionHash={computeCutListRevisionHash(updatedParts)}
          projectName="Kuzhinë Test"
        />
      );

      expect(screen.getByTestId('nesting-stale-alert')).toBeTruthy();
      expect(printBtn.disabled).toBe(true);

      // Pas klikimit të "Rillogarit Prerjet", eksporti zhbllokohet dhe gjeneron PDF
      fireEvent.click(screen.getByTestId('nesting-recalculate-button'));
      expect(printBtn.disabled).toBe(false);

      await act(async () => {
        fireEvent.click(printBtn);
      });

      await waitFor(() => {
        expect(spyLog.save).toHaveLength(1);
      });
    });
  });

  describe('4. Gjenerimi Vektorial i BOM PDF për të 4 Modulet (pa html2pdf.js)', () => {
    it('gjeneron PDF vektorial për Kuzhinën (jsPDF + autoTable) me numërim faqesh', async () => {
      const k01 = REFERENCE_SCENARIOS[0].config;
      const bom = generateBomFromConfig(k01);

      const doc = await buildKitchenBomPdfDocument(bom);
      expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
      expect(spyLog.addImage).toHaveLength(0);
      const texts = spyLog.text.map((c) => String(c[0])).join(' | ');
      expect(texts).toContain('3DPanel — Kuzhina Modulare');
      expect(texts).toContain('Faqja 1 /');
    });

    it('gjeneron PDF vektorial për Dollapin (Wardrobe v2)', async () => {
      const wardrobeConfig = WARDROBE_PRESETS[0].buildConfig();
      const bom = generateWardrobeBom(wardrobeConfig);

      const doc = await buildWardrobeBomPdfDocument(bom);
      expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
      expect(spyLog.addImage).toHaveLength(0);
      const texts = spyLog.text.map((c) => String(c[0])).join(' | ');
      expect(texts).toContain('Dollap Dhome Gjumi');
    });

    it('gjeneron PDF vektorial për Garderobën e Korridorit (Hallway v1)', async () => {
      const hallwayConfig: HallwayConfig = {
        kind: 'hallway',
        wallLengthCm: 170,
        roomHeightCm: 265,
        layoutShape: 'Straight',
        globalDoorStyle: 'Flat',
        globalHandle: 'LinearBar',
        globalMaterial: 'OakWood',
        modulesA: [
          createHallwayModule('TallCloset', { widthCm: 80, depthCm: 38, heightCm: 230 }),
          createHallwayModule('BenchWithCoatRack', { widthCm: 90, depthCm: 38, heightCm: 230 }),
        ],
        modulesB: [],
      };
      const bom = generateHallwayBom(hallwayConfig);

      const doc = await buildHallwayBomPdfDocument(bom);
      expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
      expect(spyLog.addImage).toHaveLength(0);
      const texts = spyLog.text.map((c) => String(c[0])).join(' | ');
      expect(texts).toContain('Garderobë Korridori');
    });

    it('gjeneron PDF vektorial për Linkage Pocket Door', async () => {
      const input = {
        L_clear: 2500,
        H_opening: 2700,
        isPocketMode: true,
        D_pocket: 700,
        hideFullyInPocket: true,
        panelCountMode: 'AUTO' as const,
        hasCoverDoor: false,
        hasFloorStrip: true,
        openRatio: 0,
        coverDoorRatio: 1,
      };
      const solution = solveLinkageSystem(input);
      const bomItems = generateLinkageBom(input, solution);

      const doc = await buildLinkageBomPdfDocument(input, solution, bomItems);
      expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
      expect(spyLog.addImage).toHaveLength(0);
      const texts = spyLog.text.map((c) => String(c[0])).join(' | ');
      expect(texts).toContain('Linkage Pocket Door');
    });

    it('exportPanelLabelsToPdf ruan PDF-në me emrin e pritur', async () => {
      await exportPanelLabelsToPdf([makePart()], undefined, {
        projectName: 'Test Save',
        filename: '3DPanel_Etiketa_QR_Test.pdf',
      });
      expect(spyLog.save).toContainEqual(['3DPanel_Etiketa_QR_Test.pdf']);
    });
  });
});

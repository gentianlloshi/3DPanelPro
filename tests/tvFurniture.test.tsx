/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import * as THREE from 'three';
import App from '../src/App';
import { ModuleLauncherHome } from '../src/components/ModuleLauncherHome';
import { TvFurnitureSchematicView } from '../src/components/tvFurniture/TvFurnitureSchematicView';
import {
  TV_FURNITURE_PRODUCTION_STANDARDS,
  TV_SCREEN_DIMENSIONS_CM,
  TvFurnitureConfig,
  computeTvScreenBounds,
  createDefaultTvFurnitureConfig,
  createTvLowboardBay,
  createTvUpperBay,
} from '../src/types/tvFurniture';
import { INITIAL_TV_FURNITURE_CONFIG, TV_FURNITURE_PRESETS } from '../src/config/tvFurniturePresets';
import { validateTvFurniture } from '../src/services/tvFurnitureValidation';
import {
  buildTvFurnitureBomPdfDocument,
  exportTvFurnitureBomToCsv,
  generateTvFurnitureBom,
} from '../src/services/tvFurnitureBom';
import { buildTvFurniturePayload } from '../src/services/tvFurniturePayload';
import {
  TV_FURNITURE_CUSTOM_PRESETS_KEY,
  TV_FURNITURE_STORAGE_KEY,
  deleteCustomTvFurniturePreset,
  loadCustomTvFurniturePresets,
  parseTvFurnitureProject,
  saveCustomTvFurniturePreset,
  serializeTvFurnitureProject,
} from '../src/services/tvFurnitureStorage';
import {
  computeCutListRevisionHash,
  tvFurnitureCuttingPiecesToCuttableParts,
} from '../src/services/cutListAdapter';
import { runSheetNesting } from '../src/services/sheetNestingEngine';
import {
  buildPanelLabelsPdfDocument,
  buildPanelQrPayload,
} from '../src/services/panelLabelPdf';
import { FACTORY_SHEET_PRESETS } from '../src/types/nesting';
import { getCadHdfThicknessCm, TV_FURNITURE_2D_BLUEPRINT } from '../src/services/cad2dStandard';
import { BRIDGE_SCHEMA_REQ, EXPECTED_ORIGIN, createLocalDispatcher } from '../src/services/maxBridge';
import {
  EDGED_FACE_OVERLAY_FLAG,
  applyEdgedFacesToGroup,
  removeEdgedFacesFromGroup,
} from '../src/utils/threeEdgedFaces';

const { spyLog, resetSpyLog } = vi.hoisted(() => {
  const log = {
    rect: [] as unknown[][],
    line: [] as unknown[][],
    text: [] as unknown[][],
    addImage: [] as unknown[][],
    save: [] as unknown[][],
    setFillColor: [] as unknown[][],
  };
  return {
    spyLog: log,
    resetSpyLog: () => {
      log.rect.length = 0;
      log.line.length = 0;
      log.text.length = 0;
      log.addImage.length = 0;
      log.save.length = 0;
      log.setFillColor.length = 0;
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

    const origSetFillColor = doc.setFillColor.bind(doc);
    doc.setFillColor = ((...fArgs: unknown[]) => {
      spyLog.setFillColor.push(fArgs);
      return (origSetFillColor as (...a: unknown[]) => typeof doc)(...fArgs);
    }) as typeof doc.setFillColor;

    doc.save = ((filename?: string) => {
      spyLog.save.push([filename]);
      return doc;
    }) as typeof doc.save;

    return doc;
  }

  (InstrumentedJsPDF as unknown as { API: unknown }).API = RealJsPDF.API;

  return {
    ...actual,
    jsPDF: InstrumentedJsPDF,
  };
});

describe('Sprint 3B (v2.8.5) — Moduli i 5-të "Mobilje TV"', () => {
  beforeEach(() => {
    resetSpyLog();
    localStorage.removeItem(TV_FURNITURE_STORAGE_KEY);
    localStorage.removeItem(TV_FURNITURE_CUSTOM_PRESETS_KEY);
  });

  it('1. Validon përshtatjen anësore të ekranit TV 75" dhe ofron 1-click Fix për murin 160 cm', () => {
    const narrowWith75: TvFurnitureConfig = createDefaultTvFurnitureConfig({
      widthCm: 160,
      acousticZoneWidthCm: 160,
      tvScreenSizeInch: 75,
      lowboardBays: [
        createTvLowboardBay('Drawers', 80),
        createTvLowboardBay('DropDownDoor', 80),
      ],
    });

    const report = validateTvFurniture(narrowWith75);
    expect(report.valid).toBe(false);
    const widthIssue = report.issues.find((i) => i.id === 'tv-width-fit');
    expect(widthIssue).toBeDefined();
    expect(widthIssue?.message).toContain('188 cm');
    expect(widthIssue?.applyFix).toBeTypeOf('function');

    const fixed = widthIssue!.applyFix!(narrowWith75);
    expect(fixed.widthCm).toBe(TV_SCREEN_DIMENSIONS_CM[75].widthCm + 2 * TV_FURNITURE_PRODUCTION_STANDARDS.tvSideToleranceCm);
    expect(fixed.lowboardBays.reduce((s, b) => s + b.widthCm, 0)).toBe(fixed.widthCm);
    expect(validateTvFurniture(fixed).valid).toBe(true);
  });

  it('2. Kap përplasjet vertikale me Lowboard & Dollapët e Sipërm dhe rregullon me applyFix()', () => {
    const colliding: TvFurnitureConfig = createDefaultTvFurnitureConfig({
      widthCm: 260,
      heightCm: 205,
      depthCm: 40,
      lowboardHeightCm: 50,
      tvMountCenterYCm: 80, // 75" -> bottom 32 < lowboard 50!
      tvScreenSizeInch: 75,
      hasUpperCabinets: true,
      upperCabinetDepthCm: 45, // > lowboard depthCm 40 -> warning
      upperCabinetHeightCm: 75, // upperBottom = 130
    });

    const report = validateTvFurniture(colliding);
    expect(report.valid).toBe(false);
    const lowboardIssue = report.issues.find((i) => i.id === 'tv-lowboard-collision');
    const upperIssue = report.issues.find((i) => i.id === 'tv-upper-collision');
    const overhangWarn = report.issues.find((i) => i.id === 'tv-upper-overhang');
    const ergoWarn = report.issues.find((i) => i.id === 'tv-ergonomic-center');

    expect(lowboardIssue).toBeDefined();
    expect(upperIssue).toBeDefined();
    expect(overhangWarn?.severity).toBe('warning');
    expect(ergoWarn?.severity).toBe('warning');

    // Apliko fix-et në zinxhir
    let fixed = lowboardIssue!.applyFix!(colliding);
    const afterLowFix = validateTvFurniture(fixed);
    const upperAfterLow = afterLowFix.issues.find((i) => i.id === 'tv-upper-collision');
    if (upperAfterLow?.applyFix) {
      fixed = upperAfterLow.applyFix(fixed);
    }
    const overhangAfter = validateTvFurniture(fixed).issues.find((i) => i.id === 'tv-upper-overhang');
    if (overhangAfter?.applyFix) {
      fixed = overhangAfter.applyFix(fixed);
    }

    const finalReport = validateTvFurniture(fixed);
    expect(finalReport.valid).toBe(true);
    expect(fixed.upperCabinetDepthCm).toBeLessThanOrEqual(fixed.depthCm);
    const bounds = computeTvScreenBounds(fixed);
    expect(bounds.tvBottomCm - bounds.lowboardTopCm).toBeGreaterThanOrEqual(
      TV_FURNITURE_PRODUCTION_STANDARDS.tvMinBottomGapCm
    );
  });

  it('3. Gjeneron BOM me listela akustike 12mm+25×22mm, HDF 4mm, VESA, LED, Kanto 2mm/0.4mm dhe përjashton xhamin nga m² pllakë', () => {
    const compositePreset = TV_FURNITURE_PRESETS.find((p) => p.id === 'tv_composite_300')!;
    const bom = generateTvFurnitureBom(compositePreset.config);

    expect(bom.lowboardBaysCount).toBe(4);
    expect(bom.upperBaysCount).toBe(3);
    expect(bom.slatCount).toBeGreaterThanOrEqual(50);
    expect(bom.ledMeters).toBeGreaterThan(0);
    expect(bom.totalBoardAreaM2).toBeGreaterThan(0);
    expect(bom.totalEdgeBanding2mmM).toBeGreaterThan(0);
    expect(bom.totalEdgeBanding04mmM).toBeGreaterThan(0);

    // HDF 4mm present, glass excluded from CuttablePanelPart
    expect(bom.cuttingList.some((c) => c.thicknessMm === 4 && c.partName.includes('HDF'))).toBe(true);
    expect(bom.cuttingList.some((c) => c.role === 'glass')).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('VESA'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Piston Gaz Flip-Down'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Shirit LED'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Prizë Kalim Kabllosh'))).toBe(true);

    const cuttable = tvFurnitureCuttingPiecesToCuttableParts(bom.cuttingList);
    expect(cuttable.some((p) => p.partName.toLowerCase().includes('xham'))).toBe(false);
    expect(cuttable.some((p) => p.grainLocked)).toBe(true);

    const csv = exportTvFurnitureBomToCsv(bom);
    expect(csv).toContain('MOBILJE TV MURALE');
    expect(csv).toContain('Kanto 2mm,Kanto 0.4mm');
  });

  it('4. Lidhet me 2D Sheet Nesting, gjeneron Etiketa QR vektoriale (pa <canvas>) dhe BOM PDF vektoriale me jsPDF', async () => {
    const bom = generateTvFurnitureBom(INITIAL_TV_FURNITURE_CONFIG);
    const parts = tvFurnitureCuttingPiecesToCuttableParts(bom.cuttingList);
    const hashA = computeCutListRevisionHash(parts);

    const presetEu = FACTORY_SHEET_PRESETS[0];
    const nesting = runSheetNesting(parts, {
      sheetLengthMm: presetEu.lengthMm,
      sheetWidthMm: presetEu.widthMm,
      trimMarginMm: presetEu.trimMarginMm,
      sawKerfMm: presetEu.sawKerfMm,
      respectGrain: true,
    });
    expect(nesting.sheets.length).toBeGreaterThan(0);
    expect(nesting.oversizedParts).toHaveLength(0);

    // Payload QR kompakt (< 180 karaktere)
    const sampleQr = buildPanelQrPayload(parts[0], {
      sheetIndex: 1,
      pieceIndex: 1,
      rotated90: false,
    });
    expect(sampleQr.length).toBeLessThan(180);
    expect(JSON.parse(sampleQr).sh).toBe('F1-P1');

    // Etiketat QR 100% vektoriale (0 addImage, qindra rect)
    const labelsDoc = await buildPanelLabelsPdfDocument(parts, nesting, {
      projectName: 'Mobilje TV Test',
      modelRevisionHash: hashA,
    });
    expect(labelsDoc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    expect(spyLog.addImage).toHaveLength(0);
    expect(spyLog.rect.length).toBeGreaterThan(200);

    // BOM PDF vektorial A4 Landscape
    resetSpyLog();
    const bomDoc = await buildTvFurnitureBomPdfDocument(bom);
    expect(bomDoc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    expect(spyLog.addImage).toHaveLength(0);
    const bomText = spyLog.text.map((t) => String(t[0])).join(' | ');
    expect(bomText).toContain('Mobilje TV Murale');
  });

  it('5. Standardi CAD 2D (TV_FURNITURE_2D_BLUEPRINT, HDF 0.4 cm), 3 pamjet SVG pa clipping & White-Mode PDF', async () => {
    expect(getCadHdfThicknessCm('tv_furniture')).toBe(0.4);
    expect(TV_FURNITURE_2D_BLUEPRINT.moduleKey).toBe('tv_furniture');

    const composite = TV_FURNITURE_PRESETS[1].config;
    const onSelectBay = vi.fn();

    const { container } = render(
      <TvFurnitureSchematicView
        config={composite}
        selectedBayId={composite.lowboardBays[0].id}
        onSelectBay={onSelectBay}
      />
    );

    // 1. Pamja Ballore
    expect(screen.getByTestId('tv-front-view')).toBeTruthy();
    expect(screen.getByTestId('tv-front-acoustic-panel')).toBeTruthy();
    expect(screen.getByTestId('tv-front-screen')).toBeTruthy();
    expect(container.querySelector('#wallBrickHatch')).toBeTruthy();

    // 2. Pamja nga Lart (harqe 90°, listela, dollapë sipër, legjenda)
    fireEvent.click(screen.getByRole('tab', { name: /Pamja nga Lart/ }));
    expect(screen.getByTestId('tv-top-view')).toBeTruthy();
    expect(screen.getByTestId('cad-legend-strip')).toBeTruthy();
    expect(screen.getByText(/Hapja e kanatave 90°/)).toBeTruthy();

    // 3. Pamja Anësore (Prerje) + selector chips + pa y < 0
    fireEvent.click(screen.getByRole('tab', { name: /Pamja Anësore/ }));
    expect(screen.getByTestId('tv-side-view')).toBeTruthy();
    expect(screen.getByTestId('tv-side-selector')).toBeTruthy();
    expect(screen.getByTestId('side-acoustic-section')).toBeTruthy();
    expect(screen.getByTestId('side-tv-screen-section')).toBeTruthy();
    expect(screen.getByTestId('side-upper-cabinet-section')).toBeTruthy();

    const svg = container.querySelector('svg')!;
    const rects = Array.from(svg.querySelectorAll('rect'));
    for (const r of rects) {
      const yAttr = r.getAttribute('y');
      if (yAttr !== null && !r.closest('[transform]')) {
        expect(Number(yAttr)).toBeGreaterThanOrEqual(0);
      }
    }

    fireEvent.click(screen.getByRole('button', { name: /Zgjidh modulin #2 · 75×45/ }));
    expect(onSelectBay).toHaveBeenCalledWith(composite.lowboardBays[1].id);

    // Eksporto PDF 2D vektoriale White-Mode
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Eksporto PDF 2D/ }));
    });
    await waitFor(() => {
      expect(spyLog.save).toHaveLength(1);
    });
    expect(spyLog.addImage).toHaveLength(0);
    expect(spyLog.setFillColor).toContainEqual([255, 255, 255]);
    expect(String(spyLog.save[0][0])).toMatch(/^3DPanel_MobiljeTV_2D_side_\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  it('6. Ura maxBridge.ts mbështet tvFurniture në HELLO dhe BUILD_TV_FURNITURE (validim + siguri)', () => {
    const dispatcher = createLocalDispatcher(INITIAL_TV_FURNITURE_CONFIG.projectId!);

    const helloRes = dispatcher({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-tv-hello',
      action: 'HELLO',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: {},
    });
    expect(helloRes.state).toBe('DONE');
    const supported = (helloRes.result as { supportedVerticals?: string[] })?.supportedVerticals ?? [];
    expect(supported).toContain('tvFurniture');

    const payload = buildTvFurniturePayload(INITIAL_TV_FURNITURE_CONFIG, true);
    expect(payload.schema).toBe('3dpanel.tvFurniture.v1');
    expect(payload.objects.some((o) => o.name === 'TV_Ekran_65in')).toBe(true);
    expect(payload.objects.some((o) => o.name === 'TV_LB_ShpinaHDF')).toBe(true);

    const buildRes = dispatcher({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-tv-build',
      action: 'BUILD_TV_FURNITURE',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: payload as unknown as Record<string, unknown>,
    });
    expect(buildRes.state).toBe('DONE');
    expect((buildRes.result as { partCount?: number })?.partCount).toBe(payload.bomTotalPieceCount);

    // Mismatch projectId -> PROJECT_NOT_OWNED
    const denied = dispatcher({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-tv-denied',
      action: 'BUILD_TV_FURNITURE',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: {
        ...payload,
        projectId: 'wrong_project',
      } as unknown as Record<string, unknown>,
    });
    expect(denied.state).toBe('REJECTED');
    expect(denied.error?.code).toBe('PROJECT_NOT_OWNED');

    // Invalid TV config (75" on 160cm) -> buildTvFurniturePayload throws AND dispatcher rejects OUT_OF_RANGE
    const badCfg = createDefaultTvFurnitureConfig({
      projectId: INITIAL_TV_FURNITURE_CONFIG.projectId,
      widthCm: 160,
      tvScreenSizeInch: 75,
    });
    expect(() => buildTvFurniturePayload(badCfg, false)).toThrow(/188 cm/);
    const badRes = dispatcher({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-tv-bad',
      action: 'BUILD_TV_FURNITURE',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: {
        ...payload,
        config: badCfg,
      } as unknown as Record<string, unknown>,
    });
    expect(badRes.state).toBe('FAILED');
    expect(badRes.error?.code).toBe('OUT_OF_RANGE');
  });

  it('7. tvFurnitureStorage.ts ruan JSON round-trip, refuzon > 1MB / NaN, dhe menaxhon Custom Presets', () => {
    const json = serializeTvFurnitureProject(INITIAL_TV_FURNITURE_CONFIG);
    const parsed = parseTvFurnitureProject(json);
    expect(parsed?.kind).toBe('tvFurniture');
    expect(parsed?.widthCm).toBe(240);

    // Refuzon > 1MB dhe dimensione jo-finite
    const oversized = 'x'.repeat(1024 * 1024 + 50);
    expect(parseTvFurnitureProject(oversized)).toBeNull();
    expect(
      parseTvFurnitureProject(
        JSON.stringify({ ...INITIAL_TV_FURNITURE_CONFIG, widthCm: null })
      )
    ).toBeNull();

    // Custom Presets CRUD
    const saved = saveCustomTvFurniturePreset('Salloni im 260cm', {
      ...INITIAL_TV_FURNITURE_CONFIG,
      widthCm: 260,
    });
    expect(loadCustomTvFurniturePresets()).toHaveLength(1);
    expect(loadCustomTvFurniturePresets()[0].label).toBe('Salloni im 260cm');

    const afterDelete = deleteCustomTvFurniturePreset(saved.id);
    expect(afterDelete).toHaveLength(0);
    expect(loadCustomTvFurniturePresets()).toHaveLength(0);
  });

  it('8. ModuleLauncherHome shfaq 5 modulet duke përfshirë "Mobilje TV" dhe ruan butonat ekzistues', () => {
    const onSelect = vi.fn();
    render(<ModuleLauncherHome onSelectModule={onSelect} />);

    expect(screen.getByRole('button', { name: /Kuzhina/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Dollap/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Garderobë Korridori/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Dyer me Xhep/ })).toBeTruthy();

    const tvBtn = screen.getByRole('button', { name: /Hap Mobilje TV/ });
    expect(tvBtn).toBeTruthy();
    fireEvent.click(tvBtn);
    expect(onSelect).toHaveBeenCalledWith('tvFurniture');
  });

  it('9. App.tsx lëshon hapësirën Mobilje TV, ndryshon ekranin 75", hap BOM -> Nesting & Etiketa QR, dhe bën Undo', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Hap Mobilje TV/ }));
    await screen.findByText('Mobilje TV');
    expect(screen.getByText('240 cm')).toBeTruthy();

    // Ndrysho madhësinë e ekranit TV në 75"
    const tvSelect = screen.getByLabelText('Madhësia e ekranit TV') as HTMLSelectElement;
    fireEvent.change(tvSelect, { target: { value: '75' } });
    expect(tvSelect.value).toBe('75');

    // Undo rikthen 65"
    fireEvent.click(screen.getByRole('button', { name: /Anulo \(Ctrl\+Z\)/ }));
    expect((screen.getByLabelText('Madhësia e ekranit TV') as HTMLSelectElement).value).toBe('65');

    // Hap BOM Modal dhe kontrollo tab-in Plani i Prerjes (Nesting) & Printo Etiketat (QR)
    fireEvent.click(screen.getByRole('button', { name: /Eksporto BOM/ }));
    expect(screen.getByText(/Lista e Prerjes & BOM — Mobilje TV Murale/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Plani i Prerjes \(Nesting\)/ }));
    expect(screen.getByTestId('nesting-viewer')).toBeTruthy();
    expect(screen.getByText('Formati i Fletës:')).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: 'Printo Etiketat (QR)' })[0]);
    });
    await waitFor(() => {
      expect(spyLog.save.length).toBeGreaterThanOrEqual(1);
    });
    expect(String(spyLog.save[0][0])).toMatch(/^3DPanel_Etiketa_QR_\d{4}-\d{2}-\d{2}\.pdf$/);

    fireEvent.click(screen.getByRole('button', { name: 'Mbyll dritaren e BOM' }));

    // Kalo te Skena 3D dhe testo Edged Faces + Ambient slider
    fireEvent.click(screen.getByRole('tab', { name: /Skena 3D/ }));
    const edgedBtn = screen.getByRole('button', { name: /Edged Faces/ });
    expect(edgedBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(edgedBtn);
    expect(edgedBtn.getAttribute('aria-pressed')).toBe('true');

    const ambientSlider = screen.getByLabelText('Intensiteti i dritës së ambientit') as HTMLInputElement;
    fireEvent.change(ambientSlider, { target: { value: '1.5' } });
    expect(ambientSlider.value).toBe('1.5');
  });

  it('10. Aplikimi i Three.js Edged Faces funksionon pastër mbi grupet e Mobiljes TV', () => {
    const tvGroup = new THREE.Group();
    const lowboardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(240, 39, 45),
      new THREE.MeshStandardMaterial()
    );
    const slatMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 180, 2.2),
      new THREE.MeshStandardMaterial()
    );
    tvGroup.add(lowboardMesh, slatMesh);

    const attached = applyEdgedFacesToGroup(tvGroup, true);
    expect(attached).toBe(2);

    let overlayCount = 0;
    tvGroup.traverse((o) => {
      if (o instanceof THREE.LineSegments && o.userData?.[EDGED_FACE_OVERLAY_FLAG]) {
        overlayCount += 1;
      }
    });
    expect(overlayCount).toBe(2);

    removeEdgedFacesFromGroup(tvGroup);
    overlayCount = 0;
    tvGroup.traverse((o) => {
      if (o instanceof THREE.LineSegments && o.userData?.[EDGED_FACE_OVERLAY_FLAG]) {
        overlayCount += 1;
      }
    });
    expect(overlayCount).toBe(0);
  });

  it('11. Ndarja e zonave në TvFurnitureWorkspace: shto/dupliko/fshi ndarje dhe aktivizo Dollapët e Sipërm në Inspektor', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Hap Mobilje TV/ }));
    await screen.findByText('Mobilje TV');

    // Aktivizo Dollapët e Sipërm nga Inspektori
    const upperToggle = screen.getByLabelText(/Aktivo Dollapët e Sipërm/);
    fireEvent.click(upperToggle);
    expect(screen.getByRole('button', { name: /Dollapët Sipër/ })).toBeTruthy();

    // Shto një Raft të Hapur Pajisjesh në Lowboard -> rrit numrin e ndarjeve në 4
    fireEvent.click(screen.getByRole('button', { name: /Raft i Hapur Pajisjesh/ }));
    expect(screen.getByRole('button', { name: /Lowboard \(4\)/ })).toBeTruthy();

    // Undo kthen Lowboard-in në 3 ndarje
    fireEvent.click(screen.getByRole('button', { name: /Anulo \(Ctrl\+Z\)/ }));
    expect(screen.getByRole('button', { name: /Lowboard \(3\)/ })).toBeTruthy();
  });

  it('12. Ruajtja, ngarkimi dhe fshirja e Custom Presets në TvFurnitureHeader + 1-click Fix në Status Bar', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Hap Mobilje TV/ }));
    await screen.findByText('Mobilje TV');

    // Zgjerojmë TV në 75" dhe ngushtojmë murin në 160 cm -> shfaqet error bar me Fix
    fireEvent.change(screen.getByLabelText('Madhësia e ekranit TV'), { target: { value: '75' } });
    const widthInput = screen.getByLabelText('Gjerësia e mobiljes TV në cm') as HTMLInputElement;
    fireEvent.change(widthInput, { target: { value: '160' } });
    fireEvent.blur(widthInput);

    const fixBtn = await screen.findByRole('button', { name: /Fix:.*188 cm/ });
    fireEvent.click(fixBtn);
    await waitFor(() => {
      expect(screen.getByText('188 cm')).toBeTruthy();
    });

    // Ruaj preset custom
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    const presetInput = screen.getByLabelText('Emri i presetit custom');
    fireEvent.change(presetInput, { target: { value: 'Salloni im 188cm' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ruaj' }));

    expect(loadCustomTvFurniturePresets()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Fshi presetin Salloni im 188cm' }));
    expect(loadCustomTvFurniturePresets()).toHaveLength(0);
  });
});

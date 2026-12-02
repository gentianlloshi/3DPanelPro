/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import App from '../src/App';
import {
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeConfig,
  convertModulePresetKind,
  createWardrobeModule,
  fitZonesToInternalHeight,
  getBayZonesTotalHeightCm,
  getDrawerRunnerLengthCm,
  getHingeCountForDoorHeightCm,
  getHingedDoorWidthMm,
  getSlidingRequiredDepthCm,
  getWardrobeInternalHeightCm,
} from '../src/types/wardrobe';
import { validateWardrobe } from '../src/services/wardrobeValidation';
import { generateWardrobeBom, exportWardrobeBomToCsv } from '../src/services/wardrobeBom';
import {
  loadCustomWardrobePresets,
  parseWardrobeProject,
  serializeWardrobeProject,
  WARDROBE_CUSTOM_PRESETS_KEY,
  WARDROBE_STORAGE_KEY,
} from '../src/services/wardrobeStorage';
import { buildWardrobePayload } from '../src/services/wardrobePayload';
import { WARDROBE_PRESETS } from '../src/config/wardrobePresets';
import { createLocalDispatcher, BRIDGE_SCHEMA_REQ, EXPECTED_ORIGIN } from '../src/services/maxBridge';

describe('Wardrobe ("Dollap Dhome Gjumi") specification v1 & v2', () => {
  beforeEach(() => {
    localStorage.removeItem(WARDROBE_STORAGE_KEY);
    localStorage.removeItem(WARDROBE_CUSTOM_PRESETS_KEY);
  });

  it('Criterion 1: 120×60×200cm 2-door hinged wardrobe produces 4 hinges/door and N-15 cutting precision', () => {
    const mod = createWardrobeModule('HangLong', {
      widthCm: 120,
      depthCm: 60,
      heightCm: 200,
      plinthCm: 6,
      topBoxCm: 0,
      doorSystem: 'Hinged',
      doorCount: 2,
      verticalDividers: 1,
    });
    const config: WardrobeConfig = {
      kind: 'wardrobe',
      wallLengthCm: 120,
      roomHeightCm: 260,
      layoutShape: 'Straight',
      globalDoorSystem: 'Hinged',
      globalDoorStyle: 'Flat',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [mod],
      modulesB: [],
      modulesC: [],
    };

    const report = validateWardrobe(config);
    expect(report.valid).toBe(true);
    expect(report.warnings.some((w) => w.includes('anti-përmbysje'))).toBe(true);

    // Hc = 200 - 6 = 194 cm (in 150..200 range -> 4 hinges per door)
    expect(getHingeCountForDoorHeightCm(194)).toBe(4);

    const bom = generateWardrobeBom(config);
    const hinges = bom.hardwareList.find((h) => h.name.includes('Mentesha'));
    expect(hinges?.quantity).toBe(8); // 2 doors * 4 hinges

    const side = bom.cuttingList.find((c) => c.partName === 'Anë e karkasës')!;
    expect(side.lengthMm).toBe(1940);
    expect(side.widthMm).toBe(600);
    expect(side.quantity).toBe(2);

    const door = bom.cuttingList.find((c) => c.partName.includes('Kanatë me menteshë'))!;
    expect(door.lengthMm).toBe(1937); // Hc - 3mm
    expect(door.widthMm).toBe(598);  // N-15: (1200 - 2 - 2) / 2 = 598mm

    const antiTip = bom.hardwareList.find((h) => h.name.includes('Anti-Përmbysje'));
    expect(antiTip?.quantity).toBe(2);
  });

  it('Criterion 3 & §8: blocks sliding doors when depth < 45 cm and validates shelf > 80 cm span', () => {
    const slidingShallow = createWardrobeModule('Shelves', {
      widthCm: 100,
      depthCm: 40,
      doorSystem: 'Sliding',
      doorCount: 2,
      verticalDividers: 0,
    });
    const config: WardrobeConfig = {
      kind: 'wardrobe',
      wallLengthCm: 100,
      roomHeightCm: 265,
      layoutShape: 'Straight',
      globalDoorSystem: 'Sliding',
      globalDoorStyle: 'Flat',
      globalHandle: 'None',
      globalMaterial: 'OakWood',
      modulesA: [slidingShallow],
      modulesB: [],
      modulesC: [],
    };

    const report = validateWardrobe(config);
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes('Dyert rrëshqitëse kërkojnë thellësi së paku 45 cm.'))).toBe(true);
    expect(report.errors.some((e) => e.includes('Shtoni ndarës vertikal: rafti kalon 80 cm.'))).toBe(true);
  });

  it('Criterion 4 & 6: JSON round-trip preserves interior zones/bays and CSV exports Kanto 2mm, Kanto 0.4mm & L1/L2/W1/W2', () => {
    const mod = createWardrobeModule('Mixed', {
      widthCm: 100,
      verticalDividers: 1,
      heightCm: 240,
      plinthCm: 6,
      topBoxCm: 0,
    });
    const config: WardrobeConfig = {
      kind: 'wardrobe',
      wallLengthCm: 100,
      roomHeightCm: 265,
      layoutShape: 'Straight',
      globalDoorSystem: 'Hinged',
      globalDoorStyle: 'Flat',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [mod],
      modulesB: [],
      modulesC: [],
    };

    const json = serializeWardrobeProject(config);
    const parsed = parseWardrobeProject(json);
    expect(parsed.kind).toBe('wardrobe');
    expect(parsed.modulesA[0].interior).toHaveLength(mod.interior.length);

    const bom = generateWardrobeBom(parsed);
    const csv = exportWardrobeBomToCsv(bom);
    expect(csv).toContain('Kanto 2mm,Kanto 0.4mm');
    expect(csv).toContain('L1,L2,W1,W2');
    expect(csv).toContain('Ndarës vertikal (Bay Divider)');
    expect(csv).toContain('1L fronti');
    expect(bom.totalEdgeBanding04mmM).toBeGreaterThan(0);
    expect(bom.partSpecs.length).toBeGreaterThan(0);
  });

  it('Criterion 7 & N-12: 3ds Max BUILD_WARDROBE payload matches BOM piece count & enforces PROJECT_NOT_OWNED', () => {
    const mod = createWardrobeModule('Drawers', { widthCm: 60, doorStyle: 'Mirror' });
    const config: WardrobeConfig = {
      kind: 'wardrobe',
      wallLengthCm: 120,
      roomHeightCm: 265,
      layoutShape: 'Straight',
      globalDoorSystem: 'Hinged',
      globalDoorStyle: 'Mirror',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [mod],
      modulesB: [],
      modulesC: [],
    };
    const payload = buildWardrobePayload(config, true);
    expect(payload.kind).toBe('wardrobe');
    expect(payload.partSpecs.length).toBeGreaterThan(0);
    expect(payload.fixtures.length).toBeGreaterThan(0);
    expect(payload.objects.some((o) => o.name.startsWith('WRD_A_1_'))).toBe(true);
    expect(payload.objects.some((o) => o.isReflectiveMirror === true)).toBe(true);

    const dispatcher = createLocalDispatcher(payload.projectId);
    const res = dispatcher({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-wrd-1',
      action: 'BUILD_WARDROBE',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload,
    });
    expect(res.state).toBe('DONE');
    expect(res.result?.partCount).toBe(payload.bomTotalPieceCount);

    // Wrong projectId rejected with PROJECT_NOT_OWNED
    const badRes = dispatcher({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-wrd-2',
      action: 'BUILD_WARDROBE',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: { ...payload, projectId: 'foreign-project-id' },
    });
    expect(badRes.state).toBe('REJECTED');
    expect(badRes.error?.code).toBe('PROJECT_NOT_OWNED');
  });

  it('keeps open-door handles on the hinge transform and wardrobe parts within module height', () => {
    const left = createWardrobeModule('HangLong', {
      id: 'left-hanging',
      widthCm: 80,
      heightCm: 240,
      plinthCm: 6,
      topBoxCm: 0,
      doorCount: 2,
      doorStyle: 'Arched',
      handle: 'LinearBar',
    });
    const center = createWardrobeModule('Shelves', {
      id: 'center-shelves',
      widthCm: 80,
      heightCm: 240,
      plinthCm: 6,
      topBoxCm: 0,
      doorStyle: 'Shaker',
    });
    const right = createWardrobeModule('VanityTable', {
      id: 'right-vanity',
      widthCm: 80,
      heightCm: 240,
      plinthCm: 6,
      topBoxCm: 0,
    });
    const payload = buildWardrobePayload({
      kind: 'wardrobe',
      wallLengthCm: 240,
      roomHeightCm: 265,
      layoutShape: 'Straight',
      globalDoorSystem: 'Hinged',
      globalDoorStyle: 'Flat',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [left, center, right],
      modulesB: [],
      modulesC: [],
    }, true, { doorsOpen: true });

    const firstDoor = payload.objects.find((obj) => obj.moduleId === left.id && obj.name.includes('Kanata_1') && obj.layer === 'dyer');
    const firstHandle = payload.objects.find((obj) => obj.moduleId === left.id && obj.name.includes('Doreze_1'));
    expect(firstDoor?.hingePivotCm).toEqual(firstHandle?.hingePivotCm);
    expect(firstHandle?.openState?.isOpen).toBe(true);
    expect(firstHandle?.openState?.openAngleDeg).toBe(firstDoor?.openState?.openAngleDeg);
    const doorPanel = payload.objects.find((obj) => obj.moduleId === left.id && obj.name.includes('PanelArchedBaze'));
    const archFrame = payload.objects.find((obj) => obj.moduleId === left.id && obj.name.includes('KornizeArched'));
    expect(archFrame?.boundsCm.d).toBe(0.5);
    expect(archFrame?.archedGeometry?.coordinateSpace).toBe('max_world');
    expect(archFrame?.archedGeometry?.archPointsCm[0].y).toBeCloseTo(doorPanel?.boundsCm.y ?? 0, 3);
    expect((archFrame?.boundsCm.y ?? 0) + (archFrame?.boundsCm.d ?? 0)).toBeCloseTo(doorPanel?.boundsCm.y ?? 0, 3);
    expect((firstHandle?.boundsCm.y ?? 0) + (firstHandle?.boundsCm.d ?? 0)).toBeCloseTo(doorPanel?.boundsCm.y ?? 0, 3);

    expect(new Set(payload.objects.map((obj) => obj.moduleId))).toEqual(new Set([left.id, center.id, right.id]));
    const vanityPrefix = `WRD_A_3`;
    const mirror = payload.objects.find((obj) => obj.name === `${vanityPrefix}_PasqyreLED`);
    const mirrorRing = payload.objects.find((obj) => obj.name === `${vanityPrefix}_PasqyreLED_Ring`);
    const stoolSeat = payload.objects.find((obj) => obj.name === `${vanityPrefix}_Stol_Sedilje`);
    const stoolLegs = payload.objects.filter((obj) => obj.name.startsWith(`${vanityPrefix}_Stol_Kembe_`));
    expect(mirror).toMatchObject({ primitive: 'cylinder', axis: 'Y', isReflectiveMirror: true });
    expect(mirrorRing).toMatchObject({ primitive: 'torus', axis: 'Y' });
    expect(stoolSeat).toMatchObject({ primitive: 'cylinder', axis: 'Z', radiusCm: 18 });
    expect(stoolLegs).toHaveLength(4);
    expect(stoolLegs.every((leg) => leg.primitive === 'cylinder' && leg.axis === 'Z')).toBe(true);
    for (const obj of payload.objects) {
      const bounds = obj.openState?.openBoundsCm ?? obj.boundsCm;
      expect(bounds.z, `${obj.name} starts below the module`).toBeGreaterThanOrEqual(0);
      expect(bounds.z + bounds.h, `${obj.name} exceeds its module height`).toBeLessThanOrEqual(240);
    }
  });

  it('Criterion 2 & 5: NumberField rejects out-of-range widths, updates live, and Undo restores interior edits', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Dollap/ }));

    const widthInput = (await screen.findByLabelText('Gjerësia e dollapit në cm')) as HTMLInputElement;
    expect(widthInput.value).toBe('80');

    // Out-of-range value (e.g. 20 cm < 45 min) shows inline alert and does NOT enter model
    fireEvent.focus(widthInput);
    fireEvent.change(widthInput, { target: { value: '20' } });
    expect(
      screen.getByText(/Vlera duhet të jetë ndërmjet 45 dhe 120/, { selector: '[role="alert"]' })
    ).toBeTruthy();

    // Valid value updates live
    fireEvent.change(widthInput, { target: { value: '70' } });
    fireEvent.blur(widthInput);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(widthInput.value).toBe('70');

    // Add interior zone & Undo
    const initialZones = screen.getAllByLabelText(/Tipi i zonës #/).length;
    fireEvent.click(screen.getByRole('button', { name: 'Shto Zonë' }));
    expect(screen.getAllByLabelText(/Tipi i zonës #/).length).toBe(initialZones + 1);

    fireEvent.click(screen.getByRole('button', { name: 'Anulo (Ctrl+Z)' }));
    expect(screen.getAllByLabelText(/Tipi i zonës #/).length).toBe(initialZones);

    // Check internal height helper
    expect(
      getWardrobeInternalHeightCm(
        WARDROBE_PRODUCTION_STANDARDS.defaultHeightCm,
        WARDROBE_PRODUCTION_STANDARDS.defaultPlinthCm,
        0
      )
    ).toBe(230.4);
  });

  it('UI supports presets, BOM modal with Kanto 2mm & 0.4mm, and Assembly Instructions view', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Dollap/ }));
    await screen.findByLabelText('Gjerësia e dollapit në cm');
    expect(screen.getByRole('button', { name: /Pamja 2D PDF/ })).toBeTruthy();

    // Open Presets dropdown and choose Sliding preset
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    fireEvent.click(screen.getByText('Garderobë me dyer rrëshqitëse'));

    // Open BOM modal and verify Kanto 2mm, Kanto 0.4mm and Assembly Instructions tab
    fireEvent.click(screen.getByRole('button', { name: /Eksporto BOM/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('columnheader', { name: 'Kanto 2mm' })).toBeTruthy();
    expect(within(dialog).getByRole('columnheader', { name: 'Kanto 0.4mm' })).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: /Assembly Instructions/ }));
    expect(within(dialog).getByRole('img', { name: /Pamja 3D e montimit/ })).toBeTruthy();
  });

  it('renders all door styles and handle types when switching away from Flat and LinearBar', async () => {
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Dollap/ }));
    await screen.findByLabelText('Gjerësia e dollapit në cm');

    // Turn off X-Ray to inspect doors in 2D Front View
    const xrayBtn = screen.getByRole('button', { name: /Brendësia \(X-Ray\)/ });
    fireEvent.click(xrayBtn);

    const doorStyleSelect = screen.getByLabelText('Stili global i kanatave') as HTMLSelectElement;
    const handleSelect = screen.getByLabelText('Dorezat globale') as HTMLSelectElement;

    // Switch to Shaker + Knob
    fireEvent.change(doorStyleSelect, { target: { value: 'Shaker' } });
    fireEvent.change(handleSelect, { target: { value: 'Knob' } });
    expect(doorStyleSelect.value).toBe('Shaker');
    expect(handleSelect.value).toBe('Knob');
    expect(container.querySelectorAll('svg circle').length).toBeGreaterThan(0);

    // Switch to Arched + RingPull
    fireEvent.change(doorStyleSelect, { target: { value: 'Arched' } });
    fireEvent.change(handleSelect, { target: { value: 'RingPull' } });
    expect(doorStyleSelect.value).toBe('Arched');
    expect(handleSelect.value).toBe('RingPull');
    expect(container.querySelectorAll('svg path').length).toBeGreaterThan(0);
  });

  it('provides one-click Fix for ergonomic rod height > 190 cm and persists custom Wardrobe presets', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Dollap/ }));

    expect(await screen.findByText(/kalon lartësinë ergonomike 190 cm/i)).toBeTruthy();

    const fixBtn = screen.getByRole('button', { name: /Fix:.*190 cm/i });
    fireEvent.click(fixBtn);
    expect(screen.queryByText(/kalon lartësinë ergonomike 190 cm/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    const input = screen.getByLabelText('Emri i presetit custom të dollapit');
    fireEvent.change(input, { target: { value: 'Dollapi im Ergonomik' } });
    fireEvent.submit(input.closest('form')!);

    expect(loadCustomWardrobePresets()).toHaveLength(1);
    expect(loadCustomWardrobePresets()[0].title).toBe('Dollapi im Ergonomik');
    expect(screen.getByText('Dollapi im Ergonomik').closest('button')?.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByText('Familje me rafte').closest('button')!);
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    fireEvent.click(screen.getByText('Dollapi im Ergonomik').closest('button')!);
    expect(screen.queryByText(/kalon lartësinë ergonomike 190 cm/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Fshi presetin Dollapi im Ergonomik' }));
    expect(loadCustomWardrobePresets()).toHaveLength(0);
  });

  it('Wardrobe v2 formulas: N-02 bays, N-03 2-tier topRows, N-08 dynamic sliding depth, N-09 18mm divider math, N-10 external drawers, N-15 door width, N-14 painted_mdf m²', () => {
    expect(getHingedDoorWidthMm(900, 2)).toBe(448); // (900 - 2 - 2)/2
    expect(getSlidingRequiredDepthCm(2, true)).toBe(59); // 50 + 2*4.5
    expect(getSlidingRequiredDepthCm(3, true)).toBe(64); // 50 + 3*4.5
    expect(getDrawerRunnerLengthCm(60)).toBe(55);
    expect(getDrawerRunnerLengthCm(50)).toBe(45);

    const internalH = getWardrobeInternalHeightCm(270, 6, 65);
    const bay1Zones = fitZonesToInternalHeight(
      [
        { id: 'b1z1', kind: 'Drawers', heightCm: 60, drawerCount: 3, frontType: 'external' },
        { id: 'b1z2', kind: 'HangShort', heightCm: 120 },
      ],
      internalH
    );
    expect(getBayZonesTotalHeightCm(bay1Zones)).toBeCloseTo(internalH, 1);

    const mod = createWardrobeModule('Mixed', {
      widthCm: 110,
      heightCm: 270,
      depthCm: 60,
      topRows: [
        { id: 'tr1', heightCm: 35, doorCount: 2 },
        { id: 'tr2', heightCm: 30, doorCount: 3 },
      ],
      topBoxCm: 65,
      doorStyle: 'Arched',
      finishType: 'painted_mdf',
      bays: [
        { id: 'bay1', widthCm: 60, zones: bay1Zones },
        {
          id: 'bay2',
          widthCm: 50,
          zones: fitZonesToInternalHeight([{ id: 'b2z1', kind: 'Shelves', heightCm: 180, shelfCount: 5 }], internalH),
        },
      ],
      hasLedStrip: true,
      ledZones: ['inside_hanging', 'shelf_edge', 'vertical_profile'],
    });

    const cfg: WardrobeConfig = {
      kind: 'wardrobe',
      wallLengthCm: 110,
      roomHeightCm: 275,
      layoutShape: 'Straight',
      globalDoorSystem: 'Hinged',
      globalDoorStyle: 'Arched',
      globalHandle: 'LongVerticalBar',
      globalMaterial: 'GlossWhite',
      modulesA: [mod],
      modulesB: [],
      modulesC: [],
    };

    const report = validateWardrobe(cfg);
    expect(report.valid).toBe(true);

    const bom = generateWardrobeBom(cfg);
    expect(bom.paintedMdfAreaM2).toBeGreaterThan(0);
    expect(bom.ledMeters).toBeGreaterThan(0);
    expect(bom.cuttingList.some((c) => c.shape === 'arched')).toBe(true);
    expect(bom.cuttingList.some((c) => c.partName.includes('TopBox Rreshti #2'))).toBe(true);
    expect(bom.cuttingList.some((c) => c.partName.includes('i jashtëm'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Bandë LED 3000K'))).toBe(true);
  });

  it('All 10 Reference Scenarios (WS01-WS10) validate cleanly and produce complete BOMs & Bridge payloads', () => {
    const refPresets = WARDROBE_PRESETS.filter((p) => p.category === 'reference');
    expect(refPresets).toHaveLength(10);

    for (const preset of refPresets) {
      const cfg = preset.buildConfig();
      const report = validateWardrobe(cfg);
      expect(report.valid, `${preset.id} failed validation: ${report.errors.join(' | ')}`).toBe(true);

      const bom = generateWardrobeBom(cfg);
      expect(bom.cuttingList.length).toBeGreaterThan(0);
      expect(bom.partSpecs.length).toBeGreaterThan(0);

      const payload = buildWardrobePayload(cfg, true);
      expect(payload.objects.length).toBeGreaterThan(0);
      expect(payload.bomTotalPieceCount).toBeGreaterThan(0);
    }
  });

  it('convertModulePresetKind cleanly resets dividers, bays, and composite specs when changing module category', () => {
    const twoBayShelves = createWardrobeModule('Shelves', {
      widthCm: 120,
      verticalDividers: 1,
      doorStyle: 'Arched',
      handle: 'Butterfly',
      material: 'GlossWhite',
    });
    expect(twoBayShelves.verticalDividers).toBe(1);
    expect(twoBayShelves.bays?.length).toBe(2);

    const tvTower = convertModulePresetKind(twoBayShelves, 'TvTower');
    expect(tvTower.presetKind).toBe('TvTower');
    expect(tvTower.verticalDividers).toBe(0);
    expect(tvTower.bays?.length).toBe(1);
    expect(tvTower.bays?.[0].zones.some((z) => z.kind === 'Drawers' && z.frontType === 'external')).toBe(true);
    expect(tvTower.doorStyle).toBe('Arched');
    expect(tvTower.handle).toBe('Butterfly');
    expect(tvTower.material).toBe('GlossWhite');

    const bedBridge = convertModulePresetKind(twoBayShelves, 'BedBridge');
    expect(bedBridge.widthCm).toBe(180);
    expect(bedBridge.verticalDividers).toBe(0);
    expect(bedBridge.bays?.length).toBe(1);
    expect(bedBridge.composite?.hasUpholsteredPanel).toBe(true);

    const desk = convertModulePresetKind(twoBayShelves, 'IntegratedDesk');
    expect(desk.verticalDividers).toBe(0);
    expect(desk.bays?.length).toBe(1);
    expect(desk.composite?.bridgeClearanceCm).toBe(75);
  });

  it('exposes Ambient light intensity slider and Edged Faces toggle in Wardrobe Pamja 3D', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Dollap/ }));
    await screen.findByLabelText('Gjerësia e dollapit në cm');

    fireEvent.click(screen.getByRole('button', { name: /Pamja 3D/ }));
    const ambientSlider = screen.getByLabelText('Intensiteti i dritës së ambientit') as HTMLInputElement;
    expect(ambientSlider).toBeTruthy();
    fireEvent.change(ambientSlider, { target: { value: '1.5' } });
    expect(screen.getByText('150%')).toBeTruthy();

    const edgedBtn = screen.getByRole('button', { name: /Edged Faces/ });
    expect(edgedBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(edgedBtn);
    expect(edgedBtn.getAttribute('aria-pressed')).toBe('true');
  });
});

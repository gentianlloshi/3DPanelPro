/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import App from '../src/App';
import * as THREE from 'three';
import {
  HallwayConfig,
  HallwayModulePresetKind,
  createHallwayModule,
  getHallwayHingeCountForDoorHeightCm,
} from '../src/types/hallway';
import type { HandleType } from '../src/types/kitchen';
import { validateHallway } from '../src/services/hallwayValidation';
import { generateHallwayBom, exportHallwayBomToCsv } from '../src/services/hallwayBom';
import {
  HALLWAY_CUSTOM_PRESETS_KEY,
  HALLWAY_STORAGE_KEY,
  loadCustomHallwayPresets,
  parseHallwayProject,
  serializeHallwayProject,
} from '../src/services/hallwayStorage';
import { buildHallwayPayload } from '../src/services/hallwayPayload';
import { BRIDGE_SCHEMA_REQ, EXPECTED_ORIGIN, createLocalDispatcher } from '../src/services/maxBridge';
import {
  addHallwayHangingRod3D,
  collectHallwayPanelAndHandleSpecs,
  computeHallwayBayBounds,
  computeHallwayZoneLayout,
  summarizeHallwayPreviewHandles,
} from '../src/components/hallway/hallwayHandleHelpers';
import { HallwaySchematicView } from '../src/components/hallway/HallwaySchematicView';
import {
  EDGED_FACE_OVERLAY_FLAG,
  applyEdgedFacesToGroup,
  removeEdgedFacesFromGroup,
} from '../src/utils/threeEdgedFaces';

describe('Hallway ("Garderobë Korridori") specification v1', () => {
  beforeEach(() => {
    localStorage.removeItem(HALLWAY_STORAGE_KEY);
    localStorage.removeItem(HALLWAY_CUSTOM_PRESETS_KEY);
  });

  it('validates compact depth, bench height, shelf span, pull-out coat rail warning, and anti-tip brackets', () => {
    const shallowCloset = createHallwayModule('TallCloset', {
      widthCm: 80,
      depthCm: 38,
      heightCm: 230,
      hasHangingRod: true,
      verticalDividers: 0,
    });
    const benchMod = createHallwayModule('BenchWithCoatRack', {
      widthCm: 90,
      depthCm: 38,
      heightCm: 230,
      benchHeightCm: 45,
      verticalDividers: 1,
    });

    const validConfig: HallwayConfig = {
      kind: 'hallway',
      wallLengthCm: 170,
      roomHeightCm: 265,
      layoutShape: 'Straight',
      globalDoorStyle: 'Flat',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [shallowCloset, benchMod],
      modulesB: [],
    };

    const report = validateHallway(validConfig);
    expect(report.valid).toBe(true);
    expect(report.warnings.some((w) => w.includes('pull-out'))).toBe(true);
    expect(report.warnings.some((w) => w.includes('anti-përmbysje'))).toBe(true);

    // Invalid width > 80 without vertical divider, depth < 30, and bench height out of range
    const badBench = createHallwayModule('BenchWithCoatRack', {
      widthCm: 100,
      depthCm: 24,
      benchHeightCm: 55,
      verticalDividers: 0,
    });
    const invalidReport = validateHallway({
      ...validConfig,
      wallLengthCm: 100,
      modulesA: [badBench],
    });
    expect(invalidReport.valid).toBe(false);
    expect(invalidReport.errors.some((e) => e.includes('Thellësia e korridorit'))).toBe(true);
    expect(invalidReport.errors.some((e) => e.includes('Lartësia e stolit'))).toBe(true);
    expect(invalidReport.errors.some((e) => e.includes('Shtoni ndarës vertikal'))).toBe(true);
  });

  it('generates Hallway BOM with hooks, shoe tilt mechanisms, pull-out hanger rails, Kanto 2mm & 0.4mm, and CSV', () => {
    const closet = createHallwayModule('TallCloset', { widthCm: 80, depthCm: 38, heightCm: 230, plinthCm: 8 });
    const bench = createHallwayModule('BenchWithCoatRack', { widthCm: 90, depthCm: 38, heightCm: 230, hookCount: 4 });
    const shoes = createHallwayModule('ShoeCabinet', { widthCm: 80, depthCm: 34, heightCm: 220, shoeShelfCount: 4 });
    const mirror = createHallwayModule('MirrorPanel', { widthCm: 60, depthCm: 38, heightCm: 230 });

    const config: HallwayConfig = {
      kind: 'hallway',
      wallLengthCm: 310,
      roomHeightCm: 265,
      layoutShape: 'Straight',
      globalDoorStyle: 'Flat',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [closet, bench, shoes, mirror],
      modulesB: [],
    };

    const bom = generateHallwayBom(config);
    expect(bom.modulesCount).toBe(4);
    expect(bom.hooksCount).toBe(4);
    expect(bom.mirrorsCount).toBe(1);
    expect(bom.shoeShelvesCount).toBeGreaterThanOrEqual(6);
    expect(bom.totalEdgeBanding2mmM).toBeGreaterThan(0);
    expect(bom.totalEdgeBanding04mmM).toBeGreaterThan(0);

    expect(bom.hardwareList.some((h) => h.name.includes('Pull-Out'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Grep Palltosh'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Tilt-Out'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Jastëk Tapicerie'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Pasqyrë Sigurie'))).toBe(true);

    expect(getHallwayHingeCountForDoorHeightCm(222)).toBe(5);

    const csv = exportHallwayBomToCsv(bom);
    expect(csv).toContain('GARDEROBË KORRIDORI');
    expect(csv).toContain('Kanto 2mm,Kanto 0.4mm');
  });

  it('persists JSON round-trip and dispatches BUILD_HALLWAY matching BOM piece count', () => {
    const closet = createHallwayModule('TallCloset', { widthCm: 80, doorStyle: 'Mirror' });
    const bench = createHallwayModule('BenchWithCoatRack', { widthCm: 90 });
    const config: HallwayConfig = {
      kind: 'hallway',
      wallLengthCm: 200,
      roomHeightCm: 265,
      layoutShape: 'Straight',
      globalDoorStyle: 'Mirror',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [closet, bench],
      modulesB: [],
    };

    const parsed = parseHallwayProject(serializeHallwayProject(config));
    expect(parsed).not.toBeNull();
    expect(parsed!.kind).toBe('hallway');
    expect(parsed!.modulesA).toHaveLength(2);

    const payload = buildHallwayPayload(parsed!, true);
    expect(payload.objects.some((o) => o.name.startsWith('HRW_A_1_'))).toBe(true);
    expect(payload.objects.some((o) => o.isReflectiveMirror === true)).toBe(true);

    const dispatcher = createLocalDispatcher(payload.projectId);
    const res = dispatcher({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-hrw-1',
      action: 'BUILD_HALLWAY',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload,
    });
    expect(res.state).toBe('DONE');
    expect(res.result?.partCount).toBe(payload.bomTotalPieceCount);
  });

  it('UI supports NumberField range validation, Presets, Undo, DoorStyles/Handles, and Hallway BOM Assembly Instructions', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Garderobë Korridori/ }));

    expect(await screen.findByText('Garderobë v1')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Pamja 2D PDF/ })).toBeTruthy();

    // Initial preset is highlighted as active ("Zgjedhur")
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    expect(screen.getByText('Zgjedhur')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));

    const widthInput = screen.getByLabelText('Gjerësia e modulit në cm') as HTMLInputElement;
    fireEvent.focus(widthInput);
    fireEvent.change(widthInput, { target: { value: '20' } });
    expect(
      screen.getByText(/Vlera duhet të jetë ndërmjet 40 dhe 120/, { selector: '[role="alert"]' })
    ).toBeTruthy();

    fireEvent.change(widthInput, { target: { value: '70' } });
    fireEvent.blur(widthInput);
    expect(widthInput.value).toBe('70');

    // Undo restores width back to 80
    fireEvent.click(screen.getByRole('button', { name: 'Anulo (Ctrl+Z)' }));
    expect((screen.getByLabelText('Gjerësia e modulit në cm') as HTMLInputElement).value).toBe('80');

    // Switch Presets and verify newly selected preset gets "Zgjedhur"
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    const lShapeBtn = screen.getByText('Korridor në Formë L (160 × 120 cm)').closest('button')!;
    fireEvent.click(lShapeBtn);
    expect(screen.getByRole('button', { name: 'Krahu B' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    expect(
      screen.getByText('Korridor në Formë L (160 × 120 cm)').closest('button')?.getAttribute('aria-pressed')
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));

    // Switch DoorStyle & Handle
    const styleSelect = screen.getByLabelText('Stili global i kanatave') as HTMLSelectElement;
    const handleSelect = screen.getByLabelText('Dorezat globale') as HTMLSelectElement;
    fireEvent.change(styleSelect, { target: { value: 'Shaker' } });
    fireEvent.change(handleSelect, { target: { value: 'Knob' } });
    expect(styleSelect.value).toBe('Shaker');
    expect(handleSelect.value).toBe('Knob');

    // Open BOM modal & Assembly Instructions
    fireEvent.click(screen.getByRole('button', { name: /Eksporto BOM/ }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('columnheader', { name: 'Kanto 2mm' })).toBeTruthy();
    expect(within(dialog).getByRole('columnheader', { name: 'Kanto 0.4mm' })).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: /Assembly Instructions/ }));
    expect(within(dialog).getByRole('img', { name: /Pamja 3D e montimit/ })).toBeTruthy();
  });

  it('supports saving/loading/deleting Custom Presets and one-click Fix for hallway warnings', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Garderobë Korridori/ }));
    await screen.findByText('Garderobë v1');

    // Expand all warnings, verify pull-out warning, and click Fix to adjust depth to 48 cm
    fireEvent.click(screen.getByRole('button', { name: /\+\d+ të tjera/ }));
    expect(screen.getByText(/pull-out/i)).toBeTruthy();
    const fixDepthBtn = screen.getByRole('button', { name: /Fix:.*48 cm/i });
    fireEvent.click(fixDepthBtn);
    expect(screen.queryByText(/pull-out/i)).toBeNull();

    // Save current customized layout as a Custom Preset
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    const customInput = screen.getByLabelText('Emri i presetit custom');
    fireEvent.change(customInput, { target: { value: 'Korridori im Custom 48cm' } });
    fireEvent.submit(customInput.closest('form')!);

    expect(loadCustomHallwayPresets()).toHaveLength(1);
    expect(loadCustomHallwayPresets()[0].label).toBe('Korridori im Custom 48cm');
    expect(screen.getByText('Korridori im Custom 48cm').closest('button')?.getAttribute('aria-pressed')).toBe('true');

    // Switch to another preset then reload custom preset
    fireEvent.click(screen.getByText('Hyrje Kompakte me Pasqyrë & Këpucë (160 cm)').closest('button')!);
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    fireEvent.click(screen.getByText('Korridori im Custom 48cm').closest('button')!);
    expect((screen.getByLabelText('Thellësia e korridorit në cm') as HTMLInputElement).value).toBe('48');

    // Delete custom preset
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Fshi presetin Korridori im Custom 48cm' }));
    expect(loadCustomHallwayPresets()).toHaveLength(0);
  });

  it('prevents ShoeCabinet drawer-door handle collisions and keeps all handles within panel bounds across all 7 presets × 6 handle types', () => {
    const presets: HallwayModulePresetKind[] = [
      'TallCloset',
      'BenchWithCoatRack',
      'ShoeCabinet',
      'MirrorPanel',
      'SlattedCoatPanel',
      'OpenNiche',
      'TopBridge',
    ];
    const handleTypes: HandleType[] = [
      'LinearBar',
      'ProfileIncaso',
      'GolaProfile',
      'Knob',
      'FingerPull',
      'None',
    ];

    for (const handle of handleTypes) {
      const modules = presets.map((preset) => createHallwayModule(preset, { handle }));
      const config: HallwayConfig = {
        kind: 'hallway',
        wallLengthCm: 520,
        roomHeightCm: 265,
        layoutShape: 'Straight',
        globalDoorStyle: 'Flat',
        globalHandle: handle,
        globalMaterial: 'OakWood',
        modulesA: modules,
        modulesB: [],
      };

      const summary = summarizeHallwayPreviewHandles(config);
      expect(summary.outOfBoundsCount).toBe(0);
      if (handle === 'None') {
        expect(summary.totalHandles).toBe(0);
      } else {
        expect(summary.totalHandles).toBeGreaterThan(0);
      }

      // ShoeCabinet ka 1 sirtar sipër + 2 kanata poshtë pa mbivendosje vertikale
      const shoeMod = modules.find((m) => m.presetKind === 'ShoeCabinet')!;
      const shoeSpec = collectHallwayPanelAndHandleSpecs(shoeMod, handle);
      expect(shoeSpec.drawers).toHaveLength(1);
      expect(shoeSpec.doors).toHaveLength(2);
      expect(shoeSpec.zones.drawerSeparatorY).not.toBeNull();

      const drw = shoeSpec.drawers[0];
      const drwBottom = drw.cy - drw.h / 2;
      for (const door of shoeSpec.doors) {
        const doorTop = door.cy + door.h / 2;
        expect(drwBottom).toBeGreaterThan(doorTop);
        expect(door.hingeX).toBe(door.isLeftDoor ? door.index * (shoeMod.widthCm / 2) : (door.index + 1) * (shoeMod.widthCm / 2));
        expect(Math.abs(door.openRotY)).toBeGreaterThan(1.0);
      }
      expect(drw.pullOutZ).toBeGreaterThanOrEqual(12);
    }
  });

  it('attaches and removes Three.js Edged Faces overlays cleanly on Hallway meshes', () => {
    const group = new THREE.Group();
    const doorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(40, 180, 1.8),
      new THREE.MeshStandardMaterial()
    );
    const drawerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(79.4, 18, 1.8),
      new THREE.MeshStandardMaterial()
    );
    group.add(doorMesh, drawerMesh);

    const attached = applyEdgedFacesToGroup(group, true);
    expect(attached).toBe(2);
    let overlayCount = 0;
    group.traverse((obj) => {
      if (obj instanceof THREE.LineSegments && obj.userData?.[EDGED_FACE_OVERLAY_FLAG]) {
        overlayCount += 1;
      }
    });
    expect(overlayCount).toBe(2);

    removeEdgedFacesFromGroup(group);
    overlayCount = 0;
    group.traverse((obj) => {
      if (obj instanceof THREE.LineSegments && obj.userData?.[EDGED_FACE_OVERLAY_FLAG]) {
        overlayCount += 1;
      }
    });
    expect(overlayCount).toBe(0);
  });

  it('exposes Hallway Skena 3D (Hap Dyert & Sirtarët, Edged Faces, Ambient) and Preview Mode (Dorezat 3D)', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Garderobë Korridori/ }));
    await screen.findByText('Garderobë v1');

    // Kalo te Skena 3D dhe verifiko Edged Faces + Ambient + Hap Dyert & Sirtarët
    fireEvent.click(screen.getByRole('tab', { name: /Skena 3D/ }));
    const edgedBtn = screen.getByRole('button', { name: /Edged Faces/ });
    expect(edgedBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(edgedBtn);
    expect(edgedBtn.getAttribute('aria-pressed')).toBe('true');

    const ambientSlider = screen.getByLabelText('Intensiteti i dritës së ambientit') as HTMLInputElement;
    fireEvent.change(ambientSlider, { target: { value: '1.4' } });
    expect(ambientSlider.value).toBe('1.4');

    // Kalo te Preview Mode (Dorezat 3D) dhe verifiko statusin e dorezave + Hap Dyert & Sirtarët
    fireEvent.click(screen.getByRole('tab', { name: /Preview Mode/ }));
    expect(screen.getByText(/doreza · 0 dalje jashtë kanateve/)).toBeTruthy();

    const openBtn = screen.getByRole('button', { name: /Hap Dyert \(Brendësia\)/ });
    expect(openBtn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(openBtn);
    expect(openBtn.getAttribute('aria-pressed')).toBe('true');

    const ghostBtn = screen.getByRole('button', { name: /Panele Transparente/ });
    expect(ghostBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('builds 3D hanging rods parallel to cabinet back wall (X axis) inside each bay regardless of compact depth', () => {
    const mod = createHallwayModule('TopBridge', {
      widthCm: 90,
      heightCm: 255,
      depthCm: 45,
      topBoxCm: 40,
      verticalDividers: 1,
      hasHangingRod: true,
    });
    const zones = computeHallwayZoneLayout(mod);
    const bays = computeHallwayBayBounds(mod.widthCm, mod.verticalDividers);
    expect(bays).toHaveLength(2);
    expect(bays[0].centerX).toBeCloseTo(22.95, 2);
    expect(bays[1].centerX).toBeCloseTo(67.05, 2);

    const group = new THREE.Group();
    const rodMat = new THREE.MeshStandardMaterial();
    addHallwayHangingRod3D({ parent: group, mod, zones, rodMat });

    const rods = group.children.filter((obj) => obj.userData?.isHangingRod === true) as THREE.Mesh[];
    const flanges = group.children.filter((obj) => obj.userData?.isHangingRodFlange === true);
    expect(rods).toHaveLength(2);
    expect(flanges).toHaveLength(4);

    for (let b = 0; b < 2; b += 1) {
      expect(rods[b].userData.axis).toBe('X');
      expect(rods[b].rotation.z).toBeCloseTo(Math.PI / 2, 5);
      expect(rods[b].position.x).toBeCloseTo(bays[b].centerX, 2);
      expect(rods[b].geometry).toBeInstanceOf(THREE.CylinderGeometry);
    }
  });

  it('renders internal vertical dividers, per-bay hanging rods, door swing arcs, and full non-clipped Top & Side CAD views', () => {
    const closet = createHallwayModule('TopBridge', {
      widthCm: 90,
      heightCm: 255,
      depthCm: 45,
      plinthCm: 8,
      topBoxCm: 45,
      verticalDividers: 1,
      shelfCount: 2,
      hasHangingRod: true,
      doorCount: 2,
    });
    const bench = createHallwayModule('BenchWithCoatRack', {
      widthCm: 100,
      heightCm: 255,
      depthCm: 45,
    });
    const config: HallwayConfig = {
      kind: 'hallway',
      wallLengthCm: 190,
      roomHeightCm: 270,
      layoutShape: 'Straight',
      globalDoorStyle: 'Shaker',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [closet, bench],
      modulesB: [],
    };

    const { container } = render(
      <HallwaySchematicView
        config={config}
        selectedId={closet.id}
        onSelectModule={() => {}}
      />
    );

    // 1. Pamja nga Lart (Planimetria): 2 bays -> 2 horizontal rods, 90-deg swing arcs, and legend
    fireEvent.click(screen.getByRole('tab', { name: /Pamja nga Lart/ }));
    expect(screen.getByTestId('hallway-top-view')).toBeTruthy();
    expect(screen.getAllByTestId('top-hanging-rod')).toHaveLength(2);
    expect(screen.getByText(/Hapja e kanatave 90°/)).toBeTruthy();
    expect(container.querySelectorAll('path').length).toBeGreaterThanOrEqual(4);

    // 2. Pamja Anësore (Prerje): circular hanging rod section, shelves, TopBox cut & non-clipping height ruler
    fireEvent.click(screen.getByRole('tab', { name: /Pamja Anësore/ }));
    const sideSection = screen.getByTestId('hallway-side-section-A');
    expect(sideSection).toBeTruthy();
    expect(screen.getByTestId('side-hanging-rod-section')).toBeTruthy();
    expect(screen.getByTestId('side-topbox-section')).toBeTruthy();
    expect(screen.getAllByTestId('side-shelf-section')).toHaveLength(2);
    expect(screen.getByText(/H=255 cm/)).toBeTruthy();
    expect(screen.getByText(/TopBox 45/)).toBeTruthy();
    expect(screen.getByText(/1 ndarës vert\. \(2 seksione\)/)).toBeTruthy();

    // Ensure tall 255cm module + header doesn't clip at negative SVG Y coordinates
    const svg = container.querySelector('svg')!;
    const rects = Array.from(svg.querySelectorAll('rect'));
    for (const r of rects) {
      const yAttr = r.getAttribute('y');
      if (yAttr !== null && !r.closest('[transform]')) {
        expect(Number(yAttr)).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

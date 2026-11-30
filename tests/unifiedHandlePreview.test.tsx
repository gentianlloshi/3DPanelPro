/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  validateHandleWithinPanelBounds,
  isHandleBoxWithinPanel,
  computeHandleBoundsSummary,
  type UnifiedHandleSpec,
  type UnifiedPanelBoundsCm,
  type UnifiedHandleBoundsCm,
} from '../src/types/handlePreview';
import {
  createUnifiedHandle3D,
  createHandlePalette,
} from '../src/services/unifiedHandleGeometry';
import {
  collectTvFurniturePanelAndHandleSpecs,
  buildTvFurnitureGhostCarcass,
} from '../src/services/tvFurnitureHandleHelpers';
import { INITIAL_TV_FURNITURE_CONFIG } from '../src/config/tvFurniturePresets';
import {
  collectWardrobePanelAndHandleSpecs,
  buildWardrobeGhostCarcass,
} from '../src/services/wardrobeHandleHelpers';
import { INITIAL_WARDROBE_CONFIG } from '../src/config/wardrobePresets';
import { getDefaultHardwareUnitPrice } from '../src/services/costingEngine';

describe('Sprint v2.11.0 — UnifiedHandlePreview3D & Dorezat 3D në 5 Modulet', () => {
  it('1. validateHandleWithinPanelBounds: kontrollon me saktësi kufijtë e panelit në hapësirën lokale', () => {
    const panel: UnifiedPanelBoundsCm = { widthCm: 60, heightCm: 72 };

    // Dorezë plotësisht brenda
    const validHandle: UnifiedHandleBoundsCm = {
      minX: 10,
      maxX: 50,
      minY: 20,
      maxY: 24,
    };
    expect(validateHandleWithinPanelBounds(panel, validHandle)).toBe(true);

    // Dorezë që del djathtas jashtë panelit (maxX > 60)
    const outRight: UnifiedHandleBoundsCm = {
      minX: 45,
      maxX: 65,
      minY: 20,
      maxY: 24,
    };
    expect(validateHandleWithinPanelBounds(panel, outRight)).toBe(false);

    // Dorezë që del majtas (minX < 0)
    const outLeft: UnifiedHandleBoundsCm = {
      minX: -2,
      maxX: 30,
      minY: 20,
      maxY: 24,
    };
    expect(validateHandleWithinPanelBounds(panel, outLeft)).toBe(false);

    // Dorezë që del lart (maxY > 72)
    const outTop: UnifiedHandleBoundsCm = {
      minX: 20,
      maxX: 40,
      minY: 60,
      maxY: 75,
    };
    expect(validateHandleWithinPanelBounds(panel, outTop)).toBe(false);

    // Dorezë ekzakt në kufi me epsilon tolerance
    const edgeHandle: UnifiedHandleBoundsCm = {
      minX: 0,
      maxX: 60,
      minY: 0,
      maxY: 72,
    };
    expect(validateHandleWithinPanelBounds(panel, edgeHandle)).toBe(true);
  });

  it('2. isHandleBoxWithinPanel: verifikon kutinë e dorezës me qendër relative dhe tolerancë', () => {
    const panelW = 60;
    const panelH = 72;
    const panelCenterX = 30;
    const panelCenterY = 36;

    // Kuti brenda qendrës
    expect(
      isHandleBoxWithinPanel(
        { cx: 30, cy: 36, w: 20, h: 4 },
        panelW,
        panelH,
        panelCenterX,
        panelCenterY
      )
    ).toBe(true);

    // Kuti që del jashtë qendrës djathtas (cx = 55, w = 20 -> right = 65 > 60)
    expect(
      isHandleBoxWithinPanel(
        { cx: 55, cy: 36, w: 20, h: 4 },
        panelW,
        panelH,
        panelCenterX,
        panelCenterY
      )
    ).toBe(false);
  });

  it('3. computeHandleBoundsSummary: llogarit totalHandles, outOfBoundsCount dhe ndarjen sipas tipit', () => {
    const specs: UnifiedHandleSpec[] = [
      {
        moduleId: 'm1',
        panelId: 'p1',
        panelKind: 'door',
        handleType: 'LinearBar',
        panelBoundsCm: { widthCm: 60, heightCm: 72 },
        handleBoundsCm: { minX: 10, maxX: 30, minY: 20, maxY: 24 },
        isOutOfBounds: false,
      },
      {
        moduleId: 'm2',
        panelId: 'p2',
        panelKind: 'drawer',
        handleType: 'Knob',
        panelBoundsCm: { widthCm: 60, heightCm: 18 },
        handleBoundsCm: { minX: 25, maxX: 35, minY: 7, maxY: 11 },
        isOutOfBounds: false,
      },
      {
        moduleId: 'm3',
        panelId: 'p3',
        panelKind: 'door',
        handleType: 'LongVerticalBar',
        panelBoundsCm: { widthCm: 40, heightCm: 180 },
        handleBoundsCm: { minX: 35, maxX: 45, minY: 20, maxY: 120 },
        isOutOfBounds: true, // Del jashtë panelit (maxX 45 > 40)
      },
      {
        moduleId: 'm4',
        panelId: 'p4',
        panelKind: 'door',
        handleType: 'None', // Push-to-open pa dorezë fizike
        panelBoundsCm: { widthCm: 60, heightCm: 72 },
        handleBoundsCm: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
        isOutOfBounds: false,
      },
    ];

    const summary = computeHandleBoundsSummary(specs);
    expect(summary.totalHandles).toBe(3); // None nuk numërohet si dorezë fizike
    expect(summary.outOfBoundsCount).toBe(1);
    expect(summary.validHandlesCount).toBe(2);
    expect(summary.byType['LinearBar']).toBe(1);
    expect(summary.byType['Knob']).toBe(1);
    expect(summary.byType['LongVerticalBar']).toBe(1);
  });

  it('4. createUnifiedHandle3D: gjeneron gjeometri reale PBR për të gjitha 10 llojet e dorezave + flush_handle', () => {
    const palette = createHandlePalette();

    const types = [
      'None',
      'Knob',
      'LinearBar',
      'LongVerticalBar',
      'RingPull',
      'HalfMoon',
      'Butterfly',
      'ProfileIncaso',
      'GolaProfile',
      'FingerPull',
      'flush_handle',
    ] as const;

    for (const t of types) {
      const group = createUnifiedHandle3D({ type: t }, palette);
      expect(group).toBeInstanceOf(THREE.Group);

      if (t === 'None') {
        expect(group.children.length).toBe(0);
      } else {
        expect(group.children.length).toBeGreaterThan(0);
      }
    }
  });

  it('5. createUnifiedHandle3D: mbështet orientimin horizontal/vertikal dhe pikturimin e paralajmërimit (warn)', () => {
    const palette = createHandlePalette();

    const horizBar = createUnifiedHandle3D(
      { type: 'LinearBar', orientation: 'horizontal', lengthCm: 25 },
      palette
    );
    expect(horizBar.children.length).toBeGreaterThanOrEqual(3); // 1 bar + 2 standoffs

    const warnKnob = createUnifiedHandle3D(
      { type: 'Knob', warn: true },
      palette
    );
    expect(warnKnob.children.length).toBe(3); // rose + neck + knob head
    const roseMesh = warnKnob.children[0] as THREE.Mesh;
    const mat = roseMesh.material as THREE.MeshStandardMaterial;
    expect(mat.color.getHex()).toBe(palette.warn.color.getHex());
  });

  it('6. collectTvFurniturePanelAndHandleSpecs: gjeneron saktë panelet dhe dorezat e Mobiljes TV me outOfBoundsCount === 0', () => {
    const result = collectTvFurniturePanelAndHandleSpecs(INITIAL_TV_FURNITURE_CONFIG);
    expect(result.panels.length).toBeGreaterThan(0);
    expect(result.handles.length).toBeGreaterThan(0);
    expect(result.summary.outOfBoundsCount).toBe(0);
    expect(result.summary.validHandlesCount).toBe(result.summary.totalHandles);
  });

  it('7. collectWardrobePanelAndHandleSpecs: gjeneron saktë panelet dhe dorezat e Dollapit me outOfBoundsCount === 0', () => {
    const result = collectWardrobePanelAndHandleSpecs(INITIAL_WARDROBE_CONFIG);
    expect(result.panels.length).toBeGreaterThan(0);
    expect(result.handles.length).toBeGreaterThan(0);
    expect(result.summary.outOfBoundsCount).toBe(0);
  });

  it('8. costingEngine.ts getDefaultHardwareUnitPrice: kontrollon fjalët kyçe të shtrenjta (mekanizëm, shportë, pull-out) PARA "raft" (0.20 €)', () => {
    // Fjalë kyçe e shtrenjtë me fjalën "raft" brenda: duhet të marrë 35.0 € dhe JO 0.20 €
    expect(getDefaultHardwareUnitPrice('Mekanizëm rafti këndor pull-out')).toBe(35.0);
    expect(getDefaultHardwareUnitPrice('Shportë rafti e lëvizshme')).toBe(35.0);
    expect(getDefaultHardwareUnitPrice('Kornizë mbajtëse pull-out')).toBe(35.0);

    // Raft i thjeshtë / kunja / vida duhet të vazhdojë të marrë 0.20 €
    expect(getDefaultHardwareUnitPrice('Kunj rafti metalik')).toBe(0.20);
    expect(getDefaultHardwareUnitPrice('Mbajtëse rafti plastike')).toBe(0.20);
    expect(getDefaultHardwareUnitPrice('Vidë konfirmat')).toBe(0.20);

    // Pajisje të tjera standarde
    expect(getDefaultHardwareUnitPrice('Aventos HK-S')).toBe(45.0);
    expect(getDefaultHardwareUnitPrice('Shinë sirtari Tandem')).toBe(18.0);
    expect(getDefaultHardwareUnitPrice('Dorezë metalike')).toBe(5.0);
  });

  it('9. HalfMoon dhe Butterfly gjenerojnë gjeometri të diferencuara për kanatat majtas/djathtas', () => {
    const palette = createHandlePalette();

    const leftMoon = createUnifiedHandle3D(
      { type: 'HalfMoon', isLeftLeaf: true },
      palette
    );
    const rightMoon = createUnifiedHandle3D(
      { type: 'HalfMoon', isLeftLeaf: false },
      palette
    );

    const leftMesh = leftMoon.children[0] as THREE.Mesh;
    const rightMesh = rightMoon.children[0] as THREE.Mesh;

    expect(leftMesh.position.x).toBeGreaterThan(0);
    expect(rightMesh.position.x).toBeLessThan(0);
  });

  it('10. flush_handle gjeneron profilin e duhur me thellim për dyer me xhep', () => {
    const palette = createHandlePalette();

    const flush = createUnifiedHandle3D(
      { type: 'flush_handle', lengthCm: 32, widthCm: 0.6, depthCm: 1.6 },
      palette
    );
    expect(flush.children.length).toBe(2); // Outer plate + inner recess cavity
  });

  it('11. BUG-037: Koordinatat botërore X të dorezave te Mobilje TV dhe Dollap janë plotësisht brenda kufijve të panelit përkatës', () => {
    // 1. Mobilje TV (300cm, 4 bays)
    const tvResult = collectTvFurniturePanelAndHandleSpecs(INITIAL_TV_FURNITURE_CONFIG);
    const tvPanelMap = new Map(tvResult.panels.map((p) => [p.id, p]));

    for (const h of tvResult.handles) {
      const panel = tvPanelMap.get(h.panelId);
      expect(panel).toBeDefined();
      expect(h.worldX).toBeDefined();

      const panelLeft = panel!.cx - panel!.w / 2;
      const panelRight = panel!.cx + panel!.w / 2;

      // worldX duhet të jetë brenda kufijve të majtë/djathtë të panelit të vet
      expect(h.worldX!).toBeGreaterThanOrEqual(panelLeft - 0.1);
      expect(h.worldX!).toBeLessThanOrEqual(panelRight + 0.1);
    }

    // 2. Dollap (260cm, 3 modules / 6 doors)
    const wardrobeResult = collectWardrobePanelAndHandleSpecs(INITIAL_WARDROBE_CONFIG);
    const wardrobePanelMap = new Map(wardrobeResult.panels.map((p) => [p.id, p]));

    for (const h of wardrobeResult.handles) {
      const panel = wardrobePanelMap.get(h.panelId);
      expect(panel).toBeDefined();
      expect(h.worldX).toBeDefined();

      const panelLeft = panel!.cx - panel!.w / 2;
      const panelRight = panel!.cx + panel!.w / 2;

      expect(h.worldX!).toBeGreaterThanOrEqual(panelLeft - 0.1);
      expect(h.worldX!).toBeLessThanOrEqual(panelRight + 0.1);
    }
  });

  it('12. BUG-037: Çdo kanat dere te Dollapi ka një pivotGroupKey dhe hingeX unik, dhe doreza lidhet me pivotGroupKey me localInPivot: true', () => {
    const wardrobeResult = collectWardrobePanelAndHandleSpecs(INITIAL_WARDROBE_CONFIG);
    const doorPanels = wardrobeResult.panels.filter((p) => p.kind === 'door');

    // Sigurohemi që çdo kanat ka pivot unik
    const pivotKeys = new Set(doorPanels.map((p) => p.pivotGroupKey));
    expect(pivotKeys.size).toBe(doorPanels.length);

    // Dorezat përkatëse kanë të njëjtin pivotGroupKey dhe localInPivot: true
    for (const h of wardrobeResult.handles) {
      expect(h.pivotGroupKey).toBeDefined();
      expect(h.localInPivot).toBe(true);
      expect(h.localX).toBeDefined();
      expect(pivotKeys.has(h.pivotGroupKey!)).toBe(true);
    }
  });

  it('13. BUG-038: buildTvFurnitureGhostCarcass dhe buildWardrobeGhostCarcass ndërtojnë karkasën transparente me elemente Three.js', () => {
    const tvRoot = new THREE.Group();
    buildTvFurnitureGhostCarcass(tvRoot, INITIAL_TV_FURNITURE_CONFIG, {
      ghostPanels: true,
      doorsOpen: false,
      doorsHidden: false,
    });
    // Karkasa e Mobiljes TV duhet të përmbajë bazamentin, karkasën e jashtme, ndarëset, panelet, dorezat dhe ekranin TV
    expect(tvRoot.children.length).toBeGreaterThan(10);

    const wardrobeRoot = new THREE.Group();
    buildWardrobeGhostCarcass(wardrobeRoot, INITIAL_WARDROBE_CONFIG, {
      ghostPanels: true,
      doorsOpen: false,
      doorsHidden: false,
    });
    // Karkasa e Dollapit duhet të përmbajë bazën, muret, ndarëset, raftet, shufrën dhe pivot groups të dyerve
    expect(wardrobeRoot.children.length).toBeGreaterThan(10);
  });

  it('14. BUG-038: buildTvFurnitureGhostCarcass dhe buildWardrobeGhostCarcass mbështesin hapjen e dyerve (doorsOpen: true)', () => {
    const tvOpenRoot = new THREE.Group();
    buildTvFurnitureGhostCarcass(tvOpenRoot, INITIAL_TV_FURNITURE_CONFIG, {
      ghostPanels: true,
      doorsOpen: true,
      doorsHidden: false,
    });
    expect(tvOpenRoot.children.length).toBeGreaterThan(0);

    const wardrobeOpenRoot = new THREE.Group();
    buildWardrobeGhostCarcass(wardrobeOpenRoot, INITIAL_WARDROBE_CONFIG, {
      ghostPanels: true,
      doorsOpen: true,
      doorsHidden: false,
    });
    expect(wardrobeOpenRoot.children.length).toBeGreaterThan(0);

    // Verifiko që të paktën një pivot group te dollapi ka rrotullim Y != 0 kur doorsOpen === true
    let hasRotatedPivot = false;
    wardrobeOpenRoot.traverse((child) => {
      if (child instanceof THREE.Group && Math.abs(child.rotation.y) > 0.1) {
        hasRotatedPivot = true;
      }
    });
    expect(hasRotatedPivot).toBe(true);
  });
});

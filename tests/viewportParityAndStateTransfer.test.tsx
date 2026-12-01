/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { REFERENCE_SCENARIOS } from '../src/config/referenceScenarios';
import { buildKitchenPayload } from '../src/services/kitchenBuildRequest';
import { buildWardrobePayload } from '../src/services/wardrobePayload';
import { WARDROBE_PRESETS } from '../src/config/wardrobePresets';
import { createWardrobeModule, type WardrobeConfig } from '../src/types/wardrobe';
import { INITIAL_HALLWAY_CONFIG } from '../src/config/hallwayPresets';
import { createHallwayModule, type HallwayConfig } from '../src/types/hallway';
import { buildHallwayPayload } from '../src/services/hallwayPayload';
import { TV_FURNITURE_PRESETS } from '../src/config/tvFurniturePresets';
import { buildTvFurniturePayload } from '../src/services/tvFurniturePayload';
import {
  buildSolvedLinkageSpec,
  generateMaxScriptEmitter,
  solveLinkageSystem,
} from '../src/services/linkageDoorSolver';
import type { LinkageDoorInput } from '../src/types/linkageDoor';
import { buildProjectPayload } from '../src/services/projectBuildRequest';
import { createEmptyProjectDocument } from '../src/services/projectDocumentStorage';

describe('WebView ↔ 3ds Max Parity & Open/Closed State Transfer', () => {
  it('1. Kitchen buildKitchenPayload transfers viewportState and per-module openState', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    const closedPayload = buildKitchenPayload({
      ...k01,
      doorsOpen: false,
      doorsHidden: false,
    });
    expect(closedPayload.viewportState).toEqual({ doorsOpen: false, doorsHidden: false });
    expect(closedPayload.runs.A[0].openState).toMatchObject({
      isOpen: false,
      isHidden: false,
      hingeAngleDeg: 0,
      drawerPullOutCm: [0, 0, 0],
    });

    const openPayload = buildKitchenPayload({
      ...k01,
      doorsOpen: true,
      doorsHidden: false,
    });
    expect(openPayload.viewportState).toEqual({ doorsOpen: true, doorsHidden: false });
    const firstMod = openPayload.runs.A[0];
    expect(firstMod.openState).toMatchObject({
      isOpen: true,
      isHidden: false,
      hingeAngleDeg: 75.6,
      drawerPullOutCm: [22, 18, 14],
    });

    // When doorsHidden is true, doorsOpen is coerced to false consistently
    const hiddenPayload = buildKitchenPayload({
      ...k01,
      doorsOpen: true,
      doorsHidden: true,
    });
    expect(hiddenPayload.viewportState).toEqual({ doorsOpen: false, doorsHidden: true });
    expect(hiddenPayload.runs.A[0].openState).toMatchObject({
      isOpen: false,
      isHidden: true,
      hingeAngleDeg: 0,
    });
  });

  it('2. Wardrobe UShape/LShape fixes Arm B/C coordinates, emits TopRow + composite subparts, and transfers openState', () => {
    const baseCfg = WARDROBE_PRESETS[0].buildConfig();
    const bridgeMod = createWardrobeModule('BedBridge', {
      id: 'wrd_bridge_1',
      widthCm: 200,
      heightCm: 250,
      depthCm: 60,
      topBoxCm: 0,
    });
    const drawerMod = createWardrobeModule('Drawers', {
      id: 'wrd_drw_1',
      widthCm: 80,
      heightCm: 250,
      depthCm: 60,
      topBoxCm: 40,
      topRows: [{ id: 'tr1', heightCm: 40, doorCount: 2 }],
    });
    const armBMod = createWardrobeModule('HangLong', {
      id: 'wrd_b1',
      widthCm: 80,
      heightCm: 250,
      depthCm: 60,
    });
    const armCMod = createWardrobeModule('Shelves', {
      id: 'wrd_c1',
      widthCm: 80,
      heightCm: 250,
      depthCm: 60,
    });

    const uConfig: WardrobeConfig = {
      ...baseCfg,
      layoutShape: 'UShape',
      wallLengthCm: 280,
      roomHeightCm: 270,
      modulesA: [drawerMod, bridgeMod],
      modulesB: [armBMod],
      modulesC: [armCMod],
    };

    const closedPayload = buildWardrobePayload(uConfig, true, { doorsOpen: false, doorsHidden: false });
    const openPayload = buildWardrobePayload(uConfig, true, { doorsOpen: true, doorsHidden: false });
    const hiddenPayload = buildWardrobePayload(uConfig, true, { doorsOpen: true, doorsHidden: true });

    expect(closedPayload.viewportState).toEqual({ doorsOpen: false, doorsHidden: false });
    expect(openPayload.viewportState).toEqual({ doorsOpen: true, doorsHidden: false });
    expect(hiddenPayload.viewportState).toEqual({ doorsOpen: false, doorsHidden: true });

    // Arm B (+90°) and Arm C (-90°) start cleanly outside Arm A depth [-60..0] toward -Max.Y
    const armBObjects = openPayload.objects.filter((o) => o.name.startsWith('WRD_B_'));
    const armCObjects = openPayload.objects.filter((o) => o.name.startsWith('WRD_C_'));
    expect(armBObjects.length).toBeGreaterThan(0);
    expect(armCObjects.length).toBeGreaterThan(0);
    for (const obj of armBObjects) {
      expect(obj.rotationDeg).toBe(90);
      expect(obj.boundsCm.y + obj.boundsCm.d).toBeLessThanOrEqual(-59.9);
    }
    for (const obj of armCObjects) {
      expect(obj.rotationDeg).toBe(-90);
      expect(obj.boundsCm.y + obj.boundsCm.d).toBeLessThanOrEqual(-59.9);
    }

    // TopRow and composite BedBridge parts emitted
    expect(openPayload.objects.some((o) => o.name.includes('_TopRow_1_Kanata_1'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_UrePoshte'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_PanelTapicuar'))).toBe(true);

    // Open drawers receive pullOutCm > 0 and shift toward -Max.Y (front of cabinet)
    const openDrawer = openPayload.objects.find((o) => o.name.includes('_Sirtar_') && !o.name.includes('_Doreze') && !o.name.includes('_Kuti'));
    expect(openDrawer?.openState?.isOpen).toBe(true);
    expect(openDrawer?.openState?.pullOutCm).toBeGreaterThan(0);
    expect(openDrawer?.openState?.openBoundsCm?.y).toBeLessThan(openDrawer!.boundsCm.y);

    // Hinged doors receive openAngleDeg when open, and doorsHidden turns off isOpen + sets isHidden
    const openDoor = openPayload.objects.find((o) => o.layer === 'dyer' && o.name.includes('_Kanata_'));
    expect(openDoor?.openState?.isOpen).toBe(true);
    expect(Math.abs(openDoor?.openState?.openAngleDeg ?? 0)).toBeGreaterThan(10);

    const hiddenDoor = hiddenPayload.objects.find((o) => o.name === openDoor?.name);
    expect(hiddenDoor?.openState).toMatchObject({ isOpen: false, isHidden: true, openAngleDeg: 0 });

    // Sliding wardrobe test for slideOffsetCm
    const slidingCfg: WardrobeConfig = {
      ...baseCfg,
      layoutShape: 'Straight',
      wallLengthCm: 200,
      globalDoorSystem: 'Sliding',
      modulesA: [
        createWardrobeModule('HangLong', {
          id: 'wrd_sl_1',
          widthCm: 100,
          depthCm: 66,
          doorSystem: 'Sliding',
          doorCount: 2,
        }),
        createWardrobeModule('HangDouble', {
          id: 'wrd_sl_2',
          widthCm: 100,
          depthCm: 66,
          doorSystem: 'Sliding',
          doorCount: 2,
        }),
      ],
      modulesB: [],
      modulesC: [],
    };
    const slidingOpen = buildWardrobePayload(slidingCfg, true, { doorsOpen: true, doorsHidden: false });
    const slidingDoor = slidingOpen.objects.find((o) => o.name.includes('_KanataRreshq_'));
    expect(slidingDoor?.openState?.isOpen).toBe(true);
    expect(Math.abs(slidingDoor?.openState?.slideOffsetCm ?? 0)).toBeGreaterThan(0);
    expect(slidingDoor?.openState?.openBoundsCm).toBeDefined();
  });

  it('3. Hallway LShape parity fixes Arm B, emits interior/bench/acoustic parts, and transfers openState', () => {
    const lConfig: HallwayConfig = {
      ...INITIAL_HALLWAY_CONFIG,
      layoutShape: 'LShape',
      modulesB: [
        createHallwayModule('TallCloset', {
          id: 'hrw_b_closet',
          widthCm: 80,
          heightCm: 230,
          depthCm: 38,
          topBoxCm: 35,
          doorCount: 2,
          hasHangingRod: true,
        }),
      ],
    };

    const openPayload = buildHallwayPayload(lConfig, true, { doorsOpen: true, doorsHidden: false });
    expect(openPayload.viewportState).toEqual({ doorsOpen: true, doorsHidden: false });

    const armBObjects = openPayload.objects.filter((o) => o.name.startsWith('HRW_B_'));
    expect(armBObjects.length).toBeGreaterThan(0);
    for (const obj of armBObjects) {
      expect(obj.rotationDeg).toBe(90);
      expect(obj.boundsCm.y + obj.boundsCm.d).toBeLessThanOrEqual(-37.9);
    }

    // Bench cushion, acoustic base, hat shelf, hanging rod, TopBox door all emitted
    expect(openPayload.objects.some((o) => o.name.endsWith('_JastekStoli'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.endsWith('_PanelAkustik_Baza'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.endsWith('_RaftKapelesh'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_ShuferVarjeje'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_TopBox_Kanata_'))).toBe(true);

    // Drawer pullOut & TopBox door openAngleDeg transferred
    const drw = openPayload.objects.find((o) => o.name.includes('_Sirtar_') && !o.name.includes('_Kuti') && !o.name.includes('_Doreze'));
    expect(drw?.openState?.isOpen).toBe(true);
    expect(drw?.openState?.pullOutCm).toBeGreaterThan(0);
    expect(drw?.openState?.openBoundsCm?.y).toBeLessThan(drw!.boundsCm.y);

    const topDoor = openPayload.objects.find((o) => o.name.includes('_TopBox_Kanata_1'));
    expect(topDoor?.openState?.isOpen).toBe(true);
    expect(Math.abs(topDoor?.openState?.openAngleDeg ?? 0)).toBeGreaterThan(10);
  });

  it('4. TV Furniture parity subdivides drawers/DropDown/Hinged/Upper and preserves screen/HDF names + openState', () => {
    const compositeCfg = TV_FURNITURE_PRESETS[1].config; // tv_composite_300 (75", DropDown, Drawers, Upper Cabinets + Vitrine)
    const openPayload = buildTvFurniturePayload(compositeCfg, true, { doorsOpen: true, doorsHidden: false });

    expect(openPayload.viewportState).toEqual({ doorsOpen: true, doorsHidden: false });
    expect(openPayload.objects.some((o) => o.name === 'TV_LB_ShpinaHDF')).toBe(true);
    expect(openPayload.objects.some((o) => o.name === 'TV_Ekran_75in')).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_Sirtar_1_Kuti'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_Sirtar_1_Doreze'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_KanataRrenese'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_Siper_') && o.name.includes('_ShpinaHDF'))).toBe(true);
    expect(openPayload.objects.some((o) => o.name.includes('_Siper_') && o.name.includes('_LED'))).toBe(true);

    const dropDoor = openPayload.objects.find((o) => o.name.includes('_KanataRrenese'));
    expect(dropDoor?.openState?.isOpen).toBe(true);
    expect(dropDoor?.openState?.openRotXDeg).toBeCloseTo(75.6, 1);

    const drawer = openPayload.objects.find((o) => o.name.endsWith('_Sirtar_1'));
    expect(drawer?.openState?.isOpen).toBe(true);
    expect(drawer?.openState?.pullOutCm).toBeGreaterThan(0);
    expect(drawer?.openState?.openBoundsCm?.y).toBeLessThan(drawer!.boundsCm.y);
  });

  it('5. Linkage Door transfers viewportState, avoids double-shift kinematics, and includes LinkageSystem_CoverDoor in MaxScript', () => {
    const input: LinkageDoorInput = {
      L_clear: 2600,
      H_opening: 2700,
      isPocketMode: true,
      D_pocket: 750,
      hideFullyInPocket: true,
      panelCountMode: 'AUTO',
      hasCoverDoor: true,
      hasFloorStrip: true,
      openRatio: 1.0,
      coverDoorRatio: 1.0,
    };

    const solution = solveLinkageSystem(input);
    const maxScript = generateMaxScriptEmitter(input, solution);
    expect(maxScript).toContain('LinkageSystem_CoverDoor');

    const spec = buildSolvedLinkageSpec(input, solution, undefined, '2026-11-30T10:00:00.000Z', {
      doorsOpen: true,
      doorsHidden: false,
    });
    expect(spec.viewportState).toEqual({ doorsOpen: true, doorsHidden: false });

    // Kinematics at openRatio = 1 match xOpen strictly without extra pocket shift
    for (const k of solution.kinematics) {
      expect(k.xCurrent).toBeCloseTo(k.xOpen, 3);
    }
  });

  it('6. Unified BUILD_PROJECT propagates viewportState, rotationDeg, and openState in mm across all 5 verticals', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    const wrd = WARDROBE_PRESETS[0].buildConfig();
    const tv = TV_FURNITURE_PRESETS[1].config;
    const linkageInput: LinkageDoorInput = {
      L_clear: 2400,
      H_opening: 2650,
      isPocketMode: true,
      D_pocket: 700,
      hideFullyInPocket: true,
      panelCountMode: 'AUTO',
      hasCoverDoor: true,
      hasFloorStrip: true,
      openRatio: 0.8,
      coverDoorRatio: 0.9,
    };

    const doc = createEmptyProjectDocument('Projekt Testimi Unifikuar');
    doc.kitchens = [
      {
        id: 'k1',
        label: 'Kuzhina 1',
        config: k01,
        placement: { xMm: 0, yMm: 0, zMm: 0, rotationDeg: 0 },
      },
    ];
    doc.wardrobes = [
      {
        id: 'w1',
        label: 'Dollapi 1',
        config: wrd,
        placement: { xMm: 4000, yMm: 0, zMm: 0, rotationDeg: 90 },
      },
    ];
    doc.hallways = [
      {
        id: 'h1',
        label: 'Korridori 1',
        config: INITIAL_HALLWAY_CONFIG,
        placement: { xMm: 8000, yMm: 0, zMm: 0, rotationDeg: 0 },
      },
    ];
    doc.tvFurnitures = [
      {
        id: 't1',
        label: 'TV 1',
        config: tv,
        placement: { xMm: 12000, yMm: 0, zMm: 0, rotationDeg: 180 },
      },
    ];
    doc.linkageDoors = [
      {
        id: 'l1',
        label: 'Dyer Xhep 1',
        config: linkageInput,
        placement: { xMm: 16000, yMm: 0, zMm: 0, rotationDeg: 0 },
      },
    ];

    const projectPayload = buildProjectPayload(doc, { doorsOpen: true, doorsHidden: false });
    expect(projectPayload.entries).toHaveLength(5);

    for (const entry of projectPayload.entries) {
      expect(entry.viewportState).toEqual({ doorsOpen: true, doorsHidden: false });
    }

    const wardrobeEntry = projectPayload.entries.find((e) => e.vertical === 'wardrobe')!;
    const wardrobeDrawerMm = wardrobeEntry.objectsMaxMm?.find(
      (o) => o.name.includes('_Sirtar_') && o.openState?.pullOutMm
    );
    expect(wardrobeDrawerMm?.openState?.pullOutMm).toBeGreaterThan(0);
    expect(wardrobeDrawerMm?.openState?.openBoundsMm).toBeDefined();

    const tvEntry = projectPayload.entries.find((e) => e.vertical === 'tvFurniture')!;
    const tvDropDoorMm = tvEntry.objectsMaxMm?.find((o) => o.name.includes('_KanataRrenese'));
    expect(tvDropDoorMm?.openState?.openRotXDeg).toBeCloseTo(75.6, 1);
  });
});

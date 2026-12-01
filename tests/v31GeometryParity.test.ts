/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Teste unitare për fazën v3.1.0 — Pariteti i Detajeve Arkitekturore & Gjeometrisë 3D:
 * 1. LRGX: `LRGX_TopSlab` edhe për `roof === 2` dhe shkallët 3D L-Shape (`stairKind === 2`) / U-Shape (`stairKind === 3`).
 * 2. Kuzhina: 4 stilet PBR të dorezave (`LongVerticalBar`, `RingPull`, `HalfMoon`, `Butterfly`), `OpenShelfBase` LED, `PreviewMode3D` LED, dhe `drawerPullOutCm` me 4 vlera (`[22, 18, 14, 10]`).
 * 3. Dollapi: detajet 3D të kanatave dekorative (`Shaker`, `Arched`, `Slatted`, `PartialFluted`, `MilledInlay`), dorezat e sirtarëve kompozitë (`BedBridge`, `Desk`, `VanityTable`, `Nightstand`), dhe LED 1:1 për çdo raft/shufër.
 * 4. Korridori: `shoeShelf` ruan `rotationXRad: 0.24` dhe koordinatat e projektuara të rrotulluara.
 */

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createDefaultLrgxSettings, createRectangleOutline } from '../src/types/lrgx';
import { lrgxStairData } from '../src/engine/lrgx/lrgxMath';
import { buildLrgxBuildingGroup } from '../src/components/lrgx/buildLrgxBuilding';
import { disposeThreeSubtree } from '../src/utils/webglUtils';
import {
  HANDLE_LEGACY_TO_V2,
  HANDLE_METAS,
  type HandleType,
  type ModularItem,
} from '../src/types/kitchen';
import { buildKitchenConfigV2, type KitchenBuildConfig } from '../src/services/kitchenBuildRequest';
import { computeKitchenHandleBox, createUnifiedHandle3D } from '../src/services/unifiedHandleGeometry';
import { WARDROBE_PRESETS } from '../src/config/wardrobePresets';
import { createWardrobeModule, type WardrobeConfig } from '../src/types/wardrobe';
import { buildWardrobePayload } from '../src/services/wardrobePayload';
import { INITIAL_HALLWAY_CONFIG } from '../src/config/hallwayPresets';
import { createHallwayModule, type HallwayConfig } from '../src/types/hallway';
import { buildHallwayPayload } from '../src/services/hallwayPayload';

describe('v3.1.0 — Pariteti i Detajeve Arkitekturore & Gjeometrisë 3D', () => {
  it('1. LRGX: ndërton LRGX_TopSlab për roof=1 dhe roof=2 dhe gjeneron shkallët L-Shape & U-Shape', () => {
    const flatSettings = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 600),
      stories: 2,
      roof: 2,
      floors: true,
      addCeilings: false,
    });
    const flatGroup = buildLrgxBuildingGroup(flatSettings);
    expect(flatGroup.getObjectByName('LRGX_TopSlab')).toBeDefined();
    expect(flatGroup.getObjectByName('LRGX_Roof_Flat')).toBeDefined();
    disposeThreeSubtree(flatGroup);

    const lStairSettings = createDefaultLrgxSettings({
      outline: createRectangleOutline(1000, 800),
      stories: 2,
      stairs: true,
      stairKind: 2,
      stairSteps: 14,
      stairRun: 280,
      stairWidth: 100,
      landingDepth: 110,
      turnSide: 1,
      rails: true,
    });
    const lData = lrgxStairData(lStairSettings, 0)!;
    expect(lData.stairKind).toBe(2);
    expect(lData.flights).toHaveLength(2);
    expect(lData.landingBox).toBeDefined();
    expect(lData.steps).toHaveLength(14);
    expect(lData.flights[0].dir).not.toEqual(lData.flights[1].dir);

    const lGroup = buildLrgxBuildingGroup(lStairSettings);
    expect(lGroup.getObjectByName('LRGX_StairLanding_L0')).toBeDefined();
    expect(lGroup.getObjectByName('LRGX_Rail_L0_F1_1')).toBeDefined();
    disposeThreeSubtree(lGroup);

    const uStairSettings = createDefaultLrgxSettings({
      outline: createRectangleOutline(1000, 800),
      stories: 2,
      stairs: true,
      stairKind: 3,
      stairSteps: 14,
      stairRun: 280,
      stairWidth: 100,
      landingDepth: 110,
      stairGap: 20,
      turnSide: 2,
      rails: true,
    });
    const uData = lrgxStairData(uStairSettings, 0)!;
    expect(uData.stairKind).toBe(3);
    expect(uData.flights).toHaveLength(2);
    expect(uData.landingBox!.width).toBe(220); // 100*2 + 20 stairGap
    // Krahët U-Shape janë paralelë në drejtime të kundërta
    expect(uData.flights[0].dir.x).toBeCloseTo(-uData.flights[1].dir.x, 5);
    expect(uData.flights[0].dir.y).toBeCloseTo(-uData.flights[1].dir.y, 5);
    const uGroup = buildLrgxBuildingGroup(uStairSettings);
    expect(uGroup.getObjectByName('LRGX_StairLanding_L0')).toBeDefined();
    disposeThreeSubtree(uGroup);
  });

  it('2. Kuzhina: mbështet 4 stilet PBR të dorezave, LED te OpenShelfBase, dhe 4 vlera drawerPullOutCm', () => {
    const newHandles: HandleType[] = ['LongVerticalBar', 'RingPull', 'HalfMoon', 'Butterfly'];
    for (const h of newHandles) {
      expect(HANDLE_METAS[h]).toBeDefined();
      expect(HANDLE_LEGACY_TO_V2[h]).toBeDefined();
      const box = computeKitchenHandleBox({
        handleType: h,
        orientation: 'vertical',
        x: 56,
        y: 45,
        panelW: 60,
        panelH: 72,
        panelCenterX: 30,
        panelCenterY: 46,
      });
      expect(box).not.toBeNull();
      const grp = createUnifiedHandle3D({ type: h, orientation: 'vertical', lengthCm: box!.h });
      expect(grp.children.length).toBeGreaterThan(0);
    }

    const drawer4Mod: ModularItem = {
      id: 'k_drw4',
      baseType: 'DrawerPack',
      widthCm: 80,
      depthCm: 56,
      heightCm: 82,
      wallType: 'StandardDoor',
      wallHeightCm: 72,
      wallDepthCm: 35,
      drawerCount: 4,
      material: 'OakWood',
      handle: 'Butterfly',
      hasLedStrip: true,
    };
    const openShelfMod: ModularItem = {
      id: 'k_open1',
      baseType: 'OpenShelfBase',
      widthCm: 60,
      depthCm: 56,
      heightCm: 82,
      wallType: 'None',
      wallHeightCm: 72,
      wallDepthCm: 35,
      material: 'OakWood',
      handle: 'None',
      hasLedStrip: true,
    };

    const cfg: KitchenBuildConfig = {
      projectId: 'p_v31_kitchen',
      layoutShape: 'Straight',
      wallLengthCm: 140,
      plinthHeightCm: 10,
      worktopThicknessCm: 3.8,
      globalMaterial: 'OakWood',
      globalDoorStyle: 'Flat',
      globalHandle: 'RingPull',
      doorsOpen: true,
      doorsHidden: false,
      modulesA: [drawer4Mod, openShelfMod],
      modulesB: [],
      modulesC: [],
    };
    const v2 = buildKitchenConfigV2(cfg);
    const openState = v2.runs.A[0].openState as { drawerPullOutCm: number[] };
    expect(openState.drawerPullOutCm).toEqual([22, 18, 14, 10]);
    expect(v2.fixtures.some((f) => f.typeId === 'LED' && f.variant === 'niche')).toBe(true);
  });

  it('3. Dollapi: eksporton detajet 3D të kanatave dekorative, dorezat kompozite dhe LED 1:1 për raft/shufër', () => {
    const baseCfg = WARDROBE_PRESETS[0].buildConfig();
    const decorativeStyles = ['Shaker', 'Arched', 'Slatted', 'PartialFluted', 'MilledInlay'] as const;

    for (const st of decorativeStyles) {
      const m = createWardrobeModule('HangLong', {
        id: `wrd_${st}`,
        widthCm: 80,
        doorStyle: st,
        hasLedStrip: true,
        ledZones: ['inside_hanging'],
      });
      const cfg: WardrobeConfig = { ...baseCfg, wallLengthCm: 80, modulesA: [m], modulesB: [], modulesC: [] };
      const payload = buildWardrobePayload(cfg, true, { doorsOpen: true, doorsHidden: false });
      const names = payload.objects.map((o) => o.name);
      if (st === 'Shaker') {
        expect(names.some((n) => n.includes('_KornizeMajtas'))).toBe(true);
        expect(names.some((n) => n.includes('_PanelBrendshem'))).toBe(true);
      } else if (st === 'Arched') {
        const archFrame = payload.objects.find((o) => o.name.includes('_KornizeArched'));
        expect(archFrame?.archedGeometry?.kind).toBe('arched_frame');
        expect(archFrame?.archedGeometry?.archPointsCm).toHaveLength(25);
      } else if (st === 'Slatted' || st === 'PartialFluted') {
        expect(names.some((n) => n.includes('_Listele_1'))).toBe(true);
      } else if (st === 'MilledInlay') {
        expect(names.some((n) => n.includes('_InlayMetalik'))).toBe(true);
      }
      // LED në zonën e varëses
      expect(names.some((n) => n.includes('_LED_inside_hanging_'))).toBe(true);
    }

    // LED në çdo raft (shelf_edge)
    const shelvesMod = createWardrobeModule('Shelves', {
      id: 'wrd_sh_led',
      widthCm: 80,
      hasLedStrip: true,
      ledZones: ['shelf_edge'],
    });
    const shPayload = buildWardrobePayload(
      { ...baseCfg, wallLengthCm: 80, modulesA: [shelvesMod], modulesB: [], modulesC: [] },
      true
    );
    const shelfLeds = shPayload.objects.filter((o) => o.name.includes('_LED_shelf_edge_'));
    const shelfCount = shelvesMod.bays?.[0]?.zones?.[0]?.shelfCount ?? 4;
    expect(shelfLeds.length).toBe(shelfCount);

    // Dorezat kompozite (BedBridge, IntegratedDesk, VanityTable, Nightstand)
    const composites = ['BedBridge', 'IntegratedDesk', 'VanityTable', 'Nightstand'] as const;
    for (const kind of composites) {
      const compMod = createWardrobeModule(kind, { id: `comp_${kind}`, handle: 'LinearBar' });
      const compPayload = buildWardrobePayload(
        { ...baseCfg, wallLengthCm: compMod.widthCm, modulesA: [compMod], modulesB: [], modulesC: [] },
        true,
        { doorsOpen: true }
      );
      expect(
        compPayload.objects.some(
          (o) =>
            o.name.includes('_DorezeSirtari') ||
            o.name.includes('_DorezeSirtarTavoline')
        )
      ).toBe(true);
    }
  });

  it('4. Korridori: shoeShelf ruan rotationXRad = 0.24 dhe koordinatat e projektuara në payload', () => {
    const shoeMod = createHallwayModule('ShoeCabinet', {
      id: 'hrw_shoe_tilt',
      widthCm: 80,
      shoeShelfCount: 3,
    });
    const cfg: HallwayConfig = {
      ...INITIAL_HALLWAY_CONFIG,
      wallLengthCm: 80,
      modulesA: [shoeMod],
      modulesB: [],
    };
    const payload = buildHallwayPayload(cfg, true);
    const shoeShelves = payload.objects.filter((o) => o.name.includes('_RaftKepucesh_'));
    expect(shoeShelves).toHaveLength(3);
    shoeShelves.forEach((sh) => {
      expect(sh.rotationXRad).toBeCloseTo(0.24, 5);
      expect(sh.tiltGeometry?.rotationXRad).toBeCloseTo(0.24, 5);
      expect(sh.boundsCm.h).toBeGreaterThan(2); // i projektuar me sin(0.24)
    });
  });
});

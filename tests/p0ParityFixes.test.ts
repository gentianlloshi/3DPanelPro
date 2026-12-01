/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Teste unitare për 4 rregullimet P0 (Pariteti React ⇄ 3ds Max):
 * 1. `encodeLrgxRecipePayload` & `generateLrgxMaxScriptEmitter` (LRGX_GableEnds, Schema v4 params, LRGX_TopSlab)
 * 2. Kontrata right-handed (-Z_three -> -Max.Y, det = +1) te wardrobePayload, hallwayPayload, tvFurniturePayload & BUILD_PROJECT
 * 3. `OpenTower` me `hasCurvedEnd: true` te wardrobePayload (gjeometria e lakuar + ShtyllaKendore)
 * 4. `LinkageDoor` `generateMaxScriptEmitter` (pivot xInit + panelW/2, pos.z = 0/12, xhep i zgavruar 5-panelesh, Pivot & Slide 3-aksësh)
 */

import { describe, expect, it } from 'vitest';
import { createDefaultLrgxSettings, createRectangleOutline } from '../src/types/lrgx';
import { lrgxGableEndWalls, lrgxTopSlabData } from '../src/engine/lrgx/lrgxMath';
import { buildLrgxBuildingGroup } from '../src/components/lrgx/buildLrgxBuilding';
import { encodeLrgxRecipePayload, generateLrgxMaxScriptEmitter } from '../src/services/maxBridge';
import { disposeThreeSubtree } from '../src/utils/webglUtils';
import { WARDROBE_PRESETS } from '../src/config/wardrobePresets';
import { createWardrobeModule, type WardrobeConfig } from '../src/types/wardrobe';
import { buildWardrobePayload } from '../src/services/wardrobePayload';
import { INITIAL_HALLWAY_CONFIG } from '../src/config/hallwayPresets';
import { buildHallwayPayload } from '../src/services/hallwayPayload';
import { TV_FURNITURE_PRESETS } from '../src/config/tvFurniturePresets';
import { buildTvFurniturePayload } from '../src/services/tvFurniturePayload';
import { buildProjectPayload } from '../src/services/projectBuildRequest';
import { createEmptyProjectDocument, addModuleToProjectDocument } from '../src/services/projectDocumentStorage';
import { generateMaxScriptEmitter, solveLinkageSystem } from '../src/services/linkageDoorSolver';
import type { LinkageDoorInput } from '../src/types/linkageDoor';

describe('HAPI 1 — Rregullimet P0 (Pariteti React ⇄ 3ds Max)', () => {
  it('P0-1: encodeLrgxRecipePayload eksporton LRGX_GableEnds, LRGX_TopSlab, dhe të gjitha fushat Schema v4 në params + MaxScript', () => {
    const gableV4Settings = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 600),
      stories: 2,
      wallHeight: 270,
      wallThickness: 20,
      floors: true,
      floorThickness: 15,
      addCeilings: false,
      roof: 4, // Gable
      pitch: 30,
      overhang: 30,
      entranceSteps: true,
      entryDrop: 60,
      entryCount: 4,
      entryTread: 32,
      entryMargin: 25,
      entryLanding: 110,
      autoTerraces: true,
      terraceRail: 2,
      postSpacing: 120,
      infillSpacing: 12,
      levelsJSON: '[{"height":260}]',
      terracesJSON: '[{"level":1,"area":18}]',
    });

    const recipe = encodeLrgxRecipePayload(gableV4Settings);
    expect(recipe.schema).toBe(4);
    expect(recipe.units).toBe('cm');

    // Gable ends match lrgxGableEndWalls SSOT
    const expectedGables = lrgxGableEndWalls(gableV4Settings);
    expect(expectedGables).toHaveLength(2);
    expect(recipe.gableEndWalls).toEqual(expectedGables);
    expect(recipe.gableEndWalls[0].name).toBe('LRGX_GableEnds_1');
    expect(recipe.gableEndWalls[1].name).toBe('LRGX_GableEnds_2');
    expect(recipe.gableEndWalls[0].apexZCm).toBeGreaterThan(recipe.gableEndWalls[0].zBaseCm);

    // TopSlab included when addCeilings = false & roof != 2
    const expectedSlab = lrgxTopSlabData(gableV4Settings);
    expect(expectedSlab).not.toBeNull();
    expect(recipe.topSlab).toEqual(expectedSlab);

    // Three.js also includes LRGX_TopSlab & LRGX_GableEnds
    const group = buildLrgxBuildingGroup(gableV4Settings);
    expect(group.getObjectByName('LRGX_TopSlab')).toBeDefined();
    expect(group.getObjectByName('LRGX_GableEnds')).toBeDefined();
    disposeThreeSubtree(group);

    // Schema v4 fields preserved in params
    expect(recipe.params).toMatchObject({
      entranceSteps: true,
      entryDrop: 60,
      entryCount: 4,
      entryTread: 32,
      entryMargin: 25,
      entryLanding: 110,
      autoTerraces: true,
      terraceRail: 2,
      postSpacing: 120,
      infillSpacing: 12,
      levelsJSON: '[{"height":260}]',
      terracesJSON: '[{"level":1,"area":18}]',
    });

    // Flat roof (roof = 2) covers top slab when roofThickness > 0, no gables
    const flatRoofSettings = createDefaultLrgxSettings({ roof: 2, addCeilings: false, floors: true });
    const flatRecipe = encodeLrgxRecipePayload(flatRoofSettings);
    expect(flatRecipe.gableEndWalls).toHaveLength(0);
    expect(flatRecipe.topSlab).toBeNull();

    // Missing roof (roof = 1) keeps topSlab
    const noRoofSettings = createDefaultLrgxSettings({ roof: 1, floors: true });
    expect(encodeLrgxRecipePayload(noRoofSettings).topSlab?.name).toBe('LRGX_TopSlab');

    // Companion MaxScript builds Editable_Poly gable ends + TopSlab
    const maxScript = generateLrgxMaxScriptEmitter(gableV4Settings);
    expect(maxScript).toContain('LRGX_GableEnds_1');
    expect(maxScript).toContain('LRGX_GableEnds_2');
    expect(maxScript).toContain('convertToPoly');
    expect(maxScript).toContain('Shell innerAmount:');
    expect(maxScript).toContain('LRGX_TopSlab');
  });

  it('P0-2: wardrobePayload, hallwayPayload dhe tvFurniturePayload zbatojnë rreptësisht -Max.Y (det = +1)', () => {
    // 1. Wardrobe Straight Arm A
    const wrdCfg = WARDROBE_PRESETS[0].buildConfig();
    const wrdPayload = buildWardrobePayload(wrdCfg, true, { doorsOpen: true, doorsHidden: false });
    expect(wrdPayload.coordinateSystem).toBe('3dsMax_Zup_RightHanded');
    expect(wrdPayload.determinant).toBe(1);
    const wrdCarcass = wrdPayload.objects.find((o) => o.name === 'WRD_A_1_AnaMajtas')!;
    expect(wrdCarcass.boundsCm.y + wrdCarcass.boundsCm.d).toBeCloseTo(0, 3);
    expect(wrdCarcass.boundsCm.y).toBeLessThan(0);

    const wrdFront = wrdPayload.objects.find((o) => o.name === 'WRD_A_1_Kanata_1')!;
    expect(wrdFront.boundsCm.y + wrdFront.boundsCm.d).toBeLessThanOrEqual(-wrdCfg.modulesA[0].depthCm + 0.01);
    expect(wrdFront.hingePivotCm!.y).toBeCloseTo(-wrdCfg.modulesA[0].depthCm, 3);

    // 2. Hallway Arm A
    const hrwPayload = buildHallwayPayload(INITIAL_HALLWAY_CONFIG, true, { doorsOpen: true, doorsHidden: false });
    expect(hrwPayload.coordinateSystem).toBe('3dsMax_Zup_RightHanded');
    expect(hrwPayload.determinant).toBe(1);
    const hrwCarcass = hrwPayload.objects.find((o) => o.name === 'HRW_A_1_AnaMajtas')!;
    expect(hrwCarcass.boundsCm.y + hrwCarcass.boundsCm.d).toBeCloseTo(0, 3);
    expect(hrwCarcass.boundsCm.y).toBeLessThan(0);
    const hrwDoor = hrwPayload.objects.find((o) => o.name.startsWith('HRW_A_') && o.layer === 'dyer')!;
    expect(hrwDoor.boundsCm.y).toBeLessThan(0);

    // 3. TV Furniture
    const tvCfg = TV_FURNITURE_PRESETS[1].config;
    const tvPayload = buildTvFurniturePayload(tvCfg, true, { doorsOpen: true, doorsHidden: false });
    expect(tvPayload.coordinateSystem).toBe('3dsMax_Zup_RightHanded');
    expect(tvPayload.determinant).toBe(1);
    const tvCarcass = tvPayload.objects.find((o) => o.name === 'TV_LB_AnaMajtas')!;
    expect(tvCarcass.rotationDeg).toBe(0);
    expect(tvCarcass.boundsCm.y).toBeCloseTo(-tvCfg.depthCm, 3);
    expect(tvCarcass.boundsCm.y + tvCarcass.boundsCm.d).toBeCloseTo(0, 3);

    const tvDropDoor = tvPayload.objects.find((o) => o.name.includes('_KanataRrenese'))!;
    expect(tvDropDoor.boundsCm.y + tvDropDoor.boundsCm.d).toBeCloseTo(-tvCfg.depthCm, 3);
    expect(tvDropDoor.hingePivotCm!.y).toBeCloseTo(-tvCfg.depthCm, 3);

    // 4. Unified BUILD_PROJECT preserves -Max.Y in mm and adds rotationDeg for tvFurniture
    let doc = createEmptyProjectDocument('Test Right Handed 1:N');
    doc = addModuleToProjectDocument(doc, 'wardrobe', wrdCfg, 'Dollapi', { xMm: 0, yMm: 0, zMm: 0, rotationDeg: 0 });
    doc = addModuleToProjectDocument(doc, 'hallway', INITIAL_HALLWAY_CONFIG, 'Korridori', { xMm: 3000, yMm: 0, zMm: 0, rotationDeg: 0 });
    doc = addModuleToProjectDocument(doc, 'tvFurniture', tvCfg, 'TV', { xMm: 6000, yMm: 0, zMm: 0, rotationDeg: 0 });
    const proj = buildProjectPayload(doc, { doorsOpen: true, doorsHidden: false });
    expect(proj.determinant).toBe(1);
    const tvEntry = proj.entries.find((e) => e.vertical === 'tvFurniture')!;
    const tvLbMm = tvEntry.objectsMaxMm!.find((o) => o.name === 'TV_LB_AnaMajtas')!;
    expect(tvLbMm.rotationDeg).toBe(0);
    expect(tvLbMm.maxBoundsMm.yMm).toBeCloseTo(-tvCfg.depthCm * 10, 2);
  });

  it('P0-3: OpenTower me hasCurvedEnd=true serializon gjeometrinë e lakuar dhe ShtyllaKendore pa AnaDjathtas', () => {
    const baseCfg = WARDROBE_PRESETS[0].buildConfig();
    const curvedTower = createWardrobeModule('OpenTower', {
      id: 'wrd_curved_1',
      widthCm: 45,
      heightCm: 230,
      depthCm: 58,
      plinthCm: 8,
      hasCurvedEnd: true,
    });
    const cfg: WardrobeConfig = {
      ...baseCfg,
      layoutShape: 'Straight',
      wallLengthCm: 100,
      modulesA: [curvedTower],
      modulesB: [],
      modulesC: [],
    };

    const payload = buildWardrobePayload(cfg, true, { doorsOpen: false, doorsHidden: false });
    expect(payload.objects.some((o) => o.name === 'WRD_A_1_AnaDjathtas')).toBe(false);
    expect(payload.objects.some((o) => o.name === 'WRD_A_1_ShtyllaKendore')).toBe(true);

    const poshte = payload.objects.find((o) => o.name === 'WRD_A_1_Poshte')!;
    const lart = payload.objects.find((o) => o.name === 'WRD_A_1_Lart')!;
    expect(poshte.shape).toBe('curved');
    expect(lart.shape).toBe('curved');
    expect(poshte.curvedGeometry?.kind).toBe('rounded_end_panel');
    expect(poshte.curvedGeometry?.curveSegments).toBe(16);
    expect(poshte.curvedGeometry?.arcPointsCm).toHaveLength(17);
    expect(poshte.curvedGeometry?.radiusCm).toBeCloseTo(Math.min(45 * 0.45, 58 * 0.68), 3);

    const curvedShelves = payload.objects.filter((o) => o.name.includes('_Raft_') && o.shape === 'curved');
    expect(curvedShelves.length).toBeGreaterThan(0);
    expect(curvedShelves[0].curvedGeometry?.contourPointsCm.length).toBeGreaterThanOrEqual(20);
  });

  it('P0-4: generateMaxScriptEmitter te LinkageDoor rregullon pivot-in, xhepin 5-panelesh me zgavër dhe Pivot & Slide 3-aksësh', () => {
    const input: LinkageDoorInput = {
      L_clear: 2500,
      H_opening: 2700,
      isPocketMode: true,
      D_pocket: 700,
      hideFullyInPocket: true,
      panelCountMode: 'AUTO',
      hasCoverDoor: true,
      hasFloorStrip: true,
      openRatio: 0.0,
      coverDoorRatio: 1.0,
    };

    const sol = solveLinkageSystem(input);
    const msOpen = generateMaxScriptEmitter(input, sol, { doorsOpen: true, doorsHidden: false });

    // Pivot centered at xInit + (panelW * 0.5) & pocket base Dummy at Z = 0
    expect(msOpen).toContain('local xCenterClosed = xInit + (panelW * 0.5)');
    expect(msOpen).toContain('pos:[xCenterClosed, yCenter, bottomWheelGap]');
    expect(msOpen).toContain('Dummy name:"LinkageSystem_PocketCabinet" pos:[pocketD * 0.5, -(pocketW * 0.5), 0]');

    // Hollow 5-panel pocket construction + divider
    expect(msOpen).toContain('LinkageSystem_PocketBackWall');
    expect(msOpen).toContain('LinkageSystem_PocketTopCap');
    expect(msOpen).toContain('LinkageSystem_PocketLeftOuter');
    expect(msOpen).toContain('LinkageSystem_PocketRightOuter');
    expect(msOpen).toContain('LinkageSystem_PocketDivider');

    // 4-piece 20x40mm frame + glass + wheels + dampers + floor strip + flush handle
    expect(msOpen).toContain('LinkageSystem_StileLeft_');
    expect(msOpen).toContain('LinkageSystem_StileRight_');
    expect(msOpen).toContain('LinkageSystem_RailTop_');
    expect(msOpen).toContain('LinkageSystem_RailBottom_');
    expect(msOpen).toContain('LinkageSystem_Glass_');
    expect(msOpen).toContain('LinkageSystem_Wheel_');
    expect(msOpen).toContain('LinkageSystem_Damper_');
    expect(msOpen).toContain('LinkageSystem_FloorStrip');
    expect(msOpen).toContain('LinkageSystem_FlushHandle_1');

    // True 3-axis Pivot & Slide kinematics (X_Position, Y_Position, Z_Rotation = c/100 * pi/2)
    expect(msOpen).toContain('coverDoor.pos.controller.X_Position.controller = fcCoverX');
    expect(msOpen).toContain('coverDoor.pos.controller.Y_Position.controller = fcCoverY');
    expect(msOpen).toContain('coverDoor.rotation.controller.Z_Rotation.controller = fcCoverRotZ');
    expect(msOpen).toContain('(c / 100.0) * (pi / 2.0)');
    expect(msOpen).toContain('default:100');
  });
});

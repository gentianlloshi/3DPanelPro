/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  BASE_MODULE_METAS,
  BaseModuleType,
  CooktopVariant,
  CornerVariant,
  HandleType,
  KITCHEN_PRODUCTION_STANDARDS,
  ModularItem,
  WallModuleType,
  isTallModuleType,
} from '../src/types/kitchen';
import { buildKitchenConfigV2, extractFixturesFromConfig, type KitchenBuildConfig } from '../src/services/kitchenBuildRequest';
import { getKitchenModuleStructureSpec, resolveCooktopVariant } from '../src/services/kitchenInteriorSpec';
import { checkNoPartOverlaps, generatePartSpecs } from '../src/services/partSpecGenerator';
import { generateBomFromConfig } from '../src/services/bomCalculator';
import { summarizePreviewHandles } from '../src/components/PreviewMode3D';
import { createCooktopOvenPlaceholder3D } from '../src/services/ovenPlaceholder3D';
import { calculateCooktopOvenDrawerDimensions } from '../src/App';
import {
  applyEdgedFacesToGroup,
  removeEdgedFacesFromGroup,
  EDGED_FACE_OVERLAY_FLAG,
} from '../src/utils/threeEdgedFaces';

function makeMod(overrides: Partial<ModularItem> & { baseType: BaseModuleType }): ModularItem {
  const tall = isTallModuleType(overrides.baseType);
  const metaDefaultW = BASE_MODULE_METAS[overrides.baseType]?.defaultWidth ?? 60;
  return {
    id: `m_${overrides.baseType}_${overrides.widthCm ?? metaDefaultW}_${overrides.cornerVariant ?? 'std'}_${overrides.wallType ?? 'none'}`,
    baseType: overrides.baseType,
    widthCm: overrides.widthCm ?? metaDefaultW,
    heightCm: overrides.heightCm ?? (tall ? 217.8 : 82),
    depthCm: overrides.depthCm ?? 56,
    wallType: overrides.wallType ?? (tall || overrides.baseType === 'WallFiller' || overrides.baseType === 'EndPanel' ? 'None' : 'StandardDoor'),
    wallHeightCm: overrides.wallHeightCm ?? 72,
    wallDepthCm: overrides.wallDepthCm ?? 35,
    handle: overrides.handle ?? 'LinearBar',
    drawerCount: overrides.drawerCount,
    cooktopVariant: overrides.cooktopVariant,
    cornerVariant: overrides.cornerVariant,
    blindSide: overrides.blindSide,
    blindWidthCm: overrides.blindWidthCm,
    fillerWidthCm: overrides.fillerWidthCm,
    isFreestandingFridge: overrides.isFreestandingFridge,
    tallSlots: overrides.tallSlots,
    hasLedStrip: overrides.hasLedStrip ?? false,
    innerDrawerCount: overrides.innerDrawerCount,
    material: overrides.material,
    carcassMaterial: overrides.carcassMaterial,
  };
}

function makeConfig(
  modulesA: ModularItem[],
  overrides: Partial<KitchenBuildConfig> = {}
): KitchenBuildConfig {
  const totalW = modulesA.reduce((acc, m) => acc + m.widthCm, 0);
  return {
    modulesA,
    modulesB: [],
    modulesC: [],
    layoutShape: 'Straight',
    globalHandle: 'LinearBar',
    globalDoorStyle: 'Flat',
    globalMaterial: 'MatteAnthracite',
    plinthHeightCm: 10,
    worktopThicknessCm: 3.8,
    wallLengthCm: Math.max(60, totalW),
    ceilingHeightCm: 260,
    topBoxEnabled: false,
    ...overrides,
  };
}

const ALL_BASE_TYPES: BaseModuleType[] = [
  'StandardDoors',
  'DrawerPack',
  'SinkUnit',
  'CooktopUnit',
  'DishwasherPanel',
  'CornerBase',
  'BaseBlindCorner',
  'BaseDiagonalCorner',
  'BaseCornerBiFold',
  'BaseSpiceCabinet',
  'DustbinCabinet',
  'OpenShelfBase',
  'WallFiller',
  'EndPanel',
  'TallOvenTower',
  'TallFridge',
  'TallPantry',
  'TallDisplay',
];

const ACTIVE_WALL_TYPES: Exclude<WallModuleType, 'None'>[] = [
  'StandardDoor',
  'GlassCabinet',
  'HoodIntegrated',
  'OpenShelfWall',
  'LiftUp',
  'PocketDoors',
  'WallCorner',
];

const HANDLE_TYPES: HandleType[] = [
  'ProfileIncaso',
  'FingerPull',
  'GolaProfile',
  'LinearBar',
  'Knob',
];

describe('Kitchen Parity Suite (Spec ↔ PartSpec ↔ BOM ↔ 3D Preview)', () => {
  it('produces zero structural part overlaps for all 18 BaseModuleTypes', () => {
    for (const baseType of ALL_BASE_TYPES) {
      const mod = makeMod({ baseType });
      const config = makeConfig([mod]);
      const parts = generatePartSpecs(config);
      expect(parts.length).toBeGreaterThan(0);
      expect(checkNoPartOverlaps(parts)).toEqual([]);
    }
  });

  it('CooktopUnit oven_drawer emits 1 shallow drawer, 0 doors/hinges, 1 vented rail, 1 oven support shelf, 1 Gola track, and OVEN60 appliance', () => {
    const mod = makeMod({
      baseType: 'CooktopUnit',
      cooktopVariant: 'oven_drawer',
      widthCm: 60,
      wallType: 'None',
      handle: 'GolaProfile',
    });
    const spec = getKitchenModuleStructureSpec(mod);
    expect(spec.cooktop?.variant).toBe('oven_drawer');
    expect(spec.cooktop?.ovenNicheHeightCm).toBe(59.5);
    expect(spec.baseDrawerCount).toBe(1);
    expect(spec.baseDoors).toHaveLength(0);
    expect(spec.baseHingeCount).toBe(0);

    const config = makeConfig([mod], { globalHandle: 'GolaProfile' });
    const parts = generatePartSpecs(config);
    expect(checkNoPartOverlaps(parts)).toEqual([]);

    const drawerFront = parts.find((p) => p.id.endsWith('_drawer_fronts'));
    expect(drawerFront?.quantity).toBe(1);
    const ovenShelf = parts.find((p) => p.id === `p_${mod.id}_oven_shelf`);
    expect(ovenShelf).toBeDefined();
    expect(ovenShelf?.quantity).toBe(1);
    expect(ovenShelf?.operations.some((op) => op.kind === 'cutout')).toBe(true);
    expect(parts.some((p) => p.operations.some((op) => op.kind === 'hinge_cup'))).toBe(false);

    const fixtures = extractFixturesFromConfig(config);
    expect(fixtures.some((f) => f.typeId === 'HOB')).toBe(true);
    expect(fixtures.some((f) => f.typeId === 'OVEN60')).toBe(true);

    const bom = generateBomFromConfig(config);
    const ventedRails = bom.hardwareList.find((h) => h.name === 'Shina Sirtari me Ventilim');
    expect(ventedRails?.quantity).toBe(1);
    expect(bom.hardwareList.some((h) => h.name.startsWith('Mentesha'))).toBe(false);
    // 60cm module × 1 Gola U-channel below oven = 0.6m
    expect(bom.golaMeters).toBeCloseTo(0.6, 2);
    expect(bom.appliancesList.some((a) => a.type === 'OVEN60')).toBe(true);
    expect(bom.appliancesList.some((a) => a.type === 'HOB')).toBe(true);

    // Explicit App.tsx internal drawer & aligned front calculation matches spec + part specs
    const stdDims = calculateCooktopOvenDrawerDimensions({
      totalModuleHeightCm: 82,
      plinthHeightCm: 10,
      handle: 'LinearBar',
    });
    expect(stdDims.ovenOpeningHeightCm).toBe(59.5);
    expect(stdDims.enclosingPanelsThicknessCm).toBe(3.6);
    expect(stdDims.internalDrawerHeightCm).toBe(8.9);
    expect(stdDims.ovenNicheBottomCm).toBe(22.5);
    expect(stdDims.drawerFrontBottomCm).toBe(10.2);
    expect(stdDims.drawerFrontTopCm).toBe(22.1);
    expect(stdDims.drawerFrontHeightCm).toBe(11.9);

    const golaDims = calculateCooktopOvenDrawerDimensions({
      totalModuleHeightCm: 82,
      plinthHeightCm: 10,
      handle: 'GolaProfile',
    });
    expect(golaDims.internalDrawerHeightCm).toBe(spec.cooktop?.drawerCavityHeightCm);
    expect(golaDims.drawerFrontHeightCm).toBe(spec.cooktop?.drawerFrontHeightCm);
    expect(golaDims.drawerFrontTopCm).toBe(20.5);
    expect(golaDims.drawerFrontHeightCm).toBe(10.3);

    // Varying plinthHeightCm preserves zero overlaps and spec parity
    const tallPlinthMod = makeMod({
      baseType: 'CooktopUnit',
      cooktopVariant: 'oven_drawer',
      widthCm: 60,
      heightCm: calculateCooktopOvenDrawerDimensions({
        totalModuleHeightCm: 82,
        plinthHeightCm: 14,
        handle: 'LinearBar',
      }).totalModuleHeightCm,
      wallType: 'None',
      handle: 'LinearBar',
    });
    const tallPlinthParts = generatePartSpecs(makeConfig([tallPlinthMod], { plinthHeightCm: 14 }));
    expect(checkNoPartOverlaps(tallPlinthParts)).toEqual([]);
  });

  it('CooktopUnit two_drawers and legacy projects without cooktopVariant preserve 2 drawers, 2 rails, 2 Gola tracks, and no oven fixture', () => {
    for (const cooktopVariant of ['two_drawers', undefined] as Array<CooktopVariant | undefined>) {
      const mod = makeMod({
        baseType: 'CooktopUnit',
        cooktopVariant,
        widthCm: 60,
        wallType: 'None',
        handle: 'GolaProfile',
      });
      expect(resolveCooktopVariant(mod)).toBe('two_drawers');
      const spec = getKitchenModuleStructureSpec(mod);
      expect(spec.cooktop?.variant).toBe('two_drawers');
      expect(spec.baseDrawerCount).toBe(2);
      expect(spec.baseDoors).toHaveLength(0);

      const config = makeConfig([mod], { globalHandle: 'GolaProfile' });
      const parts = generatePartSpecs(config);
      expect(checkNoPartOverlaps(parts)).toEqual([]);
      expect(parts.find((p) => p.id.endsWith('_drawer_fronts'))?.quantity).toBe(2);
      expect(parts.find((p) => p.id === `p_${mod.id}_oven_shelf`)).toBeUndefined();

      const bom = generateBomFromConfig(config);
      expect(bom.hardwareList.find((h) => h.name === 'Shina Sirtari me Ventilim')?.quantity).toBe(2);
      expect(bom.golaMeters).toBeCloseTo(1.2, 2);
      expect(bom.appliancesList.some((a) => a.type === 'OVEN60')).toBe(false);
    }
  });

  it('builds a 3D oven placeholder within the CooktopUnit niche matching ovenOpeningHeightCm (59.5cm) only for oven_drawer', () => {
    const basicMat = new THREE.MeshBasicMaterial();
    const edgeMat = new THREE.LineBasicMaterial();
    const mats = {
      chassisMat: basicMat,
      inoxMat: basicMat,
      controlBandMat: basicMat,
      displayMat: basicMat,
      displayAccentMat: basicMat,
      glassMat: basicMat,
      rackMat: basicMat,
      edgeMat,
    };

    const ovenMod = makeMod({
      baseType: 'CooktopUnit',
      cooktopVariant: 'oven_drawer',
      widthCm: 60,
      depthCm: 56,
    });
    const ovenSpec = getKitchenModuleStructureSpec(ovenMod);
    expect(ovenSpec.cooktop?.ovenNicheHeightCm).toBe(KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm);

    const ovenGroup = createCooktopOvenPlaceholder3D({
      moduleId: ovenMod.id,
      widthCm: ovenMod.widthCm,
      depthCm: ovenMod.depthCm,
      cooktopSpec: ovenSpec.cooktop!,
      includeWireEdges: true,
      materials: mats,
    });
    expect(ovenGroup).not.toBeNull();
    expect(ovenGroup!.name).toBe('cooktop_oven_placeholder');
    expect(ovenGroup!.userData.ovenOpeningHeightCm).toBe(59.5);

    const bbox = new THREE.Box3().setFromObject(ovenGroup!);
    const heightCm = bbox.max.y - bbox.min.y;
    expect(heightCm).toBeLessThanOrEqual(KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm);
    expect(heightCm).toBeGreaterThanOrEqual(KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm - 0.5);
    expect(bbox.min.y).toBeGreaterThanOrEqual(ovenSpec.cooktop!.ovenNicheBottomCm);
    expect(bbox.max.y).toBeLessThanOrEqual(
      ovenSpec.cooktop!.ovenNicheBottomCm + KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm
    );

    const twoDrawerMod = makeMod({
      baseType: 'CooktopUnit',
      cooktopVariant: 'two_drawers',
      widthCm: 60,
      depthCm: 56,
    });
    const twoDrawerSpec = getKitchenModuleStructureSpec(twoDrawerMod);
    expect(
      createCooktopOvenPlaceholder3D({
        moduleId: twoDrawerMod.id,
        widthCm: twoDrawerMod.widthCm,
        depthCm: twoDrawerMod.depthCm,
        cooktopSpec: twoDrawerSpec.cooktop!,
        materials: mats,
      })
    ).toBeNull();

    basicMat.dispose();
    edgeMat.dispose();
  });

  it('TallOvenTower emits 2 separate hinge_cup doors, zero overlaps, and 4 Clip-Top hinges', () => {
    const mod = makeMod({ baseType: 'TallOvenTower', widthCm: 60, tallSlots: ['oven60', 'compact45'] });
    const config = makeConfig([mod]);
    const parts = generatePartSpecs(config);
    expect(checkNoPartOverlaps(parts)).toEqual([]);

    const lowerDoor = parts.find((p) => p.id === `p_${mod.id}_oven_lower_door`);
    const upperDoor = parts.find((p) => p.id === `p_${mod.id}_oven_upper_door`);
    expect(lowerDoor).toBeDefined();
    expect(upperDoor).toBeDefined();
    expect(lowerDoor?.operations.some((op) => op.kind === 'hinge_cup')).toBe(true);
    expect(upperDoor?.operations.some((op) => op.kind === 'hinge_cup')).toBe(true);

    const bom = generateBomFromConfig(config);
    const hinges = bom.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 110°');
    expect(hinges?.quantity).toBe(4);
  });

  it('TallPantry emits 5 shelves, 2 split doors, and 6 Clip-Top hinges', () => {
    const mod = makeMod({ baseType: 'TallPantry', widthCm: 60 });
    const config = makeConfig([mod]);
    const parts = generatePartSpecs(config);
    const shelves = parts.find((p) => p.id === `p_${mod.id}_shelves`);
    const doors = parts.find((p) => p.id === `p_${mod.id}_doors`);
    expect(shelves?.quantity).toBe(5);
    expect(doors?.quantity).toBe(2);
    expect(doors?.operations.some((op) => op.kind === 'hinge_cup')).toBe(true);

    const bom = generateBomFromConfig(config);
    const hinges = bom.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 110°');
    expect(hinges?.quantity).toBe(6);
  });

  it('TallDisplay emits 4 glass shelves (6mm), glass_frame with hinge_cup, and 4 alu profile hinges', () => {
    const mod = makeMod({ baseType: 'TallDisplay', widthCm: 60 });
    const config = makeConfig([mod]);
    const parts = generatePartSpecs(config);
    const shelves = parts.find((p) => p.id === `p_${mod.id}_shelves`);
    const frame = parts.find((p) => p.id === `p_${mod.id}_glass_frame`);
    expect(shelves?.role).toBe('glass');
    expect(shelves?.thicknessMm).toBe(6);
    expect(shelves?.quantity).toBe(4);
    expect(frame?.role).toBe('frame_profile');
    expect(frame?.operations.some((op) => op.kind === 'hinge_cup')).toBe(true);

    const bom = generateBomFromConfig(config);
    const aluHinges = bom.hardwareList.find((h) => h.name === 'Mentesha Blum për Profil Alumini');
    expect(aluHinges?.quantity).toBe(4);
  });

  it('TallFridge emits 6 hinges when integrated (with only 1 structural shelf above fridge cavity, no freezerTopCm divider) and 2 hinges when freestanding', () => {
    const integrated = makeMod({ baseType: 'TallFridge', widthCm: 60, isFreestandingFridge: false });
    const freestanding = makeMod({ baseType: 'TallFridge', widthCm: 60, isFreestandingFridge: true });

    const intSpec = getKitchenModuleStructureSpec(integrated);
    const expectedFridgeTopCm =
      KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm + KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
    expect(intSpec.baseShelves.count).toBe(1);
    expect(intSpec.baseShelves.levelCms).toEqual([expectedFridgeTopCm]);

    const intParts = generatePartSpecs(makeConfig([integrated]));
    expect(checkNoPartOverlaps(intParts)).toEqual([]);

    const bomInt = generateBomFromConfig(makeConfig([integrated]));
    const bomFree = generateBomFromConfig(makeConfig([freestanding]));

    expect(bomInt.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 110°')?.quantity).toBe(6);
    expect(bomFree.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 110°')?.quantity).toBe(2);
  });

  it('propagates CarcassMaterial independently from facade material across PartSpec and KitchenConfigV2', () => {
    const mod = makeMod({
      baseType: 'StandardDoors',
      widthCm: 60,
      material: 'MatteAnthracite',
      carcassMaterial: 'LightGrey',
    });
    const config = makeConfig([mod], {
      globalMaterial: 'MatteAnthracite',
      globalCarcassMaterial: 'White',
    });
    const parts = generatePartSpecs(config);
    expect(checkNoPartOverlaps(parts)).toEqual([]);
    const sidePanels = parts.find((p) => p.id === `p_${mod.id}_sides`);
    const doors = parts.find((p) => p.id === `p_${mod.id}_doors`);
    expect(sidePanels?.materialId).toBe('carcass_LightGrey');
    expect(doors?.materialId).toBe('MatteAnthracite');

    const v2 = buildKitchenConfigV2(config);
    expect(v2.globals.carcassMaterial).toBe('White');
    const modFinish = v2.runs.A[0].finish as { carcass?: string; front?: string };
    expect(modFinish.carcass).toBe('LightGrey');
    expect(modFinish.front).toBe('MatteAnthracite');

    const fallbackMod = makeMod({ baseType: 'StandardDoors', widthCm: 60 });
    const fallbackParts = generatePartSpecs(
      makeConfig([fallbackMod], { globalCarcassMaterial: 'CashmereBeige' })
    );
    expect(fallbackParts.find((p) => p.id === `p_${fallbackMod.id}_sides`)?.materialId).toBe(
      'carcass_CashmereBeige'
    );
  });

  it('CornerBase variants emit correct shelves, LeMans kit, and 45-deg vs 110-deg hinges', () => {
    const variants: CornerVariant[] = ['meeting', 'blind', 'diagonal', 'leMans'];
    for (const variant of variants) {
      const mod = makeMod({ baseType: 'CornerBase', widthCm: 90, wallType: 'None', cornerVariant: variant });
      const config = makeConfig([mod]);
      const parts = generatePartSpecs(config);
      expect(checkNoPartOverlaps(parts)).toEqual([]);

      const shelf = parts.find((p) => p.id === `p_${mod.id}_shelf`);
      const door = parts.find((p) => p.id === `p_${mod.id}_doors`);
      expect(door?.operations.some((op) => op.kind === 'hinge_cup')).toBe(true);

      const bom = generateBomFromConfig(config);
      if (variant === 'leMans') {
        expect(shelf).toBeUndefined();
        expect(bom.hardwareList.find((h) => h.name === 'Mekanizëm Këndor LeMans II')?.quantity).toBe(1);
      } else {
        expect(shelf?.quantity).toBe(1);
      }

      if (variant === 'diagonal') {
        expect(bom.hardwareList.find((h) => h.name === 'Mentesha Këndore Blum 45°')?.quantity).toBe(2);
      } else {
        expect(bom.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 110°')?.quantity).toBe(2);
      }
    }
  });

  it('handles all 7 active WallModuleTypes with partition/bay-split shelves >= 80cm and exact hinges', () => {
    for (const wallType of ACTIVE_WALL_TYPES) {
      const mod60 = makeMod({ baseType: 'StandardDoors', widthCm: 60, wallType });
      const mod80 = makeMod({ baseType: 'StandardDoors', widthCm: 80, wallType });
      const parts60 = generatePartSpecs(makeConfig([mod60]));
      const parts80 = generatePartSpecs(makeConfig([mod80]));
      expect(checkNoPartOverlaps(parts60)).toEqual([]);
      expect(checkNoPartOverlaps(parts80)).toEqual([]);

      const shouldPartition80 =
        wallType === 'StandardDoor' ||
        wallType === 'GlassCabinet' ||
        wallType === 'OpenShelfWall' ||
        wallType === 'PocketDoors';
      const part80 = parts80.find((p) => p.id === `p_${mod80.id}_wall_partition`);
      if (shouldPartition80) {
        expect(part80).toBeDefined();
        const shelves60 = parts60.find((p) => p.id === `p_${mod60.id}_wall_shelves`)!;
        const shelves80 = parts80.find((p) => p.id === `p_${mod80.id}_wall_shelves`)!;
        expect(shelves80.quantity).toBe(shelves60.quantity * 2);
      } else {
        expect(part80).toBeUndefined();
      }
    }

    const glass60Bom = generateBomFromConfig(makeConfig([makeMod({ baseType: 'DishwasherPanel', widthCm: 60, wallType: 'GlassCabinet' })]));
    const glass80Bom = generateBomFromConfig(makeConfig([makeMod({ baseType: 'CooktopUnit', widthCm: 80, wallType: 'GlassCabinet' })]));
    expect(glass60Bom.hardwareList.find((h) => h.name === 'Mentesha Blum për Profil Alumini')?.quantity).toBe(2);
    expect(glass80Bom.hardwareList.find((h) => h.name === 'Mentesha Blum për Profil Alumini')?.quantity).toBe(4);

    const glass80Parts = generatePartSpecs(makeConfig([makeMod({ baseType: 'CooktopUnit', widthCm: 80, wallType: 'GlassCabinet' })]));
    expect(glass80Parts.find((p) => p.id.endsWith('_wall_shelves'))?.thicknessMm).toBe(6);

    const wallCornerBom = generateBomFromConfig(
      makeConfig([makeMod({ baseType: 'CooktopUnit', widthCm: 80, wallType: 'WallCorner' })])
    );
    expect(wallCornerBom.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 110°')?.quantity).toBe(2);
  });

  it('TopBox emits hollow panels, center partition >= 80cm, matching hinges, and zero overlaps', () => {
    const mod60 = makeMod({ baseType: 'CooktopUnit', widthCm: 60, wallType: 'HoodIntegrated' });
    const mod80 = makeMod({ baseType: 'CooktopUnit', widthCm: 80, wallType: 'HoodIntegrated' });

    const parts60 = generatePartSpecs(makeConfig([mod60], { topBoxEnabled: true, ceilingHeightCm: 260 }));
    const parts80 = generatePartSpecs(makeConfig([mod80], { topBoxEnabled: true, ceilingHeightCm: 260 }));

    expect(checkNoPartOverlaps(parts60)).toEqual([]);
    expect(checkNoPartOverlaps(parts80)).toEqual([]);

    expect(parts60.some((p) => p.id.endsWith('_topbox_tb') && p.role === 'top')).toBe(true);
    expect(parts60.some((p) => p.id.endsWith('_topbox_sides'))).toBe(true);
    expect(parts60.some((p) => p.id.endsWith('_topbox_back'))).toBe(true);
    expect(parts60.some((p) => p.id.endsWith('_topbox_partition'))).toBe(false);
    expect(parts80.some((p) => p.id.endsWith('_topbox_partition'))).toBe(true);

    const bom60 = generateBomFromConfig(makeConfig([mod60], { topBoxEnabled: true, ceilingHeightCm: 260 }));
    const bom80 = generateBomFromConfig(makeConfig([mod80], { topBoxEnabled: true, ceilingHeightCm: 260 }));
    // HoodIntegrated has 0 wall hinges, CooktopUnit has 0 base hinges -> only TopBox hinges
    expect(bom60.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 110°')?.quantity).toBe(2);
    expect(bom80.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 110°')?.quantity).toBe(4);
  });

  it('guarantees every hinge_cup PartSpec has corresponding hinges in BOM hardwareList', () => {
    const hingeCases: ModularItem[] = [
      makeMod({ baseType: 'StandardDoors', widthCm: 60, wallType: 'StandardDoor' }),
      makeMod({ baseType: 'StandardDoors', widthCm: 80, wallType: 'GlassCabinet' }),
      makeMod({ baseType: 'SinkUnit', widthCm: 80, wallType: 'WallCorner' }),
      makeMod({ baseType: 'CornerBase', widthCm: 90, wallType: 'None', cornerVariant: 'diagonal' }),
      makeMod({ baseType: 'CornerBase', widthCm: 90, wallType: 'None', cornerVariant: 'blind' }),
      makeMod({ baseType: 'BaseBlindCorner', widthCm: 105, wallType: 'None' }),
      makeMod({ baseType: 'BaseDiagonalCorner', widthCm: 90, wallType: 'None' }),
      makeMod({ baseType: 'BaseCornerBiFold', widthCm: 90, wallType: 'None' }),
      makeMod({ baseType: 'TallOvenTower', widthCm: 60 }),
      makeMod({ baseType: 'TallPantry', widthCm: 60 }),
      makeMod({ baseType: 'TallDisplay', widthCm: 60 }),
      makeMod({ baseType: 'TallFridge', widthCm: 60, isFreestandingFridge: false }),
      makeMod({ baseType: 'TallFridge', widthCm: 60, isFreestandingFridge: true }),
    ];

    for (const mod of hingeCases) {
      const config = makeConfig([mod], { topBoxEnabled: true, ceilingHeightCm: 260 });
      const parts = generatePartSpecs(config);
      const hasHingeCupPart = parts.some((p) => p.operations.some((op) => op.kind === 'hinge_cup'));
      expect(hasHingeCupPart).toBe(true);

      const bom = generateBomFromConfig(config);
      const totalHingeQty = bom.hardwareList
        .filter((h) => h.name.startsWith('Mentesha'))
        .reduce((sum, h) => sum + h.quantity, 0);
      expect(totalHingeQty).toBeGreaterThan(0);
    }
  });

  it('keeps summarizePreviewHandles outOfBoundsCount === 0 across every base module type × all 5 handle types', () => {
    for (const baseType of ALL_BASE_TYPES) {
      const cooktopVariants: Array<CooktopVariant | undefined> =
        baseType === 'CooktopUnit' ? ['oven_drawer', 'two_drawers'] : [undefined];
      for (const cooktopVariant of cooktopVariants) {
        for (const handle of HANDLE_TYPES) {
          const mod = makeMod({
            baseType,
            cooktopVariant,
            handle,
            wallType: isTallModuleType(baseType) || baseType === 'WallFiller' || baseType === 'EndPanel'
              ? 'None'
              : 'StandardDoor',
          });
          const summary = summarizePreviewHandles({
            layoutShape: 'Straight',
            modulesA: [mod],
            plinthHeightCm: 10,
            worktopThicknessCm: 3.8,
            globalHandle: handle,
          });
          expect(summary.outOfBoundsCount).toBe(0);
        }
      }
    }
  });

  it('attaches and cleanly removes Edged Faces LineSegments overlays on Three.js meshes without duplication', () => {
    const group = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x2b2d35 });
    const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(60, 72, 56), boxMat);
    const knobMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2, 16), boxMat);
    group.add(boxMesh, knobMesh);

    const attachedCount = applyEdgedFacesToGroup(group, true);
    expect(attachedCount).toBe(2);
    expect(boxMesh.children.filter((c) => c.userData?.[EDGED_FACE_OVERLAY_FLAG])).toHaveLength(1);
    expect(knobMesh.children.filter((c) => c.userData?.[EDGED_FACE_OVERLAY_FLAG])).toHaveLength(1);
    const boxOverlay = boxMesh.children[0] as THREE.LineSegments;
    expect(boxOverlay).toBeInstanceOf(THREE.LineSegments);
    expect(boxOverlay.geometry).toBeInstanceOf(THREE.EdgesGeometry);

    // Re-applying should not duplicate overlays
    applyEdgedFacesToGroup(group, true);
    expect(boxMesh.children.filter((c) => c.userData?.[EDGED_FACE_OVERLAY_FLAG])).toHaveLength(1);

    // Disabling removes all overlays cleanly
    const disabledCount = applyEdgedFacesToGroup(group, false);
    expect(disabledCount).toBe(0);
    expect(boxMesh.children).toHaveLength(0);
    expect(knobMesh.children).toHaveLength(0);

    removeEdgedFacesFromGroup(group);
    boxMesh.geometry.dispose();
    knobMesh.geometry.dispose();
    boxMat.dispose();
  });

  it('BaseBlindCorner emits blind panel, filler strip, 406mm door (for 105cm), and blind-corner hinges', () => {
    const mod = makeMod({
      baseType: 'BaseBlindCorner',
      widthCm: 105,
      blindSide: 'left',
      blindWidthCm: 60,
      fillerWidthCm: 4,
      wallType: 'None',
    });
    const config = makeConfig([mod]);
    const parts = generatePartSpecs(config);
    expect(checkNoPartOverlaps(parts)).toEqual([]);

    expect(parts.find((p) => p.id === `p_${mod.id}_blind_panel`)?.widthMm).toBe(600);
    expect(parts.find((p) => p.id === `p_${mod.id}_blind_filler`)?.widthMm).toBe(40);
    const door = parts.find((p) => p.id === `p_${mod.id}_doors`);
    expect(door?.widthMm).toBe(406);
    expect(door?.operations.some((op) => op.kind === 'hinge_cup')).toBe(true);

    const bom = generateBomFromConfig(config);
    expect(bom.hardwareList.find((h) => h.name === 'Mentesha Këndore Blind 90°–95°')?.quantity).toBe(2);

    const blindJPull = generateBomFromConfig(makeConfig([{ ...mod, handle: 'ProfileIncaso' }]));
    expect(blindJPull.hardwareList.find((h) => h.name === 'Profil Alumini J-Pull')?.quantity).toBeCloseTo(0.41, 2);
  });

  it('BaseDiagonalCorner emits CNC pentagonal bottom/top/shelf, 445mm 45-deg door, 3-piece plinth, and 45-deg hinges', () => {
    const mod = makeMod({ baseType: 'BaseDiagonalCorner', widthCm: 90, wallType: 'None' });
    const config = makeConfig([mod]);
    const parts = generatePartSpecs(config);
    expect(checkNoPartOverlaps(parts)).toEqual([]);

    const diagCutOp = parts.find((p) => p.id === `p_${mod.id}_bottom`)?.operations.find((o) => o.kind === 'cutout');
    expect(diagCutOp?.lengthMm).toBe(340);
    expect(diagCutOp?.widthMm).toBe(340);
    expect(parts.find((p) => p.id === `p_${mod.id}_rails`)?.role).toBe('top');
    expect(parts.find((p) => p.id === `p_${mod.id}_shelf`)?.quantity).toBe(1);
    expect(parts.find((p) => p.id === `p_${mod.id}_doors`)?.widthMm).toBe(445);
    expect(parts.find((p) => p.id === `p_${mod.id}_plinth`)?.quantity).toBe(3);

    const bom = generateBomFromConfig(config);
    expect(bom.hardwareList.find((h) => h.name === 'Mentesha Këndore Blum 45°')?.quantity).toBe(2);
  });

  it('BaseCornerBiFold emits CNC L-shape slabs, 2x320mm bi-fold doors, 2-piece L-plinth, 165-deg + 135-deg hinges, and 1 handle', () => {
    const mod = makeMod({ baseType: 'BaseCornerBiFold', widthCm: 90, wallType: 'None', handle: 'LinearBar' });
    const config = makeConfig([mod]);
    const parts = generatePartSpecs(config);
    expect(checkNoPartOverlaps(parts)).toEqual([]);

    const biFoldBot = parts.find((p) => p.id === `p_${mod.id}_bottom`);
    expect(biFoldBot?.partName).toContain('L');
    expect(biFoldBot?.operations[0]?.lengthMm).toBe(340);
    const doors = parts.find((p) => p.id === `p_${mod.id}_doors`);
    expect(doors?.quantity).toBe(2);
    expect(doors?.widthMm).toBe(320);
    const biFoldPlinth = parts.find((p) => p.id === `p_${mod.id}_plinth`);
    expect(biFoldPlinth?.quantity).toBe(2);
    expect(biFoldPlinth?.lengthMm).toBe(390);

    const bom = generateBomFromConfig(config);
    expect(bom.hardwareList.find((h) => h.name === 'Mentesha Blum Clip-Top 165°–170°')?.quantity).toBe(2);
    expect(bom.hardwareList.find((h) => h.name === 'Mentesha Bi-Fold 135°')?.quantity).toBe(2);
    expect(bom.hardwareList.find((h) => h.name === 'Dorezë Shufër Lineare')?.quantity).toBe(1);
  });

  it('BaseSpiceCabinet and DustbinCabinet emit 0 shelves, 0 hinges, pull-out front, and mechanism BOM hardware', () => {
    const spice = makeMod({ baseType: 'BaseSpiceCabinet', widthCm: 20, wallType: 'None' });
    const dustbin45 = makeMod({ baseType: 'DustbinCabinet', widthCm: 45, wallType: 'None' });
    const dustbin60 = makeMod({ baseType: 'DustbinCabinet', widthCm: 60, wallType: 'None' });

    const spiceParts = generatePartSpecs(makeConfig([spice]));
    expect(checkNoPartOverlaps(spiceParts)).toEqual([]);
    expect(spiceParts.find((p) => p.id === `p_${spice.id}_shelf`)).toBeUndefined();
    expect(spiceParts.some((p) => p.operations.some((op) => op.kind === 'hinge_cup'))).toBe(false);

    const spiceBom = generateBomFromConfig(makeConfig([spice]));
    expect(spiceBom.hardwareList.find((h) => h.name === 'Shportë Metalike Erëzuesi (3 Kate)')?.quantity).toBe(1);
    expect(spiceBom.hardwareList.find((h) => h.name === 'Shina Teleskopike me Amortizim (Erëzues)')?.quantity).toBe(1);
    expect(spiceBom.hardwareList.some((h) => h.name.startsWith('Mentesha'))).toBe(false);

    const dustBom45 = generateBomFromConfig(makeConfig([dustbin45]));
    expect(dustBom45.hardwareList.find((h) => h.name === 'Mekanizëm Teleskopik Koshash (40kg Soft-Close)')?.quantity).toBe(1);
    expect(dustBom45.hardwareList.find((h) => h.name === 'Kosh Plastik Riciklimi (16L)')?.quantity).toBe(2);

    const dustBom60 = generateBomFromConfig(makeConfig([dustbin60]));
    expect(dustBom60.hardwareList.find((h) => h.name === 'Kosh Plastik Riciklimi (20L)')?.quantity).toBe(2);
  });

  it('DrawerPack (3 drawers) emits 1+2 asymmetric drawer fronts (136mm shallow + 2x286mm deep) and SinkUnit uses 2 rails + 200mm plumbing back + aluminum liner', () => {
    const dp3 = makeMod({ baseType: 'DrawerPack', widthCm: 60, drawerCount: 3, wallType: 'None' });
    const dpParts = generatePartSpecs(makeConfig([dp3]));
    expect(checkNoPartOverlaps(dpParts)).toEqual([]);
    const shallowFront = dpParts.find((p) => p.id === `p_${dp3.id}_drawer_fronts`);
    const deepFront = dpParts.find((p) => p.id === `p_${dp3.id}_drawer_fronts_deep`);
    expect(shallowFront?.quantity).toBe(1);
    expect(shallowFront?.lengthMm).toBe(136);
    expect(deepFront?.quantity).toBe(2);
    expect(deepFront?.lengthMm).toBe(286);

    const sink = makeMod({ baseType: 'SinkUnit', widthCm: 80, wallType: 'None' });
    const sinkConfig = makeConfig([sink]);
    const sinkParts = generatePartSpecs(sinkConfig);
    expect(checkNoPartOverlaps(sinkParts)).toEqual([]);
    expect(sinkParts.find((p) => p.id === `p_${sink.id}_bottom`)).toBeDefined();
    expect(sinkParts.find((p) => p.id === `p_${sink.id}_rails`)?.role).toBe('rail');
    expect(sinkParts.find((p) => p.id === `p_${sink.id}_rails`)?.quantity).toBe(2);
    const plumbBack = sinkParts.find((p) => p.id === `p_${sink.id}_back_plumbing`);
    expect(plumbBack?.lengthMm).toBe(200);
    expect(plumbBack?.operations.some((op) => op.kind === 'cutout')).toBe(true);

    const sinkBom = generateBomFromConfig(sinkConfig);
    expect(sinkBom.hardwareList.find((h) => h.name === 'Pllakë Alumini Për Fund Lavamani')?.quantity).toBe(1);
  });
});

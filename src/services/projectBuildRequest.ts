/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CuttablePanelPart } from '../types/cutList';
import type { FactoryProfile } from '../types/factory';
import {
  BUILD_PROJECT_SCHEMA,
  type BuildProjectBoundsMm,
  type BuildProjectEntry,
  type BuildProjectPayload,
  type MaxCoordinatesMm,
  type ProjectDocument,
  type ProjectRotationDeg,
  type ProjectScenePlacement,
  type ProjectVerticalKind,
} from '../types/projectDocument';
import { generateBomFromConfig, type HardwareItem } from './bomCalculator';
import {
  hallwayCuttingPiecesToCuttableParts,
  kitchenCuttingPiecesToCuttableParts,
  tvFurnitureCuttingPiecesToCuttableParts,
  wardrobeCuttingPiecesToCuttableParts,
} from './cutListAdapter';
import { generateHallwayBom } from './hallwayBom';
import { buildHallwayPayload } from './hallwayPayload';
import { buildKitchenPayload } from './kitchenBuildRequest';
import { validateKitchenReport, validateKitchenV2 } from './kitchenValidation';
import { buildSolvedLinkageSpec, solveLinkageSystem, generateLinkageBom } from './linkageDoorSolver';
import { generateTvFurnitureBom } from './tvFurnitureBom';
import { buildTvFurniturePayload } from './tvFurniturePayload';
import { generateWardrobeBom } from './wardrobeBom';
import { buildWardrobePayload } from './wardrobePayload';

const ALLOWED_ROTATIONS = new Set<ProjectRotationDeg>([0, 90, 180, 270]);

function normalizeZero(val: number): number {
  return val === 0 ? 0 : val;
}

/**
 * Konverton centimetrat në milimetra me saktësi të pastër (`× 10`, pa zhurmë float).
 */
export function cmToMm(cm: number): number {
  if (!Number.isFinite(cm)) {
    throw new Error(`Vlera në cm është e pavlefshme: ${String(cm)}`);
  }
  return normalizeZero(Math.round(cm * 10 * 1000) / 1000);
}

/**
 * Validon pozicionimin në sistemin Y-up (mm) përpara konvertimit.
 */
export function assertValidScenePlacement(
  placement: ProjectScenePlacement,
  contextLabel = 'placement'
): ProjectScenePlacement {
  if (!placement || typeof placement !== 'object') {
    throw new Error(`Pozicionimi (${contextLabel}) mungon ose është i pavlefshëm.`);
  }
  const { xMm, yMm, zMm, rotationDeg } = placement;
  if (!Number.isFinite(xMm) || !Number.isFinite(yMm) || !Number.isFinite(zMm)) {
    throw new Error(`Koordinatat e pozicionimit (${contextLabel}) duhet të jenë numra të fundëm në mm.`);
  }
  if (!ALLOWED_ROTATIONS.has(rotationDeg)) {
    throw new Error(
      `Rrotullimi (${String(rotationDeg)}) te ${contextLabel} duhet të jetë 0, 90, 180 ose 270 gradë.`
    );
  }
  return {
    xMm: normalizeZero(Math.round(xMm * 1000) / 1000),
    yMm: normalizeZero(Math.round(yMm * 1000) / 1000),
    zMm: normalizeZero(Math.round(zMm * 1000) / 1000),
    rotationDeg,
  };
}

/**
 * Konverton pozicionimin nga Three.js `Y-up` (mm) në 3ds Max `Z-up` (mm).
 * Rregulli i prerë *right-handed* (det = +1, pa pasqyrim):
 *   (Max.X, Max.Y, Max.Z) = (xMm, -zMm, yMm)
 */
export function convertThreeYUpToMaxZUp(placement: ProjectScenePlacement): MaxCoordinatesMm {
  const valid = assertValidScenePlacement(placement);
  return {
    xMm: normalizeZero(valid.xMm),
    yMm: normalizeZero(-valid.zMm),
    zMm: normalizeZero(valid.yMm),
    rotationZDeg: valid.rotationDeg,
    determinant: 1,
  };
}

/**
 * Konvertimi i anasjelltë: nga 3ds Max `Z-up` (mm) përsëri në Three.js `Y-up` (mm).
 */
export function convertMaxZUpToThreeYUp(maxCoords: {
  xMm: number;
  yMm: number;
  zMm: number;
  rotationZDeg: ProjectRotationDeg;
}): ProjectScenePlacement {
  if (
    !Number.isFinite(maxCoords.xMm) ||
    !Number.isFinite(maxCoords.yMm) ||
    !Number.isFinite(maxCoords.zMm) ||
    !ALLOWED_ROTATIONS.has(maxCoords.rotationZDeg)
  ) {
    throw new Error('Koordinatat Z-up të 3ds Max janë të pavlefshme.');
  }
  return {
    xMm: normalizeZero(maxCoords.xMm),
    yMm: normalizeZero(maxCoords.zMm),
    zMm: normalizeZero(-maxCoords.yMm),
    rotationDeg: maxCoords.rotationZDeg,
  };
}

/**
 * Shkallëzon kutinë kufizuese nga `cm` (në Y-up/lokale të payload-it) në `mm`
 * duke zbatuar transformimin (Max.X, Max.Y, Max.Z) = (xMm, -zMm, yMm) mbi koordinatat lokale.
 * Shënim: në payload-et tona (`wardrobePayload`, `hallwayPayload`, `tvFurniturePayload`),
 * `boundsCm` ruhet tashmë me akset lokale `(x=gjerësia, y=thellësia, z=lartësia)` në `cm`,
 * kështu konvertimi i tyre i drejtpërdrejtë në `mm` kryhet para aplikimit të origjinës së projektit.
 */
export function convertLocalCmBoundsToMm(boundsCm: {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
}): BuildProjectBoundsMm {
  return {
    xMm: cmToMm(boundsCm.x),
    yMm: cmToMm(boundsCm.y),
    zMm: cmToMm(boundsCm.z),
    wMm: cmToMm(boundsCm.w),
    dMm: cmToMm(boundsCm.d),
    hMm: cmToMm(boundsCm.h),
  };
}

/**
 * Ndërton kontratën e plotë `BUILD_PROJECT` (`units: 'mm'`, `determinant: 1`)
 * nga një `ProjectDocument` (`1:N`) për të gjitha vertikalet.
 */
export function buildProjectPayload(doc: ProjectDocument): BuildProjectPayload {
  if (!doc || typeof doc !== 'object' || !doc.id || !doc.name) {
    throw new Error('ProjectDocument nuk është i vlefshëm (mungon id ose emri).');
  }

  const kitchens = Array.isArray(doc.kitchens) ? doc.kitchens : [];
  const wardrobes = Array.isArray(doc.wardrobes) ? doc.wardrobes : [];
  const hallways = Array.isArray(doc.hallways) ? doc.hallways : [];
  const tvFurnitures = Array.isArray(doc.tvFurnitures) ? doc.tvFurnitures : [];
  const linkageDoors = Array.isArray(doc.linkageDoors) ? doc.linkageDoors : [];

  const totalVerticalInstances =
    kitchens.length +
    wardrobes.length +
    hallways.length +
    tvFurnitures.length +
    linkageDoors.length;

  if (totalVerticalInstances === 0) {
    throw new Error('Projekti i unifikuar nuk përmban asnjë modul për ndërtim.');
  }

  const entries: BuildProjectEntry[] = [];
  let totalModules = 0;
  let totalParts = 0;

  // 1. Kuzhinat (cm -> mm + Y-up -> Z-up)
  for (const item of kitchens) {
    const placement = assertValidScenePlacement(item.placement, item.label || item.id);
    const maxTransform = convertThreeYUpToMaxZUp(placement);
    const kReport = validateKitchenReport(item.config);
    if (!kReport.valid) {
      throw new Error(`Kuzhina "${item.label || item.id}": ${kReport.errors[0].message}`);
    }
    const kPayload = buildKitchenPayload(item.config);
    const kV2Report = validateKitchenV2(kPayload);
    if (!kV2Report.valid) {
      throw new Error(`Kuzhina "${item.label || item.id}": ${kV2Report.errors[0].message}`);
    }
    const bom = generateBomFromConfig(item.config);
    const modCount =
      item.config.modulesA.length +
      (item.config.layoutShape !== 'Straight' ? item.config.modulesB.length : 0) +
      (item.config.layoutShape === 'UShape' ? item.config.modulesC.length : 0) +
      (item.config.islands?.length ?? 0);
    const partCount = bom.cuttingList.reduce((sum, p) => sum + p.quantity, 0);

    totalModules += modCount;
    totalParts += partCount;

    entries.push({
      instanceId: item.id,
      label: item.label || 'Kuzhina',
      vertical: 'kitchen',
      sourceUnits: 'cm',
      placementThreeYUpMm: placement,
      maxTransform,
      moduleCount: modCount,
      partCount,
      verticalPayload: {
        ...kPayload,
        sourceUnits: 'cm',
        targetUnits: 'mm',
        wallLengthMm: cmToMm(item.config.wallLengthCm),
        ceilingHeightMm: cmToMm(item.config.ceilingHeightCm ?? 260),
        plinthHeightMm: cmToMm(item.config.plinthHeightCm),
        worktopThicknessMm: cmToMm(item.config.worktopThicknessCm),
      },
    });
  }

  // 2. Dollapët (cm -> mm + Y-up -> Z-up)
  for (const item of wardrobes) {
    const placement = assertValidScenePlacement(item.placement, item.label || item.id);
    const maxTransform = convertThreeYUpToMaxZUp(placement);
    const wPayload = buildWardrobePayload(item.config);
    const modCount =
      item.config.modulesA.length +
      (item.config.layoutShape !== 'Straight' ? item.config.modulesB.length : 0) +
      (item.config.layoutShape === 'UShape' ? item.config.modulesC.length : 0);
    const partCount = wPayload.bomTotalPieceCount;

    totalModules += modCount;
    totalParts += partCount;

    entries.push({
      instanceId: item.id,
      label: item.label || 'Dollap',
      vertical: 'wardrobe',
      sourceUnits: 'cm',
      placementThreeYUpMm: placement,
      maxTransform,
      moduleCount: modCount,
      partCount,
      objectsMaxMm: wPayload.objects.map((o) => ({
        name: o.name,
        layer: o.layer,
        materialId: o.materialId,
        maxBoundsMm: convertLocalCmBoundsToMm(o.boundsCm),
      })),
      verticalPayload: wPayload as unknown as Record<string, unknown>,
    });
  }

  // 3. Garderobat e Korridorit (cm -> mm + Y-up -> Z-up)
  for (const item of hallways) {
    const placement = assertValidScenePlacement(item.placement, item.label || item.id);
    const maxTransform = convertThreeYUpToMaxZUp(placement);
    const hPayload = buildHallwayPayload(item.config);
    const modCount =
      item.config.modulesA.length +
      (item.config.layoutShape === 'LShape' ? item.config.modulesB.length : 0);
    const partCount = hPayload.bomTotalPieceCount;

    totalModules += modCount;
    totalParts += partCount;

    entries.push({
      instanceId: item.id,
      label: item.label || 'Korridor',
      vertical: 'hallway',
      sourceUnits: 'cm',
      placementThreeYUpMm: placement,
      maxTransform,
      moduleCount: modCount,
      partCount,
      objectsMaxMm: hPayload.objects.map((o) => ({
        name: o.name,
        layer: o.layer,
        materialId: o.materialId,
        maxBoundsMm: convertLocalCmBoundsToMm(o.boundsCm),
      })),
      verticalPayload: hPayload as unknown as Record<string, unknown>,
    });
  }

  // 4. Mobiljet TV (cm -> mm + Y-up -> Z-up)
  for (const item of tvFurnitures) {
    const placement = assertValidScenePlacement(item.placement, item.label || item.id);
    const maxTransform = convertThreeYUpToMaxZUp(placement);
    const tvPayload = buildTvFurniturePayload(item.config);
    const modCount =
      item.config.lowboardBays.length +
      (item.config.hasUpperCabinets ? item.config.upperBays.length : 0);
    const partCount = tvPayload.bomTotalPieceCount;

    totalModules += modCount;
    totalParts += partCount;

    entries.push({
      instanceId: item.id,
      label: item.label || 'Mobilje TV',
      vertical: 'tvFurniture',
      sourceUnits: 'cm',
      placementThreeYUpMm: placement,
      maxTransform,
      moduleCount: modCount,
      partCount,
      objectsMaxMm: tvPayload.objects.map((o) => ({
        name: o.name,
        layer: o.layer,
        materialId: o.materialId,
        maxBoundsMm: convertLocalCmBoundsToMm(o.boundsCm),
      })),
      verticalPayload: tvPayload as unknown as Record<string, unknown>,
    });
  }

  // 5. Dyer me Xhep — Linkage Pocket Door (tashmë në mm + Y-up -> Z-up)
  for (const item of linkageDoors) {
    const placement = assertValidScenePlacement(item.placement, item.label || item.id);
    const maxTransform = convertThreeYUpToMaxZUp(placement);
    if (
      !Number.isFinite(item.config.L_clear) ||
      item.config.L_clear <= 0 ||
      !Number.isFinite(item.config.H_opening) ||
      item.config.H_opening <= 0
    ) {
      throw new Error(
        `Dyer me Xhep "${item.label || item.id}": Dimensionet e hapjes duhet të jenë pozitive.`
      );
    }
    const solution = solveLinkageSystem(item.config);
    const spec = buildSolvedLinkageSpec(item.config, solution);
    const modCount = solution.N;
    const partCount = spec.bom.reduce((sum, b) => sum + b.quantity, 0);

    totalModules += modCount;
    totalParts += partCount;

    entries.push({
      instanceId: item.id,
      label: item.label || 'Dyer me Xhep',
      vertical: 'linkageDoor',
      sourceUnits: 'mm',
      placementThreeYUpMm: placement,
      maxTransform,
      moduleCount: modCount,
      partCount,
      verticalPayload: spec,
    });
  }

  const countsByVertical: Record<ProjectVerticalKind, number> = {
    kitchen: kitchens.length,
    wardrobe: wardrobes.length,
    hallway: hallways.length,
    tvFurniture: tvFurnitures.length,
    linkageDoor: linkageDoors.length,
  };

  return {
    schema: BUILD_PROJECT_SCHEMA,
    projectId: doc.id,
    projectName: doc.name,
    units: 'mm',
    coordinateSystem: '3dsMax_Zup_RightHanded',
    axisMapping: '(xMm, -zMm, yMm)',
    determinant: 1,
    generatedAt: new Date().toISOString(),
    entries,
    summary: {
      totalVerticalInstances,
      totalModules,
      totalParts,
      countsByVertical,
    },
  };
}

/**
 * Grumbullon të gjitha panelet e gatshme për Nesting 2D (`CuttablePanelPart[]`)
 * nga të gjitha instancat brenda një `ProjectDocument` (`1:N`).
 */
export function collectProjectCuttableParts(
  doc: ProjectDocument,
  factoryProfile?: FactoryProfile,
): CuttablePanelPart[] {
  const parts: CuttablePanelPart[] = [];

  for (const item of doc.kitchens ?? []) {
    const bom = generateBomFromConfig(item.config);
    const converted = kitchenCuttingPiecesToCuttableParts(bom.cuttingList, factoryProfile);
    for (const p of converted) {
      parts.push({
        ...p,
        id: `${item.id}::${p.id}`,
        moduleId: `${item.id}::${p.moduleId}`,
        moduleLabel: `[${item.label}] ${p.moduleLabel}`,
      });
    }
  }

  for (const item of doc.wardrobes ?? []) {
    const bom = generateWardrobeBom(item.config);
    const converted = wardrobeCuttingPiecesToCuttableParts(bom.cuttingList, factoryProfile);
    for (const p of converted) {
      parts.push({
        ...p,
        id: `${item.id}::${p.id}`,
        moduleId: `${item.id}::${p.moduleId}`,
        moduleLabel: `[${item.label}] ${p.moduleLabel}`,
      });
    }
  }

  for (const item of doc.hallways ?? []) {
    const bom = generateHallwayBom(item.config);
    const converted = hallwayCuttingPiecesToCuttableParts(bom.cuttingList, factoryProfile);
    for (const p of converted) {
      parts.push({
        ...p,
        id: `${item.id}::${p.id}`,
        moduleId: `${item.id}::${p.moduleId}`,
        moduleLabel: `[${item.label}] ${p.moduleLabel}`,
      });
    }
  }

  for (const item of doc.tvFurnitures ?? []) {
    const bom = generateTvFurnitureBom(item.config);
    const converted = tvFurnitureCuttingPiecesToCuttableParts(bom.cuttingList, factoryProfile);
    for (const p of converted) {
      parts.push({
        ...p,
        id: `${item.id}::${p.id}`,
        moduleId: `${item.id}::${p.moduleId}`,
        moduleLabel: `[${item.label}] ${p.moduleLabel}`,
      });
    }
  }

  return parts;
}

/**
 * Grumbullon dhe agregon të gjithë artikujt e ferronërisë (hardware & aksesorë)
 * nga të gjitha dhomat dhe instancat brenda një `ProjectDocument` (`1:N`).
 */
export function collectProjectHardwareItems(doc: ProjectDocument): HardwareItem[] {
  const hardwareMap = new Map<string, HardwareItem>();

  const addItems = (items: HardwareItem[]) => {
    for (const item of items) {
      const key = item.name.trim().toLowerCase();
      const existing = hardwareMap.get(key);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        hardwareMap.set(key, { ...item });
      }
    }
  };

  for (const item of doc.kitchens ?? []) {
    const bom = generateBomFromConfig(item.config);
    addItems(bom.hardwareList);
  }

  for (const item of doc.wardrobes ?? []) {
    const bom = generateWardrobeBom(item.config);
    addItems(bom.hardwareList);
  }

  for (const item of doc.hallways ?? []) {
    const bom = generateHallwayBom(item.config);
    addItems(bom.hardwareList);
  }

  for (const item of doc.tvFurnitures ?? []) {
    const bom = generateTvFurnitureBom(item.config);
    addItems(bom.hardwareList);
  }

  for (const item of doc.linkageDoors ?? []) {
    const solution = solveLinkageSystem(item.config);
    const linkageBom = generateLinkageBom(item.config, solution);
    const hw = linkageBom
      .filter((b) => b.category === 'Hardware')
      .map((b) => ({
        name: b.name,
        description: b.description,
        quantity: b.quantity,
        unit: b.unit,
      }));
    addItems(hw);
  }

  return [...hardwareMap.values()];
}

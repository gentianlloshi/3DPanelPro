/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  HALLWAY_PRODUCTION_STANDARDS,
  HallwayConfig,
  HallwayModule,
} from '../types/hallway';
import { generateHallwayBom } from './hallwayBom';
import { validateHallway } from './hallwayValidation';

export type HallwaySceneLayer = 'karkasë' | 'dyer' | 'brendësi' | 'hardware';

export interface HallwaySceneObjectSpec {
  name: string; // HRW_<krahu>_<nr>_<pjesa>
  layer: HallwaySceneLayer;
  moduleId: string;
  materialId: string;
  isReflectiveMirror?: boolean;
  boundsCm: {
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    h: number;
  };
  hingePivotCm?: { x: number; y: number; z: number; axis: 'Z' };
  lod?: 'standard' | 'high';
}

export interface HallwayBuildPayload {
  schema: '3dpanel.hallway.v1';
  projectId: string;
  units: 'cm';
  highLodBackAndGrooves: boolean;
  config: HallwayConfig;
  objects: HallwaySceneObjectSpec[];
  bomPartRowCount: number;
  bomTotalPieceCount: number;
  hardwareCount: number;
}

function buildHallwayModuleObjects(
  arm: 'A' | 'B',
  modIndex: number,
  mod: HallwayModule,
  xOffsetCm: number,
  yOffsetCm: number,
  globalMaterial: string,
  highLodBackAndGrooves: boolean
): HallwaySceneObjectSpec[] {
  const objs: HallwaySceneObjectSpec[] = [];
  const prefix = `HRW_${arm}_${modIndex}`;
  const matId = mod.material ?? globalMaterial ?? 'OakWood';
  const tCm = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
  const w = mod.widthCm;
  const d = mod.depthCm;
  const isBench = mod.presetKind === 'BenchWithCoatRack';
  const isOpenPanel =
    mod.presetKind === 'SlattedCoatPanel' || mod.presetKind === 'MirrorPanel';
  const bodyH = isBench || isOpenPanel
    ? Math.max(36, mod.benchHeightCm - mod.plinthCm)
    : Math.max(40, mod.heightCm - mod.plinthCm - mod.topBoxCm);

  objs.push(
    {
      name: `${prefix}_AnaMajtas`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm, y: yOffsetCm, z: mod.plinthCm, w: tCm, d, h: bodyH },
    },
    {
      name: `${prefix}_AnaDjathtas`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm + w - tCm, y: yOffsetCm, z: mod.plinthCm, w: tCm, d, h: bodyH },
    },
    {
      name: `${prefix}_Poshte`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm + tCm, y: yOffsetCm, z: mod.plinthCm, w: w - 2 * tCm, d, h: tCm },
    },
    {
      name: `${prefix}_Lart`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm + tCm, y: yOffsetCm, z: mod.plinthCm + bodyH - tCm, w: w - 2 * tCm, d, h: tCm },
    }
  );

  if (mod.plinthCm > 0) {
    objs.push({
      name: `${prefix}_Plinth`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm + 0.2, y: yOffsetCm + 3, z: 0, w: w - 0.4, d: tCm, h: mod.plinthCm },
    });
  }

  if (highLodBackAndGrooves) {
    objs.push({
      name: `${prefix}_ShpinaHDF`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: 'HDF_4mm',
      lod: 'high',
      boundsCm: {
        x: xOffsetCm + 1.2,
        y: yOffsetCm + d - 1.2,
        z: mod.plinthCm + 1.2,
        w: w - 2.4,
        d: 0.4,
        h: bodyH - 2.4,
      },
    });
  }

  if (mod.hasSlattedBack) {
    const slatPitch = HALLWAY_PRODUCTION_STANDARDS.slatWidthCm + HALLWAY_PRODUCTION_STANDARDS.slatGapCm;
    const count = Math.max(4, Math.floor(w / slatPitch));
    const panelH = Math.max(60, mod.heightCm - mod.benchHeightCm - mod.topBoxCm);
    for (let s = 0; s < count; s += 1) {
      objs.push({
        name: `${prefix}_Brinje_${s + 1}`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: matId,
        boundsCm: {
          x: xOffsetCm + s * slatPitch + 0.5,
          y: yOffsetCm + d - 3.4,
          z: mod.benchHeightCm,
          w: HALLWAY_PRODUCTION_STANDARDS.slatWidthCm,
          d: 2.2,
          h: panelH,
        },
      });
    }
  }

  if (mod.hasMirror) {
    const mirrorH = Math.max(120, mod.heightCm - mod.benchHeightCm - mod.topBoxCm - 4);
    objs.push({
      name: `${prefix}_Pasqyra`,
      layer: 'dyer',
      moduleId: mod.id,
      materialId: 'Mirror_Reflective',
      isReflectiveMirror: true,
      boundsCm: {
        x: xOffsetCm + 1,
        y: yOffsetCm + d - 2.4,
        z: mod.benchHeightCm + 2,
        w: w - 2,
        d: 0.4,
        h: mirrorH,
      },
    });
  }

  if (mod.doorCount > 0) {
    const isMirrorDoor = mod.doorStyle === 'Mirror';
    const doorMat = isMirrorDoor ? 'Mirror_Reflective' : matId;
    const doorW = w / mod.doorCount - 0.3;
    for (let i = 0; i < mod.doorCount; i += 1) {
      const doorX = xOffsetCm + i * (w / mod.doorCount) + 0.15;
      objs.push({
        name: `${prefix}_Kanata_${i + 1}`,
        layer: 'dyer',
        moduleId: mod.id,
        materialId: doorMat,
        isReflectiveMirror: isMirrorDoor,
        boundsCm: {
          x: doorX,
          y: yOffsetCm - tCm,
          z: mod.plinthCm + 0.15,
          w: doorW,
          d: tCm,
          h: bodyH - 0.3,
        },
        hingePivotCm: {
          x: i % 2 === 0 ? doorX : doorX + doorW,
          y: yOffsetCm,
          z: mod.plinthCm + 0.15,
          axis: 'Z',
        },
      });
    }
  }

  if (mod.hookCount > 0) {
    for (let h = 0; h < mod.hookCount; h += 1) {
      objs.push({
        name: `${prefix}_Grep_${h + 1}`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'Metal_Hook',
        boundsCm: {
          x: xOffsetCm + ((h + 1) * w) / (mod.hookCount + 1),
          y: yOffsetCm + d - 6,
          z: 162,
          w: 2.5,
          d: 4.5,
          h: 6,
        },
      });
    }
  }

  return objs;
}

export function buildHallwayPayload(
  config: HallwayConfig,
  highLodBackAndGrooves = true
): HallwayBuildPayload {
  const report = validateHallway(config);
  if (!report.valid) {
    throw new Error(report.errors[0]);
  }

  const bom = generateHallwayBom(config);
  const objects: HallwaySceneObjectSpec[] = [];
  let cursorX = 0;
  let globalIdx = 0;

  config.modulesA.forEach((mod) => {
    globalIdx += 1;
    objects.push(
      ...buildHallwayModuleObjects(
        'A',
        globalIdx,
        mod,
        cursorX,
        0,
        config.globalMaterial,
        highLodBackAndGrooves
      )
    );
    cursorX += mod.widthCm;
  });

  if (config.layoutShape === 'LShape') {
    let cursorB = 0;
    config.modulesB.forEach((mod) => {
      globalIdx += 1;
      objects.push(
        ...buildHallwayModuleObjects(
          'B',
          globalIdx,
          mod,
          0,
          cursorB + 45,
          config.globalMaterial,
          highLodBackAndGrooves
        )
      );
      cursorB += mod.widthCm;
    });
  }

  const bomTotalPieceCount = bom.cuttingList.reduce((acc, p) => acc + p.quantity, 0);

  return {
    schema: '3dpanel.hallway.v1',
    projectId: config.projectId ?? crypto.randomUUID(),
    units: 'cm',
    highLodBackAndGrooves,
    config,
    objects,
    bomPartRowCount: bom.cuttingList.length,
    bomTotalPieceCount,
    hardwareCount: bom.hardwareList.reduce((acc, h) => acc + Math.ceil(h.quantity), 0),
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  HALLWAY_PRODUCTION_STANDARDS,
  HallwayConfig,
  HallwayModule,
} from '../types/hallway';
import {
  collectHallwayPanelAndHandleSpecs,
  computeHallwayBayBounds,
  computeHallwayZoneLayout,
} from '../components/hallway/hallwayHandleHelpers';
import { generateHallwayBom } from './hallwayBom';
import { validateHallway } from './hallwayValidation';

export type HallwaySceneLayer = 'karkasë' | 'dyer' | 'brendësi' | 'hardware';

export interface HallwayObjectOpenState {
  isOpen: boolean;
  isHidden: boolean;
  openAngleDeg?: number;
  pullOutCm?: number;
  openBoundsCm?: {
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    h: number;
  };
}

export interface HallwaySceneObjectSpec {
  name: string; // HRW_<krahu>_<nr>_<pjesa>
  layer: HallwaySceneLayer;
  moduleId: string;
  materialId: string;
  isReflectiveMirror?: boolean;
  rotationDeg?: number;
  rotationXRad?: number;
  tiltGeometry?: {
    rotationXRad: number;
    rotationXDeg: number;
    rawDepthCm: number;
    rawThicknessCm: number;
  };
  boundsCm: {
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    h: number;
  };
  hingePivotCm?: { x: number; y: number; z: number; axis: 'Z' };
  openState?: HallwayObjectOpenState;
  lod?: 'standard' | 'high';
}

export interface HallwayBuildPayload {
  schema: '3dpanel.hallway.v1';
  projectId: string;
  units: 'cm';
  coordinateSystem?: '3dsMax_Zup_RightHanded';
  axisMapping?: '(x, -z, y)';
  determinant?: 1;
  highLodBackAndGrooves: boolean;
  viewportState?: {
    doorsOpen: boolean;
    doorsHidden: boolean;
  };
  config: HallwayConfig;
  objects: HallwaySceneObjectSpec[];
  bomPartRowCount: number;
  bomTotalPieceCount: number;
  hardwareCount: number;
}

type LocalBox = { x: number; y: number; z: number; w: number; d: number; h: number };

function roundCm(val: number): number {
  const r = Math.round(val * 1000) / 1000;
  return r === 0 ? 0 : r;
}

/**
 * Transformon kutinë lokale (cm) në koordinata 3ds Max Z-up *right-handed* (`det = +1`):
 *   `(Max.X, Max.Y, Max.Z) = (Three.X, -Three.Z, Three.Y)`
 * Kështu frontet e Krahut A (`local.y = d`) drejtohen nga `-Max.Y` (`boundsCm.y < 0`),
 * dhe Krahu B (`+90°` në murin e majtë) shtrihet në `-Max.Y` me frontet drejt `+Max.X`.
 */
function transformHallwayArmBox(
  arm: 'A' | 'B',
  originX: number,
  originY: number,
  modW: number,
  local: LocalBox
): LocalBox {
  if (arm === 'B') {
    return {
      x: roundCm(originX + local.y),
      y: roundCm(-(originY + modW - local.x)),
      z: roundCm(local.z),
      w: roundCm(local.d),
      d: roundCm(local.w),
      h: roundCm(local.h),
    };
  }
  return {
    x: roundCm(originX + local.x),
    y: roundCm(-(originY + local.y + local.d)),
    z: roundCm(local.z),
    w: roundCm(local.w),
    d: roundCm(local.d),
    h: roundCm(local.h),
  };
}

function transformHallwayArmPivot(
  arm: 'A' | 'B',
  originX: number,
  originY: number,
  modW: number,
  local: { x: number; y: number; z: number }
): { x: number; y: number; z: number; axis: 'Z' } {
  if (arm === 'B') {
    return {
      x: roundCm(originX + local.y),
      y: roundCm(-(originY + modW - local.x)),
      z: roundCm(local.z),
      axis: 'Z',
    };
  }
  return {
    x: roundCm(originX + local.x),
    y: roundCm(-originY - local.y),
    z: roundCm(local.z),
    axis: 'Z',
  };
}

function buildHallwayModuleObjects(
  arm: 'A' | 'B',
  modIndex: number,
  mod: HallwayModule,
  xOffsetCm: number,
  yOffsetCm: number,
  rotationDeg: number,
  globalMaterial: string,
  globalHandle: HallwayConfig['globalHandle'],
  highLodBackAndGrooves: boolean,
  viewportState: { doorsOpen: boolean; doorsHidden: boolean }
): HallwaySceneObjectSpec[] {
  const objs: HallwaySceneObjectSpec[] = [];
  const prefix = `HRW_${arm}_${modIndex}`;
  const matId = mod.material ?? globalMaterial ?? 'OakWood';
  const tCm = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
  const w = mod.widthCm;
  const d = mod.depthCm;
  const h = mod.heightCm;
  const plinth = mod.plinthCm;
  const topBox = mod.topBoxCm;
  const isBench = mod.presetKind === 'BenchWithCoatRack';
  const isOpenPanel =
    mod.presetKind === 'SlattedCoatPanel' || mod.presetKind === 'MirrorPanel';
  const zones = computeHallwayZoneLayout(mod);
  const spec = collectHallwayPanelAndHandleSpecs(mod, globalHandle);
  const bodyH = zones.mainBodyH;
  const doorsHidden = viewportState.doorsHidden;
  const doorsOpen = !doorsHidden && viewportState.doorsOpen;

  const pushObj = (
    item: Omit<HallwaySceneObjectSpec, 'boundsCm' | 'rotationDeg'> & {
      localBounds: LocalBox;
      localHingePivot?: { x: number; y: number; z: number };
      localOpenBounds?: LocalBox;
    }
  ) => {
    const { localBounds, localHingePivot, localOpenBounds, openState, ...rest } = item;
    objs.push({
      ...rest,
      rotationDeg,
      boundsCm: transformHallwayArmBox(arm, xOffsetCm, yOffsetCm, w, localBounds),
      ...(localHingePivot
        ? { hingePivotCm: transformHallwayArmPivot(arm, xOffsetCm, yOffsetCm, w, localHingePivot) }
        : {}),
      ...(openState
        ? {
            openState: {
              ...openState,
              ...(localOpenBounds
                ? { openBoundsCm: transformHallwayArmBox(arm, xOffsetCm, yOffsetCm, w, localOpenBounds) }
                : {}),
            },
          }
        : {}),
    });
  };

  pushObj({
    name: `${prefix}_AnaMajtas`,
    layer: 'karkasë',
    moduleId: mod.id,
    materialId: matId,
    localBounds: { x: 0, y: 0, z: plinth, w: tCm, d, h: bodyH },
  });
  pushObj({
    name: `${prefix}_AnaDjathtas`,
    layer: 'karkasë',
    moduleId: mod.id,
    materialId: matId,
    localBounds: { x: w - tCm, y: 0, z: plinth, w: tCm, d, h: bodyH },
  });
  pushObj({
    name: `${prefix}_Poshte`,
    layer: 'karkasë',
    moduleId: mod.id,
    materialId: matId,
    localBounds: { x: tCm, y: 0, z: plinth, w: w - 2 * tCm, d, h: tCm },
  });
  pushObj({
    name: `${prefix}_Lart`,
    layer: 'karkasë',
    moduleId: mod.id,
    materialId: matId,
    localBounds: { x: tCm, y: 0, z: plinth + bodyH - tCm, w: w - 2 * tCm, d, h: tCm },
  });

  if (plinth > 0) {
    pushObj({
      name: `${prefix}_Plinth`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: 0.2, y: 0.4, z: 0, w: w - 0.4, d: Math.max(tCm, d - 3.5), h: plinth },
    });
  }

  if (highLodBackAndGrooves) {
    pushObj({
      name: `${prefix}_ShpinaHDF`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: 'HDF_4mm',
      lod: 'high',
      localBounds: { x: 1.2, y: 1.0, z: plinth + 1.2, w: w - 2.4, d: 0.4, h: bodyH - 2.4 },
    });
  }

  if (zones.drawerSeparatorY !== null) {
    pushObj({
      name: `${prefix}_NdaresSirtari`,
      layer: 'brendësi',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: tCm, y: 0.5, z: zones.drawerSeparatorY - tCm / 2, w: w - 2 * tCm, d: d - 1, h: tCm },
    });
  }

  const bays = Math.max(1, (mod.verticalDividers ?? 0) + 1);
  const dividerSpanH =
    zones.drawerSeparatorY !== null
      ? Math.max(10, zones.drawerSeparatorY - tCm / 2 - (plinth + tCm))
      : bodyH - 2 * tCm;
  for (let vd = 0; vd < mod.verticalDividers; vd += 1) {
    pushObj({
      name: `${prefix}_NdaresVert_${vd + 1}`,
      layer: 'brendësi',
      moduleId: mod.id,
      materialId: matId,
      localBounds: {
        x: ((vd + 1) * w) / bays - tCm / 2,
        y: 1.5,
        z: plinth + tCm,
        w: tCm,
        d: d - 2,
        h: dividerSpanH,
      },
    });
  }

  if (mod.hasBenchCushion) {
    pushObj({
      name: `${prefix}_JastekStoli`,
      layer: 'brendësi',
      moduleId: mod.id,
      materialId: 'Velvet_Upholstery',
      localBounds: {
        x: 0.5,
        y: 0.5,
        z: plinth + bodyH,
        w: w - 1,
        d: d - 1,
        h: HALLWAY_PRODUCTION_STANDARDS.cushionThicknessCm,
      },
    });
  }

  if (mod.hasSlattedBack) {
    const panelStartZ = isBench || isOpenPanel ? mod.benchHeightCm : plinth + bodyH;
    const panelH = Math.max(60, h - panelStartZ - topBox);
    pushObj({
      name: `${prefix}_PanelAkustik_Baza`,
      layer: 'brendësi',
      moduleId: mod.id,
      materialId: 'MatteAnthracite',
      localBounds: { x: 0, y: 0, z: panelStartZ, w, d: 1.2, h: panelH },
    });
    const slatPitch = HALLWAY_PRODUCTION_STANDARDS.slatWidthCm + HALLWAY_PRODUCTION_STANDARDS.slatGapCm;
    const count = Math.max(4, Math.floor(w / slatPitch));
    for (let s = 0; s < count; s += 1) {
      pushObj({
        name: `${prefix}_Brinje_${s + 1}`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: matId,
        localBounds: {
          x: s * slatPitch + 0.8,
          y: 1.2,
          z: panelStartZ,
          w: HALLWAY_PRODUCTION_STANDARDS.slatWidthCm,
          d: 2.2,
          h: panelH,
        },
      });
    }
  }

  if (mod.presetKind === 'BenchWithCoatRack' || mod.presetKind === 'SlattedCoatPanel') {
    const shelfD = Math.min(d, 30);
    const hatZ = h - topBox - 24;
    pushObj({
      name: `${prefix}_RaftKapelesh`,
      layer: 'brendësi',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: 0, y: 0, z: hatZ - tCm / 2, w, d: shelfD, h: tCm },
    });
  }

  if (mod.hasLedStrip) {
    const ledZ =
      mod.presetKind === 'BenchWithCoatRack' || mod.presetKind === 'SlattedCoatPanel'
        ? h - topBox - 24 - tCm / 2 - 0.8
        : plinth + bodyH - tCm - 0.9;
    pushObj({
      name: `${prefix}_LED`,
      layer: 'hardware',
      moduleId: mod.id,
      materialId: 'LED_3000K',
      localBounds: { x: 2, y: Math.min(d, 28) - 2, z: ledZ, w: Math.max(4, w - 4), d: 1.2, h: 0.8 },
    });
  }

  if (mod.hasMirror) {
    const startZ = mod.benchHeightCm + 2;
    const mirrorH = Math.max(120, h - startZ - topBox - 2);
    pushObj({
      name: `${prefix}_Pasqyra`,
      layer: 'dyer',
      moduleId: mod.id,
      materialId: 'Mirror_Reflective',
      isReflectiveMirror: true,
      localBounds: { x: 1.5, y: 2.45, z: startZ + 1, w: w - 3, d: 0.5, h: mirrorH - 2 },
    });
  }

  // Interior shelves, tilted shoe shelves, hanging rods
  const bayList = computeHallwayBayBounds(w, mod.verticalDividers, tCm);
  for (let i = 0; i < mod.shelfCount; i += 1) {
    const sz = plinth + tCm + ((i + 1) * dividerSpanH) / (mod.shelfCount + 1);
    bayList.forEach((bay) => {
      pushObj({
        name: `${prefix}_B${bay.index + 1}_Raft_${i + 1}`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: bay.leftInnerX, y: 1.5, z: sz - tCm / 2, w: bay.innerW, d: d - 3, h: tCm },
      });
    });
  }
  const shoeTiltRad = 0.24;
  const shoeCos = Math.cos(shoeTiltRad);
  const shoeSin = Math.sin(shoeTiltRad);
  const shoeRawD = Math.max(4, d - 4);
  const shoeRawH = tCm * 0.85;
  const shoeProjD = roundCm(shoeRawD * shoeCos + shoeRawH * shoeSin);
  const shoeProjH = roundCm(shoeRawD * shoeSin + shoeRawH * shoeCos);
  const shoeLocalY = roundCm(2 + (shoeRawD - shoeProjD) * 0.5);
  for (let i = 0; i < mod.shoeShelfCount; i += 1) {
    const sz = plinth + tCm + ((i + 1) * dividerSpanH) / (mod.shoeShelfCount + 1);
    bayList.forEach((bay) => {
      pushObj({
        name: `${prefix}_B${bay.index + 1}_RaftKepucesh_${i + 1}`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: matId,
        rotationXRad: shoeTiltRad,
        tiltGeometry: {
          rotationXRad: shoeTiltRad,
          rotationXDeg: roundCm((shoeTiltRad * 180) / Math.PI),
          rawDepthCm: roundCm(shoeRawD),
          rawThicknessCm: roundCm(shoeRawH),
        },
        localBounds: {
          x: bay.leftInnerX,
          y: shoeLocalY,
          z: sz - shoeProjH * 0.5,
          w: bay.innerW,
          d: shoeProjD,
          h: shoeProjH,
        },
      });
    });
  }
  if (mod.hasHangingRod) {
    bayList.forEach((bay) => {
      pushObj({
        name: `${prefix}_B${bay.index + 1}_ShuferVarjeje`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'Alu_Rod',
        localBounds: {
          x: bay.centerX - 1.2,
          y: 2,
          z: plinth + bodyH - 8,
          w: 2.4,
          d: Math.max(12, d - 6),
          h: 2.4,
        },
      });
    });
  }

  // Gola channels
  spec.channels.forEach((ch, ci) => {
    pushObj({
      name: `${prefix}_Gola_${ci + 1}`,
      layer: 'hardware',
      moduleId: mod.id,
      materialId: 'MatteAnthracite',
      localBounds: { x: ch.cx - ch.w / 2, y: ch.cz - ch.d / 2, z: ch.cy - ch.h / 2, w: ch.w, d: ch.d, h: ch.h },
    });
  });

  // Drawers + inner boxes + handles with pull-out openState
  spec.drawers.forEach((drw) => {
    const pullOutCm = doorsOpen ? drw.pullOutZ : 0;
    const closedBox: LocalBox = {
      x: drw.cx - drw.boxW / 2,
      y: d - drw.boxD,
      z: drw.cy - drw.boxH / 2,
      w: drw.boxW,
      d: drw.boxD,
      h: drw.boxH,
    };
    pushObj({
      name: `${prefix}_Sirtar_${drw.index + 1}_Kuti`,
      layer: 'brendësi',
      moduleId: mod.id,
      materialId: matId,
      localBounds: closedBox,
      localOpenBounds: { ...closedBox, y: closedBox.y + pullOutCm },
      openState: { isOpen: doorsOpen, isHidden: false, pullOutCm },
    });

    const closedFront: LocalBox = {
      x: drw.cx - drw.w / 2,
      y: drw.cz - drw.d / 2,
      z: drw.cy - drw.h / 2,
      w: drw.w,
      d: drw.d,
      h: drw.h,
    };
    pushObj({
      name: `${prefix}_Sirtar_${drw.index + 1}`,
      layer: 'dyer',
      moduleId: mod.id,
      materialId: matId,
      localBounds: closedFront,
      localOpenBounds: { ...closedFront, y: closedFront.y + pullOutCm },
      openState: { isOpen: doorsOpen, isHidden: doorsHidden, pullOutCm },
    });

    const drwHandles = spec.handles.filter((hs) => hs.targetKind === 'drawer' && hs.drawerGroupKey === drw.key);
    drwHandles.forEach((hs, hi) => {
      const closedHandle: LocalBox = {
        x: hs.box.cx - hs.box.w / 2,
        y: drw.cz + drw.d / 2,
        z: hs.box.cy - hs.box.h / 2,
        w: hs.box.w,
        d: 2.0,
        h: hs.box.h,
      };
      pushObj({
        name: `${prefix}_Sirtar_${drw.index + 1}_Doreze_${hi + 1}`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'Metal_Handle',
        localBounds: closedHandle,
        localOpenBounds: { ...closedHandle, y: closedHandle.y + pullOutCm },
        openState: { isOpen: doorsOpen, isHidden: doorsHidden, pullOutCm },
      });
    });
  });

  // TopBox carcass + dividers + shelf + pivoting doors
  if (topBox > 0) {
    const tbZ = h - topBox;
    pushObj({
      name: `${prefix}_TopBox_AnaMajtas`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: 0, y: 0, z: tbZ, w: tCm, d, h: topBox },
    });
    pushObj({
      name: `${prefix}_TopBox_AnaDjathtas`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: w - tCm, y: 0, z: tbZ, w: tCm, d, h: topBox },
    });
    pushObj({
      name: `${prefix}_TopBox_Poshte`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: tCm, y: 0, z: tbZ, w: w - 2 * tCm, d, h: tCm },
    });
    pushObj({
      name: `${prefix}_TopBox_Lart`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: tCm, y: 0, z: tbZ + topBox - tCm, w: w - 2 * tCm, d, h: tCm },
    });
    if (highLodBackAndGrooves) {
      pushObj({
        name: `${prefix}_TopBox_ShpinaHDF`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: 'HDF_4mm',
        lod: 'high',
        localBounds: { x: tCm, y: 1.3, z: tbZ + tCm, w: Math.max(4, w - 2 * tCm), d: 0.4, h: Math.max(4, topBox - 2 * tCm) },
      });
    }
    for (let b = 1; b < bays; b += 1) {
      pushObj({
        name: `${prefix}_TopBox_Ndares_${b}`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: (b * w) / bays - tCm / 2, y: 1, z: tbZ + tCm, w: tCm, d: Math.max(4, d - 2), h: Math.max(4, topBox - 2 * tCm) },
      });
    }
    if (topBox >= 45) {
      bayList.forEach((bay) => {
        pushObj({
          name: `${prefix}_TopBox_B${bay.index + 1}_Raft`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: matId,
          localBounds: { x: bay.leftInnerX, y: 1.5, z: tbZ + topBox / 2 - tCm / 2, w: Math.max(4, bay.innerW), d: Math.max(4, d - 3), h: tCm },
        });
      });
    }
    spec.topBoxDoors.forEach((tbDoor, ti) => {
      const openAngleDeg = doorsOpen ? Math.round((tbDoor.openRotY * 180) / Math.PI * 10) / 10 : 0;
      const isMirrorDoor = mod.doorStyle === 'Mirror';
      pushObj({
        name: `${prefix}_TopBox_Kanata_${ti + 1}`,
        layer: 'dyer',
        moduleId: mod.id,
        materialId: isMirrorDoor ? 'Mirror_Reflective' : matId,
        isReflectiveMirror: isMirrorDoor,
        localBounds: {
          x: tbDoor.cx - tbDoor.w / 2,
          y: tbDoor.cz - tbDoor.d / 2,
          z: tbDoor.cy - tbDoor.h / 2,
          w: tbDoor.w,
          d: tbDoor.d,
          h: tbDoor.h,
        },
        localHingePivot: { x: tbDoor.hingeX, y: tbDoor.hingeZ - tbDoor.d / 2, z: tbDoor.cy - tbDoor.h / 2 },
        openState: { isOpen: doorsOpen, isHidden: doorsHidden, openAngleDeg },
      });
    });
  }

  // Main doors + handles
  spec.doors.forEach((doorSpec, di) => {
    const isMirrorDoor = mod.doorStyle === 'Mirror';
    const doorMat = isMirrorDoor ? 'Mirror_Reflective' : mod.doorStyle === 'Glass' ? 'Glass_Tempered' : matId;
    const openAngleDeg = doorsOpen ? Math.round((doorSpec.openRotY * 180) / Math.PI * 10) / 10 : 0;
    pushObj({
      name: `${prefix}_Kanata_${di + 1}`,
      layer: 'dyer',
      moduleId: mod.id,
      materialId: doorMat,
      isReflectiveMirror: isMirrorDoor,
      localBounds: {
        x: doorSpec.cx - doorSpec.w / 2,
        y: doorSpec.cz - doorSpec.d / 2,
        z: doorSpec.cy - doorSpec.h / 2,
        w: doorSpec.w,
        d: doorSpec.d,
        h: doorSpec.h,
      },
      localHingePivot: { x: doorSpec.hingeX, y: doorSpec.hingeZ - doorSpec.d / 2, z: doorSpec.cy - doorSpec.h / 2 },
      openState: { isOpen: doorsOpen, isHidden: doorsHidden, openAngleDeg },
    });

    const doorHandles = spec.handles.filter((hs) => hs.targetKind === 'door' && hs.pivotGroupKey === doorSpec.key);
    doorHandles.forEach((hs, hi) => {
      pushObj({
        name: `${prefix}_Kanata_${di + 1}_Doreze_${hi + 1}`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'Metal_Handle',
        localBounds: {
          x: hs.box.cx - hs.box.w / 2,
          y: doorSpec.cz + doorSpec.d / 2,
          z: hs.box.cy - hs.box.h / 2,
          w: hs.box.w,
          d: 2.0,
          h: hs.box.h,
        },
        openState: { isOpen: doorsOpen, isHidden: doorsHidden, openAngleDeg },
      });
    });
  });

  if (mod.hookCount > 0) {
    for (let k = 0; k < mod.hookCount; k += 1) {
      pushObj({
        name: `${prefix}_Grep_${k + 1}`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'Metal_Hook',
        localBounds: {
          x: ((k + 1) * w) / (mod.hookCount + 1) - 1,
          y: 3.6,
          z: 158,
          w: 2.0,
          d: 3.8,
          h: 5.5,
        },
      });
    }
  }

  return objs;
}

export function buildHallwayPayload(
  config: HallwayConfig,
  highLodBackAndGrooves = true,
  viewportState?: { doorsOpen?: boolean; doorsHidden?: boolean }
): HallwayBuildPayload {
  const report = validateHallway(config);
  if (!report.valid) {
    throw new Error(report.errors[0]);
  }

  const doorsHidden = Boolean(viewportState?.doorsHidden);
  const doorsOpen = !doorsHidden && Boolean(viewportState?.doorsOpen);
  const bom = generateHallwayBom(config);
  const objects: HallwaySceneObjectSpec[] = [];
  let cursorX = 0;
  let globalIdx = 0;
  const maxDepthA = Math.max(30, ...config.modulesA.map((m) => m.depthCm));

  config.modulesA.forEach((mod) => {
    globalIdx += 1;
    objects.push(
      ...buildHallwayModuleObjects(
        'A',
        globalIdx,
        mod,
        cursorX,
        0,
        0,
        config.globalMaterial,
        config.globalHandle,
        highLodBackAndGrooves,
        { doorsOpen, doorsHidden }
      )
    );
    cursorX += mod.widthCm;
  });

  if (config.layoutShape === 'LShape') {
    let cursorB = maxDepthA;
    config.modulesB.forEach((mod) => {
      globalIdx += 1;
      objects.push(
        ...buildHallwayModuleObjects(
          'B',
          globalIdx,
          mod,
          0,
          cursorB,
          90,
          config.globalMaterial,
          config.globalHandle,
          highLodBackAndGrooves,
          { doorsOpen, doorsHidden }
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
    coordinateSystem: '3dsMax_Zup_RightHanded',
    axisMapping: '(x, -z, y)',
    determinant: 1,
    highLodBackAndGrooves,
    viewportState: {
      doorsOpen,
      doorsHidden,
    },
    config,
    objects,
    bomPartRowCount: bom.cuttingList.length,
    bomTotalPieceCount,
    hardwareCount: bom.hardwareList.reduce((acc, h) => acc + Math.ceil(h.quantity), 0),
  };
}

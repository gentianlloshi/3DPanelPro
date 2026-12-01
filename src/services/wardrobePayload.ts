/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CABINET_MATERIALS, type FixtureSpec, type PartSpec } from '../types/kitchen';
import {
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeConfig,
  WardrobeModule,
  getEffectiveModuleBays,
  getHingedDoorWidthMm,
  getModuleTopBoxTotalCm,
  isWardrobeCompositeKind,
} from '../types/wardrobe';
import { generateWardrobeBom } from './wardrobeBom';
import { validateWardrobe } from './wardrobeValidation';

export type WardrobeSceneLayer = 'karkasë' | 'dyer' | 'brendësi' | 'hardware';

export interface WardrobeObjectOpenState {
  isOpen: boolean;
  isHidden: boolean;
  openAngleDeg?: number;
  slideOffsetCm?: number;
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

export interface WardrobeCurvedGeometrySpec {
  kind: 'rounded_end_panel';
  radiusCm: number;
  curveSegments: 16;
  corner: 'front_right';
  thicknessCm: number;
  contourPointsCm: Array<{ x: number; y: number; z: number }>;
  arcPointsCm: Array<{ x: number; y: number; z: number }>;
}

export interface WardrobeSceneObjectSpec {
  name: string; // WRD_<krahu>_<nr>_<pjesa>
  layer: WardrobeSceneLayer;
  moduleId: string;
  materialId: string;
  isReflectiveMirror?: boolean;
  rotationDeg?: number;
  shape?: 'rect' | 'curved';
  curvedGeometry?: WardrobeCurvedGeometrySpec;
  boundsCm: {
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    h: number;
  };
  hingePivotCm?: { x: number; y: number; z: number; axis: 'Z' };
  slidingTrackIndex?: 1 | 2;
  openState?: WardrobeObjectOpenState;
  lod?: 'standard' | 'high';
}

export interface WardrobeBuildPayload {
  schema: '3dpanel.wardrobe.v1';
  kind: 'wardrobe';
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
  config: WardrobeConfig;
  objects: WardrobeSceneObjectSpec[];
  partSpecs: PartSpec[];
  fixtures: FixtureSpec[];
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
 * Frontet e Krahut A (`local.y = d`) drejtohen nga `-Max.Y` (`boundsCm.y < 0`),
 * Krahu B (`+90°`, muri i majtë) shtrihet në `-Max.Y` me frontet drejt `+Max.X`,
 * Krahu C (`-90°`, muri i djathtë) shtrihet në `-Max.Y` me frontet drejt `-Max.X`.
 */
function transformArmBox(
  arm: 'A' | 'B' | 'C',
  originX: number,
  originY: number,
  modW: number,
  local: LocalBox
): LocalBox {
  if (arm === 'B') {
    // +90 deg on left wall: local y (0=wall, d=front) -> +X, local x (0..w) -> -Y from -originY down to -(originY+modW)
    return {
      x: roundCm(originX + local.y),
      y: roundCm(-(originY + modW - local.x)),
      z: roundCm(local.z),
      w: roundCm(local.d),
      d: roundCm(local.w),
      h: roundCm(local.h),
    };
  }
  if (arm === 'C') {
    // -90 deg on right wall (originX = right wall X): local y -> -X, local x -> -Y
    return {
      x: roundCm(originX - local.y - local.d),
      y: roundCm(-(originY + local.x + local.w)),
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

function transformArmPivot(
  arm: 'A' | 'B' | 'C',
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
  if (arm === 'C') {
    return {
      x: roundCm(originX - local.y),
      y: roundCm(-(originY + local.x)),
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

function buildCurvedPanelGeometry(
  arm: 'A' | 'B' | 'C',
  originX: number,
  originY: number,
  modW: number,
  localX0: number,
  localY0: number,
  panelW: number,
  panelD: number,
  zBottomCm: number,
  radiusCm: number,
  thicknessCm: number
): WardrobeCurvedGeometrySpec {
  const curveSegments = 16 as const;
  const r = roundCm(Math.min(radiusCm, panelW * 0.48, panelD * 0.75));
  const toWorldPt = (lx: number, ly: number) => {
    const p = transformArmPivot(arm, originX, originY, modW, { x: lx, y: ly, z: zBottomCm });
    return { x: p.x, y: p.y, z: p.z };
  };

  // Quadratic Bezier P0=(w, d-r) -> P1=(w, d) -> P2=(w-r, d) matching WardrobeThreeView.addRoundedShelf
  const p0x = localX0 + panelW;
  const p0y = localY0 + panelD - r;
  const p1x = localX0 + panelW;
  const p1y = localY0 + panelD;
  const p2x = localX0 + panelW - r;
  const p2y = localY0 + panelD;

  const arcPointsCm: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i <= curveSegments; i += 1) {
    const t = i / curveSegments;
    const omt = 1 - t;
    const lx = omt * omt * p0x + 2 * omt * t * p1x + t * t * p2x;
    const ly = omt * omt * p0y + 2 * omt * t * p1y + t * t * p2y;
    arcPointsCm.push(toWorldPt(lx, ly));
  }

  const contourPointsCm = [
    toWorldPt(localX0, localY0),
    toWorldPt(localX0 + panelW, localY0),
    ...arcPointsCm,
    toWorldPt(localX0, localY0 + panelD),
  ];

  return {
    kind: 'rounded_end_panel',
    radiusCm: r,
    curveSegments,
    corner: 'front_right',
    thicknessCm: roundCm(thicknessCm),
    contourPointsCm,
    arcPointsCm,
  };
}

function buildModuleSceneObjects(
  arm: 'A' | 'B' | 'C',
  modIndex: number,
  mod: WardrobeModule,
  xOffsetCm: number,
  yOffsetCm: number,
  rotationDeg: number,
  globalMaterial: string,
  highLodBackAndGrooves: boolean,
  viewportState: { doorsOpen: boolean; doorsHidden: boolean }
): WardrobeSceneObjectSpec[] {
  const objs: WardrobeSceneObjectSpec[] = [];
  const prefix = `WRD_${arm}_${modIndex}`;
  const matId = mod.material ?? globalMaterial ?? 'OakWood';
  const secondaryMatId = mod.secondaryMaterial ?? matId;
  const tCm = WARDROBE_PRODUCTION_STANDARDS.carcassThicknessCm;
  const topBoxTotalCm = getModuleTopBoxTotalCm(mod);
  const hcCm = Math.max(30, mod.heightCm - mod.plinthCm - topBoxTotalCm);
  const w = mod.widthCm;
  const d = mod.depthCm;
  const isComposite = isWardrobeCompositeKind(mod.presetKind);
  const isScribe = mod.presetKind === 'ScribeFiller';
  const setbackCm = WARDROBE_PRODUCTION_STANDARDS.backGrooveSetbackMm / 10;
  const doorsHidden = viewportState.doorsHidden;
  const doorsOpen = !doorsHidden && viewportState.doorsOpen;

  const pushObj = (
    spec: Omit<WardrobeSceneObjectSpec, 'boundsCm' | 'rotationDeg'> & {
      localBounds: LocalBox;
      localHingePivot?: { x: number; y: number; z: number };
      localOpenBounds?: LocalBox;
    }
  ) => {
    const { localBounds, localHingePivot, localOpenBounds, openState, ...rest } = spec;
    objs.push({
      ...rest,
      rotationDeg,
      boundsCm: transformArmBox(arm, xOffsetCm, yOffsetCm, w, localBounds),
      ...(localHingePivot
        ? { hingePivotCm: transformArmPivot(arm, xOffsetCm, yOffsetCm, w, localHingePivot) }
        : {}),
      ...(openState
        ? {
            openState: {
              ...openState,
              ...(localOpenBounds
                ? { openBoundsCm: transformArmBox(arm, xOffsetCm, yOffsetCm, w, localOpenBounds) }
                : {}),
            },
          }
        : {}),
    });
  };

  const emitHingedDoorsRow = (
    rowPrefix: string,
    startZ: number,
    doorH: number,
    cnt: number,
    doorMatId: string,
    isMirror: boolean
  ) => {
    if (mod.doorSystem === 'Open' || cnt <= 0 || doorH < 14) return;
    const doorW = getHingedDoorWidthMm(w * 10, cnt) / 10;
    for (let i = 0; i < cnt; i += 1) {
      const doorX = i * (w / cnt) + 0.1;
      const hingeOnLeft = i % 2 === 0;
      const openAngleDeg = doorsOpen ? (hingeOnLeft ? -75.6 : 75.6) : 0;
      const useSec = mod.doorStyle === 'TwoTone' && i % 2 === 1;
      const mat = isMirror || useSec ? (useSec && !isMirror ? secondaryMatId : doorMatId) : doorMatId;
      pushObj({
        name: `${rowPrefix}_Kanata_${i + 1}`,
        layer: 'dyer',
        moduleId: mod.id,
        materialId: mat,
        isReflectiveMirror: isMirror,
        localBounds: { x: doorX, y: d, z: startZ, w: doorW, d: tCm, h: doorH },
        localHingePivot: { x: hingeOnLeft ? i * (w / cnt) : (i + 1) * (w / cnt), y: d, z: startZ },
        openState: {
          isOpen: doorsOpen,
          isHidden: doorsHidden,
          openAngleDeg,
        },
      });
      if (mod.handle !== 'None') {
        const hx = hingeOnLeft ? doorX + doorW - 4.5 : doorX + 3.2;
        pushObj({
          name: `${rowPrefix}_Doreze_${i + 1}`,
          layer: 'hardware',
          moduleId: mod.id,
          materialId: mod.handle === 'GolaProfile' ? 'MatteAnthracite' : 'Metal_Handle',
          localBounds: { x: hx, y: d + tCm, z: startZ + doorH * 0.42, w: 1.4, d: 2.0, h: Math.min(28, doorH * 0.4) },
          openState: {
            isOpen: doorsOpen,
            isHidden: doorsHidden,
            openAngleDeg,
          },
        });
      }
    }
  };

  if (isScribe) {
    pushObj({
      name: `${prefix}_ScribeFiller`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: 0, y: d - tCm, z: 0, w, d: tCm, h: mod.heightCm },
    });
    return objs;
  }

  // Cornice (C4 / Classic)
  if (mod.composite?.hasCornice) {
    pushObj({
      name: `${prefix}_Kornishe`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: -1, y: 0, z: mod.heightCm, w: w + 2, d: d + 4, h: 5.5 },
    });
  }

  // Composite details (BedBridge, Desk, Vanity, TvTower, Nightstand)
  if (isComposite) {
    const clearCm = mod.composite?.bridgeClearanceCm ?? (mod.presetKind === 'BedBridge' ? 150 : 75);
    const upperTopZ = mod.plinthCm + hcCm;

    if (mod.presetKind === 'BedBridge') {
      pushObj({
        name: `${prefix}_AnaMajtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: 0, y: 0, z: 0, w: tCm, d, h: upperTopZ },
      });
      pushObj({
        name: `${prefix}_AnaDjathtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: w - tCm, y: 0, z: 0, w: tCm, d, h: upperTopZ },
      });
      if (highLodBackAndGrooves) {
        pushObj({
          name: `${prefix}_ShpinaHDF`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: 'HDF_4mm',
          lod: 'high',
          localBounds: { x: tCm, y: setbackCm, z: 0, w: w - 2 * tCm, d: 0.6, h: upperTopZ - tCm },
        });
      }
      const bridgeH = Math.max(36, upperTopZ - clearCm);
      pushObj({
        name: `${prefix}_UrePoshte`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: clearCm, w: w - 2 * tCm, d, h: tCm },
      });
      pushObj({
        name: `${prefix}_UreLart`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: upperTopZ - tCm, w: w - 2 * tCm, d, h: tCm },
      });
      const cols = Math.max(2, Math.round(w / 60));
      for (let ci = 1; ci < cols; ci += 1) {
        pushObj({
          name: `${prefix}_NdaresUre_${ci}`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: matId,
          localBounds: { x: (ci * w) / cols - tCm / 2, y: 1, z: clearCm + tCm, w: tCm, d: d - 2, h: bridgeH - 2 * tCm },
        });
      }
      emitHingedDoorsRow(prefix, clearCm + 0.2, bridgeH - 0.4, cols, matId, false);

      if (mod.composite?.hasUpholsteredPanel !== false) {
        pushObj({
          name: `${prefix}_PanelTapicuar`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: 'Velvet_Upholstery',
          localBounds: { x: 5, y: 1.8, z: 44, w: w - 10, d: 4.5, h: Math.max(55, clearCm - 52) },
        });
      }
      if (mod.composite?.hasBedDrawers !== false) {
        const bedW = w - 10;
        const bedD = Math.min(d + 22, 82);
        pushObj({
          name: `${prefix}_BazeShtrati`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: secondaryMatId,
          localBounds: { x: 5, y: 3, z: 0, w: bedW, d: bedD, h: 28 },
        });
        const drW = (bedW - 2) / 2;
        const pullOut = doorsOpen ? 22 : 0;
        for (let di = 0; di < 2; di += 1) {
          const dx = 5 + di * (drW + 2);
          const closedBox: LocalBox = { x: dx, y: bedD + 2.9, z: 4, w: drW - 0.6, d: 1.4, h: 22 };
          pushObj({
            name: `${prefix}_SirtareShtrati_${di + 1}`,
            layer: 'dyer',
            moduleId: mod.id,
            materialId: matId,
            localBounds: closedBox,
            localOpenBounds: { ...closedBox, y: closedBox.y + pullOut },
            openState: { isOpen: doorsOpen, isHidden: doorsHidden, pullOutCm: pullOut },
          });
        }
        pushObj({
          name: `${prefix}_Dyshek`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: 'Velvet_Upholstery',
          localBounds: { x: 6, y: 4, z: 28, w: bedW - 2, d: bedD - 2, h: 14 },
        });
      }
    } else if (mod.presetKind === 'IntegratedDesk' || mod.presetKind === 'VanityTable') {
      const overheadZ = Math.min(upperTopZ - 40, Math.max(clearCm + 92, 170));
      const overheadH = Math.max(36, upperTopZ - overheadZ);
      pushObj({
        name: `${prefix}_AnaMajtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: 0, y: 0, z: 0, w: tCm, d, h: upperTopZ },
      });
      pushObj({
        name: `${prefix}_AnaDjathtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: w - tCm, y: 0, z: 0, w: tCm, d, h: upperTopZ },
      });
      if (highLodBackAndGrooves) {
        pushObj({
          name: `${prefix}_ShpinaHDF`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: 'HDF_4mm',
          lod: 'high',
          localBounds: { x: tCm, y: setbackCm, z: 0, w: w - 2 * tCm, d: 0.6, h: upperTopZ - tCm },
        });
      }
      pushObj({
        name: `${prefix}_TavolinePune`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: secondaryMatId,
        localBounds: { x: tCm, y: 0, z: clearCm - 1.4, w: w - 2 * tCm, d: d + 6, h: 2.8 },
      });
      const apronH = 12;
      const apronZ = clearCm - 1.4 - apronH;
      pushObj({
        name: `${prefix}_KutiTavoline`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 2, z: apronZ, w: w - 2 * tCm, d: d - 4, h: apronH },
      });
      const drW = (w - 2 * tCm - 0.6) / 2;
      const pullOut = doorsOpen ? 20 : 0;
      for (let di = 0; di < 2; di += 1) {
        const dx = tCm + di * (drW + 0.6);
        const closedBox: LocalBox = { x: dx, y: d - 2.1, z: apronZ + 0.3, w: drW, d: tCm, h: apronH - 0.6 };
        pushObj({
          name: `${prefix}_SirtarTavoline_${di + 1}`,
          layer: 'dyer',
          moduleId: mod.id,
          materialId: matId,
          localBounds: closedBox,
          localOpenBounds: { ...closedBox, y: closedBox.y + pullOut },
          openState: { isOpen: doorsOpen, isHidden: doorsHidden, pullOutCm: pullOut },
        });
      }
      pushObj({
        name: `${prefix}_KabinetSiperPoshte`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: overheadZ, w: w - 2 * tCm, d, h: tCm },
      });
      pushObj({
        name: `${prefix}_KabinetSiperLart`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: upperTopZ - tCm, w: w - 2 * tCm, d, h: tCm },
      });
      const cabDoors = Math.max(2, Math.round(w / 55));
      emitHingedDoorsRow(prefix, overheadZ + 0.2, overheadH - 0.4, cabDoors, matId, false);

      if (mod.presetKind === 'VanityTable') {
        if (mod.composite?.hasMirrorLed !== false) {
          pushObj({
            name: `${prefix}_PasqyreLED`,
            layer: 'dyer',
            moduleId: mod.id,
            materialId: 'Mirror_Reflective',
            isReflectiveMirror: true,
            localBounds: { x: w * 0.22, y: 3.3, z: clearCm + 12, w: w * 0.56, d: 1.4, h: 66 },
          });
        }
        if (mod.composite?.hasStool !== false) {
          pushObj({
            name: `${prefix}_Stol`,
            layer: 'brendësi',
            moduleId: mod.id,
            materialId: 'Velvet_Upholstery',
            localBounds: { x: w / 2 - 18, y: d - 2, z: 0, w: 36, d: 36, h: 46 },
          });
        }
      } else if (mod.composite?.hasFloatingShelves !== false) {
        pushObj({
          name: `${prefix}_RaftPune_1`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: matId,
          localBounds: { x: tCm, y: 1, z: clearCm + 37, w: w - 2 * tCm, d: 24, h: 2.2 },
        });
        pushObj({
          name: `${prefix}_RaftPune_2`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: matId,
          localBounds: { x: tCm, y: 1, z: clearCm + 69, w: w - 2 * tCm, d: 24, h: 2.2 },
        });
      }
    } else if (mod.presetKind === 'TvTower') {
      const consoleTopZ = Math.max(mod.plinthCm + 42, Math.min(72, clearCm));
      const overheadZ = Math.min(upperTopZ - 40, consoleTopZ + 105);
      const overheadH = Math.max(36, upperTopZ - overheadZ);

      if (mod.plinthCm > 0 && mod.plinthSideMode !== 'sidesToFloor') {
        pushObj({
          name: `${prefix}_Plinth`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: matId,
          localBounds: { x: 0.2, y: 1.0, z: 0, w: w - 0.4, d: d - 5, h: mod.plinthCm },
        });
      }
      const sStart = mod.plinthSideMode === 'sidesToFloor' ? 0 : mod.plinthCm;
      const sH = mod.plinthSideMode === 'sidesToFloor' ? upperTopZ : hcCm;
      pushObj({
        name: `${prefix}_AnaMajtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: 0, y: 0, z: sStart, w: tCm, d, h: sH },
      });
      pushObj({
        name: `${prefix}_AnaDjathtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: w - tCm, y: 0, z: sStart, w: tCm, d, h: sH },
      });
      pushObj({
        name: `${prefix}_Poshte`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: mod.plinthCm, w: w - 2 * tCm, d, h: tCm },
      });
      pushObj({
        name: `${prefix}_KonsolaLart`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: secondaryMatId,
        localBounds: { x: tCm, y: 0, z: consoleTopZ - tCm, w: w - 2 * tCm, d, h: tCm },
      });
      pushObj({
        name: `${prefix}_KabinetSiperPoshte`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: overheadZ, w: w - 2 * tCm, d, h: tCm },
      });
      pushObj({
        name: `${prefix}_Lart`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: upperTopZ - tCm, w: w - 2 * tCm, d, h: tCm },
      });
      if (highLodBackAndGrooves) {
        pushObj({
          name: `${prefix}_ShpinaHDF`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: 'HDF_4mm',
          lod: 'high',
          localBounds: { x: 1.2, y: setbackCm, z: mod.plinthCm + 1.2, w: w - 2.4, d: 0.6, h: hcCm - 2.4 },
        });
      }

      const drH = consoleTopZ - tCm - mod.plinthCm;
      const drW = (w - 0.6) / 2;
      const pullOut = doorsOpen ? Math.min(24, d * 0.45) : 0;
      for (let di = 0; di < 2; di += 1) {
        const dx = 0.15 + di * (drW + 0.3);
        const closedBox: LocalBox = { x: dx, y: d + 0.1, z: mod.plinthCm + 0.15, w: drW, d: tCm, h: Math.max(10, drH - 0.3) };
        pushObj({
          name: `${prefix}_SirtarKonsola_${di + 1}`,
          layer: 'dyer',
          moduleId: mod.id,
          materialId: secondaryMatId,
          localBounds: closedBox,
          localOpenBounds: { ...closedBox, y: closedBox.y + pullOut },
          openState: { isOpen: doorsOpen, isHidden: doorsHidden, pullOutCm: pullOut },
        });
        const closedHandle: LocalBox = { x: dx + drW / 2 - 7, y: d + tCm + 0.1, z: mod.plinthCm + drH / 2 - 0.6, w: 14, d: 1.6, h: 1.2 };
        pushObj({
          name: `${prefix}_DorezeKonsola_${di + 1}`,
          layer: 'hardware',
          moduleId: mod.id,
          materialId: 'Metal_Handle',
          localBounds: closedHandle,
          localOpenBounds: { ...closedHandle, y: closedHandle.y + pullOut },
          openState: { isOpen: doorsOpen, isHidden: doorsHidden, pullOutCm: pullOut },
        });
      }

      const tvPanelW = w - 2 * tCm;
      const tvPanelH = Math.max(40, overheadZ - consoleTopZ - 2);
      pushObj({
        name: `${prefix}_TV_Panel`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: secondaryMatId,
        localBounds: { x: tCm, y: d * 0.28 - 1, z: consoleTopZ, w: tvPanelW, d: 2.0, h: tvPanelH },
      });
      const tvW = Math.min(w * 0.78, 125);
      const tvH = Math.min(tvPanelH * 0.68, 62);
      const tvBottom = consoleTopZ + tvPanelH * 0.5 - tvH / 2;
      pushObj({
        name: `${prefix}_TV_Kornize`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'MatteAnthracite',
        localBounds: { x: (w - tvW - 1.4) / 2, y: d * 0.31 - 0.6, z: tvBottom - 0.7, w: tvW + 1.4, d: 1.2, h: tvH + 1.4 },
      });
      pushObj({
        name: `${prefix}_TV_Ekran`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'Screen_OLED',
        localBounds: { x: (w - tvW) / 2, y: d * 0.325 - 0.5, z: tvBottom, w: tvW, d: 1.0, h: tvH },
      });
      pushObj({
        name: `${prefix}_TV_Soundbar`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'MatteAnthracite',
        localBounds: { x: w / 2 - 8, y: d * 0.31 - 1, z: consoleTopZ + 4, w: 16, d: 2, h: 4 },
      });

      const cabDoors = Math.max(2, Math.round(w / 55));
      emitHingedDoorsRow(prefix, overheadZ + 0.2, overheadH - 0.4, cabDoors, matId, false);
    } else if (mod.presetKind === 'Nightstand') {
      if (mod.plinthCm > 0) {
        pushObj({
          name: `${prefix}_Plinth`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: matId,
          localBounds: { x: 0.2, y: 1.0, z: 0, w: w - 0.4, d: d - 5, h: mod.plinthCm },
        });
      }
      pushObj({
        name: `${prefix}_AnaMajtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: 0, y: 0, z: mod.plinthCm, w: tCm, d, h: hcCm },
      });
      pushObj({
        name: `${prefix}_AnaDjathtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: w - tCm, y: 0, z: mod.plinthCm, w: tCm, d, h: hcCm },
      });
      pushObj({
        name: `${prefix}_Poshte`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: mod.plinthCm, w: w - 2 * tCm, d, h: tCm },
      });
      pushObj({
        name: `${prefix}_Lart`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 0, z: mod.plinthCm + hcCm - tCm, w: w - 2 * tCm, d, h: tCm },
      });
      if (highLodBackAndGrooves) {
        pushObj({
          name: `${prefix}_ShpinaHDF`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: 'HDF_4mm',
          lod: 'high',
          localBounds: { x: 1.2, y: setbackCm, z: mod.plinthCm + 1.2, w: w - 2.4, d: 0.4, h: hcCm - 2.4 },
        });
      }
      const drZoneH = Math.round(hcCm * 0.66);
      pushObj({
        name: `${prefix}_NdaresSirtari`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: matId,
        localBounds: { x: tCm, y: 1, z: mod.plinthCm + drZoneH, w: w - 2 * tCm, d: d - 2, h: tCm },
      });
      const eachH = drZoneH / 2;
      const pullOut = doorsOpen ? Math.min(20, d * 0.45) : 0;
      for (let di = 0; di < 2; di += 1) {
        const closedBox: LocalBox = { x: 0.15, y: d + 0.1, z: mod.plinthCm + di * eachH + 0.15, w: w - 0.3, d: tCm, h: eachH - 0.3 };
        pushObj({
          name: `${prefix}_Sirtar_${di + 1}`,
          layer: 'dyer',
          moduleId: mod.id,
          materialId: secondaryMatId,
          localBounds: closedBox,
          localOpenBounds: { ...closedBox, y: closedBox.y + pullOut },
          openState: { isOpen: doorsOpen, isHidden: doorsHidden, pullOutCm: pullOut },
        });
      }
    }

    // TopRows on composite if configured
    if (topBoxTotalCm > 0) {
      const rows =
        mod.topRows && mod.topRows.length > 0
          ? mod.topRows
          : [{ id: `${mod.id}_tr1`, heightCm: topBoxTotalCm, doorCount: Math.max(1, mod.doorCount) }];
      let trZ = mod.plinthCm + hcCm;
      rows.forEach((tr, rIdx) => {
        const trMat = tr.material ?? matId;
        const cnt = Math.max(1, tr.doorCount);
        pushObj({
          name: `${prefix}_TopRow_${rIdx + 1}_AnaMajtas`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: trMat,
          localBounds: { x: 0, y: 0, z: trZ, w: tCm, d, h: tr.heightCm },
        });
        pushObj({
          name: `${prefix}_TopRow_${rIdx + 1}_AnaDjathtas`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: trMat,
          localBounds: { x: w - tCm, y: 0, z: trZ, w: tCm, d, h: tr.heightCm },
        });
        pushObj({
          name: `${prefix}_TopRow_${rIdx + 1}_Poshte`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: trMat,
          localBounds: { x: tCm, y: 0, z: trZ, w: w - 2 * tCm, d, h: tCm },
        });
        pushObj({
          name: `${prefix}_TopRow_${rIdx + 1}_Lart`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: trMat,
          localBounds: { x: tCm, y: 0, z: trZ + tr.heightCm - tCm, w: w - 2 * tCm, d, h: tCm },
        });
        emitHingedDoorsRow(`${prefix}_TopRow_${rIdx + 1}`, trZ + 0.15, tr.heightCm - 0.3, cnt, trMat, false);
        trZ += tr.heightCm;
      });
    }

    return objs;
  }

  // STANDARD & SPECIALTY WARDROBES
  const sideStartZ = mod.plinthSideMode === 'sidesToFloor' ? 0 : mod.plinthCm;
  const sideH = mod.plinthSideMode === 'sidesToFloor' ? hcCm + mod.plinthCm : hcCm;
  const isCurvedOpenEnd =
    Boolean(mod.hasCurvedEnd) && (mod.presetKind === 'OpenTower' || mod.doorSystem === 'Open');
  const curvedRadius = Math.min(w * 0.45, d * 0.68);

  pushObj({
    name: `${prefix}_AnaMajtas`,
    layer: 'karkasë',
    moduleId: mod.id,
    materialId: matId,
    localBounds: { x: 0, y: 0, z: sideStartZ, w: tCm, d, h: sideH },
  });

  if (isCurvedOpenEnd) {
    // OpenTower me skaj të lakuar: shtyllë këndore e pasme + fund/tavan i lakuar (pa panel anësor të djathtë)
    pushObj({
      name: `${prefix}_ShtyllaKendore`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: {
        x: w - tCm,
        y: 1.4,
        z: mod.plinthCm + tCm,
        w: tCm,
        d: tCm,
        h: Math.max(4, hcCm - 2 * tCm),
      },
    });
    pushObj({
      name: `${prefix}_Poshte`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      shape: 'curved',
      curvedGeometry: buildCurvedPanelGeometry(
        arm,
        xOffsetCm,
        yOffsetCm,
        w,
        0,
        0,
        w,
        d,
        mod.plinthCm,
        curvedRadius,
        tCm
      ),
      localBounds: { x: 0, y: 0, z: mod.plinthCm, w, d, h: tCm },
    });
    pushObj({
      name: `${prefix}_Lart`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      shape: 'curved',
      curvedGeometry: buildCurvedPanelGeometry(
        arm,
        xOffsetCm,
        yOffsetCm,
        w,
        0,
        0,
        w,
        d,
        mod.plinthCm + hcCm - tCm,
        curvedRadius,
        tCm
      ),
      localBounds: { x: 0, y: 0, z: mod.plinthCm + hcCm - tCm, w, d, h: tCm },
    });
  } else {
    pushObj({
      name: `${prefix}_AnaDjathtas`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: w - tCm, y: 0, z: sideStartZ, w: tCm, d, h: sideH },
    });
    pushObj({
      name: `${prefix}_Poshte`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: tCm, y: 0, z: mod.plinthCm, w: w - 2 * tCm, d, h: tCm },
    });
    pushObj({
      name: `${prefix}_Lart`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: { x: tCm, y: 0, z: mod.plinthCm + hcCm - tCm, w: w - 2 * tCm, d, h: tCm },
    });
  }

  if (mod.plinthCm > 0 && mod.plinthSideMode !== 'sidesToFloor') {
    pushObj({
      name: `${prefix}_Plinth`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      localBounds: {
        x: 0.2,
        y: 1.0,
        z: 0,
        w: w - 0.4,
        d: Math.max(tCm, d - WARDROBE_PRODUCTION_STANDARDS.plinthSetbackCm - 2),
        h: mod.plinthCm,
      },
    });
  }

  if (highLodBackAndGrooves) {
    pushObj({
      name: `${prefix}_ShpinaHDF`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: 'HDF_4mm',
      lod: 'high',
      localBounds: {
        x: 1.2,
        y: setbackCm,
        z: mod.plinthCm + 1.2,
        w: w - 2.4,
        d: 0.4,
        h: hcCm - 2.4,
      },
    });
  }

  // TopRows (1–2 independent tiers) with full hollow carcass + back + dividers + shelf + pivoting doors
  if (topBoxTotalCm > 0) {
    const rows =
      mod.topRows && mod.topRows.length > 0
        ? mod.topRows
        : [{ id: `${mod.id}_tr1`, heightCm: topBoxTotalCm, doorCount: Math.max(1, mod.doorCount) }];
    let trZ = mod.plinthCm + hcCm;
    rows.forEach((tr, rIdx) => {
      const trMat = tr.material ?? matId;
      const cnt = Math.max(1, tr.doorCount);
      pushObj({
        name: `${prefix}_TopRow_${rIdx + 1}_AnaMajtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: trMat,
        localBounds: { x: 0, y: 0, z: trZ, w: tCm, d, h: tr.heightCm },
      });
      pushObj({
        name: `${prefix}_TopRow_${rIdx + 1}_AnaDjathtas`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: trMat,
        localBounds: { x: w - tCm, y: 0, z: trZ, w: tCm, d, h: tr.heightCm },
      });
      pushObj({
        name: `${prefix}_TopRow_${rIdx + 1}_Poshte`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: trMat,
        localBounds: { x: tCm, y: 0, z: trZ, w: w - 2 * tCm, d, h: tCm },
      });
      pushObj({
        name: `${prefix}_TopRow_${rIdx + 1}_Lart`,
        layer: 'karkasë',
        moduleId: mod.id,
        materialId: trMat,
        localBounds: { x: tCm, y: 0, z: trZ + tr.heightCm - tCm, w: w - 2 * tCm, d, h: tCm },
      });
      if (highLodBackAndGrooves) {
        pushObj({
          name: `${prefix}_TopRow_${rIdx + 1}_ShpinaHDF`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: 'HDF_4mm',
          lod: 'high',
          localBounds: {
            x: 1.2,
            y: setbackCm,
            z: trZ + tCm,
            w: w - 2.4,
            d: 0.4,
            h: Math.max(2, tr.heightCm - 2 * tCm),
          },
        });
      }
      for (let k = 1; k < cnt; k += 1) {
        pushObj({
          name: `${prefix}_TopRow_${rIdx + 1}_Ndares_${k}`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: trMat,
          localBounds: {
            x: (k * w) / cnt - tCm / 2,
            y: 1.5,
            z: trZ + tCm,
            w: tCm,
            d: Math.max(4, d - 3),
            h: Math.max(2, tr.heightCm - 2 * tCm),
          },
        });
      }
      if (tr.heightCm >= 45) {
        for (let k = 0; k < cnt; k += 1) {
          const bayW = Math.max(4, w / cnt - tCm - 0.4);
          const bayX = k * (w / cnt) + tCm / 2 + 0.2;
          pushObj({
            name: `${prefix}_TopRow_${rIdx + 1}_Raft_${k + 1}`,
            layer: 'brendësi',
            moduleId: mod.id,
            materialId: trMat,
            localBounds: {
              x: bayX,
              y: 2,
              z: trZ + tr.heightCm / 2 - tCm / 2,
              w: bayW,
              d: Math.max(4, d - 4),
              h: tCm,
            },
          });
        }
      }
      emitHingedDoorsRow(`${prefix}_TopRow_${rIdx + 1}`, trZ + 0.15, tr.heightCm - 0.3, cnt, trMat, false);
      trZ += tr.heightCm;
    });
  }

  // Bays & Zones (N-02 + N-09)
  const bays = getEffectiveModuleBays(mod);
  let bayCursorX = 0;
  let maxExternalDrawerCm = 0;

  bays.forEach((bay, bIdx) => {
    const bw = bay.widthCm;
    if (bIdx > 0) {
      pushObj({
        name: `${prefix}_NdaresVert_${bIdx}`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: matId,
        localBounds: {
          x: bayCursorX - tCm / 2,
          y: 2,
          z: mod.plinthCm + tCm,
          w: tCm,
          d: d - 2,
          h: hcCm - 2 * tCm,
        },
      });
    }

    let currentZ = mod.plinthCm + tCm;
    bay.zones.forEach((zone, zIdx) => {
      if (zIdx > 0) {
        pushObj({
          name: `${prefix}_B${bIdx + 1}_NdaresHoriz_${zIdx}`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: matId,
          localBounds: {
            x: bayCursorX + tCm / 2,
            y: 2,
            z: currentZ,
            w: Math.max(10, bw - tCm),
            d: d - 2,
            h: tCm,
          },
        });
        currentZ += tCm;
      }

      if (zone.kind === 'HangLong' || zone.kind === 'HangShort' || zone.kind === 'HangDouble') {
        pushObj({
          name: `${prefix}_B${bIdx + 1}_Shufer_${zIdx + 1}`,
          layer: 'hardware',
          moduleId: mod.id,
          materialId: 'Alu_Rod',
          localBounds: {
            x: bayCursorX + tCm,
            y: d * 0.55 - 1.5,
            z: currentZ + zone.heightCm - 5,
            w: Math.max(10, bw - 2 * tCm),
            d: 3,
            h: 1.5,
          },
        });
        if (zone.kind === 'HangDouble') {
          pushObj({
            name: `${prefix}_B${bIdx + 1}_ShuferPoshte_${zIdx + 1}`,
            layer: 'hardware',
            moduleId: mod.id,
            materialId: 'Alu_Rod',
            localBounds: {
              x: bayCursorX + tCm,
              y: d * 0.55 - 1.5,
              z: currentZ + zone.heightCm * 0.45,
              w: Math.max(10, bw - 2 * tCm),
              d: 3,
              h: 1.5,
            },
          });
        }
      } else if (zone.kind === 'Shelves' || zone.kind === 'ShoeRack') {
        const count = zone.shelfCount ?? 4;
        const step = zone.heightCm / (count + 1);
        for (let s = 1; s <= count; s += 1) {
          const shelfZ = currentZ + s * step - tCm / 2;
          if (isCurvedOpenEnd && bIdx === bays.length - 1) {
            const curvedShelfW = Math.max(10, bw - tCm);
            const curvedShelfD = Math.max(10, d - 2);
            pushObj({
              name: `${prefix}_B${bIdx + 1}_Raft_${zIdx + 1}_${s}`,
              layer: 'brendësi',
              moduleId: mod.id,
              materialId: matId,
              shape: 'curved',
              curvedGeometry: buildCurvedPanelGeometry(
                arm,
                xOffsetCm,
                yOffsetCm,
                w,
                bayCursorX,
                0,
                curvedShelfW,
                curvedShelfD,
                shelfZ,
                curvedRadius,
                tCm
              ),
              localBounds: {
                x: bayCursorX,
                y: 0,
                z: shelfZ,
                w: curvedShelfW,
                d: curvedShelfD,
                h: tCm,
              },
            });
          } else {
            pushObj({
              name: `${prefix}_B${bIdx + 1}_Raft_${zIdx + 1}_${s}`,
              layer: 'brendësi',
              moduleId: mod.id,
              materialId: matId,
              localBounds: {
                x: bayCursorX + tCm,
                y: 2,
                z: shelfZ,
                w: Math.max(10, bw - 2 * tCm),
                d: d - 4,
                h: tCm,
              },
            });
          }
        }
      } else if (zone.kind === 'Drawers') {
        const count = zone.drawerCount ?? 4;
        const isExt = zone.frontType === 'external';
        const extStartZ = isExt && zIdx === 0 ? mod.plinthCm + 0.15 : currentZ;
        const extTotalH = isExt && zIdx === 0 ? zone.heightCm + tCm - 0.15 : zone.heightCm;
        const eachH = extTotalH / count;
        if (isExt && zIdx === 0) {
          maxExternalDrawerCm = Math.max(maxExternalDrawerCm, zone.heightCm + tCm);
        }
        const pullOutCm = doorsOpen ? Math.min(24, Math.max(12, d * 0.45)) : 0;
        for (let dIdx = 0; dIdx < count; dIdx += 1) {
          const dz = extStartZ + dIdx * eachH;
          const closedFront: LocalBox = {
            x: bayCursorX + (isExt ? 0.15 : tCm + 0.3),
            y: isExt ? d + 0.1 : d - 3.5 - tCm,
            z: dz,
            w: Math.max(10, bw - (isExt ? 0.3 : 2 * tCm + 0.6)),
            d: tCm,
            h: eachH - 0.3,
          };
          pushObj({
            name: `${prefix}_B${bIdx + 1}_Sirtar_${zIdx + 1}_${dIdx + 1}`,
            layer: isExt ? 'dyer' : 'brendësi',
            moduleId: mod.id,
            materialId: isExt && mod.doorStyle === 'TwoTone' ? secondaryMatId : matId,
            localBounds: closedFront,
            localOpenBounds: { ...closedFront, y: closedFront.y + pullOutCm },
            openState: {
              isOpen: doorsOpen,
              isHidden: isExt ? doorsHidden : false,
              pullOutCm,
            },
          });

          const boxD = Math.max(18, d - 6);
          const boxW = Math.max(8, bw - 2 * tCm - 2.4);
          const closedKuti: LocalBox = {
            x: bayCursorX + (bw - boxW) / 2,
            y: (isExt ? d : d - 3.5) - boxD,
            z: dz + 0.8,
            w: boxW,
            d: boxD,
            h: Math.max(6, eachH - 3.2),
          };
          pushObj({
            name: `${prefix}_B${bIdx + 1}_Sirtar_${zIdx + 1}_${dIdx + 1}_Kuti`,
            layer: 'brendësi',
            moduleId: mod.id,
            materialId: matId,
            localBounds: closedKuti,
            localOpenBounds: { ...closedKuti, y: closedKuti.y + pullOutCm },
            openState: {
              isOpen: doorsOpen,
              isHidden: false,
              pullOutCm,
            },
          });

          if (isExt && mod.handle !== 'None') {
            const closedHandle: LocalBox = {
              x: bayCursorX + bw / 2 - 6,
              y: d + tCm + 0.1,
              z: dz + eachH / 2 - 0.55,
              w: 12,
              d: 1.6,
              h: 1.1,
            };
            pushObj({
              name: `${prefix}_B${bIdx + 1}_Sirtar_${zIdx + 1}_${dIdx + 1}_Doreze`,
              layer: 'hardware',
              moduleId: mod.id,
              materialId: 'Metal_Handle',
              localBounds: closedHandle,
              localOpenBounds: { ...closedHandle, y: closedHandle.y + pullOutCm },
              openState: {
                isOpen: doorsOpen,
                isHidden: doorsHidden,
                pullOutCm,
              },
            });
          }
        }
      }

      currentZ += zone.heightCm;
    });

    bayCursorX += bw;
  });

  // LED zones L1..L4
  if (mod.hasLedStrip) {
    const ledZones = mod.ledZones?.length ? mod.ledZones : ['inside_hanging'];
    ledZones.forEach((lz, li) => {
      pushObj({
        name: `${prefix}_LED_${lz}_${li + 1}`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'LED_3000K',
        localBounds: {
          x: tCm,
          y: d - 4,
          z: mod.plinthCm + 4,
          w: lz === 'vertical_profile' ? 0.6 : w - 2 * tCm,
          d: 0.6,
          h: lz === 'vertical_profile' ? hcCm - 6 : 0.6,
        },
      });
    });
  }

  // Dyer (Hinged/Sliding)
  if (mod.doorSystem !== 'Open' && mod.doorCount > 0) {
    const isMirror = mod.doorStyle === 'Mirror';
    const isGlass = mod.doorStyle === 'Glass' || mod.doorStyle === 'BlackFrameGlass';
    const doorMat = isMirror ? 'Mirror_Reflective' : isGlass ? 'Glass_Tempered' : matId;
    const doorH = Math.max(30, hcCm - maxExternalDrawerCm - 0.3);
    const doorZ = mod.plinthCm + maxExternalDrawerCm + 0.15;

    if (mod.doorSystem === 'Hinged') {
      emitHingedDoorsRow(prefix, doorZ, doorH, mod.doorCount, doorMat, isMirror);
    } else {
      const overlap = WARDROBE_PRODUCTION_STANDARDS.slidingOverlapCm;
      const doorW = (w + (mod.doorCount - 1) * overlap) / mod.doorCount;
      for (let i = 0; i < mod.doorCount; i += 1) {
        const track: 1 | 2 = i % 2 === 0 ? 1 : 2;
        const slideOffsetCm = doorsOpen ? (i % 2 === 0 ? doorW * 0.65 : -doorW * 0.65) : 0;
        const doorX = i * (doorW - overlap);
        const trackY = track === 1 ? d - 1.2 - tCm / 2 : d + 1.4 - tCm / 2;
        const closedLeaf: LocalBox = {
          x: doorX,
          y: trackY,
          z: mod.plinthCm,
          w: doorW,
          d: tCm,
          h: hcCm - 0.4,
        };
        pushObj({
          name: `${prefix}_KanataRreshq_${i + 1}`,
          layer: 'dyer',
          moduleId: mod.id,
          materialId: mod.doorStyle === 'TwoTone' && i % 2 === 1 ? secondaryMatId : doorMat,
          isReflectiveMirror: isMirror,
          slidingTrackIndex: track,
          localBounds: closedLeaf,
          localOpenBounds: { ...closedLeaf, x: closedLeaf.x + slideOffsetCm },
          openState: {
            isOpen: doorsOpen,
            isHidden: doorsHidden,
            slideOffsetCm,
          },
        });
        if (mod.handle !== 'None') {
          const isLeft = i % 2 === 0;
          const closedHandle: LocalBox = {
            x: isLeft ? doorX + 2.0 : doorX + doorW - 3.3,
            y: trackY + tCm,
            z: mod.plinthCm + hcCm * 0.36,
            w: 1.3,
            d: 1.0,
            h: 28,
          };
          pushObj({
            name: `${prefix}_DorezeRreshq_${i + 1}`,
            layer: 'hardware',
            moduleId: mod.id,
            materialId: 'Metal_Handle',
            localBounds: closedHandle,
            localOpenBounds: { ...closedHandle, x: closedHandle.x + slideOffsetCm },
            openState: {
              isOpen: doorsOpen,
              isHidden: doorsHidden,
              slideOffsetCm,
            },
          });
        }
      }
    }
  }

  return objs;
}

export function buildWardrobePayload(
  config: WardrobeConfig,
  highLodBackAndGrooves = true,
  viewportState?: { doorsOpen?: boolean; doorsHidden?: boolean }
): WardrobeBuildPayload {
  const report = validateWardrobe(config);
  if (!report.valid) {
    throw new Error(report.errors[0]);
  }

  const doorsHidden = Boolean(viewportState?.doorsHidden);
  const doorsOpen = !doorsHidden && Boolean(viewportState?.doorsOpen);
  const bom = generateWardrobeBom(config);
  const objects: WardrobeSceneObjectSpec[] = [];
  let cursorX = 0;
  let globalIdx = 0;
  const maxDepthA = Math.max(60, ...config.modulesA.map((m) => m.depthCm));

  config.modulesA.forEach((mod) => {
    globalIdx += 1;
    objects.push(
      ...buildModuleSceneObjects(
        'A',
        globalIdx,
        mod,
        cursorX,
        0,
        0,
        config.globalMaterial,
        highLodBackAndGrooves,
        { doorsOpen, doorsHidden }
      )
    );
    cursorX += mod.widthCm;
  });

  if (config.layoutShape === 'LShape' || config.layoutShape === 'UShape') {
    let cursorB = maxDepthA;
    config.modulesB.forEach((mod) => {
      globalIdx += 1;
      objects.push(
        ...buildModuleSceneObjects(
          'B',
          globalIdx,
          mod,
          0,
          cursorB,
          90,
          config.globalMaterial,
          highLodBackAndGrooves,
          { doorsOpen, doorsHidden }
        )
      );
      cursorB += mod.widthCm;
    });
  }

  if (config.layoutShape === 'UShape') {
    let cursorC = maxDepthA;
    config.modulesC.forEach((mod) => {
      globalIdx += 1;
      objects.push(
        ...buildModuleSceneObjects(
          'C',
          globalIdx,
          mod,
          cursorX,
          cursorC,
          -90,
          config.globalMaterial,
          highLodBackAndGrooves,
          { doorsOpen, doorsHidden }
        )
      );
      cursorC += mod.widthCm;
    });
  }

  const bomTotalPieceCount = bom.cuttingList.reduce((acc, p) => acc + p.quantity, 0);

  return {
    schema: '3dpanel.wardrobe.v1',
    kind: 'wardrobe',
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
    partSpecs: bom.partSpecs,
    fixtures: bom.fixtures,
    bomPartRowCount: bom.cuttingList.length,
    bomTotalPieceCount,
    hardwareCount: bom.hardwareList.reduce((acc, h) => acc + Math.ceil(h.quantity), 0),
  };
}

export function getWardrobeMaterialIdMap(): Record<string, { name: string; colorHex: string }> {
  const out: Record<string, { name: string; colorHex: string }> = {};
  Object.values(CABINET_MATERIALS).forEach((m) => {
    out[m.id] = { name: m.name, colorHex: m.colorHex };
  });
  out.Mirror_Reflective = { name: 'Pasqyrë Reflektuese', colorHex: '#cbd5e1' };
  out.Glass_Tempered = { name: 'Xham i Temperuar', colorHex: '#38bdf8' };
  out.Velvet_Upholstery = { name: 'Panel i Tapicuar', colorHex: '#475569' };
  return out;
}

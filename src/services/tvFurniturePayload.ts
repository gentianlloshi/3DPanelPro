/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  TV_FURNITURE_PRODUCTION_STANDARDS,
  TV_SCREEN_DIMENSIONS_CM,
  TvFurnitureConfig,
  computeTvScreenBounds,
} from '../types/tvFurniture';
import { generateTvFurnitureBom } from './tvFurnitureBom';
import { validateTvFurniture } from './tvFurnitureValidation';

export type TvFurnitureSceneLayer = 'karkasë' | 'dyer' | 'brendësi' | 'hardware' | 'ekran';

export interface TvFurnitureObjectOpenState {
  isOpen: boolean;
  isHidden: boolean;
  openAngleDeg?: number;
  openRotXDeg?: number;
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

export interface TvFurnitureSceneObjectSpec {
  name: string;
  layer: TvFurnitureSceneLayer;
  bayId: string;
  materialId: string;
  rotationDeg?: number;
  boundsCm: {
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    h: number;
  };
  hingePivotCm?: { x: number; y: number; z: number; axis: 'X' | 'Z' };
  openState?: TvFurnitureObjectOpenState;
  lod?: 'standard' | 'high';
}

export interface TvFurnitureBuildPayload {
  schema: '3dpanel.tvFurniture.v1';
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
  config: TvFurnitureConfig;
  objects: TvFurnitureSceneObjectSpec[];
  bomPartRowCount: number;
  bomTotalPieceCount: number;
  hardwareCount: number;
}

function roundTvCm(val: number): number {
  const r = Math.round(val * 1000) / 1000;
  return r === 0 ? 0 : r;
}

function toRightHandedMaxBox(b: {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
}) {
  return {
    x: roundTvCm(b.x),
    y: roundTvCm(-(b.y + b.d)),
    z: roundTvCm(b.z),
    w: roundTvCm(b.w),
    d: roundTvCm(b.d),
    h: roundTvCm(b.h),
  };
}

function toRightHandedMaxPivot(p: { x: number; y: number; z: number; axis: 'X' | 'Z' }) {
  return {
    x: roundTvCm(p.x),
    y: roundTvCm(-p.y),
    z: roundTvCm(p.z),
    axis: p.axis,
  };
}

export function buildTvFurniturePayload(
  config: TvFurnitureConfig,
  highLodBackAndGrooves = true,
  viewportState?: { doorsOpen?: boolean; doorsHidden?: boolean }
): TvFurnitureBuildPayload {
  const report = validateTvFurniture(config);
  if (!report.valid) {
    throw new Error(report.errors[0]);
  }

  const doorsHidden = Boolean(viewportState?.doorsHidden);
  const doorsOpen = !doorsHidden && Boolean(viewportState?.doorsOpen);
  const S = TV_FURNITURE_PRODUCTION_STANDARDS;
  const tCm = S.carcassThicknessCm;
  const bom = generateTvFurnitureBom(config);
  const objects: TvFurnitureSceneObjectSpec[] = [];
  const screen = TV_SCREEN_DIMENSIONS_CM[config.tvScreenSizeInch] ?? TV_SCREEN_DIMENSIONS_CM[65];
  const bounds = computeTvScreenBounds(config);

  const w = config.widthCm;
  const d = config.depthCm;
  const plinth = config.plinthHeightCm;
  const bodyH = Math.max(20, config.lowboardHeightCm - plinth);

  // Lowboard Carcass
  objects.push(
    {
      name: 'TV_LB_AnaMajtas',
      layer: 'karkasë',
      bayId: 'lowboard',
      materialId: config.carcassMaterial,
      boundsCm: { x: 0, y: 0, z: plinth, w: tCm, d, h: bodyH },
    },
    {
      name: 'TV_LB_AnaDjathtas',
      layer: 'karkasë',
      bayId: 'lowboard',
      materialId: config.carcassMaterial,
      boundsCm: { x: w - tCm, y: 0, z: plinth, w: tCm, d, h: bodyH },
    },
    {
      name: 'TV_LB_Poshte',
      layer: 'karkasë',
      bayId: 'lowboard',
      materialId: config.carcassMaterial,
      boundsCm: { x: tCm, y: 0, z: plinth, w: w - 2 * tCm, d, h: tCm },
    },
    {
      name: 'TV_LB_Tavani',
      layer: 'karkasë',
      bayId: 'lowboard',
      materialId: config.carcassMaterial,
      boundsCm: { x: tCm, y: 0, z: plinth + bodyH - tCm, w: w - 2 * tCm, d, h: tCm },
    }
  );

  if (plinth > 0) {
    objects.push({
      name: 'TV_LB_Plinth',
      layer: 'karkasë',
      bayId: 'lowboard',
      materialId: config.carcassMaterial,
      boundsCm: { x: 0.2, y: 3.5, z: 0, w: w - 0.4, d: d - 3.5, h: plinth },
    });
  }

  if (highLodBackAndGrooves) {
    objects.push({
      name: 'TV_LB_ShpinaHDF',
      layer: 'karkasë',
      bayId: 'lowboard',
      materialId: 'HDF_4mm',
      lod: 'high',
      boundsCm: { x: 1.2, y: 1.2, z: plinth + 1.2, w: w - 2.4, d: 0.4, h: bodyH - 2.4 },
    });
  }

  // Lowboard Bays, Shelves, Grommets & Subdivided Fronts/Drawers
  let cursorX = 0;
  config.lowboardBays.forEach((bay, idx) => {
    const bayNum = idx + 1;
    if (idx > 0) {
      objects.push({
        name: `TV_LB_Ndares_${idx}`,
        layer: 'karkasë',
        bayId: bay.id,
        materialId: config.carcassMaterial,
        boundsCm: { x: cursorX - tCm / 2, y: 1.6, z: plinth + tCm, w: tCm, d: d - 2, h: bodyH - 2 * tCm },
      });
    }

    if (bay.hasCableGrommet) {
      objects.push({
        name: `TV_LB_Bay_${bayNum}_Grommet`,
        layer: 'hardware',
        bayId: bay.id,
        materialId: 'Metal_Black',
        boundsCm: { x: cursorX + bay.widthCm / 2 - 3, y: 3, z: config.lowboardHeightCm - 0.2, w: 6, d: 6, h: 0.5 },
      });
    }

    if (bay.shelfCount > 0) {
      const innerSpanH = bodyH - 2 * tCm;
      for (let si = 0; si < bay.shelfCount; si += 1) {
        const sz = plinth + tCm + ((si + 1) * innerSpanH) / (bay.shelfCount + 1);
        objects.push({
          name: `TV_LB_Bay_${bayNum}_Raft_${si + 1}`,
          layer: 'brendësi',
          bayId: bay.id,
          materialId: config.carcassMaterial,
          boundsCm: { x: cursorX + tCm * 0.6, y: 1.5, z: sz - tCm / 2, w: Math.max(8, bay.widthCm - tCm * 1.2), d: d - 3, h: tCm },
        });
      }
    }

    const frontH = Math.max(14, bodyH - 0.4);
    const frontW = Math.max(14, bay.widthCm - 0.4);

    if (bay.kind === 'Drawers') {
      const drwCount = Math.max(1, bay.drawerCount || 1);
      const eachH = (frontH - (drwCount - 1) * 0.3) / drwCount;
      const pullOutCm = doorsOpen ? Math.min(26, d * 0.55) : 0;
      const boxD = Math.max(20, d - 6);
      const boxW = Math.max(12, bay.widthCm - tCm * 2 - 2);
      const boxH = Math.max(8, eachH - 3);

      for (let di = 0; di < drwCount; di += 1) {
        const dz = plinth + 0.2 + di * (eachH + 0.3);
        const kutiClosed = { x: cursorX + (bay.widthCm - boxW) / 2, y: d - boxD, z: dz + (eachH - boxH) / 2, w: boxW, d: boxD, h: boxH };
        objects.push({
          name: `TV_LB_Bay_${bayNum}_Sirtar_${di + 1}_Kuti`,
          layer: 'brendësi',
          bayId: bay.id,
          materialId: config.carcassMaterial,
          boundsCm: kutiClosed,
          openState: {
            isOpen: doorsOpen,
            isHidden: false,
            pullOutCm,
            openBoundsCm: { ...kutiClosed, y: kutiClosed.y + pullOutCm },
          },
        });
        const frontClosed = { x: cursorX + 0.2, y: d, z: dz, w: frontW, d: tCm, h: eachH };
        objects.push({
          name: `TV_LB_Bay_${bayNum}_Sirtar_${di + 1}`,
          layer: 'dyer',
          bayId: bay.id,
          materialId: config.frontMaterial,
          boundsCm: frontClosed,
          openState: {
            isOpen: doorsOpen,
            isHidden: doorsHidden,
            pullOutCm,
            openBoundsCm: { ...frontClosed, y: frontClosed.y + pullOutCm },
          },
        });
        if (config.handleType !== 'None') {
          const handleW = Math.min(18, frontW * 0.35);
          const handleClosed = { x: cursorX + bay.widthCm / 2 - handleW / 2, y: d + tCm, z: dz + eachH * 0.72, w: handleW, d: 2.0, h: 1.4 };
          objects.push({
            name: `TV_LB_Bay_${bayNum}_Sirtar_${di + 1}_Doreze`,
            layer: 'hardware',
            bayId: bay.id,
            materialId: 'Metal_Black',
            boundsCm: handleClosed,
            openState: {
              isOpen: doorsOpen,
              isHidden: doorsHidden,
              pullOutCm,
              openBoundsCm: { ...handleClosed, y: handleClosed.y + pullOutCm },
            },
          });
        }
      }
    } else if (bay.kind === 'DropDownDoor') {
      const openRotXDeg = doorsOpen ? 75.6 : 0;
      objects.push({
        name: `TV_LB_Bay_${bayNum}_KanataRrenese`,
        layer: 'dyer',
        bayId: bay.id,
        materialId: config.frontMaterial,
        boundsCm: { x: cursorX + 0.2, y: d, z: plinth + 0.2, w: frontW, d: tCm, h: frontH },
        hingePivotCm: { x: cursorX + bay.widthCm / 2, y: d, z: plinth + 0.2, axis: 'X' },
        openState: { isOpen: doorsOpen, isHidden: doorsHidden, openRotXDeg },
      });
      if (config.handleType !== 'None') {
        const handleW = Math.min(22, frontW * 0.35);
        objects.push({
          name: `TV_LB_Bay_${bayNum}_Doreze`,
          layer: 'hardware',
          bayId: bay.id,
          materialId: 'Metal_Black',
          boundsCm: { x: cursorX + bay.widthCm / 2 - handleW / 2, y: d + tCm, z: plinth + frontH - 3.6, w: handleW, d: 2.0, h: 1.4 },
          openState: { isOpen: doorsOpen, isHidden: doorsHidden, openRotXDeg },
        });
      }
    } else if (bay.kind === 'HingedDoors') {
      const leaves = bay.widthCm >= 70 ? 2 : 1;
      const leafW = bay.widthCm / leaves - 0.3;
      for (let li = 0; li < leaves; li += 1) {
        const isLeft = li === 0;
        const leafX = cursorX + li * (bay.widthCm / leaves) + 0.15;
        const hingeX = isLeft ? leafX : leafX + leafW;
        const openAngleDeg = doorsOpen ? (isLeft ? -68.4 : 68.4) : 0;
        objects.push({
          name: `TV_LB_Bay_${bayNum}_Kanata_${li + 1}`,
          layer: 'dyer',
          bayId: bay.id,
          materialId: config.frontMaterial,
          boundsCm: { x: leafX, y: d, z: plinth + 0.2, w: leafW, d: tCm, h: frontH },
          hingePivotCm: { x: hingeX, y: d, z: plinth + 0.2, axis: 'Z' },
          openState: { isOpen: doorsOpen, isHidden: doorsHidden, openAngleDeg },
        });
        if (config.handleType !== 'None') {
          const hx = isLeft ? leafX + leafW - 4.2 : leafX + 2.8;
          objects.push({
            name: `TV_LB_Bay_${bayNum}_Kanata_${li + 1}_Doreze`,
            layer: 'hardware',
            bayId: bay.id,
            materialId: 'Metal_Black',
            boundsCm: { x: hx, y: d + tCm, z: plinth + frontH * 0.35, w: 1.4, d: 2.0, h: Math.min(14, frontH * 0.4) },
            openState: { isOpen: doorsOpen, isHidden: doorsHidden, openAngleDeg },
          });
        }
      }
    }

    cursorX += bay.widthCm;
  });

  // Acoustic Slatted Wall Panel + LED Backlight
  const upperStopY = config.hasUpperCabinets ? config.heightCm - config.upperCabinetHeightCm : config.heightCm;
  const panelH = Math.max(80, upperStopY - config.lowboardHeightCm);
  if (config.hasAcousticSlats) {
    const zoneW = Math.min(w, config.acousticZoneWidthCm);
    const zoneStartX = (w - zoneW) / 2;
    objects.push({
      name: 'TV_Akustik_Baza',
      layer: 'brendësi',
      bayId: 'acoustic_panel',
      materialId: 'MatteAnthracite',
      boundsCm: { x: zoneStartX, y: 0, z: config.lowboardHeightCm, w: zoneW, d: 1.2, h: panelH },
    });

    const pitchCm = (S.slatWidthMm + S.slatGapMm) / 10;
    const slatCount = Math.max(6, Math.floor(zoneW / pitchCm));
    for (let s = 0; s < slatCount; s += 1) {
      objects.push({
        name: `TV_Akustik_Listela_${s + 1}`,
        layer: 'brendësi',
        bayId: 'acoustic_panel',
        materialId: config.slatsMaterial,
        boundsCm: {
          x: zoneStartX + s * pitchCm + 0.5,
          y: 1.2,
          z: config.lowboardHeightCm,
          w: S.slatWidthMm / 10,
          d: 2.2,
          h: panelH,
        },
      });
    }

    if (config.hasLedBacklight) {
      objects.push(
        {
          name: 'TV_LED_Akustik_Majtas',
          layer: 'hardware',
          bayId: 'acoustic_panel',
          materialId: 'LED_3000K',
          boundsCm: { x: zoneStartX - 0.9, y: 0.6, z: config.lowboardHeightCm + 2, w: 0.8, d: 0.8, h: panelH - 4 },
        },
        {
          name: 'TV_LED_Akustik_Djathtas',
          layer: 'hardware',
          bayId: 'acoustic_panel',
          materialId: 'LED_3000K',
          boundsCm: { x: zoneStartX + zoneW + 0.1, y: 0.6, z: config.lowboardHeightCm + 2, w: 0.8, d: 0.8, h: panelH - 4 },
        }
      );
    }
  }

  // TV Screen & VESA Bracket
  const tvWallY = config.hasAcousticSlats ? 3.4 : 0;
  objects.push({
    name: `TV_Kllape_VESA_${screen.inch}`,
    layer: 'hardware',
    bayId: 'tv_screen',
    materialId: 'Metal_Black',
    boundsCm: {
      x: (w - 38) / 2,
      y: tvWallY,
      z: config.tvMountCenterYCm - 13,
      w: 38,
      d: 4.2,
      h: 26,
    },
  });
  objects.push({
    name: `TV_Ekran_${screen.inch}in`,
    layer: 'ekran',
    bayId: 'tv_screen',
    materialId: 'Screen_OLED',
    boundsCm: {
      x: (w - screen.widthCm) / 2,
      y: tvWallY + 4.2,
      z: bounds.tvBottomCm,
      w: screen.widthCm,
      d: screen.depthCm,
      h: screen.heightCm,
    },
  });
  if (config.hasLedBacklight) {
    objects.push({
      name: 'TV_LED_Ekran',
      layer: 'hardware',
      bayId: 'tv_screen',
      materialId: 'LED_3000K',
      boundsCm: {
        x: (w - (screen.widthCm - 8)) / 2,
        y: tvWallY + 3.3,
        z: bounds.tvBottomCm + 4,
        w: screen.widthCm - 8,
        d: 0.6,
        h: screen.heightCm - 8,
      },
    });
  }

  // Upper Cabinets (carcass + back + shelves + LED + split doors)
  if (config.hasUpperCabinets && config.upperBays.length > 0) {
    let uX = 0;
    const upD = config.upperCabinetDepthCm;
    const upH = config.upperCabinetHeightCm;
    const uBottom = config.heightCm - upH;

    config.upperBays.forEach((ub, idx) => {
      const bayNum = idx + 1;
      const uw = ub.widthCm;
      objects.push(
        {
          name: `TV_Siper_Kuti_${bayNum}`,
          layer: 'karkasë',
          bayId: ub.id,
          materialId: config.carcassMaterial,
          boundsCm: { x: uX, y: 0, z: uBottom, w: uw, d: upD, h: upH },
        },
        {
          name: `TV_Siper_${bayNum}_ShpinaHDF`,
          layer: 'karkasë',
          bayId: ub.id,
          materialId: 'HDF_4mm',
          lod: 'high',
          boundsCm: { x: uX + tCm, y: 1.0, z: uBottom + tCm, w: Math.max(4, uw - 2 * tCm), d: 0.4, h: Math.max(4, upH - 2 * tCm) },
        }
      );

      if (ub.shelfCount > 0) {
        const spanH = upH - 2 * tCm;
        for (let si = 0; si < ub.shelfCount; si += 1) {
          const sz = uBottom + tCm + ((si + 1) * spanH) / (ub.shelfCount + 1);
          objects.push({
            name: `TV_Siper_${bayNum}_Raft_${si + 1}`,
            layer: 'brendësi',
            bayId: ub.id,
            materialId: ub.kind === 'GlassVitrine' ? 'Glass_Bronze' : config.carcassMaterial,
            boundsCm: { x: uX + tCm + 0.2, y: 1.5, z: sz - tCm / 2, w: Math.max(4, uw - 2 * tCm - 0.4), d: upD - 3, h: ub.kind === 'GlassVitrine' ? 0.6 : tCm },
          });
        }
      }

      if (ub.hasLedStrip) {
        objects.push({
          name: `TV_Siper_${bayNum}_LED`,
          layer: 'hardware',
          bayId: ub.id,
          materialId: 'LED_3000K',
          boundsCm: { x: uX + 2, y: upD - 3.5, z: uBottom - 0.7, w: Math.max(4, uw - 4), d: 1.0, h: 0.7 },
        });
      }

      if (ub.kind !== 'OpenShelf') {
        const leaves = uw >= 75 ? 2 : 1;
        const leafW = uw / leaves - 0.3;
        for (let li = 0; li < leaves; li += 1) {
          const isLeft = li === 0;
          const leafX = uX + li * (uw / leaves) + 0.15;
          const hingeX = isLeft ? leafX : leafX + leafW;
          const openAngleDeg = doorsOpen ? (isLeft ? -63 : 63) : 0;
          objects.push({
            name: leaves === 1 ? `TV_Siper_Kanate_${bayNum}` : `TV_Siper_Kanate_${bayNum}_${li + 1}`,
            layer: 'dyer',
            bayId: ub.id,
            materialId: ub.kind === 'GlassVitrine' ? 'Glass_Bronze' : config.frontMaterial,
            boundsCm: { x: leafX, y: upD, z: uBottom + 0.2, w: leafW, d: tCm, h: upH - 0.4 },
            hingePivotCm: { x: hingeX, y: upD, z: uBottom + 0.2, axis: 'Z' },
            openState: { isOpen: doorsOpen, isHidden: doorsHidden, openAngleDeg },
          });
        }
      }
      uX += uw;
    });
  }

  // Konvertimi kanonik right-handed (Max.X, Max.Y, Max.Z) = (x, -z_three, y)
  const rightHandedObjects: TvFurnitureSceneObjectSpec[] = objects.map((obj) => ({
    ...obj,
    rotationDeg: obj.rotationDeg ?? 0,
    boundsCm: toRightHandedMaxBox(obj.boundsCm),
    ...(obj.hingePivotCm ? { hingePivotCm: toRightHandedMaxPivot(obj.hingePivotCm) } : {}),
    ...(obj.openState
      ? {
          openState: {
            ...obj.openState,
            ...(obj.openState.openBoundsCm
              ? { openBoundsCm: toRightHandedMaxBox(obj.openState.openBoundsCm) }
              : {}),
          },
        }
      : {}),
  }));

  return {
    schema: '3dpanel.tvFurniture.v1',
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
    objects: rightHandedObjects,
    bomPartRowCount: bom.cuttingList.length,
    bomTotalPieceCount: bom.cuttingList.reduce((acc, p) => acc + p.quantity, 0),
    hardwareCount: bom.hardwareList.reduce((acc, h) => acc + Math.ceil(h.quantity), 0),
  };
}

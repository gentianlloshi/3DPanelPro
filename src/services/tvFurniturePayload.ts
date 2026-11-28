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

export interface TvFurnitureSceneObjectSpec {
  name: string;
  layer: TvFurnitureSceneLayer;
  bayId: string;
  materialId: string;
  boundsCm: {
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    h: number;
  };
  lod?: 'standard' | 'high';
}

export interface TvFurnitureBuildPayload {
  schema: '3dpanel.tvFurniture.v1';
  projectId: string;
  units: 'cm';
  highLodBackAndGrooves: boolean;
  config: TvFurnitureConfig;
  objects: TvFurnitureSceneObjectSpec[];
  bomPartRowCount: number;
  bomTotalPieceCount: number;
  hardwareCount: number;
}

export function buildTvFurniturePayload(
  config: TvFurnitureConfig,
  highLodBackAndGrooves = true
): TvFurnitureBuildPayload {
  const report = validateTvFurniture(config);
  if (!report.valid) {
    throw new Error(report.errors[0]);
  }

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

  // Lowboard Bays & Fronts
  let cursorX = 0;
  config.lowboardBays.forEach((bay, idx) => {
    if (idx > 0) {
      objects.push({
        name: `TV_LB_Ndares_${idx}`,
        layer: 'karkasë',
        bayId: bay.id,
        materialId: config.carcassMaterial,
        boundsCm: { x: cursorX - tCm / 2, y: 1.6, z: plinth + tCm, w: tCm, d: d - 2, h: bodyH - 2 * tCm },
      });
    }
    if (bay.kind !== 'OpenMediaShelf') {
      objects.push({
        name: `TV_LB_Front_${idx + 1}`,
        layer: 'dyer',
        bayId: bay.id,
        materialId: config.frontMaterial,
        boundsCm: { x: cursorX + 0.2, y: d, z: plinth + 0.2, w: bay.widthCm - 0.4, d: tCm, h: bodyH - 0.4 },
      });
    }
    cursorX += bay.widthCm;
  });

  // Acoustic Slatted Wall Panel
  if (config.hasAcousticSlats) {
    const zoneW = config.acousticZoneWidthCm;
    const zoneStartX = (w - zoneW) / 2;
    const topStop = config.hasUpperCabinets ? config.heightCm - config.upperCabinetHeightCm : config.heightCm;
    const panelH = Math.max(80, topStop - config.lowboardHeightCm);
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
  }

  // TV Screen & VESA Bracket
  objects.push({
    name: `TV_Kllape_VESA_${screen.inch}`,
    layer: 'hardware',
    bayId: 'tv_screen',
    materialId: 'Metal_Black',
    boundsCm: {
      x: (w - 40) / 2,
      y: config.hasAcousticSlats ? 3.4 : 0,
      z: config.tvMountCenterYCm - 15,
      w: 40,
      d: 4.5,
      h: 30,
    },
  });
  objects.push({
    name: `TV_Ekran_${screen.inch}in`,
    layer: 'ekran',
    bayId: 'tv_screen',
    materialId: 'Screen_OLED',
    boundsCm: {
      x: (w - screen.widthCm) / 2,
      y: (config.hasAcousticSlats ? 3.4 : 0) + 4.5,
      z: bounds.tvBottomCm,
      w: screen.widthCm,
      d: screen.depthCm,
      h: screen.heightCm,
    },
  });

  // Upper Cabinets
  if (config.hasUpperCabinets && config.upperBays.length > 0) {
    let uX = 0;
    const uBottom = config.heightCm - config.upperCabinetHeightCm;
    config.upperBays.forEach((ub, idx) => {
      objects.push({
        name: `TV_Siper_Kuti_${idx + 1}`,
        layer: 'karkasë',
        bayId: ub.id,
        materialId: config.carcassMaterial,
        boundsCm: {
          x: uX,
          y: 0,
          z: uBottom,
          w: ub.widthCm,
          d: config.upperCabinetDepthCm,
          h: config.upperCabinetHeightCm,
        },
      });
      if (ub.kind !== 'OpenShelf') {
        objects.push({
          name: `TV_Siper_Kanate_${idx + 1}`,
          layer: 'dyer',
          bayId: ub.id,
          materialId: ub.kind === 'GlassVitrine' ? 'Glass_Bronze' : config.frontMaterial,
          boundsCm: {
            x: uX + 0.2,
            y: config.upperCabinetDepthCm,
            z: uBottom + 0.2,
            w: ub.widthCm - 0.4,
            d: tCm,
            h: config.upperCabinetHeightCm - 0.4,
          },
        });
      }
      uX += ub.widthCm;
    });
  }

  return {
    schema: '3dpanel.tvFurniture.v1',
    projectId: config.projectId ?? crypto.randomUUID(),
    units: 'cm',
    highLodBackAndGrooves,
    config,
    objects,
    bomPartRowCount: bom.cuttingList.length,
    bomTotalPieceCount: bom.cuttingList.reduce((acc, p) => acc + p.quantity, 0),
    hardwareCount: bom.hardwareList.reduce((acc, h) => acc + Math.ceil(h.quantity), 0),
  };
}

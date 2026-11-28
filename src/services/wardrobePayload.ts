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

export interface WardrobeSceneObjectSpec {
  name: string; // WRD_<krahu>_<nr>_<pjesa>
  layer: WardrobeSceneLayer;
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
  slidingTrackIndex?: 1 | 2;
  lod?: 'standard' | 'high';
}

export interface WardrobeBuildPayload {
  schema: '3dpanel.wardrobe.v1';
  kind: 'wardrobe';
  projectId: string;
  units: 'cm';
  highLodBackAndGrooves: boolean;
  config: WardrobeConfig;
  objects: WardrobeSceneObjectSpec[];
  partSpecs: PartSpec[];
  fixtures: FixtureSpec[];
  bomPartRowCount: number;
  bomTotalPieceCount: number;
  hardwareCount: number;
}

function buildModuleSceneObjects(
  arm: 'A' | 'B' | 'C',
  modIndex: number,
  mod: WardrobeModule,
  xOffsetCm: number,
  yOffsetCm: number,
  rotationDeg: number,
  globalMaterial: string,
  highLodBackAndGrooves: boolean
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

  if (isScribe) {
    objs.push({
      name: `${prefix}_ScribeFiller`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm, y: yOffsetCm, z: 0, w, d: tCm, h: mod.heightCm },
    });
    void rotationDeg;
    return objs;
  }

  // Karkasë
  objs.push(
    {
      name: `${prefix}_AnaMajtas`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm, y: yOffsetCm, z: mod.plinthCm, w: tCm, d, h: hcCm },
    },
    {
      name: `${prefix}_AnaDjathtas`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm + w - tCm, y: yOffsetCm, z: mod.plinthCm, w: tCm, d, h: hcCm },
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
      boundsCm: { x: xOffsetCm + tCm, y: yOffsetCm, z: mod.plinthCm + hcCm - tCm, w: w - 2 * tCm, d, h: tCm },
    }
  );

  if (mod.plinthCm > 0 && mod.plinthSideMode !== 'sidesToFloor') {
    objs.push({
      name: `${prefix}_Plinth`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: {
        x: xOffsetCm + 0.2,
        y: yOffsetCm + WARDROBE_PRODUCTION_STANDARDS.plinthSetbackCm,
        z: 0,
        w: w - 0.4,
        d: tCm,
        h: mod.plinthCm,
      },
    });
  }

  if (highLodBackAndGrooves) {
    const setbackCm = WARDROBE_PRODUCTION_STANDARDS.backGrooveSetbackMm / 10;
    objs.push({
      name: `${prefix}_ShpinaHDF`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: 'HDF_4mm',
      lod: 'high',
      boundsCm: {
        x: xOffsetCm + 1.2,
        y: yOffsetCm + d - setbackCm,
        z: mod.plinthCm + 1.2,
        w: w - 2.4,
        d: 0.4,
        h: hcCm - 2.4,
      },
    });
  }

  // TopRows (1–2 independent tiers)
  if (topBoxTotalCm > 0) {
    const rows =
      mod.topRows && mod.topRows.length > 0
        ? mod.topRows
        : [{ id: `${mod.id}_tr1`, heightCm: topBoxTotalCm, doorCount: Math.max(1, mod.doorCount) }];
    let trZ = mod.plinthCm + hcCm;
    rows.forEach((tr, rIdx) => {
      const trMat = tr.material ?? matId;
      objs.push(
        {
          name: `${prefix}_TopRow_${rIdx + 1}_AnaMajtas`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: trMat,
          boundsCm: { x: xOffsetCm, y: yOffsetCm, z: trZ, w: tCm, d, h: tr.heightCm },
        },
        {
          name: `${prefix}_TopRow_${rIdx + 1}_AnaDjathtas`,
          layer: 'karkasë',
          moduleId: mod.id,
          materialId: trMat,
          boundsCm: { x: xOffsetCm + w - tCm, y: yOffsetCm, z: trZ, w: tCm, d, h: tr.heightCm },
        }
      );
      if (mod.doorSystem !== 'Open') {
        const cnt = Math.max(1, tr.doorCount);
        const trDoorW = getHingedDoorWidthMm(w * 10, cnt) / 10;
        for (let di = 0; di < cnt; di += 1) {
          objs.push({
            name: `${prefix}_TopRow_${rIdx + 1}_Kanata_${di + 1}`,
            layer: 'dyer',
            moduleId: mod.id,
            materialId: trMat,
            boundsCm: {
              x: xOffsetCm + di * (w / cnt) + 0.1,
              y: yOffsetCm - tCm,
              z: trZ + 0.15,
              w: trDoorW,
              d: tCm,
              h: tr.heightCm - 0.3,
            },
          });
        }
      }
      trZ += tr.heightCm;
    });
  }

  // Cornice (C4 / Classic)
  if (mod.composite?.hasCornice) {
    objs.push({
      name: `${prefix}_Kornishe`,
      layer: 'karkasë',
      moduleId: mod.id,
      materialId: matId,
      boundsCm: { x: xOffsetCm - 1, y: yOffsetCm - 4, z: mod.heightCm, w: w + 2, d: d + 4, h: 6 },
    });
  }

  // Composite details (BedBridge, Desk, Vanity, TvTower)
  if (isComposite) {
    const clearCm = mod.composite?.bridgeClearanceCm ?? (mod.presetKind === 'BedBridge' ? 150 : 75);
    if (mod.presetKind === 'BedBridge') {
      if (mod.composite?.hasUpholsteredPanel) {
        objs.push({
          name: `${prefix}_PanelTapicuar`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: 'Velvet_Upholstery',
          boundsCm: { x: xOffsetCm + 4, y: yOffsetCm + d - 5, z: 45, w: w - 8, d: 5, h: Math.max(60, clearCm - 50) },
        });
      }
      if (mod.composite?.hasBedDrawers) {
        objs.push({
          name: `${prefix}_SirtareShtrati`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: secondaryMatId,
          boundsCm: { x: xOffsetCm + 4, y: yOffsetCm, z: 0, w: w - 8, d: Math.min(d, 60), h: 32 },
        });
      }
    } else if (mod.presetKind === 'IntegratedDesk' || mod.presetKind === 'VanityTable') {
      objs.push({
        name: `${prefix}_TavolinePune`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: secondaryMatId,
        boundsCm: { x: xOffsetCm + tCm, y: yOffsetCm - 5, z: clearCm, w: w - 2 * tCm, d: d + 5, h: 2.5 },
      });
      if (mod.presetKind === 'VanityTable' && mod.composite?.hasMirrorLed !== false) {
        objs.push({
          name: `${prefix}_PasqyreLED`,
          layer: 'dyer',
          moduleId: mod.id,
          materialId: 'Mirror_Reflective',
          isReflectiveMirror: true,
          boundsCm: { x: xOffsetCm + w * 0.2, y: yOffsetCm + d - 2, z: clearCm + 12, w: w * 0.6, d: 1.5, h: 70 },
        });
      }
    }
  }

  // Bays & Zones (N-02 + N-09)
  const bays = getEffectiveModuleBays(mod);
  let bayCursorX = xOffsetCm;
  let maxExternalDrawerCm = 0;

  bays.forEach((bay, bIdx) => {
    const bw = bay.widthCm;
    if (bIdx > 0) {
      objs.push({
        name: `${prefix}_NdaresVert_${bIdx}`,
        layer: 'brendësi',
        moduleId: mod.id,
        materialId: matId,
        boundsCm: {
          x: bayCursorX - tCm / 2,
          y: yOffsetCm + 2,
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
        objs.push({
          name: `${prefix}_B${bIdx + 1}_NdaresHoriz_${zIdx}`,
          layer: 'brendësi',
          moduleId: mod.id,
          materialId: matId,
          boundsCm: {
            x: bayCursorX + tCm / 2,
            y: yOffsetCm + 2,
            z: currentZ,
            w: Math.max(10, bw - tCm),
            d: d - 2,
            h: tCm,
          },
        });
        currentZ += tCm;
      }

      if (zone.kind === 'HangLong' || zone.kind === 'HangShort' || zone.kind === 'HangDouble') {
        objs.push({
          name: `${prefix}_B${bIdx + 1}_Shufer_${zIdx + 1}`,
          layer: 'hardware',
          moduleId: mod.id,
          materialId: 'Alu_Rod',
          boundsCm: {
            x: bayCursorX + tCm,
            y: yOffsetCm + d / 2,
            z: currentZ + zone.heightCm - 5,
            w: Math.max(10, bw - 2 * tCm),
            d: 3,
            h: 1.5,
          },
        });
        if (zone.kind === 'HangDouble') {
          objs.push({
            name: `${prefix}_B${bIdx + 1}_ShuferPoshte_${zIdx + 1}`,
            layer: 'hardware',
            moduleId: mod.id,
            materialId: 'Alu_Rod',
            boundsCm: {
              x: bayCursorX + tCm,
              y: yOffsetCm + d / 2,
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
          objs.push({
            name: `${prefix}_B${bIdx + 1}_Raft_${zIdx + 1}_${s}`,
            layer: 'brendësi',
            moduleId: mod.id,
            materialId: matId,
            boundsCm: {
              x: bayCursorX + tCm,
              y: yOffsetCm + 2,
              z: currentZ + s * step,
              w: Math.max(10, bw - 2 * tCm),
              d: d - 4,
              h: tCm,
            },
          });
        }
      } else if (zone.kind === 'Drawers') {
        const count = zone.drawerCount ?? 4;
        const eachH = zone.heightCm / count;
        const isExt = zone.frontType === 'external';
        if (isExt && zIdx === 0) {
          maxExternalDrawerCm = Math.max(maxExternalDrawerCm, zone.heightCm + tCm);
        }
        for (let dIdx = 0; dIdx < count; dIdx += 1) {
          objs.push({
            name: `${prefix}_B${bIdx + 1}_Sirtar_${zIdx + 1}_${dIdx + 1}`,
            layer: isExt ? 'dyer' : 'brendësi',
            moduleId: mod.id,
            materialId: isExt && mod.doorStyle === 'TwoTone' ? secondaryMatId : matId,
            boundsCm: {
              x: bayCursorX + (isExt ? 0.15 : tCm + 0.2),
              y: yOffsetCm + (isExt ? -tCm : 2.5),
              z: currentZ + dIdx * eachH,
              w: Math.max(10, bw - (isExt ? 0.3 : 2 * tCm + 0.4)),
              d: isExt ? tCm : d - 6,
              h: eachH - 0.3,
            },
          });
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
      objs.push({
        name: `${prefix}_LED_${lz}_${li + 1}`,
        layer: 'hardware',
        moduleId: mod.id,
        materialId: 'LED_3000K',
        boundsCm: {
          x: xOffsetCm + tCm,
          y: yOffsetCm + 4,
          z: lz === 'under_bridge_niche' ? mod.composite?.bridgeClearanceCm ?? 140 : mod.plinthCm + 4,
          w: lz === 'vertical_profile' ? 1.5 : w - 2 * tCm,
          d: 1.5,
          h: lz === 'vertical_profile' ? hcCm - 8 : 1.5,
        },
      });
    });
  }

  // Dyer (Hinged/Sliding)
  if (mod.doorSystem !== 'Open' && mod.doorCount > 0 && !isComposite) {
    const isMirror = mod.doorStyle === 'Mirror';
    const isGlass = mod.doorStyle === 'Glass' || mod.doorStyle === 'BlackFrameGlass';
    const doorMat = isMirror ? 'Mirror_Reflective' : isGlass ? 'Glass_Tempered' : matId;
    const doorH = Math.max(30, hcCm - maxExternalDrawerCm - 0.3);
    const doorZ = mod.plinthCm + maxExternalDrawerCm + 0.15;

    if (mod.doorSystem === 'Hinged') {
      const doorW = getHingedDoorWidthMm(w * 10, mod.doorCount) / 10;
      for (let i = 0; i < mod.doorCount; i += 1) {
        const doorX = xOffsetCm + i * (w / mod.doorCount) + 0.1;
        const hingeOnLeft = i % 2 === 0;
        objs.push({
          name: `${prefix}_Kanata_${i + 1}`,
          layer: 'dyer',
          moduleId: mod.id,
          materialId: doorMat,
          isReflectiveMirror: isMirror,
          boundsCm: { x: doorX, y: yOffsetCm - tCm, z: doorZ, w: doorW, d: tCm, h: doorH },
          hingePivotCm: {
            x: hingeOnLeft ? doorX : doorX + doorW,
            y: yOffsetCm,
            z: doorZ,
            axis: 'Z',
          },
        });
      }
    } else {
      const overlap = WARDROBE_PRODUCTION_STANDARDS.slidingOverlapCm;
      const doorW = (w + (mod.doorCount - 1) * overlap) / mod.doorCount;
      for (let i = 0; i < mod.doorCount; i += 1) {
        const track: 1 | 2 = i % 2 === 0 ? 1 : 2;
        const doorX = xOffsetCm + i * (doorW - overlap);
        objs.push({
          name: `${prefix}_KanataRreshq_${i + 1}`,
          layer: 'dyer',
          moduleId: mod.id,
          materialId: doorMat,
          isReflectiveMirror: isMirror,
          slidingTrackIndex: track,
          boundsCm: {
            x: doorX,
            y: yOffsetCm + (track === 1 ? 0.5 : 4.5),
            z: mod.plinthCm,
            w: doorW,
            d: tCm,
            h: hcCm,
          },
        });
      }
    }
  }

  void rotationDeg;
  return objs;
}

export function buildWardrobePayload(
  config: WardrobeConfig,
  highLodBackAndGrooves = true
): WardrobeBuildPayload {
  const report = validateWardrobe(config);
  if (!report.valid) {
    throw new Error(report.errors[0]);
  }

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
        highLodBackAndGrooves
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
          highLodBackAndGrooves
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
          highLodBackAndGrooves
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
    highLodBackAndGrooves,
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

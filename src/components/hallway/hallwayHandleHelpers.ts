/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { getEffectiveHandleOrientation, type HandleType } from '../../types/kitchen';
import {
  HALLWAY_PRODUCTION_STANDARDS,
  type HallwayConfig,
  type HallwayModule,
} from '../../types/hallway';
import { computeKitchenHandleBox, isHandleWithinPanel } from '../../services/unifiedHandleGeometry';
import type { HandleCheckSummary } from '../PreviewMode3D';

export interface HallwayZoneLayout {
  mainBodyH: number;
  drawerCount: number;
  drawerGapCm: number;
  drawerHeightCm: number;
  drawerZoneH: number;
  drawerSeparatorY: number | null;
  doorZoneBottomY: number;
  doorZoneH: number;
}

export interface HallwayDoorLeafSpec {
  key: string;
  index: number;
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
  d: number;
  isLeftDoor: boolean;
  hingeX: number;
  hingeY: number;
  hingeZ: number;
  openRotY: number;
  openRotX: number;
  isTopBox?: boolean;
}

export interface HallwayDrawerSpec {
  key: string;
  index: number;
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
  d: number;
  pullOutZ: number;
  boxW: number;
  boxH: number;
  boxD: number;
}

export interface HallwayHandleSpec {
  moduleId: string;
  handleType: HandleType;
  orientation: 'vertical' | 'horizontal';
  x: number;
  y: number;
  z: number;
  panelW: number;
  panelH: number;
  panelCenterX: number;
  panelCenterY: number;
  isDoorAttached: boolean;
  targetKind: 'door' | 'drawer' | 'gola_channel';
  pivotGroupKey?: string;
  drawerGroupKey?: string;
  box: { cx: number; cy: number; w: number; h: number };
  isWithinBounds: boolean;
}

export interface HallwayGolaChannelSpec {
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
  d: number;
}

export interface HallwayPanelAndHandleResult {
  zones: HallwayZoneLayout;
  doors: HallwayDoorLeafSpec[];
  topBoxDoors: HallwayDoorLeafSpec[];
  drawers: HallwayDrawerSpec[];
  handles: HallwayHandleSpec[];
  channels: HallwayGolaChannelSpec[];
}

export interface HallwayBayBounds {
  index: number;
  leftInnerX: number;
  rightInnerX: number;
  innerW: number;
  centerX: number;
}

export function computeHallwayBayBounds(
  widthCm: number,
  verticalDividers: number,
  t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm
): HallwayBayBounds[] {
  const bays = Math.max(1, (verticalDividers ?? 0) + 1);
  const result: HallwayBayBounds[] = [];
  for (let b = 0; b < bays; b += 1) {
    const leftInnerX = b === 0 ? t : (b * widthCm) / bays + t / 2;
    const rightInnerX = b === bays - 1 ? widthCm - t : ((b + 1) * widthCm) / bays - t / 2;
    const innerW = Math.max(6, rightInnerX - leftInnerX);
    result.push({
      index: b,
      leftInnerX,
      rightInnerX,
      innerW,
      centerX: (leftInnerX + rightInnerX) / 2,
    });
  }
  return result;
}

export function computeHallwayZoneLayout(mod: HallwayModule): HallwayZoneLayout {
  const t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
  const plinth = mod.plinthCm;
  const topBox = mod.topBoxCm;
  const isBench = mod.presetKind === 'BenchWithCoatRack';
  const isOpenPanel =
    mod.presetKind === 'SlattedCoatPanel' || mod.presetKind === 'MirrorPanel';
  const mainBodyH =
    isBench || isOpenPanel
      ? Math.max(36, mod.benchHeightCm - plinth)
      : Math.max(40, mod.heightCm - plinth - topBox);

  const drawerCount = Math.max(0, mod.drawerCount || 0);
  const drawerGapCm = 0.4;

  if (drawerCount === 0) {
    return {
      mainBodyH,
      drawerCount: 0,
      drawerGapCm,
      drawerHeightCm: 0,
      drawerZoneH: 0,
      drawerSeparatorY: null,
      doorZoneBottomY: plinth,
      doorZoneH: mainBodyH,
    };
  }

  if (mod.doorCount > 0) {
    // Dedikoni zonën e sipërme të trupit kryesor për sirtarët dhe vendosni një raft ndarës poshtë tyre
    // në mënyrë që kanatat të mbulojnë vetëm zonën e poshtme (pa mbivendosje apo kolizion dorezash '#').
    const maxDrawerZone = Math.max(18, mainBodyH - 34);
    const rawPerDrawer = (maxDrawerZone - (drawerCount - 1) * drawerGapCm - t) / drawerCount;
    const drawerHeightCm = Math.max(11, Math.min(18, rawPerDrawer));
    const drawerStackH = drawerCount * drawerHeightCm + (drawerCount - 1) * drawerGapCm + 0.6;
    const drawerSeparatorY = Math.max(plinth + 26, plinth + mainBodyH - drawerStackH - t / 2);
    const doorZoneH = Math.max(22, drawerSeparatorY - t / 2 - plinth);
    return {
      mainBodyH,
      drawerCount,
      drawerGapCm,
      drawerHeightCm,
      drawerZoneH: drawerStackH,
      drawerSeparatorY,
      doorZoneBottomY: plinth,
      doorZoneH,
    };
  }

  // Pa kanata (p.sh. Konsolë me pasqyrë ose niche e hapur): sirtarët mbushin trupin e konsolës me margjinë të pastër
  const usableH = Math.max(14, mainBodyH - 2 * t);
  const rawPerDrawer = (usableH - (drawerCount - 1) * drawerGapCm) / drawerCount;
  const drawerHeightCm = Math.max(11, Math.min(18, rawPerDrawer));
  const drawerZoneH = drawerCount * drawerHeightCm + (drawerCount - 1) * drawerGapCm;
  return {
    mainBodyH,
    drawerCount,
    drawerGapCm,
    drawerHeightCm,
    drawerZoneH,
    drawerSeparatorY: null,
    doorZoneBottomY: plinth,
    doorZoneH: 0,
  };
}

export function collectHallwayPanelAndHandleSpecs(
  mod: HallwayModule,
  globalHandle: HandleType
): HallwayPanelAndHandleResult {
  const t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
  const w = mod.widthCm;
  const d = mod.depthCm;
  const h = mod.heightCm;
  const plinth = mod.plinthCm;
  const topBox = mod.topBoxCm;
  const modHandle: HandleType = mod.handle ?? globalHandle;
  const zones = computeHallwayZoneLayout(mod);

  const doors: HallwayDoorLeafSpec[] = [];
  const topBoxDoors: HallwayDoorLeafSpec[] = [];
  const drawers: HallwayDrawerSpec[] = [];
  const handles: HallwayHandleSpec[] = [];
  const channels: HallwayGolaChannelSpec[] = [];

  const golaTopCutCm = modHandle === 'GolaProfile' ? 2.2 : 0;

  // 1. Sirtarët (në zonën e dedikuar të sirtarëve — pa u përplasur me kanatat)
  if (zones.drawerCount > 0) {
    const drwW = Math.max(16, w - 0.6);
    const drwBoxW = Math.max(10, w - 2 * t - 2.6);
    const drwBoxD = Math.max(14, d - 4.5);
    const drwBoxH = Math.min(Math.max(7, zones.drawerHeightCm - 3.2), 14);
    const pullOutZ = Math.min(24, Math.max(12, d * 0.52));

    for (let di = 0; di < zones.drawerCount; di += 1) {
      const topInset = modHandle === 'GolaProfile' ? (di === 0 ? 2.2 : 1.0) : 0;
      const effDrwH = Math.max(9, zones.drawerHeightCm - topInset);
      const nominalTopY = plinth + zones.mainBodyH - (mod.doorCount > 0 ? 0.3 : t) - di * (zones.drawerHeightCm + zones.drawerGapCm);
      const nominalBottomY = nominalTopY - zones.drawerHeightCm;
      const topY = nominalTopY - topInset;
      const dy = (topY + nominalBottomY) / 2;

      if (nominalBottomY < plinth + t - 1.2) continue;

      const drawerKey = `drw_${di}`;
      drawers.push({
        key: drawerKey,
        index: di,
        cx: w / 2,
        cy: dy,
        cz: d + t / 2,
        w: drwW,
        h: effDrwH,
        d: t,
        pullOutZ,
        boxW: drwBoxW,
        boxH: drwBoxH,
        boxD: drwBoxD,
      });

      if (modHandle === 'GolaProfile') {
        channels.push({
          cx: w / 2,
          cy: nominalTopY - 1.1,
          cz: d - 0.85,
          w: drwW,
          h: 2.0,
          d: 1.9,
        });
        const box = computeKitchenHandleBox({
          handleType: 'GolaProfile',
          orientation: 'horizontal',
          x: w / 2,
          y: nominalTopY - 1.1,
          panelW: drwW,
          panelH: effDrwH,
          panelCenterX: w / 2,
          panelCenterY: dy,
        });
        if (box) {
          handles.push({
            moduleId: mod.id,
            handleType: 'GolaProfile',
            orientation: 'horizontal',
            x: w / 2,
            y: nominalTopY - 1.1,
            z: d + t + 0.2,
            panelW: drwW,
            panelH: effDrwH,
            panelCenterX: w / 2,
            panelCenterY: dy,
            isDoorAttached: false,
            targetKind: 'gola_channel',
            box,
            isWithinBounds: isHandleWithinPanel(box, drwW, effDrwH, w / 2, dy),
          });
        }
      } else if (modHandle !== 'None') {
        const orient = getEffectiveHandleOrientation(modHandle, 'drawer');
        const targetY =
          modHandle === 'ProfileIncaso' || modHandle === 'FingerPull'
            ? dy + effDrwH / 2 - 0.7
            : dy;
        const box = computeKitchenHandleBox({
          handleType: modHandle,
          orientation: orient,
          x: w / 2,
          y: targetY,
          panelW: drwW,
          panelH: effDrwH,
          panelCenterX: w / 2,
          panelCenterY: dy,
        });
        if (box) {
          handles.push({
            moduleId: mod.id,
            handleType: modHandle,
            orientation: orient,
            x: w / 2,
            y: targetY,
            z: d + t,
            panelW: drwW,
            panelH: effDrwH,
            panelCenterX: w / 2,
            panelCenterY: dy,
            isDoorAttached: true,
            targetKind: 'drawer',
            drawerGroupKey: drawerKey,
            box,
            isWithinBounds: isHandleWithinPanel(box, drwW, effDrwH, w / 2, dy),
          });
        }
      }
    }
  }

  // 2. Kanatat e trupit kryesor (me pivot menteshash + doreza të fiksuara mbi kanatë)
  if (mod.doorCount > 0 && zones.doorZoneH > 0) {
    const slotW = w / mod.doorCount;
    const doorW = Math.max(12, slotW - 0.3);
    const doorH = Math.max(16, zones.doorZoneH - 0.3 - golaTopCutCm);
    const doorY = zones.doorZoneBottomY + 0.15 + doorH / 2;
    const doorZ = d + t / 2;
    const surface = doorH >= 85 ? 'tall_door' : 'base_door';

    if (modHandle === 'GolaProfile') {
      const channelY = zones.doorZoneBottomY + zones.doorZoneH - 1.1;
      channels.push({
        cx: w / 2,
        cy: channelY,
        cz: d - 0.85,
        w: Math.max(12, w - 0.4),
        h: 2.0,
        d: 1.9,
      });
      const box = computeKitchenHandleBox({
        handleType: 'GolaProfile',
        orientation: 'horizontal',
        x: w / 2,
        y: channelY,
        panelW: Math.max(12, w - 0.4),
        panelH: Math.max(16, zones.doorZoneH - 0.3),
        panelCenterX: w / 2,
        panelCenterY: zones.doorZoneBottomY + zones.doorZoneH / 2,
      });
      if (box) {
        handles.push({
          moduleId: mod.id,
          handleType: 'GolaProfile',
          orientation: 'horizontal',
          x: w / 2,
          y: channelY,
          z: d + t + 0.2,
          panelW: Math.max(12, w - 0.4),
          panelH: Math.max(16, zones.doorZoneH - 0.3),
          panelCenterX: w / 2,
          panelCenterY: zones.doorZoneBottomY + zones.doorZoneH / 2,
          isDoorAttached: false,
          targetKind: 'gola_channel',
          box,
          isWithinBounds: isHandleWithinPanel(
            box,
            Math.max(12, w - 0.4),
            Math.max(16, zones.doorZoneH - 0.3),
            w / 2,
            zones.doorZoneBottomY + zones.doorZoneH / 2
          ),
        });
      }
    }

    for (let i = 0; i < mod.doorCount; i += 1) {
      const isLeftDoor = i % 2 === 0;
      const doorX = i * slotW + slotW / 2;
      const hingeX = isLeftDoor ? i * slotW : (i + 1) * slotW;
      const pivotKey = `door_${i}`;

      doors.push({
        key: pivotKey,
        index: i,
        cx: doorX,
        cy: doorY,
        cz: doorZ,
        w: doorW,
        h: doorH,
        d: t,
        isLeftDoor,
        hingeX,
        hingeY: 0,
        hingeZ: doorZ,
        openRotY: isLeftDoor ? -Math.PI * 0.42 : Math.PI * 0.42,
        openRotX: 0,
      });

      if (modHandle !== 'None' && modHandle !== 'GolaProfile') {
        const orient = getEffectiveHandleOrientation(modHandle, surface);
        const isGlass = mod.doorStyle === 'Glass';
        const edgeOffset = isGlass ? 2.1 : 3.4;
        const targetX =
          orient === 'horizontal'
            ? doorX
            : isLeftDoor
              ? doorX + doorW / 2 - edgeOffset
              : doorX - doorW / 2 + edgeOffset;

        // Lartësia ergonomike: për dyer të larta rreth 110 cm nga dyshemeja (ose brenda kufirit të kanatës);
        // për dyer stolash/të ulëta, sipër ose në anën e hapjes.
        const doorTopY = doorY + doorH / 2;
        const targetY =
          orient === 'horizontal'
            ? doorTopY - 0.9
            : Math.min(doorTopY - 12, Math.max(doorY, 108));

        const box = computeKitchenHandleBox({
          handleType: modHandle,
          orientation: orient,
          x: targetX,
          y: targetY,
          panelW: doorW,
          panelH: doorH,
          panelCenterX: doorX,
          panelCenterY: doorY,
        });
        if (box) {
          handles.push({
            moduleId: mod.id,
            handleType: modHandle,
            orientation: orient,
            x: targetX,
            y: targetY,
            z: doorZ + t / 2,
            panelW: doorW,
            panelH: doorH,
            panelCenterX: doorX,
            panelCenterY: doorY,
            isDoorAttached: true,
            targetKind: 'door',
            pivotGroupKey: pivotKey,
            box,
            isWithinBounds: isHandleWithinPanel(box, doorW, doorH, doorX, doorY),
          });
        }
      }
    }
  }

  // 3. Kanatat e TopBox-it (Push-to-Open me pivot menteshash që hapen së bashku me dyert e tjera)
  if (topBox > 0 && mod.doorCount > 0) {
    const tbStartY = h - topBox;
    const tbSlotW = w / mod.doorCount;
    const tbDoorW = Math.max(12, tbSlotW - 0.3);
    const tbDoorH = Math.max(4, topBox - 0.3);
    const tbDoorY = tbStartY + topBox / 2;
    const tbDoorZ = d + t / 2;

    for (let i = 0; i < mod.doorCount; i += 1) {
      const isLeftDoor = i % 2 === 0;
      const tbDoorX = i * tbSlotW + tbSlotW / 2;
      const hingeX = isLeftDoor ? i * tbSlotW : (i + 1) * tbSlotW;

      topBoxDoors.push({
        key: `topbox_${i}`,
        index: i,
        cx: tbDoorX,
        cy: tbDoorY,
        cz: tbDoorZ,
        w: tbDoorW,
        h: tbDoorH,
        d: t,
        isLeftDoor,
        hingeX,
        hingeY: 0,
        hingeZ: tbDoorZ,
        openRotY: isLeftDoor ? -Math.PI * 0.38 : Math.PI * 0.38,
        openRotX: 0,
        isTopBox: true,
      });
    }
  }

  return {
    zones,
    doors,
    topBoxDoors,
    drawers,
    handles,
    channels,
  };
}

export function summarizeHallwayPreviewHandles(config: HallwayConfig): HandleCheckSummary {
  const activeMods: HallwayModule[] = [
    ...config.modulesA,
    ...(config.layoutShape === 'LShape' ? config.modulesB : []),
  ];

  let totalHandles = 0;
  let outOfBoundsCount = 0;
  const byType: Partial<Record<HandleType, number>> = {};

  for (const mod of activeMods) {
    const { handles } = collectHallwayPanelAndHandleSpecs(mod, config.globalHandle);
    for (const h of handles) {
      totalHandles += 1;
      byType[h.handleType] = (byType[h.handleType] ?? 0) + 1;
      if (!h.isWithinBounds) {
        outOfBoundsCount += 1;
      }
    }
  }

  return { totalHandles, outOfBoundsCount, byType };
}

/**
 * Ndërton gjeometrinë realiste 3D të dorezës (me rose, standoffs, ose profil incaso/finger pull)
 * duke u vendosur brenda grupit prind (pivot i kanatës ose grup i sirtarit).
 */
export function addHallwayHardwareHandle3D(params: {
  parent: THREE.Object3D;
  spec: HallwayHandleSpec;
  localCenterX: number;
  localCenterY: number;
  frontFaceLocalZ: number;
  handleMat: THREE.Material;
  golaMat: THREE.Material;
  castShadow?: boolean;
}): void {
  const {
    parent,
    spec,
    localCenterX,
    localCenterY,
    frontFaceLocalZ,
    handleMat,
    golaMat,
    castShadow = false,
  } = params;

  const { box, handleType, orientation, moduleId } = spec;
  if (handleType === 'None') return;

  const tagMesh = (mesh: THREE.Mesh) => {
    mesh.userData = { moduleId, isHallwayHandle: true, handleType };
    mesh.castShadow = castShadow;
    mesh.receiveShadow = castShadow;
    parent.add(mesh);
  };

  if (handleType === 'Knob') {
    const rOuter = Math.min(1.35, Math.max(0.55, Math.min(box.w, box.h) * 0.45));
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(rOuter * 0.85, rOuter * 0.85, 0.35, 16), handleMat);
    rose.rotation.x = Math.PI / 2;
    rose.position.set(localCenterX, localCenterY, frontFaceLocalZ + 0.18);
    tagMesh(rose);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.9, 12), handleMat);
    neck.rotation.x = Math.PI / 2;
    neck.position.set(localCenterX, localCenterY, frontFaceLocalZ + 0.75);
    tagMesh(neck);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(rOuter, rOuter * 0.72, 0.9, 16), handleMat);
    head.rotation.x = Math.PI / 2;
    head.position.set(localCenterX, localCenterY, frontFaceLocalZ + 1.45);
    tagMesh(head);
    return;
  }

  if (handleType === 'ProfileIncaso') {
    const tray = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, 0.55), handleMat);
    tray.position.set(localCenterX, localCenterY, frontFaceLocalZ + 0.18);
    tagMesh(tray);
    return;
  }

  if (handleType === 'GolaProfile') {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, 1.5), golaMat);
    ch.position.set(localCenterX, localCenterY, frontFaceLocalZ - 0.7);
    tagMesh(ch);
    return;
  }

  if (handleType === 'FingerPull') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, 1.3), handleMat);
    lip.position.set(localCenterX, localCenterY, frontFaceLocalZ + 0.55);
    tagMesh(lip);
    return;
  }

  // LinearBar e hollë dhe proporcionale me 2 mbajtëse (standoffs) që lidhin shufrën me panelin
  if (orientation === 'horizontal') {
    const barW = box.w;
    const barH = Math.min(1.0, Math.max(0.55, box.h));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, barH, 0.85), handleMat);
    bar.position.set(localCenterX, localCenterY, frontFaceLocalZ + 1.65);
    tagMesh(bar);

    const postOffset = Math.max(1.5, barW / 2 - 2.2);
    [-postOffset, postOffset].forEach((dx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.35, 10), handleMat);
      post.rotation.x = Math.PI / 2;
      post.position.set(localCenterX + dx, localCenterY, frontFaceLocalZ + 0.65);
      tagMesh(post);
    });
  } else {
    const barW = Math.min(1.0, Math.max(0.55, box.w));
    const barH = box.h;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, barH, 0.85), handleMat);
    bar.position.set(localCenterX, localCenterY, frontFaceLocalZ + 1.65);
    tagMesh(bar);

    const postOffset = Math.max(1.8, barH / 2 - 2.4);
    [-postOffset, postOffset].forEach((dy) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.35, 10), handleMat);
      post.rotation.x = Math.PI / 2;
      post.position.set(localCenterX, localCenterY + dy, frontFaceLocalZ + 0.65);
      tagMesh(post);
    });
  }
}

/**
 * Ndërton shufrën varëse 3D paralel me shpinën e mobiljes (boshti X) brenda çdo ndarjeje (bay),
 * së bashku me rozetat mbajtëse në muret anësore/ndarëse.
 */
export function addHallwayHangingRod3D(params: {
  parent: THREE.Object3D;
  mod: HallwayModule;
  zones: HallwayZoneLayout;
  rodMat: THREE.Material;
  flangeMat?: THREE.Material;
  castShadow?: boolean;
}): void {
  const { parent, mod, zones, rodMat, flangeMat = rodMat, castShadow = false } = params;
  if (!mod.hasHangingRod) return;

  const t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
  const plinth = mod.plinthCm;
  const rodY = (zones.drawerSeparatorY !== null ? zones.drawerSeparatorY - t / 2 : plinth + zones.mainBodyH) - 18;
  const rodZ = Math.max(12, mod.depthCm * 0.52);
  const bayList = computeHallwayBayBounds(mod.widthCm, mod.verticalDividers, t);

  for (const bay of bayList) {
    const rodLen = Math.max(4, bay.innerW - 0.8);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, rodLen, 16), rodMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(bay.centerX, rodY, rodZ);
    rod.castShadow = castShadow;
    rod.receiveShadow = castShadow;
    rod.userData = {
      moduleId: mod.id,
      isHangingRod: true,
      axis: 'X',
      bayIndex: bay.index,
    };
    parent.add(rod);

    [bay.leftInnerX + 0.35, bay.rightInnerX - 0.35].forEach((fx) => {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.7, 16), flangeMat);
      flange.rotation.z = Math.PI / 2;
      flange.position.set(fx, rodY, rodZ);
      flange.castShadow = castShadow;
      flange.userData = { moduleId: mod.id, isHangingRodFlange: true, bayIndex: bay.index };
      parent.add(flange);
    });
  }
}

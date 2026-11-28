/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { WardrobeConfig, WardrobeModule } from '../types/wardrobe';
import {
  computeHandleBoundsSummary,
  validateHandleWithinPanelBounds,
  type UnifiedHandleBoundsSummary,
  type UnifiedHandleSpec,
  type UnifiedPanelSpec,
} from '../types/handlePreview';
import {
  createUnifiedHandle3D,
  createHandlePalette,
  type HandlePalette,
} from './unifiedHandleGeometry';

export interface WardrobeHandleInspectionResult {
  panels: UnifiedPanelSpec[];
  handles: UnifiedHandleSpec[];
  summary: UnifiedHandleBoundsSummary;
}

export function collectWardrobePanelAndHandleSpecs(
  config: WardrobeConfig
): WardrobeHandleInspectionResult {
  const panels: UnifiedPanelSpec[] = [];
  const handles: UnifiedHandleSpec[] = [];

  const allModules: WardrobeModule[] = [
    ...config.modulesA,
    ...(config.layoutShape === 'LShape' || config.layoutShape === 'UShape' ? config.modulesB : []),
    ...(config.layoutShape === 'UShape' ? config.modulesC : []),
  ];

  let cursorX = -config.wallLengthCm / 2;

  for (const mod of allModules) {
    const plinth = mod.plinthCm;
    const topBox = mod.topBoxCm;
    const doorH = Math.max(20, mod.heightCm - plinth - topBox - 0.4);
    const d = mod.depthCm;
    const zBack = -d / 2;
    const frontZ = zBack + d + 0.9;
    const centerY = plinth + doorH / 2;

    if (mod.doorSystem !== 'Open') {
      const isSliding = mod.doorSystem === 'Sliding';
      const leaves = isSliding ? 2 : Math.max(1, Math.round(mod.widthCm / 50));
      const leafW = mod.widthCm / leaves - 0.3;

      for (let li = 0; li < leaves; li += 1) {
        const isLeft = li % 2 === 0;
        const leafCenterX = cursorX + li * (mod.widthCm / leaves) + leafW / 2;
        const hingeX = isLeft ? leafCenterX - leafW / 2 : leafCenterX + leafW / 2;
        const panelId = `${mod.id}_leaf_${li}`;
        const pivotGroupKey = `${mod.id}_leaf_${li}_pivot`;

        panels.push({
          id: panelId,
          moduleId: mod.id,
          kind: 'door',
          cx: leafCenterX,
          cy: centerY,
          cz: frontZ,
          w: leafW,
          h: doorH,
          d: 1.8,
          isLeftLeaf: isLeft,
          pivotX: hingeX,
          pivotY: centerY,
          pivotZ: zBack + d,
          openRotY: isLeft ? -Math.PI * 0.4 : Math.PI * 0.4,
          pivotGroupKey,
        });

        const handleType = mod.handle ?? config.globalHandle;
        if (handleType !== 'None') {
          let handleW = 1.4;
          let handleH = 22;

          if (handleType === 'Knob') {
            handleW = 3.2;
            handleH = 3.2;
          } else if (handleType === 'LongVerticalBar') {
            handleW = 1.6;
            handleH = Math.max(55, doorH * 0.55);
          } else if (handleType === 'ProfileIncaso') {
            handleW = 1.6;
            handleH = Math.max(24, doorH * 0.72);
          } else if (handleType === 'GolaProfile') {
            handleW = 1.8;
            handleH = Math.max(20, doorH - 0.6);
          } else if (handleType === 'FingerPull') {
            handleW = 1.6;
            handleH = 14;
          } else if (handleType === 'RingPull') {
            handleW = 4.8;
            handleH = 5.6;
          } else if (handleType === 'HalfMoon') {
            handleW = 4.2;
            handleH = 8.4;
          } else if (handleType === 'Butterfly') {
            handleW = 6.8;
            handleH = 6.0;
          }

          const hx = isLeft ? leafW - 4.5 : 4.5;
          const minX = hx - handleW / 2;
          const maxX = hx + handleW / 2;
          const minY = (doorH - handleH) / 2;
          const maxY = minY + handleH;

          const isOut = !validateHandleWithinPanelBounds(
            { widthCm: leafW, heightCm: doorH },
            { minX, maxX, minY, maxY }
          );

          const localX = isLeft ? leafW - 4.5 : -leafW + 4.5;
          const worldX = hingeX + localX;

          handles.push({
            moduleId: mod.id,
            panelId,
            panelKind: 'door',
            handleType,
            orientation: 'vertical',
            pivotGroupKey,
            localInPivot: true,
            worldX,
            worldY: centerY,
            worldZ: frontZ + 0.9,
            localX,
            localY: 0,
            localZ: 1.8,
            panelBoundsCm: { widthCm: leafW, heightCm: doorH },
            handleBoundsCm: { minX, maxX, minY, maxY },
            isOutOfBounds: isOut,
          });
        }
      }
    }

    cursorX += mod.widthCm;
  }

  const summary = computeHandleBoundsSummary(handles);

  return { panels, handles, summary };
}

/**
 * Ndërton karkasën transparente (Ghost Carcass) dhe dorezat e integruara të Dollapit
 * për pamjen e unifikuar UnifiedHandlePreview3D.
 */
export function buildWardrobeGhostCarcass(
  root: THREE.Group,
  config: WardrobeConfig,
  opts: {
    ghostPanels: boolean;
    doorsOpen: boolean;
    doorsHidden: boolean;
    edgedFaces?: boolean;
    selectedId?: string | null;
    palette?: HandlePalette;
  }
): void {
  const { ghostPanels, doorsOpen, doorsHidden, selectedId } = opts;
  const palette = opts.palette ?? createHandlePalette();

  const carcassMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    metalness: 0.1,
    transparent: true,
    opacity: ghostPanels ? 0.14 : 0.4,
    depthWrite: !ghostPanels,
  });

  const carcassEdgeMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.75,
  });

  const shelfMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.5,
    metalness: 0.08,
    transparent: true,
    opacity: ghostPanels ? 0.18 : 0.45,
    depthWrite: !ghostPanels,
  });

  const shelfEdgeMat = new THREE.LineBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.7,
  });

  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.4,
    metalness: 0.08,
    transparent: ghostPanels,
    opacity: ghostPanels ? 0.22 : 0.88,
    depthWrite: !ghostPanels,
  });

  const panelEdgeMat = new THREE.LineBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.85,
  });

  const selectedEdgeMat = new THREE.LineBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.95,
  });

  const metalRodMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.2,
    metalness: 0.85,
  });

  const t = 1.8;

  const addWireBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    depth: number,
    cx: number,
    cy: number,
    cz: number,
    fillMat: THREE.Material,
    edgeMat: THREE.LineBasicMaterial,
    moduleId?: string
  ) => {
    if (w <= 0 || h <= 0 || depth <= 0) return;
    const geo = new THREE.BoxGeometry(w, h, depth);
    const mesh = new THREE.Mesh(geo, fillMat);
    mesh.position.set(cx, cy, cz);
    if (moduleId) mesh.userData = { moduleId };
    parent.add(mesh);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
    edges.position.copy(mesh.position);
    edges.raycast = () => {};
    parent.add(edges);
  };

  const allModules: WardrobeModule[] = [
    ...config.modulesA,
    ...(config.layoutShape === 'LShape' || config.layoutShape === 'UShape' ? config.modulesB : []),
    ...(config.layoutShape === 'UShape' ? config.modulesC : []),
  ];

  let cursorX = -config.wallLengthCm / 2;

  for (const mod of allModules) {
    const isSelected = mod.id === selectedId;
    const activePanelEdge = isSelected ? selectedEdgeMat : panelEdgeMat;

    const w = mod.widthCm;
    const d = mod.depthCm;
    const h = mod.heightCm;
    const plinth = mod.plinthCm;
    const topBox = mod.topBoxCm;
    const zBack = -d / 2;
    const mainH = Math.max(20, h - plinth - topBox);
    const modCenterX = cursorX + w / 2;

    // Plinth
    if (plinth > 0) {
      addWireBox(root, w - 0.4, plinth, Math.max(10, d - 3), modCenterX, plinth / 2, zBack + (d - 3) / 2, carcassMat, carcassEdgeMat, mod.id);
    }

    // Carcass sides, top, bottom, back
    addWireBox(root, t, mainH, d, cursorX + t / 2, plinth + mainH / 2, zBack + d / 2, carcassMat, carcassEdgeMat, mod.id);
    addWireBox(root, t, mainH, d, cursorX + w - t / 2, plinth + mainH / 2, zBack + d / 2, carcassMat, carcassEdgeMat, mod.id);
    addWireBox(root, w - 2 * t, t, d, modCenterX, plinth + t / 2, zBack + d / 2, carcassMat, carcassEdgeMat, mod.id);
    addWireBox(root, w - 2 * t, t, d, modCenterX, plinth + mainH - t / 2, zBack + d / 2, carcassMat, carcassEdgeMat, mod.id);
    addWireBox(root, w - 2 * t, mainH - 2 * t, 0.4, modCenterX, plinth + mainH / 2, zBack + 0.4, carcassMat, carcassEdgeMat, mod.id);

    // Top Box if present
    if (topBox > 0) {
      const tbY = plinth + mainH + topBox / 2;
      addWireBox(root, w, topBox, d, modCenterX, tbY, zBack + d / 2, carcassMat, carcassEdgeMat, mod.id);
    }

    // Shelves, Clothes Rods, Inner Drawers from mod.interior
    if (mod.interior && mod.interior.length > 0) {
      let yCur = plinth + t;
      for (const zone of mod.interior) {
        if (zone.kind === 'Shelves') {
          const shelfCount = zone.shelfCount ?? 3;
          const innerH = zone.heightCm;
          for (let si = 1; si <= shelfCount; si += 1) {
            const sy = yCur + (si * innerH) / (shelfCount + 1);
            addWireBox(root, w - 2 * t - 0.4, t, d - 4, modCenterX, sy, zBack + d / 2, shelfMat, shelfEdgeMat, mod.id);
          }
        } else if (
          zone.kind === 'HangLong' ||
          zone.kind === 'HangShort' ||
          zone.kind === 'HangDouble'
        ) {
          const rodGeo = new THREE.CylinderGeometry(1.2, 1.2, Math.max(10, w - 2 * t - 1), 16);
          const rod = new THREE.Mesh(rodGeo, metalRodMat);
          rod.rotation.z = Math.PI / 2;
          rod.position.set(modCenterX, yCur + zone.heightCm - 6, zBack + d / 2);
          root.add(rod);

          if (zone.kind === 'HangDouble') {
            const rod2 = new THREE.Mesh(rodGeo, metalRodMat);
            rod2.rotation.z = Math.PI / 2;
            rod2.position.set(modCenterX, yCur + zone.heightCm * 0.45, zBack + d / 2);
            root.add(rod2);
          }
        } else if (zone.kind === 'Drawers') {
          const count = zone.drawerCount ?? 3;
          const eachH = zone.heightCm / count;
          for (let di = 0; di < count; di += 1) {
            const dy = yCur + di * eachH + eachH / 2;
            addWireBox(root, w - 2 * t - 2, eachH - 1, d - 6, modCenterX, dy, zBack + d / 2 + 1, shelfMat, shelfEdgeMat, mod.id);
          }
        }
        yCur += zone.heightCm;
      }
    }

    // Doors & Handles
    if (mod.doorSystem !== 'Open' && !doorsHidden) {
      const isSliding = mod.doorSystem === 'Sliding';
      const leaves = isSliding ? 2 : Math.max(1, Math.round(w / 50));
      const leafW = w / leaves - 0.3;
      const doorH = Math.max(20, mainH - 0.4);
      const centerY = plinth + doorH / 2;
      const handleType = mod.handle ?? config.globalHandle;

      for (let li = 0; li < leaves; li += 1) {
        const isLeft = li % 2 === 0;
        const leafCenterX = cursorX + li * (w / leaves) + leafW / 2;
        const hingeX = isLeft ? leafCenterX - leafW / 2 : leafCenterX + leafW / 2;
        const pivot = new THREE.Group();
        pivot.position.set(hingeX, centerY, zBack + d);
        if (doorsOpen) {
          pivot.rotation.y = isLeft ? -Math.PI * 0.4 : Math.PI * 0.4;
        }

        const localDoorX = isLeft ? leafW / 2 : -leafW / 2;
        addWireBox(pivot, leafW, doorH, 1.8, localDoorX, 0, 0.9, panelMat, activePanelEdge, mod.id);

        if (handleType !== 'None') {
          let handleW = 1.4;
          let handleH = 22;

          if (handleType === 'Knob') {
            handleW = 3.2;
            handleH = 3.2;
          } else if (handleType === 'LongVerticalBar') {
            handleW = 1.6;
            handleH = Math.max(55, doorH * 0.55);
          } else if (handleType === 'ProfileIncaso') {
            handleW = 1.6;
            handleH = Math.max(24, doorH * 0.72);
          } else if (handleType === 'GolaProfile') {
            handleW = 1.8;
            handleH = Math.max(20, doorH - 0.6);
          } else if (handleType === 'FingerPull') {
            handleW = 1.6;
            handleH = 14;
          } else if (handleType === 'RingPull') {
            handleW = 4.8;
            handleH = 5.6;
          } else if (handleType === 'HalfMoon') {
            handleW = 4.2;
            handleH = 8.4;
          } else if (handleType === 'Butterfly') {
            handleW = 6.8;
            handleH = 6.0;
          }

          const localHx = isLeft ? leafW - 4.5 : -leafW + 4.5;
          const hMesh = createUnifiedHandle3D(
            {
              type: handleType,
              orientation: 'vertical',
              lengthCm: handleH,
              isLeftLeaf: isLeft,
            },
            palette
          );
          hMesh.position.set(localHx, 0, 1.8);
          hMesh.userData = { moduleId: mod.id };
          pivot.add(hMesh);
        }

        root.add(pivot);
      }
    }

    cursorX += w;
  }
}

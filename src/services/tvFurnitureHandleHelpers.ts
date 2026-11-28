/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { TvFurnitureConfig } from '../types/tvFurniture';
import {
  computeHandleBoundsSummary,
  validateHandleWithinPanelBounds,
  type UnifiedHandleBoundsSummary,
  type UnifiedHandleSpec,
  type UnifiedPanelSpec,
} from '../types/handlePreview';
import {
  TV_FURNITURE_PRODUCTION_STANDARDS,
  TV_SCREEN_DIMENSIONS_CM,
  computeTvScreenBounds,
} from '../types/tvFurniture';
import {
  createUnifiedHandle3D,
  createHandlePalette,
  type HandlePalette,
} from './unifiedHandleGeometry';

export interface TvFurnitureHandleInspectionResult {
  panels: UnifiedPanelSpec[];
  handles: UnifiedHandleSpec[];
  summary: UnifiedHandleBoundsSummary;
}

export function collectTvFurniturePanelAndHandleSpecs(
  config: TvFurnitureConfig
): TvFurnitureHandleInspectionResult {
  const panels: UnifiedPanelSpec[] = [];
  const handles: UnifiedHandleSpec[] = [];

  const t = TV_FURNITURE_PRODUCTION_STANDARDS.carcassThicknessCm;
  const plinth = config.plinthHeightCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultPlinthCm;
  const d = config.depthCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultLowboardDepthCm;
  const zBack = -d / 2;
  const frontZ = zBack + d + t / 2;
  const lowboardH = config.lowboardHeightCm;
  const frontH = Math.max(10, lowboardH - plinth - 0.4);
  const frontY = plinth + frontH / 2;

  let cursorX = -config.widthCm / 2;

  for (const bay of config.lowboardBays) {
    const bayCenterX = cursorX + bay.widthCm / 2;
    const frontW = Math.max(10, bay.widthCm - 0.4);

    if (bay.kind === 'Drawers') {
      const drawerCount = Math.max(1, bay.drawerCount || 1);
      const eachH = frontH / drawerCount;
      for (let di = 0; di < drawerCount; di += 1) {
        const dy = plinth + di * eachH + eachH / 2;
        const panelId = `${bay.id}_drawer_${di}`;
        const drawerGroupKey = `${bay.id}_drawer_${di}`;
        panels.push({
          id: panelId,
          moduleId: bay.id,
          kind: 'drawer',
          cx: bayCenterX,
          cy: dy,
          cz: frontZ,
          w: frontW,
          h: eachH - 0.2,
          d: t,
          pullOutZ: 25,
          drawerGroupKey,
        });

        if (config.handleType !== 'None') {
          const handleW = Math.min(18, frontW * 0.35);
          const handleH = 1.4;
          const minX = (frontW - handleW) / 2;
          const maxX = minX + handleW;
          const minY = eachH * 0.28 - handleH / 2;
          const maxY = minY + handleH;

          const isOut = !validateHandleWithinPanelBounds(
            { widthCm: frontW, heightCm: eachH },
            { minX, maxX, minY, maxY }
          );

          handles.push({
            moduleId: bay.id,
            panelId,
            panelKind: 'drawer',
            handleType: config.handleType,
            orientation: 'horizontal',
            drawerGroupKey,
            pullOutZ: 25,
            worldX: bayCenterX,
            worldY: dy + eachH * 0.28,
            worldZ: frontZ + t / 2,
            localX: 0,
            localY: eachH * 0.28,
            localZ: t / 2,
            panelBoundsCm: { widthCm: frontW, heightCm: eachH },
            handleBoundsCm: { minX, maxX, minY, maxY },
            isOutOfBounds: isOut,
          });
        }
      }
    } else if (bay.kind === 'DropDownDoor') {
      const panelId = `${bay.id}_dropdown`;
      const pivotGroupKey = `${bay.id}_dropdown_pivot`;
      panels.push({
        id: panelId,
        moduleId: bay.id,
        kind: 'drop_down',
        cx: bayCenterX,
        cy: frontY,
        cz: frontZ,
        w: frontW,
        h: frontH,
        d: t,
        pivotX: bayCenterX,
        pivotY: plinth + 0.2,
        pivotZ: zBack + d,
        openRotX: Math.PI * 0.42,
        pivotGroupKey,
      });

      if (config.handleType !== 'None') {
        const handleW = Math.min(22, frontW * 0.35);
        const handleH = 1.4;
        const minX = (frontW - handleW) / 2;
        const maxX = minX + handleW;
        const minY = frontH - 3.2 - handleH / 2;
        const maxY = minY + handleH;

        const isOut = !validateHandleWithinPanelBounds(
          { widthCm: frontW, heightCm: frontH },
          { minX, maxX, minY, maxY }
        );

        handles.push({
          moduleId: bay.id,
          panelId,
          panelKind: 'drop_down',
          handleType: config.handleType,
          orientation: 'horizontal',
          pivotGroupKey,
          localInPivot: true,
          worldX: bayCenterX,
          worldY: plinth + 0.2 + frontH - 3.2,
          worldZ: zBack + d + t,
          localX: 0,
          localY: frontH - 3.2,
          localZ: t,
          panelBoundsCm: { widthCm: frontW, heightCm: frontH },
          handleBoundsCm: { minX, maxX, minY, maxY },
          isOutOfBounds: isOut,
        });
      }
    } else if (bay.kind === 'HingedDoors') {
      const leaves = bay.widthCm >= 70 ? 2 : 1;
      const leafW = bay.widthCm / leaves - 0.3;
      for (let li = 0; li < leaves; li += 1) {
        const isLeft = li === 0;
        const leafCenterX = cursorX + li * (bay.widthCm / leaves) + bay.widthCm / (leaves * 2);
        const hingeX = isLeft ? leafCenterX - leafW / 2 : leafCenterX + leafW / 2;
        const panelId = `${bay.id}_door_${li}`;
        const pivotGroupKey = `${bay.id}_hinged_${li}_pivot`;

        panels.push({
          id: panelId,
          moduleId: bay.id,
          kind: 'door',
          cx: leafCenterX,
          cy: frontY,
          cz: frontZ,
          w: leafW,
          h: frontH,
          d: t,
          isLeftLeaf: isLeft,
          pivotX: hingeX,
          pivotY: frontY,
          pivotZ: zBack + d,
          openRotY: isLeft ? -Math.PI * 0.38 : Math.PI * 0.38,
          pivotGroupKey,
        });

        if (config.handleType !== 'None') {
          const handleH = Math.min(14, frontH * 0.4);
          const handleW = 1.4;
          const minX = isLeft ? leafW - 3.5 - handleW / 2 : 3.5 - handleW / 2;
          const maxX = minX + handleW;
          const minY = (frontH - handleH) / 2;
          const maxY = minY + handleH;

          const isOut = !validateHandleWithinPanelBounds(
            { widthCm: leafW, heightCm: frontH },
            { minX, maxX, minY, maxY }
          );

          const localX = isLeft ? leafW - 3.5 : -leafW + 3.5;
          const worldX = hingeX + localX;

          handles.push({
            moduleId: bay.id,
            panelId,
            panelKind: 'door',
            handleType: config.handleType,
            orientation: 'vertical',
            pivotGroupKey,
            localInPivot: true,
            worldX,
            worldY: frontY,
            worldZ: zBack + d + t,
            localX,
            localY: 0,
            localZ: t,
            panelBoundsCm: { widthCm: leafW, heightCm: frontH },
            handleBoundsCm: { minX, maxX, minY, maxY },
            isOutOfBounds: isOut,
          });
        }
      }
    }

    cursorX += bay.widthCm;
  }

  const summary = computeHandleBoundsSummary(handles);

  return { panels, handles, summary };
}

/**
 * Ndërton karkasën transparente (Ghost Carcass) dhe dorezat e integruara të Mobiljes TV
 * për pamjen e unifikuar UnifiedHandlePreview3D.
 */
export function buildTvFurnitureGhostCarcass(
  root: THREE.Group,
  config: TvFurnitureConfig,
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

  const tvMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.2,
    metalness: 0.4,
    transparent: true,
    opacity: 0.35,
  });

  const tvEdgeMat = new THREE.LineBasicMaterial({
    color: 0x64748b,
    transparent: true,
    opacity: 0.65,
  });

  const t = TV_FURNITURE_PRODUCTION_STANDARDS.carcassThicknessCm;
  const totalW = config.widthCm;
  const startX = -totalW / 2;
  const d = config.depthCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultLowboardDepthCm;
  const zBack = -d / 2;
  const plinth = config.plinthHeightCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultPlinthCm;
  const bodyH = Math.max(20, config.lowboardHeightCm - plinth);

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
    bayId?: string
  ) => {
    if (w <= 0 || h <= 0 || depth <= 0) return;
    const geo = new THREE.BoxGeometry(w, h, depth);
    const mesh = new THREE.Mesh(geo, fillMat);
    mesh.position.set(cx, cy, cz);
    if (bayId) mesh.userData = { bayId };
    parent.add(mesh);

    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
    edges.position.copy(mesh.position);
    edges.raycast = () => {};
    parent.add(edges);
  };

  // Plinth
  if (plinth > 0) {
    addWireBox(root, totalW - 0.4, plinth, Math.max(10, d - 3.5), 0, plinth / 2, zBack + (d - 3.5) / 2, carcassMat, carcassEdgeMat);
  }

  // Lowboard Outer Carcass
  addWireBox(root, t, bodyH, d, startX + t / 2, plinth + bodyH / 2, zBack + d / 2, carcassMat, carcassEdgeMat);
  addWireBox(root, t, bodyH, d, startX + totalW - t / 2, plinth + bodyH / 2, zBack + d / 2, carcassMat, carcassEdgeMat);
  addWireBox(root, totalW - 2 * t, t, d, 0, plinth + t / 2, zBack + d / 2, carcassMat, carcassEdgeMat);
  addWireBox(root, totalW - 2 * t, t, d, 0, plinth + bodyH - t / 2, zBack + d / 2, carcassMat, carcassEdgeMat);
  addWireBox(root, totalW - 2 * t, Math.max(10, bodyH - 2 * t), 0.4, 0, plinth + bodyH / 2, zBack + 0.6, carcassMat, carcassEdgeMat);

  // Lowboard Bays & Doors / Handles
  let cursorX = startX;
  const frontH = Math.max(10, bodyH - 0.4);
  const frontY = plinth + bodyH / 2;
  const frontZ = zBack + d + t / 2;

  for (let idx = 0; idx < config.lowboardBays.length; idx += 1) {
    const bay = config.lowboardBays[idx];
    const bayCenterX = cursorX + bay.widthCm / 2;
    const isSelected = bay.id === selectedId;
    const activeEdge = isSelected ? selectedEdgeMat : panelEdgeMat;

    if (idx > 0) {
      addWireBox(root, t, Math.max(10, bodyH - 2 * t), d - 1.5, cursorX, plinth + bodyH / 2, zBack + (d + 0.5) / 2, carcassMat, carcassEdgeMat, bay.id);
    }

    if (bay.shelfCount > 0) {
      const innerSpanH = bodyH - 2 * t;
      for (let si = 0; si < bay.shelfCount; si += 1) {
        const sy = plinth + t + ((si + 1) * innerSpanH) / (bay.shelfCount + 1);
        addWireBox(root, Math.max(8, bay.widthCm - t * 1.2), t, d - 3, bayCenterX, sy, zBack + d / 2, carcassMat, carcassEdgeMat, bay.id);
      }
    }

    const frontW = Math.max(10, bay.widthCm - 0.4);

    if (bay.kind === 'Drawers') {
      const drwCount = Math.max(1, bay.drawerCount || 1);
      const eachH = frontH / drwCount;
      for (let di = 0; di < drwCount; di += 1) {
        const dy = plinth + di * eachH + eachH / 2;
        const drwGroup = new THREE.Group();
        drwGroup.position.set(0, 0, doorsOpen ? 25 : 0);

        if (!doorsHidden) {
          addWireBox(drwGroup, frontW, eachH - 0.2, t, bayCenterX, dy, frontZ, panelMat, activeEdge, bay.id);

          if (config.handleType !== 'None') {
            const handleW = Math.min(18, frontW * 0.35);
            const hMesh = createUnifiedHandle3D(
              {
                type: config.handleType,
                orientation: 'horizontal',
                lengthCm: handleW,
              },
              palette
            );
            hMesh.position.set(bayCenterX, dy + eachH * 0.28, frontZ + t / 2);
            hMesh.userData = { bayId: bay.id };
            drwGroup.add(hMesh);
          }
        }
        root.add(drwGroup);
      }
    } else if (bay.kind === 'DropDownDoor') {
      const pivot = new THREE.Group();
      pivot.position.set(bayCenterX, plinth + 0.2, zBack + d);
      if (doorsOpen) {
        pivot.rotation.x = Math.PI * 0.42;
      }

      if (!doorsHidden) {
        addWireBox(pivot, frontW, frontH, t, 0, frontH / 2, t / 2, panelMat, activeEdge, bay.id);

        if (config.handleType !== 'None') {
          const handleW = Math.min(22, frontW * 0.35);
          const hMesh = createUnifiedHandle3D(
            {
              type: config.handleType,
              orientation: 'horizontal',
              lengthCm: handleW,
            },
            palette
          );
          hMesh.position.set(0, frontH - 3.2, t);
          hMesh.userData = { bayId: bay.id };
          pivot.add(hMesh);
        }
      }
      root.add(pivot);
    } else if (bay.kind === 'HingedDoors') {
      const leaves = bay.widthCm >= 70 ? 2 : 1;
      const leafW = bay.widthCm / leaves - 0.3;
      for (let li = 0; li < leaves; li += 1) {
        const isLeft = li === 0;
        const leafCenterX = cursorX + li * (bay.widthCm / leaves) + bay.widthCm / (leaves * 2);
        const hingeX = isLeft ? leafCenterX - leafW / 2 : leafCenterX + leafW / 2;
        const pivot = new THREE.Group();
        pivot.position.set(hingeX, frontY, zBack + d);
        if (doorsOpen) {
          pivot.rotation.y = isLeft ? -Math.PI * 0.38 : Math.PI * 0.38;
        }

        if (!doorsHidden) {
          addWireBox(pivot, leafW, frontH, t, leafCenterX - hingeX, 0, t / 2, panelMat, activeEdge, bay.id);

          if (config.handleType !== 'None') {
            const handleLocalX = isLeft ? leafW - 3.5 : -leafW + 3.5;
            const hMesh = createUnifiedHandle3D(
              {
                type: config.handleType,
                orientation: 'vertical',
                lengthCm: Math.min(14, frontH * 0.4),
                isLeftLeaf: isLeft,
              },
              palette
            );
            hMesh.position.set(handleLocalX, 0, t);
            hMesh.userData = { bayId: bay.id };
            pivot.add(hMesh);
          }
        }
        root.add(pivot);
      }
    }

    cursorX += bay.widthCm;
  }

  // Acoustic Slatted Wall Panel Ghost
  const upperStopY = config.hasUpperCabinets
    ? config.heightCm - (config.upperCabinetHeightCm ?? 60)
    : config.heightCm;
  const panelH = Math.max(80, upperStopY - config.lowboardHeightCm);
  const panelCenterY = config.lowboardHeightCm + panelH / 2;

  if (config.hasAcousticSlats) {
    const zoneW = Math.min(totalW, config.acousticZoneWidthCm ?? totalW);
    addWireBox(root, zoneW, panelH, 1.2, 0, panelCenterY, zBack + 0.6, carcassMat, carcassEdgeMat);
  }

  // TV Screen Frame Ghost
  const screen = TV_SCREEN_DIMENSIONS_CM[config.tvScreenSizeInch] ?? TV_SCREEN_DIMENSIONS_CM[65];
  const bounds = computeTvScreenBounds(config);
  const tvCenterY = (bounds.tvBottomCm + bounds.tvTopCm) / 2;
  const tvZ = zBack + (config.hasAcousticSlats ? 3.4 : 0) + 4.2 + screen.depthCm / 2;
  addWireBox(root, screen.widthCm, screen.heightCm, screen.depthCm, 0, tvCenterY, tvZ, tvMat, tvEdgeMat);

  // Upper Cabinets Ghost (if enabled)
  if (config.hasUpperCabinets && config.upperBays && config.upperBays.length > 0) {
    const upD = config.upperCabinetDepthCm ?? 34;
    const upH = config.upperCabinetHeightCm ?? 60;
    const upBottomY = config.heightCm - upH;
    const upZ = zBack + upD / 2;
    addWireBox(root, totalW, upH, upD, 0, upBottomY + upH / 2, upZ, carcassMat, carcassEdgeMat);
  }
}

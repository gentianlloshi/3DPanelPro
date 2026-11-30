/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { CABINET_MATERIALS } from '../../types/kitchen';
import {
  HALLWAY_PRODUCTION_STANDARDS,
  type HallwayConfig,
  type HallwayModule,
} from '../../types/hallway';
import type { UnifiedHandleSpec } from '../../types/handlePreview';
import { UnifiedHandlePreview3D } from '../preview/UnifiedHandlePreview3D';
import {
  addHallwayHangingRod3D,
  addHallwayHardwareHandle3D,
  collectHallwayPanelAndHandleSpecs,
  computeHallwayBayBounds,
} from './hallwayHandleHelpers';

export interface HallwayPreviewMode3DProps {
  config: HallwayConfig;
  selectedId: string | null;
  onSelectModule?: (id: string | null) => void;
  doorsHidden?: boolean;
  doorsOpen?: boolean;
  onToggleDoorsHidden?: (next: boolean) => void;
  onToggleDoorsOpen?: (next: boolean) => void;
  ambientIntensity?: number;
  edgedFaces?: boolean;
}

export const HallwayPreviewMode3D: React.FC<HallwayPreviewMode3DProps> = ({
  config,
  selectedId,
  onSelectModule,
  doorsHidden,
  doorsOpen,
  onToggleDoorsHidden,
  onToggleDoorsOpen,
  ambientIntensity = 1.0,
  edgedFaces = false,
}) => {
  const handles: UnifiedHandleSpec[] = useMemo(() => {
    const list: UnifiedHandleSpec[] = [];
    const allMods = [
      ...config.modulesA,
      ...(config.layoutShape === 'LShape' ? config.modulesB : []),
    ];
    for (const mod of allMods) {
      const spec = collectHallwayPanelAndHandleSpecs(mod, config.globalHandle);
      for (const h of spec.handles) {
        list.push({
          moduleId: h.moduleId,
          panelId: `${h.moduleId}_${h.targetKind}_${h.pivotGroupKey ?? h.drawerGroupKey ?? ''}`,
          panelKind:
            h.targetKind === 'drawer'
              ? 'drawer'
              : h.targetKind === 'gola_channel'
              ? 'gola_channel'
              : 'door',
          handleType: h.handleType,
          orientation: h.orientation,
          pivotGroupKey: h.pivotGroupKey,
          drawerGroupKey: h.drawerGroupKey,
          panelBoundsCm: { widthCm: h.panelW, heightCm: h.panelH },
          handleBoundsCm: {
            minX: h.box.cx - h.box.w / 2,
            maxX: h.box.cx + h.box.w / 2,
            minY: h.box.cy - h.box.h / 2,
            maxY: h.box.cy + h.box.h / 2,
          },
          isOutOfBounds: !h.isWithinBounds,
        });
      }
    }
    return list;
  }, [config]);

  const customSceneBuilder = useMemo(() => {
    return (
      hallwayGroup: THREE.Group,
      opts: {
        ghostPanels: boolean;
        doorsOpen: boolean;
        doorsHidden: boolean;
        selectedId: string | null;
      }
    ) => {
      const { ghostPanels, doorsOpen: effectiveDoorsOpen, doorsHidden: effectiveDoorsHidden, selectedId: activeSelectedId } = opts;

      const panelMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.45,
        metalness: 0.06,
        transparent: ghostPanels,
        opacity: ghostPanels ? 0.18 : 0.92,
        depthWrite: !ghostPanels,
      });
      const selectedPanelMat = new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        roughness: 0.35,
        metalness: 0.12,
        transparent: ghostPanels,
        opacity: ghostPanels ? 0.3 : 0.94,
        depthWrite: !ghostPanels,
      });
      const divisionMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.55,
        metalness: 0.08,
        transparent: ghostPanels,
        opacity: ghostPanels ? 0.52 : 0.94,
        depthWrite: !ghostPanels,
      });
      const panelEdgeMat = new THREE.LineBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: ghostPanels ? 0.48 : 0.9,
      });
      const selectedEdgeMat = new THREE.LineBasicMaterial({
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.95,
      });
      const divisionEdgeMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: ghostPanels ? 0.9 : 0.78,
      });
      const handleOkMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.2,
        metalness: 0.88,
      });
      const handleWarnMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.5,
        roughness: 0.25,
        metalness: 0.6,
      });
      const golaMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.22,
        metalness: 0.85,
      });

      const t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;

      const addWireBox = (
        parent: THREE.Object3D,
        w: number,
        h: number,
        d: number,
        cx: number,
        cy: number,
        cz: number,
        fillMat: THREE.Material,
        edgeMat: THREE.LineBasicMaterial,
        renderOrder = 2,
        moduleId?: string
      ) => {
        if (w <= 0 || h <= 0 || d <= 0) return;
        const geo = new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, fillMat);
        mesh.position.set(cx, cy, cz);
        mesh.renderOrder = renderOrder;
        if (moduleId) mesh.userData.moduleId = moduleId;
        parent.add(mesh);

        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
        edges.position.copy(mesh.position);
        edges.renderOrder = renderOrder;
        edges.raycast = () => {};
        parent.add(edges);
      };

      const buildHallwayModulePreview = (
        mod: HallwayModule,
        xLeft: number,
        zBack: number,
        rotY: number
      ) => {
        const isSelected = mod.id === activeSelectedId;
        const matMeta =
          CABINET_MATERIALS[mod.material ?? config.globalMaterial] ??
          CABINET_MATERIALS.OakWood;
        const modCarcassMat = new THREE.MeshStandardMaterial({
          color: matMeta.colorHex,
          roughness: 0.5,
          metalness: 0.05,
          transparent: ghostPanels,
          opacity: ghostPanels ? 0.14 : 0.92,
          depthWrite: !ghostPanels,
        });

        const activePanelMat = isSelected ? selectedPanelMat : panelMat;
        const activeEdgeMat = isSelected ? selectedEdgeMat : panelEdgeMat;

        const modGroup = new THREE.Group();
        modGroup.position.set(xLeft, 0, zBack);
        modGroup.rotation.y = rotY;
        modGroup.userData.moduleId = mod.id;

        const w = mod.widthCm;
        const d = mod.depthCm;
        const h = mod.heightCm;
        const plinth = mod.plinthCm;
        const topBox = mod.topBoxCm;
        const spec = collectHallwayPanelAndHandleSpecs(mod, config.globalHandle);
        const { zones, doors, topBoxDoors, drawers, handles: modHandles, channels } = spec;
        const mainBodyH = zones.mainBodyH;

        // Plinth
        if (plinth > 0) {
          addWireBox(
            modGroup,
            w - 0.4,
            plinth,
            Math.max(8, d - 3),
            w / 2,
            plinth / 2,
            (d - 3) / 2,
            modCarcassMat,
            activeEdgeMat,
            2,
            mod.id
          );
        }

        // Main hollow carcass
        addWireBox(modGroup, t, mainBodyH, d, t / 2, plinth + mainBodyH / 2, d / 2, modCarcassMat, activeEdgeMat, 2, mod.id);
        addWireBox(modGroup, t, mainBodyH, d, w - t / 2, plinth + mainBodyH / 2, d / 2, modCarcassMat, activeEdgeMat, 2, mod.id);
        addWireBox(modGroup, w - 2 * t, t, d, w / 2, plinth + t / 2, d / 2, modCarcassMat, activeEdgeMat, 2, mod.id);
        addWireBox(modGroup, w - 2 * t, t, d, w / 2, plinth + mainBodyH - t / 2, d / 2, modCarcassMat, activeEdgeMat, 2, mod.id);

        if (zones.drawerSeparatorY !== null) {
          addWireBox(modGroup, w - 2 * t, t, d - 1, w / 2, zones.drawerSeparatorY, d / 2, divisionMat, divisionEdgeMat, 1, mod.id);
        }

        const dividerSpanH =
          zones.drawerSeparatorY !== null
            ? Math.max(10, zones.drawerSeparatorY - t / 2 - (plinth + t))
            : mainBodyH - 2 * t;
        const bays = Math.max(1, (mod.verticalDividers ?? 0) + 1);
        const bayList = computeHallwayBayBounds(w, mod.verticalDividers, t);

        for (let vd = 0; vd < mod.verticalDividers; vd += 1) {
          const divX = ((vd + 1) * w) / bays;
          addWireBox(modGroup, t, dividerSpanH, d - 2, divX, plinth + t + dividerSpanH / 2, d / 2 + 0.5, divisionMat, divisionEdgeMat, 1, mod.id);
        }
        for (let i = 0; i < mod.shelfCount; i += 1) {
          const sy = plinth + t + ((i + 1) * dividerSpanH) / (mod.shelfCount + 1);
          for (const bay of bayList) {
            addWireBox(modGroup, bay.innerW, t, d - 3, bay.centerX, sy, d / 2, divisionMat, divisionEdgeMat, 1, mod.id);
          }
        }
        for (let i = 0; i < mod.shoeShelfCount; i += 1) {
          const sy = plinth + t + ((i + 1) * dividerSpanH) / (mod.shoeShelfCount + 1);
          for (const bay of bayList) {
            addWireBox(modGroup, bay.innerW, t * 0.85, d - 4, bay.centerX, sy, d / 2, divisionMat, divisionEdgeMat, 1, mod.id);
          }
        }

        if (mod.hasHangingRod) {
          addHallwayHangingRod3D({
            parent: modGroup,
            mod,
            zones,
            rodMat: golaMat,
            flangeMat: handleOkMat,
          });
        }

        if (topBox > 0) {
          const tbStartY = h - topBox;
          addWireBox(modGroup, t, topBox, d, t / 2, tbStartY + topBox / 2, d / 2, modCarcassMat, activeEdgeMat, 2, mod.id);
          addWireBox(modGroup, t, topBox, d, w - t / 2, tbStartY + topBox / 2, d / 2, modCarcassMat, activeEdgeMat, 2, mod.id);
          addWireBox(modGroup, w - 2 * t, t, d, w / 2, tbStartY + t / 2, d / 2, modCarcassMat, activeEdgeMat, 2, mod.id);
          addWireBox(modGroup, w - 2 * t, t, d, w / 2, tbStartY + topBox - t / 2, d / 2, modCarcassMat, activeEdgeMat, 2, mod.id);
          for (let b = 1; b < bays; b += 1) {
            addWireBox(modGroup, t, Math.max(4, topBox - 2 * t), Math.max(4, d - 2), (b * w) / bays, tbStartY + topBox / 2, d / 2, divisionMat, divisionEdgeMat, 1, mod.id);
          }
          if (topBox >= 45) {
            for (const bay of bayList) {
              addWireBox(modGroup, Math.max(4, bay.innerW), t, Math.max(4, d - 3), bay.centerX, tbStartY + topBox / 2, d / 2, divisionMat, divisionEdgeMat, 1, mod.id);
            }
          }
        }

        for (const ch of channels) {
          const chMesh = new THREE.Mesh(new THREE.BoxGeometry(ch.w, ch.h, ch.d), golaMat);
          chMesh.position.set(ch.cx, ch.cy, ch.cz);
          chMesh.renderOrder = 4;
          chMesh.userData.moduleId = mod.id;
          modGroup.add(chMesh);
        }

        // Drawers
        for (const drw of drawers) {
          const drwGroup = new THREE.Group();
          drwGroup.position.set(0, 0, effectiveDoorsOpen ? drw.pullOutZ : 0);
          drwGroup.userData = { moduleId: mod.id, isDrawerGroup: true, drawerKey: drw.key };

          if (effectiveDoorsOpen) {
            addWireBox(drwGroup, drw.boxW, drw.boxH, drw.boxD, drw.cx, drw.cy, d - drw.boxD / 2, divisionMat, divisionEdgeMat, 1, mod.id);
          }

          addWireBox(drwGroup, drw.w, drw.h, drw.d, drw.cx, drw.cy, drw.cz, activePanelMat, activeEdgeMat, 3, mod.id);

          const drwHandles = modHandles.filter(
            (hs) => hs.targetKind === 'drawer' && hs.drawerGroupKey === drw.key
          );
          for (const hs of drwHandles) {
            addHallwayHardwareHandle3D({
              parent: drwGroup,
              spec: hs,
              localCenterX: hs.box.cx,
              localCenterY: hs.box.cy,
              frontFaceLocalZ: drw.cz + drw.d / 2,
              handleMat: hs.isWithinBounds ? handleOkMat : handleWarnMat,
              golaMat,
            });
          }
          modGroup.add(drwGroup);
        }

        // Doors & TopBox Doors
        if (!effectiveDoorsHidden) {
          for (const tbDoor of topBoxDoors) {
            const piv = new THREE.Group();
            piv.position.set(tbDoor.hingeX, tbDoor.hingeY, tbDoor.hingeZ);
            if (effectiveDoorsOpen) piv.rotation.y = tbDoor.openRotY;
            addWireBox(piv, tbDoor.w, tbDoor.h, tbDoor.d, tbDoor.cx - tbDoor.hingeX, tbDoor.cy - tbDoor.hingeY, 0, activePanelMat, activeEdgeMat, 3, mod.id);
            modGroup.add(piv);
          }

          for (const doorSpec of doors) {
            const piv = new THREE.Group();
            piv.position.set(doorSpec.hingeX, doorSpec.hingeY, doorSpec.hingeZ);
            if (effectiveDoorsOpen) piv.rotation.y = doorSpec.openRotY;

            addWireBox(piv, doorSpec.w, doorSpec.h, doorSpec.d, doorSpec.cx - doorSpec.hingeX, doorSpec.cy - doorSpec.hingeY, 0, activePanelMat, activeEdgeMat, 3, mod.id);

            const attachedHandles = modHandles.filter(
              (hs) => hs.targetKind === 'door' && hs.pivotGroupKey === doorSpec.key
            );
            for (const hs of attachedHandles) {
              addHallwayHardwareHandle3D({
                parent: piv,
                spec: hs,
                localCenterX: hs.box.cx - doorSpec.hingeX,
                localCenterY: hs.box.cy - doorSpec.hingeY,
                frontFaceLocalZ: t / 2,
                handleMat: hs.isWithinBounds ? handleOkMat : handleWarnMat,
                golaMat,
              });
            }

            modGroup.add(piv);
          }
        }

        hallwayGroup.add(modGroup);
      };

      const totalW = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
      const maxDepthA = Math.max(30, ...config.modulesA.map((m) => m.depthCm));
      const startX = -totalW / 2;
      const zBack = -30;
      let cursorX = startX;
      config.modulesA.forEach((mod) => {
        buildHallwayModulePreview(mod, cursorX, zBack, 0);
        cursorX += mod.widthCm;
      });

      if (config.layoutShape === 'LShape') {
        const zCornerStart = zBack + maxDepthA;
        let cursorB = 0;
        config.modulesB.forEach((mod) => {
          buildHallwayModulePreview(mod, startX, zCornerStart + cursorB + mod.widthCm, Math.PI / 2);
          cursorB += mod.widthCm;
        });
      }
    };
  }, [config]);

  const hallwayBounds = useMemo(() => {
    const totalW = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
    const maxH = Math.max(200, ...config.modulesA.map((m) => m.heightCm));
    const maxD = Math.max(40, ...config.modulesA.map((m) => m.depthCm));
    return {
      center: new THREE.Vector3(0, maxH / 2, 0),
      size: new THREE.Vector3(totalW + 40, maxH + 40, maxD + 40),
    };
  }, [config]);

  return (
    <div
      data-testid="hallway-preview-mode-3d"
      className="relative w-full h-full min-h-[300px] bg-zinc-950 flex flex-col"
    >
      <UnifiedHandlePreview3D
        title="Preview Mode 3D (Garderobë & Korridor)"
        subtitle="Inspektim i qartë i dorezave, distancave dhe hapjes së kanatave"
        vertical="hallway"
        config={config}
        handles={handles}
        customSceneBuilder={customSceneBuilder}
        bounds={hallwayBounds}
        selectedId={selectedId}
        onSelectModule={onSelectModule}
        doorsHidden={doorsHidden}
        doorsOpen={doorsOpen}
        onToggleDoorsHidden={onToggleDoorsHidden}
        onToggleDoorsOpen={onToggleDoorsOpen}
        ambientIntensity={ambientIntensity}
        edgedFaces={edgedFaces}
        exportFilenamePrefix="Garderobe_Preview3D"
      />
    </div>
  );
};

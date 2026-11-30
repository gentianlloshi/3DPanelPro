/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-5 (Detyra 5.2): Hook i ripërdorshëm `useLrgxRoomContext3D` që:
 * 1) Monton/përditëson grupin 3D `LRGX_Building` brenda skenës së çdo moduli
 *    duke respektuar `wallDisplayMode` (`solid` | `transparent` | `hidden`).
 * 2) Pozicionon/ngjit grupin e mobiljeve (`furnitureGroupRef`) te muri dhe kati
 *    i zgjedhur në `LrgxBuildingContext`.
 */

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useLrgxBuilding } from '../../context/LrgxBuildingContext';
import { extractLrgxWallSnapZones } from '../../services/lrgxWallSnap';
import { disposeThreeSubtree } from '../../utils/webglUtils';
import type { LrgxFurnitureModuleType, LrgxModulePlacement, LrgxSettings } from '../../types/lrgx';
import { buildLrgxBuildingGroup } from './buildLrgxBuilding';

export function applyLrgxPlacementToGroup(
  group: THREE.Group,
  settings: LrgxSettings,
  placement: LrgxModulePlacement
): void {
  if (placement.wallIndex === null || placement.wallIndex === undefined) {
    group.position.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
    return;
  }

  const levelIdx = Math.max(0, (placement.level || 1) - 1);
  const zones = extractLrgxWallSnapZones(settings, levelIdx);
  const zone = zones.find((z) => z.wallIndex === placement.wallIndex) ?? zones[0];
  if (!zone) {
    group.position.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
    return;
  }

  group.position.set(0, 0, 0);
  group.rotation.set(0, 0, 0);
  const box = new THREE.Box3().setFromObject(group);
  const minLocalX = box.isEmpty() ? 0 : box.min.x;
  const centerLocalX = box.isEmpty() ? 0 : (box.min.x + box.max.x) * 0.5;

  const theta = Math.atan2(zone.inwardNormal.x, -zone.inwardNormal.y);
  const ux = Math.cos(theta);
  const uz = -Math.sin(theta);

  const offset = placement.offsetCm ?? 0;
  const anchorX =
    offset > 0
      ? zone.start.x + zone.tangent.x * offset
      : (zone.start.x + zone.end.x) * 0.5;
  const anchorY =
    offset > 0
      ? zone.start.y + zone.tangent.y * offset
      : (zone.start.y + zone.end.y) * 0.5;
  const localRefX = offset > 0 ? minLocalX : centerLocalX;

  const levelBaseY = levelIdx * (settings.wallHeight + settings.floorThickness);
  group.position.set(anchorX - ux * localRefX, levelBaseY, -anchorY - uz * localRefX);
  group.rotation.set(0, theta, 0);
}

export interface UseLrgxRoomContext3DOptions {
  sceneRef: React.MutableRefObject<THREE.Scene | null>;
  furnitureGroupRef: React.MutableRefObject<THREE.Group | null>;
  moduleType: LrgxFurnitureModuleType;
  requestRenderRef?: React.MutableRefObject<(() => void) | null>;
  /** Çelës ose gjendje shtesë që tregon kur gjeometria e mobiljes është rindërtuar. */
  geometryVersion?: unknown;
}

export function useLrgxRoomContext3D({
  sceneRef,
  furnitureGroupRef,
  moduleType,
  requestRenderRef,
  geometryVersion,
}: UseLrgxRoomContext3DOptions): void {
  const { settings, enabled, wallDisplayMode, placements } = useLrgxBuilding();
  const lrgxGroupRef = useRef<THREE.Group | null>(null);
  const placement = placements[moduleType];

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    if (!lrgxGroupRef.current) {
      const grp = new THREE.Group();
      grp.name = `LRGX_RoomContext_${moduleType}`;
      scene.add(grp);
      lrgxGroupRef.current = grp;
    } else if (lrgxGroupRef.current.parent !== scene) {
      scene.add(lrgxGroupRef.current);
    }
    const lrgxGroup = lrgxGroupRef.current;

    while (lrgxGroup.children.length > 0) {
      const child = lrgxGroup.children[0];
      lrgxGroup.remove(child);
      disposeThreeSubtree(child);
    }

    if (enabled) {
      const building = buildLrgxBuildingGroup(settings, { wallDisplayMode });
      lrgxGroup.add(building);
    }

    requestRenderRef?.current?.();

    return () => {
      while (lrgxGroup.children.length > 0) {
        const child = lrgxGroup.children[0];
        lrgxGroup.remove(child);
        disposeThreeSubtree(child);
      }
    };
  }, [sceneRef, moduleType, settings, enabled, wallDisplayMode, requestRenderRef]);

  useEffect(() => {
    const group = furnitureGroupRef.current;
    if (!group) return;

    if (!enabled || !placement) {
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
    } else {
      applyLrgxPlacementToGroup(group, settings, placement);
    }
    requestRenderRef?.current?.();
  }, [furnitureGroupRef, enabled, settings, placement, geometryVersion, requestRenderRef]);
}

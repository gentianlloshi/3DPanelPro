/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-2 — Detyra 2.1: Komponenti React `LrgxBuilding3D` për montimin dhe pastrimin
 * e gjeometrisë 3D LRGX brenda një `THREE.Group` prind.
 */

import { useEffect } from 'react';
import * as THREE from 'three';
import type { LrgxSettings, LrgxWallDisplayMode } from '../../types/lrgx';
import { disposeThreeSubtree } from '../../utils/webglUtils';
import { buildLrgxBuildingGroup } from './buildLrgxBuilding';

export interface LrgxBuilding3DProps {
  parentGroup: THREE.Group | null;
  settings: LrgxSettings;
  enabled?: boolean;
  wallDisplayMode?: LrgxWallDisplayMode;
}

export function LrgxBuilding3D({
  parentGroup,
  settings,
  enabled = true,
  wallDisplayMode = 'solid',
}: LrgxBuilding3DProps) {
  useEffect(() => {
    if (!parentGroup) return;

    while (parentGroup.children.length > 0) {
      const child = parentGroup.children[0];
      parentGroup.remove(child);
      disposeThreeSubtree(child);
    }

    if (!enabled) return;

    const buildingGroup = buildLrgxBuildingGroup(settings, { wallDisplayMode });
    parentGroup.add(buildingGroup);

    return () => {
      parentGroup.remove(buildingGroup);
      disposeThreeSubtree(buildingGroup);
    };
  }, [parentGroup, settings, enabled, wallDisplayMode]);

  return null;
}

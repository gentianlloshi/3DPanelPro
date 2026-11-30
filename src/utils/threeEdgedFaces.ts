/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export const EDGED_FACE_OVERLAY_FLAG = 'isEdgedFaceOverlay';

/**
 * Removes and disposes all Edged Faces LineSegments overlays attached inside a Three.js object subtree.
 */
export function removeEdgedFacesFromGroup(root: THREE.Object3D): void {
  const toRemove: THREE.LineSegments[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.LineSegments && obj.userData?.[EDGED_FACE_OVERLAY_FLAG]) {
      toRemove.push(obj);
    }
  });

  const disposedMaterials = new Set<THREE.Material>();
  for (const line of toRemove) {
    line.parent?.remove(line);
    line.geometry?.dispose();
    const mats = Array.isArray(line.material) ? line.material : [line.material];
    for (const mat of mats) {
      if (mat && !disposedMaterials.has(mat)) {
        disposedMaterials.add(mat);
        mat.dispose();
      }
    }
  }
}

/**
 * Attaches or removes CAD/3ds Max-style Edged Faces polygon edge overlays for every Mesh in a subtree.
 */
export function applyEdgedFacesToGroup(
  root: THREE.Object3D,
  enabled: boolean,
  options?: { colorHex?: number; opacity?: number; thresholdAngle?: number }
): number {
  removeEdgedFacesFromGroup(root);
  if (!enabled) return 0;

  const colorHex = options?.colorHex ?? 0x94a3b8;
  const opacity = options?.opacity ?? 0.85;
  const thresholdAngle = options?.thresholdAngle ?? 1;

  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      meshes.push(obj);
    }
  });

  if (meshes.length === 0) return 0;

  const lineMat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
  });

  for (const mesh of meshes) {
    const edgesGeo = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
    const lines = new THREE.LineSegments(edgesGeo, lineMat);
    lines.name = 'edged_faces_overlay';
    lines.userData[EDGED_FACE_OVERLAY_FLAG] = true;
    lines.renderOrder = 5;
    lines.raycast = () => {};
    mesh.add(lines);
  }

  return meshes.length;
}

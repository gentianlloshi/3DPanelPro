/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

/**
 * Detects whether the active WebGL2 implementation uses a software rasterizer
 * (SwiftShader, llvmpipe, softpipe, WARP) and cleans up the probe context.
 */
export function detectSoftwareGl(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = true;
    return true;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    cachedSoftwareGl = true;
    return true;
  }
}

export function disposeMaterialAndTextures(
  material: THREE.Material | THREE.Material[] | null | undefined,
  seenMaterials?: Set<THREE.Material>,
  seenTextures?: Set<THREE.Texture>
): void {
  if (!material) return;
  const mats = Array.isArray(material) ? material : [material];
  for (const mat of mats) {
    if (!mat) continue;
    if (seenMaterials) {
      if (seenMaterials.has(mat)) continue;
      seenMaterials.add(mat);
    }
    for (const val of Object.values(mat)) {
      if (val && typeof val === 'object' && 'isTexture' in val && (val as THREE.Texture).isTexture) {
        const tex = val as THREE.Texture;
        if (!seenTextures || !seenTextures.has(tex)) {
          seenTextures?.add(tex);
          tex.dispose();
        }
      }
    }
    mat.dispose();
  }
}

/**
 * Safely disposes all geometries, materials, and attached textures inside a Three.js Object3D subtree
 * without double-disposing shared geometries or materials.
 */
export function disposeThreeSubtree(root: THREE.Object3D | null | undefined): void {
  if (!root) return;
  const seenGeometries = new Set<THREE.BufferGeometry>();
  const seenMaterials = new Set<THREE.Material>();
  const seenTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const renderable = obj as Partial<THREE.Mesh & THREE.LineSegments>;
    if (renderable.geometry && !seenGeometries.has(renderable.geometry)) {
      seenGeometries.add(renderable.geometry);
      renderable.geometry.dispose();
    }
    if (renderable.material) {
      disposeMaterialAndTextures(renderable.material, seenMaterials, seenTextures);
    }
  });
}

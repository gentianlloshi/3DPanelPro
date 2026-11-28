/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export type WebglExportFormat = 'png' | 'jpeg';

export interface CaptureThreeImageOptions {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  targetWidthPx?: number;
  maxDimensionPx?: number;
  format?: WebglExportFormat;
  quality?: number;
  isSoftwareGl?: boolean;
  /**
   * Kur është true, eksporton me sfond 100% transparent (alpha = 0)
   * duke hequr përkohësisht scene.background, fog dhe duke pastruar me alpha 0.
   * Parazgjedhja: true kur formati është 'png'.
   */
  transparentBackground?: boolean;
  /**
   * Kur është true, fsheh përkohësisht rrjetën e dyshemesë (GridHelper),
   * rrafshin e dyshemesë dhe helper-at e tjerë gjatë renderit të imazhit.
   */
  hideHelpers?: boolean;
}

export interface CapturedThreeImage {
  blob: Blob;
  width: number;
  height: number;
  mimeType: 'image/png' | 'image/jpeg';
}

function dataUrlToBlob(dataUrl: string, fallbackMime: string): Blob {
  const parts = dataUrl.split(',');
  if (parts.length < 2) {
    throw new Error('Formati i imazhit nga kanvasi 3D është i pavlefshëm.');
  }
  const mimeMatch = /data:([^;]+);/i.exec(parts[0]);
  const mime = mimeMatch?.[1] || fallbackMime;
  const binStr = atob(parts[1]);
  const len = binStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function canvasToBlobWithFallback(
  canvas: HTMLCanvasElement,
  mimeType: 'image/png' | 'image/jpeg',
  quality: number
): Promise<Blob> {
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((result) => resolve(result), mimeType, quality);
      } catch {
        resolve(null);
      }
    });
    if (blob && blob.size > 0) return blob;
  }

  if (typeof canvas.toDataURL === 'function') {
    const dataUrl = canvas.toDataURL(mimeType, quality);
    if (dataUrl && dataUrl.startsWith('data:')) {
      return dataUrlToBlob(dataUrl, mimeType);
    }
  }

  throw new Error('Nuk u arrit gjenerimi i imazhit nga kanvasi 3D.');
}

/**
 * Renders the Three.js scene synchronously into the drawing buffer (with crisp AI-ready
 * supersampling capped to GPU/software limits) and exports a PNG/JPEG Blob, restoring
 * the live viewport pixel ratio and background/helpers cleanly afterward.
 */
export async function captureThreeCanvasImage({
  renderer,
  scene,
  camera,
  targetWidthPx = 1920,
  maxDimensionPx = 2560,
  format = 'png',
  quality = 0.95,
  isSoftwareGl = false,
  transparentBackground,
  hideHelpers,
}: CaptureThreeImageOptions): Promise<CapturedThreeImage> {
  const mimeType: 'image/png' | 'image/jpeg' = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const isTransparent = transparentBackground ?? (format === 'png');
  const shouldHideHelpers = hideHelpers ?? isTransparent;

  const size = new THREE.Vector2();
  renderer.getSize(size);
  const cssW = Math.max(1, size.x || renderer.domElement.clientWidth || 1280);
  const cssH = Math.max(1, size.y || renderer.domElement.clientHeight || 720);
  const prevPixelRatio = renderer.getPixelRatio() || 1;

  const maxGpuTex = renderer.capabilities?.maxTextureSize || 4096;
  const effectiveMaxDim = Math.max(640, Math.min(maxDimensionPx, maxGpuTex));
  const rawDesiredPR = Math.max(prevPixelRatio, targetWidthPx / cssW);
  const prCapByDevice = isSoftwareGl ? 2 : 3;
  const prCapByWidth = effectiveMaxDim / cssW;
  const prCapByHeight = effectiveMaxDim / cssH;
  const exportPixelRatio = Math.max(1, Math.min(rawDesiredPR, prCapByDevice, prCapByWidth, prCapByHeight));
  const didResize = Math.abs(exportPixelRatio - prevPixelRatio) > 0.01;

  const prevBackground = scene.background;
  const prevFog = scene.fog;

  const hasClearApis =
    typeof renderer.getClearColor === 'function' &&
    typeof renderer.setClearColor === 'function' &&
    typeof renderer.getClearAlpha === 'function';

  let prevClearColor: THREE.Color | null = null;
  let prevClearAlpha: number | null = null;

  const hiddenHelpers: Array<[THREE.Object3D, boolean]> = [];

  try {
    if (didResize) {
      renderer.setPixelRatio(exportPixelRatio);
      renderer.setSize(cssW, cssH, false);
    }

    if (isTransparent) {
      scene.background = null;
      scene.fog = null;
      if (hasClearApis) {
        prevClearColor = renderer.getClearColor(new THREE.Color());
        prevClearAlpha = renderer.getClearAlpha();
        renderer.setClearColor(0x000000, 0);
      }
    }

    if (shouldHideHelpers) {
      scene.traverse((obj) => {
        if (
          obj instanceof THREE.GridHelper ||
          obj instanceof THREE.CameraHelper ||
          obj instanceof THREE.DirectionalLightHelper ||
          obj instanceof THREE.PointLightHelper ||
          obj instanceof THREE.HemisphereLightHelper ||
          obj instanceof THREE.BoxHelper ||
          obj instanceof THREE.AxesHelper ||
          obj.userData?.isGridHelper === true ||
          obj.userData?.isFloorGrid === true ||
          obj.userData?.isFloorPlane === true ||
          obj.userData?.isHelper === true ||
          obj.name === 'studio-floor-plane' ||
          obj.name === 'studio-grid-helper' ||
          obj.name === 'floor-grid' ||
          obj.name === 'ground-grid' ||
          obj.name === 'grid-helper'
        ) {
          hiddenHelpers.push([obj, obj.visible]);
          obj.visible = false;
        }
      });
    }

    // Render immediately before reading canvas buffer (preserveDrawingBuffer defaults to false)
    renderer.render(scene, camera);

    const outW = renderer.domElement.width || Math.round(cssW * exportPixelRatio);
    const outH = renderer.domElement.height || Math.round(cssH * exportPixelRatio);
    const blob = await canvasToBlobWithFallback(renderer.domElement, mimeType, quality);

    return {
      blob,
      width: outW,
      height: outH,
      mimeType,
    };
  } finally {
    if (shouldHideHelpers && hiddenHelpers.length > 0) {
      for (let i = hiddenHelpers.length - 1; i >= 0; i -= 1) {
        const [obj, prevVisible] = hiddenHelpers[i];
        obj.visible = prevVisible;
      }
    }

    if (isTransparent) {
      scene.background = prevBackground;
      scene.fog = prevFog;
      if (hasClearApis && prevClearColor && prevClearAlpha !== null) {
        renderer.setClearColor(prevClearColor, prevClearAlpha);
      }
    }

    if (didResize) {
      renderer.setPixelRatio(prevPixelRatio);
      renderer.setSize(cssW, cssH, false);
    }
    renderer.render(scene, camera);
  }
}

/**
 * Temporarily hides selection highlight markers, bounding boxes, and swaps selected
 * highlight materials back to their true unselected PBR materials during an image capture pass,
 * restoring the interactive selection state immediately in `finally`.
 */
export async function runWithoutSelectionHighlight<T>(
  root: THREE.Object3D | null | undefined,
  fn: () => Promise<T>
): Promise<T> {
  if (!root) {
    return fn();
  }

  const hiddenHighlights: Array<[THREE.Object3D, boolean]> = [];
  const swappedMaterials: Array<[THREE.Object3D & { material: THREE.Material | THREE.Material[] }, THREE.Material | THREE.Material[]]> = [];
  const restoredColors: Array<{
    material: THREE.MeshStandardMaterial;
    colorHex: number;
    emissiveHex: number;
    emissiveIntensity: number;
  }> = [];
  const seenColorMaterials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (
      obj.userData?.isSelectionHighlight === true ||
      obj.userData?.isSelectionBox === true ||
      obj.name === 'selection-box' ||
      obj.name === 'selection-highlight' ||
      obj.name === 'selectionOutline' ||
      obj instanceof THREE.BoxHelper
    ) {
      hiddenHighlights.push([obj, obj.visible]);
      obj.visible = false;
      return;
    }

    const meshLike = obj as THREE.Object3D & { material?: THREE.Material | THREE.Material[] };
    if (!meshLike.material) return;

    if (Array.isArray(meshLike.material)) {
      let didSwap = false;
      const nextMats = meshLike.material.map((m) => {
        if (m?.userData?.unselectedMaterial) {
          didSwap = true;
          return m.userData.unselectedMaterial as THREE.Material;
        }
        return m;
      });
      if (didSwap) {
        swappedMaterials.push([
          meshLike as THREE.Object3D & { material: THREE.Material | THREE.Material[] },
          meshLike.material,
        ]);
        meshLike.material = nextMats;
      }
      return;
    }

    const mat = meshLike.material;
    if (mat.userData?.unselectedMaterial) {
      swappedMaterials.push([
        meshLike as THREE.Object3D & { material: THREE.Material | THREE.Material[] },
        mat,
      ]);
      meshLike.material = mat.userData.unselectedMaterial as THREE.Material;
      return;
    }

    if (
      typeof mat.userData?.unselectedColorHex === 'number' &&
      !seenColorMaterials.has(mat) &&
      'color' in mat
    ) {
      seenColorMaterials.add(mat);
      const stdMat = mat as THREE.MeshStandardMaterial;
      restoredColors.push({
        material: stdMat,
        colorHex: stdMat.color.getHex(),
        emissiveHex: stdMat.emissive ? stdMat.emissive.getHex() : 0x000000,
        emissiveIntensity: stdMat.emissiveIntensity ?? 0,
      });
      stdMat.color.setHex(mat.userData.unselectedColorHex);
      if (stdMat.emissive) {
        stdMat.emissive.setHex(0x000000);
        stdMat.emissiveIntensity = 0;
      }
    }
  });

  try {
    return await fn();
  } finally {
    for (let i = hiddenHighlights.length - 1; i >= 0; i -= 1) {
      const [obj, prevVisible] = hiddenHighlights[i];
      obj.visible = prevVisible;
    }
    for (let i = swappedMaterials.length - 1; i >= 0; i -= 1) {
      const [obj, prevMat] = swappedMaterials[i];
      obj.material = prevMat;
    }
    for (let i = restoredColors.length - 1; i >= 0; i -= 1) {
      const entry = restoredColors[i];
      entry.material.color.setHex(entry.colorHex);
      if (entry.material.emissive) {
        entry.material.emissive.setHex(entry.emissiveHex);
        entry.material.emissiveIntensity = entry.emissiveIntensity;
      }
    }
  }
}

export function buildThreeExportFilename(
  prefix: string,
  format: WebglExportFormat = 'png',
  isTransparent = false
): string {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  const modeTag = isTransparent ? '_Transparent' : '';
  return `3DPanel_${prefix}${modeTag}_${datePart}_${hh}${mm}${ss}.${ext}`;
}

export function downloadImageBlob(
  blob: Blob,
  filename: string,
  trackTimer?: (timer: ReturnType<typeof setTimeout>) => void
): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  const timer = setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
  trackTimer?.(timer);
}

export async function copyImageBlobToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    const type = blob.type || 'image/png';
    await navigator.clipboard.write([new ClipboardItem({ [type]: blob })]);
    return true;
  } catch {
    return false;
  }
}

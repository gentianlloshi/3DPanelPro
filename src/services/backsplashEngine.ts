/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

export interface BacksplashPanelSpec {
  id: string;
  runKey: 'A' | 'B' | 'C';
  startPoint: { x: number; y: number; z: number };
  centerPoint: { x: number; y: number; z: number };
  sizeCm: { x: number; y: number; z: number };
  lengthCm: number;
  heightCm: number;
  thicknessCm: number;
  rotationYRad: number;
  boundingBox: {
    min: { x: number; y: number; z: number };
    max: { x: number; y: number; z: number };
  };
}

export interface BacksplashEngineOptions {
  layoutShape: 'Straight' | 'LShape' | 'UShape';
  wallALengthCm: number;
  wallBLengthCm?: number;
  wallCLengthCm?: number;
  countertopTopYCm?: number;
  wallBottomYCm?: number;
  ceilingHeightCm?: number;
  backsplashMode?: 'standard' | 'to_wall' | 'to_ceiling';
  thicknessCm?: number;
}

const DEFAULT_THICKNESS_CM = 1.2;
const DEFAULT_COUNTERTOP_TOP_Y_CM = 85.8;
const DEFAULT_WALL_BOTTOM_Y_CM = 145.8;
const DEFAULT_CEILING_HEIGHT_CM = 240;

/**
 * Generates continuous, hermetic backsplash panel specs using absolute wall datum polylines.
 * Decouples backsplash geometry from individual module carcass slices so there is 0 gap at corners.
 */
export function generateBacksplashPanels(options: BacksplashEngineOptions): BacksplashPanelSpec[] {
  const {
    layoutShape,
    wallALengthCm,
    wallBLengthCm = 0,
    wallCLengthCm = 0,
    countertopTopYCm = DEFAULT_COUNTERTOP_TOP_Y_CM,
    wallBottomYCm = DEFAULT_WALL_BOTTOM_Y_CM,
    ceilingHeightCm = DEFAULT_CEILING_HEIGHT_CM,
    backsplashMode = 'standard',
    thicknessCm = DEFAULT_THICKNESS_CM,
  } = options;

  const heightCm =
    backsplashMode === 'to_ceiling'
      ? Math.max(10, ceilingHeightCm - countertopTopYCm)
      : Math.max(10, wallBottomYCm - countertopTopYCm);

  const centerY = countertopTopYCm + heightCm / 2;
  const panels: BacksplashPanelSpec[] = [];

  // Arm A: along back wall (Z = 0..thicknessCm), from X = 0 to X = wallALengthCm
  if (wallALengthCm > 0) {
    panels.push({
      id: 'backsplash_A',
      runKey: 'A',
      startPoint: { x: 0, y: countertopTopYCm, z: 0 },
      centerPoint: { x: wallALengthCm / 2, y: centerY, z: thicknessCm / 2 },
      sizeCm: { x: wallALengthCm, y: heightCm, z: thicknessCm },
      lengthCm: wallALengthCm,
      heightCm,
      thicknessCm,
      rotationYRad: 0,
      boundingBox: {
        min: { x: 0, y: countertopTopYCm, z: 0 },
        max: { x: wallALengthCm, y: countertopTopYCm + heightCm, z: thicknessCm },
      },
    });
  }

  if (layoutShape === 'LShape') {
    // Arm B: along right side wall (X = wallALengthCm - thicknessCm .. wallALengthCm),
    // starting flush against inside face of Backsplash A (Z = thicknessCm) to wallBLengthCm
    const effLenB = Math.max(0, wallBLengthCm - thicknessCm);
    if (effLenB > 0) {
      panels.push({
        id: 'backsplash_B',
        runKey: 'B',
        startPoint: { x: wallALengthCm, y: countertopTopYCm, z: thicknessCm },
        centerPoint: {
          x: wallALengthCm - thicknessCm / 2,
          y: centerY,
          z: thicknessCm + effLenB / 2,
        },
        sizeCm: { x: thicknessCm, y: heightCm, z: effLenB },
        lengthCm: effLenB,
        heightCm,
        thicknessCm,
        rotationYRad: -Math.PI / 2,
        boundingBox: {
          min: { x: wallALengthCm - thicknessCm, y: countertopTopYCm, z: thicknessCm },
          max: { x: wallALengthCm, y: countertopTopYCm + heightCm, z: thicknessCm + effLenB },
        },
      });
    }
  } else if (layoutShape === 'UShape') {
    // Arm B (left wall): X = 0 .. thicknessCm, Z = thicknessCm .. wallBLengthCm
    const effLenB = Math.max(0, wallBLengthCm - thicknessCm);
    if (effLenB > 0) {
      panels.push({
        id: 'backsplash_B',
        runKey: 'B',
        startPoint: { x: 0, y: countertopTopYCm, z: thicknessCm },
        centerPoint: {
          x: thicknessCm / 2,
          y: centerY,
          z: thicknessCm + effLenB / 2,
        },
        sizeCm: { x: thicknessCm, y: heightCm, z: effLenB },
        lengthCm: effLenB,
        heightCm,
        thicknessCm,
        rotationYRad: Math.PI / 2,
        boundingBox: {
          min: { x: 0, y: countertopTopYCm, z: thicknessCm },
          max: { x: thicknessCm, y: countertopTopYCm + heightCm, z: thicknessCm + effLenB },
        },
      });
    }

    // Arm C (right wall): X = wallALengthCm - thicknessCm .. wallALengthCm, Z = thicknessCm .. wallCLengthCm
    const effLenC = Math.max(0, wallCLengthCm - thicknessCm);
    if (effLenC > 0) {
      panels.push({
        id: 'backsplash_C',
        runKey: 'C',
        startPoint: { x: wallALengthCm, y: countertopTopYCm, z: thicknessCm },
        centerPoint: {
          x: wallALengthCm - thicknessCm / 2,
          y: centerY,
          z: thicknessCm + effLenC / 2,
        },
        sizeCm: { x: thicknessCm, y: heightCm, z: effLenC },
        lengthCm: effLenC,
        heightCm,
        thicknessCm,
        rotationYRad: -Math.PI / 2,
        boundingBox: {
          min: { x: wallALengthCm - thicknessCm, y: countertopTopYCm, z: thicknessCm },
          max: { x: wallALengthCm, y: countertopTopYCm + heightCm, z: thicknessCm + effLenC },
        },
      });
    }
  }

  return panels;
}

/**
 * Builds Three.js meshes for the continuous backsplash panels.
 */
export function buildBacksplashMeshes(
  options: BacksplashEngineOptions,
  material: THREE.Material,
  receiveShadow = true
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BacksplashContinuousGroup';

  const panels = generateBacksplashPanels(options);
  for (const panel of panels) {
    const geo = new THREE.BoxGeometry(panel.sizeCm.x, panel.sizeCm.y, panel.sizeCm.z);
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = panel.id;
    mesh.position.set(panel.centerPoint.x, panel.centerPoint.y, panel.centerPoint.z);
    mesh.receiveShadow = receiveShadow;
    mesh.userData = {
      role: 'backsplash',
      runKey: panel.runKey,
    };
    group.add(mesh);
  }

  return group;
}

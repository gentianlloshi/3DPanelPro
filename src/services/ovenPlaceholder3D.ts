/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { KITCHEN_PRODUCTION_STANDARDS } from '../types/kitchen';
import type { CooktopOvenDrawerSpec } from './kitchenInteriorSpec';

export interface OvenPlaceholderMaterials {
  chassisMat: THREE.Material;
  inoxMat: THREE.Material;
  controlBandMat: THREE.Material;
  displayMat: THREE.Material;
  displayAccentMat: THREE.Material;
  glassMat: THREE.Material;
  rackMat: THREE.Material;
  edgeMat?: THREE.LineBasicMaterial;
}

export interface CreateOvenPlaceholderOptions {
  moduleId?: string;
  widthCm: number;
  depthCm: number;
  cooktopSpec: Pick<CooktopOvenDrawerSpec, 'variant' | 'ovenNicheBottomCm' | 'ovenNicheHeightCm'>;
  materials: OvenPlaceholderMaterials;
  castShadow?: boolean;
  includeWireEdges?: boolean;
}

/**
 * Builds a composite procedural 3D visual placeholder for the 60cm built-in oven
 * inside a CooktopUnit niche when variant === 'oven_drawer' ("Furrë + sirtar").
 * Strictly respects `ovenOpeningHeightCm` (59.5 cm) and `ovenNicheBottomCm` from kitchenInteriorSpec.
 */
export function createCooktopOvenPlaceholder3D(
  options: CreateOvenPlaceholderOptions
): THREE.Group | null {
  const {
    moduleId,
    widthCm,
    depthCm,
    cooktopSpec,
    materials,
    castShadow = false,
    includeWireEdges = false,
  } = options;

  if (cooktopSpec.variant !== 'oven_drawer') {
    return null;
  }

  const nicheBottomCm = cooktopSpec.ovenNicheBottomCm;
  const nicheHeightCm =
    cooktopSpec.ovenNicheHeightCm > 0
      ? cooktopSpec.ovenNicheHeightCm
      : KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm;
  const nicheTopCm = nicheBottomCm + nicheHeightCm;
  const nicheCenterY = nicheBottomCm + nicheHeightCm / 2;

  const group = new THREE.Group();
  group.name = 'cooktop_oven_placeholder';
  group.userData = {
    moduleId,
    catalogId: 'OVEN60',
    ovenOpeningHeightCm: nicheHeightCm,
    nicheBottomCm,
    nicheTopCm,
  };

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    renderOrder = 0,
    withEdges = false
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = castShadow;
    mesh.renderOrder = renderOrder;
    group.add(mesh);

    if (withEdges && includeWireEdges && materials.edgeMat) {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), materials.edgeMat);
      edges.position.copy(mesh.position);
      edges.renderOrder = renderOrder;
      group.add(edges);
    }
    return mesh;
  };

  // 1. Recessed appliance chassis fitted inside the carcass niche (leaving shelf & side clearances)
  const chassisW = Math.max(12, widthCm - 4);
  const chassisH = Math.max(20, nicheHeightCm - 1.0);
  const chassisD = Math.max(20, depthCm - 3.5);
  addBox(
    chassisW,
    chassisH,
    chassisD,
    widthCm / 2,
    nicheCenterY,
    depthCm - chassisD / 2 - 0.5,
    materials.chassisMat,
    1,
    true
  );

  // 2. Brushed stainless steel outer bezel sized strictly to the ovenOpeningHeightCm niche envelope
  const bezelW = Math.max(16, widthCm - 0.5);
  const bezelH = Math.max(30, nicheHeightCm - 0.4);
  addBox(
    bezelW,
    bezelH,
    0.7,
    widthCm / 2,
    nicheCenterY,
    depthCm + 0.35,
    materials.inoxMat,
    2,
    true
  );

  // 3. Upper brushed inox control band + digital clock/temp display + 2 rotary knobs
  const controlStripH = Math.min(10.2, Math.max(7.5, nicheHeightCm * 0.172));
  const controlCenterY = nicheTopCm - controlStripH / 2 - 0.5;
  addBox(
    Math.max(14, bezelW - 1.2),
    controlStripH,
    0.6,
    widthCm / 2,
    controlCenterY,
    depthCm + 0.75,
    materials.controlBandMat,
    3,
    true
  );

  const displayW = Math.min(18, widthCm * 0.28);
  addBox(
    displayW,
    3.8,
    0.45,
    widthCm / 2,
    controlCenterY,
    depthCm + 1.02,
    materials.displayMat,
    4
  );
  addBox(
    Math.max(6, displayW * 0.55),
    1.0,
    0.15,
    widthCm / 2,
    controlCenterY,
    depthCm + 1.26,
    materials.displayAccentMat,
    4
  );

  [widthCm * 0.22, widthCm * 0.78].forEach((kx) => {
    const knobGeo = new THREE.CylinderGeometry(1.4, 1.4, 1.4, 16);
    const knob = new THREE.Mesh(knobGeo, materials.inoxMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(kx, controlCenterY, depthCm + 1.4);
    knob.castShadow = castShadow;
    knob.renderOrder = 4;
    group.add(knob);
  });

  // 4. Internal chrome wire baking rack silhouette visible inside recessed cavity
  const ovenDoorBottomY = nicheBottomCm + 1.4;
  const ovenGlassH = Math.max(20, nicheHeightCm - controlStripH - 3.6);
  const ovenGlassY = ovenDoorBottomY + ovenGlassH / 2;
  addBox(
    Math.max(10, chassisW - 6),
    0.5,
    Math.max(14, chassisD - 10),
    widthCm / 2,
    ovenDoorBottomY + ovenGlassH * 0.42,
    depthCm - chassisD / 2,
    materials.rackMat,
    2
  );

  // 5. Tempered black oven viewing glass door + recessed bezel frame
  addBox(
    Math.max(12, bezelW - 3.2),
    ovenGlassH,
    0.9,
    widthCm / 2,
    ovenGlassY,
    depthCm + 0.95,
    materials.glassMat,
    3,
    true
  );

  // 6. Horizontal brushed stainless oven handle bar with dual standoffs
  const ovenBarW = Math.max(14, bezelW - 10);
  const ovenHandleY = ovenDoorBottomY + ovenGlassH - 3.5;
  addBox(ovenBarW, 1.2, 1.4, widthCm / 2, ovenHandleY, depthCm + 2.5, materials.inoxMat, 4);

  [widthCm / 2 - ovenBarW / 2 + 2.5, widthCm / 2 + ovenBarW / 2 - 2.5].forEach((sx) => {
    addBox(1.0, 1.0, 1.3, sx, ovenHandleY, depthCm + 1.85, materials.inoxMat, 4);
  });

  return group;
}

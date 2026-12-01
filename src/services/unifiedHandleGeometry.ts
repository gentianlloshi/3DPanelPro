/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { UnifiedHandleType } from '../types/handlePreview';
import type { HandleType } from '../types/kitchen';

export interface HandleGeometryOptions {
  type: UnifiedHandleType | string;
  orientation?: 'horizontal' | 'vertical';
  lengthCm?: number;
  widthCm?: number;
  depthCm?: number;
  isLeftLeaf?: boolean;
  isSliding?: boolean;
  material?: THREE.Material;
  finish?: 'chrome' | 'gold' | 'black' | 'warn' | 'ok';
  warn?: boolean;
}

export interface HandlePalette {
  metal: THREE.MeshStandardMaterial;
  darkTrim: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  warn: THREE.MeshStandardMaterial;
  ok: THREE.MeshStandardMaterial;
}

export function createHandlePalette(): HandlePalette {
  return {
    metal: new THREE.MeshStandardMaterial({
      color: 0xd8d8d8,
      metalness: 0.92,
      roughness: 0.22,
    }),
    darkTrim: new THREE.MeshStandardMaterial({
      color: 0x222224,
      metalness: 0.85,
      roughness: 0.35,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.88,
      roughness: 0.28,
    }),
    warn: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.35,
      metalness: 0.2,
    }),
    ok: new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.35,
      metalness: 0.2,
    }),
  };
}

/**
 * Krijon një objekt 3D (THREE.Group) me gjeometri reale PBR për të gjitha llojet e dorezave.
 */
export function createUnifiedHandle3D(
  opts: HandleGeometryOptions,
  palette?: HandlePalette
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = `handle_${opts.type}`;
  const pal = palette ?? createHandlePalette();

  let mat: THREE.Material;
  if (opts.warn) {
    mat = pal.warn;
  } else if (opts.material) {
    mat = opts.material;
  } else if (opts.finish === 'gold') {
    mat = pal.gold;
  } else if (opts.finish === 'black') {
    mat = pal.darkTrim;
  } else if (opts.finish === 'ok') {
    mat = pal.ok;
  } else {
    mat = pal.metal;
  }

  const {
    type,
    orientation = 'vertical',
    isLeftLeaf = true,
    isSliding = false,
  } = opts;

  if (type === 'None') {
    return grp;
  }

  if (type === 'Knob') {
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 16), mat);
    rose.rotation.x = Math.PI / 2;
    rose.position.set(0, 0, 0.2);
    grp.add(rose);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 12), mat);
    neck.rotation.x = Math.PI / 2;
    neck.position.set(0, 0, 0.8);
    grp.add(neck);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.1, 1.6, 16), mat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0, 0, 1.6);
    grp.add(knob);

    return grp;
  }

  if (type === 'RingPull') {
    const ringMat = opts.warn ? pal.warn : pal.gold;
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.4, 14), ringMat);
    rose.rotation.x = Math.PI / 2;
    rose.position.set(0, 2.4, 0.2);
    grp.add(rose);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.4, 10, 24), ringMat);
    ring.position.set(0, 0, 0.65);
    grp.add(ring);

    return grp;
  }

  if (type === 'HalfMoon') {
    const moonMat = opts.warn ? pal.warn : pal.gold;
    const r = 4.2;
    const shape = new THREE.Shape();
    if (isLeftLeaf) {
      shape.moveTo(0, -r);
      shape.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, true);
      shape.closePath();
    } else {
      shape.moveTo(0, -r);
      shape.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
      shape.closePath();
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.2,
      bevelEnabled: false,
      curveSegments: 18,
    });
    const mesh = new THREE.Mesh(geo, moonMat);
    mesh.position.set(isLeftLeaf ? 1.5 : -1.5, 0, 0.1);
    grp.add(mesh);

    return grp;
  }

  if (type === 'Butterfly') {
    const bfMat = opts.warn ? pal.warn : pal.gold;
    const wing = new THREE.Shape();
    wing.moveTo(0, -0.8);
    wing.quadraticCurveTo(2.4, -2.5, 3.4, -1.0);
    wing.quadraticCurveTo(3.8, 0.4, 2.0, 1.0);
    wing.quadraticCurveTo(3.2, 2.4, 1.8, 3.0);
    wing.quadraticCurveTo(0.4, 2.5, 0, 0.8);
    wing.quadraticCurveTo(-0.4, 2.5, -1.8, 3.0);
    wing.quadraticCurveTo(-3.2, 2.4, -2.0, 1.0);
    wing.quadraticCurveTo(-3.8, 0.4, -3.4, -1.0);
    wing.quadraticCurveTo(-2.4, -2.5, 0, -0.8);

    const geo = new THREE.ExtrudeGeometry(wing, {
      depth: 1.1,
      bevelEnabled: false,
      curveSegments: 14,
    });
    const mesh = new THREE.Mesh(geo, bfMat);
    mesh.position.set(0, 0, 0.25);
    grp.add(mesh);

    const centerPin = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 3.6, 1.4),
      opts.warn ? pal.warn : pal.darkTrim
    );
    centerPin.position.set(0, 0.4, 0.85);
    grp.add(centerPin);

    return grp;
  }

  if (type === 'LongVerticalBar') {
    const barLen = opts.lengthCm ?? 65;
    const barThk = 1.4;
    const standD = isSliding ? 1.0 : 2.2;

    const bar = new THREE.Mesh(new THREE.BoxGeometry(barThk, barLen, barThk), mat);
    bar.position.set(0, 0, standD + barThk / 2);
    grp.add(bar);

    // Standoff posts top & bottom
    const postH = standD;
    const postTop = new THREE.Mesh(new THREE.BoxGeometry(barThk * 0.85, barThk * 0.85, postH), mat);
    postTop.position.set(0, barLen * 0.4, postH / 2);
    grp.add(postTop);

    const postBot = new THREE.Mesh(new THREE.BoxGeometry(barThk * 0.85, barThk * 0.85, postH), mat);
    postBot.position.set(0, -barLen * 0.4, postH / 2);
    grp.add(postBot);

    return grp;
  }

  if (type === 'LinearBar') {
    const len = opts.lengthCm ?? 22;
    const barThk = 1.2;
    const standD = isSliding ? 0.9 : 1.8;

    const isHoriz = orientation === 'horizontal';
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? len : barThk, isHoriz ? barThk : len, barThk),
      mat
    );
    bar.position.set(0, 0, standD + barThk / 2);
    grp.add(bar);

    const postOffset = len * 0.38;
    const post1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, standD, 12),
      mat
    );
    post1.rotation.x = Math.PI / 2;
    post1.position.set(isHoriz ? -postOffset : 0, isHoriz ? 0 : -postOffset, standD / 2);
    grp.add(post1);

    const post2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, standD, 12),
      mat
    );
    post2.rotation.x = Math.PI / 2;
    post2.position.set(isHoriz ? postOffset : 0, isHoriz ? 0 : postOffset, standD / 2);
    grp.add(post2);

    return grp;
  }

  if (type === 'ProfileIncaso') {
    const len = opts.lengthCm ?? 24;
    const isHoriz = orientation === 'horizontal';
    const profileW = isHoriz ? len : 1.6;
    const profileH = isHoriz ? 1.6 : len;
    const profileD = opts.depthCm ?? 0.8;

    const base = new THREE.Mesh(new THREE.BoxGeometry(profileW, profileH, profileD), mat);
    base.position.set(0, 0, profileD / 2);
    grp.add(base);

    // Inner lip/recess
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? profileW - 0.4 : 0.6, isHoriz ? 0.6 : profileH - 0.4, profileD * 0.6),
      opts.warn ? pal.warn : pal.darkTrim
    );
    lip.position.set(0, 0, profileD * 0.8);
    grp.add(lip);

    return grp;
  }

  if (type === 'GolaProfile') {
    const len = opts.lengthCm ?? 30;
    const isHoriz = orientation === 'horizontal';
    const golaMat = opts.warn ? pal.warn : pal.darkTrim;
    const golaW = isHoriz ? len : 2.0;
    const golaH = isHoriz ? 2.0 : len;
    const golaD = opts.depthCm ?? 1.2;

    const channel = new THREE.Mesh(new THREE.BoxGeometry(golaW, golaH, golaD), golaMat);
    channel.position.set(0, 0, -golaD / 4);
    grp.add(channel);

    return grp;
  }

  if (type === 'FingerPull') {
    const len = opts.lengthCm ?? 15;
    const isHoriz = orientation === 'horizontal';
    const w = isHoriz ? len : 1.6;
    const h = isHoriz ? 1.6 : len;
    const d = opts.depthCm ?? (isSliding ? 0.8 : 1.4);

    const pull = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    pull.position.set(0, 0, d / 2);
    grp.add(pull);

    return grp;
  }

  if (type === 'flush_handle') {
    // Recessed pocket flush handle (6 x 320 x 16 mm or customizable)
    const plateW = opts.widthCm ?? 0.6;
    const plateH = opts.lengthCm ?? 32.0;
    const plateD = opts.depthCm ?? 1.6;

    const plate = new THREE.Mesh(new THREE.BoxGeometry(plateW, plateH, plateD), mat);
    plate.position.set(0, 0, 0);
    grp.add(plate);

    // Cavity recess indicator
    const recessMat = opts.warn ? pal.warn : pal.darkTrim;
    const recess = new THREE.Mesh(
      new THREE.BoxGeometry(plateW * 0.7, plateH * 0.75, plateD * 0.4),
      recessMat
    );
    recess.position.set(0, 0, plateD * 0.3);
    grp.add(recess);

    return grp;
  }

  // Fallback generic bar
  const defaultLen = opts.lengthCm ?? 20;
  const isHoriz = orientation === 'horizontal';
  const defaultMesh = new THREE.Mesh(
    new THREE.BoxGeometry(isHoriz ? defaultLen : 1.4, isHoriz ? 1.4 : defaultLen, 1.8),
    mat
  );
  defaultMesh.position.set(0, 0, 0.9);
  grp.add(defaultMesh);

  return grp;
}

export function computeKitchenHandleBox(params: {
  handleType: HandleType;
  orientation: 'vertical' | 'horizontal';
  x: number;
  y: number;
  panelW: number;
  panelH: number;
  panelCenterX: number;
  panelCenterY: number;
}): { cx: number; cy: number; w: number; h: number } | null {
  const { handleType, orientation, x, y, panelW, panelH, panelCenterX, panelCenterY } = params;
  if (handleType === 'None' || panelW <= 0 || panelH <= 0) return null;

  const clamp = (val: number, min: number, max: number) =>
    min <= max ? Math.min(max, Math.max(min, val)) : (min + max) / 2;

  const placeWithinPanel = (desiredX: number, desiredY: number, meshW: number, meshH: number, padX = 0.6, padY = 0.8) => {
    const minX = panelCenterX - panelW / 2 + meshW / 2 + padX;
    const maxX = panelCenterX + panelW / 2 - meshW / 2 - padX;
    const minY = panelCenterY - panelH / 2 + meshH / 2 + padY;
    const maxY = panelCenterY + panelH / 2 - meshH / 2 - padY;
    return {
      cx: clamp(desiredX, minX, maxX),
      cy: clamp(desiredY, minY, maxY),
    };
  };

  if (handleType === 'Knob') {
    const w = Math.min(2.8, Math.max(0.8, panelW - 0.8));
    const h = Math.min(2.8, Math.max(0.8, panelH - 0.8));
    return { ...placeWithinPanel(x, y, w, h, 1.0, 1.0), w, h };
  }

  if (handleType === 'RingPull') {
    const size = Math.max(1.2, Math.min(5.2, panelW - 1.6, panelH - 1.6));
    return { ...placeWithinPanel(x, y, size, size, 0.8, 0.8), w: size, h: size };
  }

  if (handleType === 'HalfMoon') {
    const w = Math.max(1.2, Math.min(3.5, panelW - 1.4));
    const h = Math.max(2.0, Math.min(8.4, panelH - 1.6));
    return { ...placeWithinPanel(x, y, w, h, 0.7, 0.8), w, h };
  }

  if (handleType === 'Butterfly') {
    const w = Math.max(2.0, Math.min(7.2, panelW - 1.4));
    const h = Math.max(2.0, Math.min(5.6, panelH - 1.4));
    return { ...placeWithinPanel(x, y, w, h, 0.7, 0.7), w, h };
  }

  if (handleType === 'LongVerticalBar') {
    if (orientation === 'horizontal') {
      const w = Math.max(4, Math.min(panelW * 0.45, 28, panelW - 2.0));
      const h = Math.min(1.4, Math.max(0.5, panelH - 1.0));
      return { ...placeWithinPanel(x, y, w, h, 0.8, 0.5), w, h };
    }
    const w = Math.min(1.4, Math.max(0.5, panelW - 1.2));
    const h = Math.max(6, Math.min(65, panelH * 0.72, panelH - 2.0));
    return { ...placeWithinPanel(x, y, w, h, 0.6, 0.8), w, h };
  }

  if (handleType === 'ProfileIncaso') {
    if (orientation === 'horizontal') {
      const w = Math.max(4, panelW - 1.2);
      const h = Math.min(1.4, Math.max(0.5, panelH - 1.0));
      const snapToBottom = y < panelCenterY;
      const targetY = snapToBottom
        ? panelCenterY - panelH / 2 + h / 2 + 0.3
        : panelCenterY + panelH / 2 - h / 2 - 0.3;
      return {
        ...placeWithinPanel(x, targetY, w, h, 0.5, 0.3),
        w,
        h,
      };
    }
    const w = Math.min(1.3, Math.max(0.4, panelW - 1.2));
    const h = Math.max(4, Math.min(panelH - 1.6, panelH * 0.72));
    return { ...placeWithinPanel(x, y, w, h, 0.6, 0.8), w, h };
  }

  if (handleType === 'GolaProfile') {
    const w = Math.max(4, panelW);
    const h = Math.min(2.2, Math.max(0.8, panelH - 0.6));
    const desiredY = orientation === 'horizontal' ? y : panelCenterY + panelH / 2 - h / 2 - 0.2;
    return { ...placeWithinPanel(panelCenterX, desiredY, w, h, 0, 0.1), w, h };
  }

  if (handleType === 'FingerPull') {
    if (orientation === 'horizontal') {
      const w = Math.max(4, Math.min(panelW * 0.5, 24, panelW - 1.6));
      const h = Math.min(1.2, Math.max(0.5, panelH - 1.0));
      const snapToBottom = y < panelCenterY;
      const targetY = snapToBottom
        ? panelCenterY - panelH / 2 + h / 2 + 0.3
        : panelCenterY + panelH / 2 - h / 2 - 0.3;
      return {
        ...placeWithinPanel(x, targetY, w, h, 0.6, 0.3),
        w,
        h,
      };
    }
    const w = Math.min(1.4, Math.max(0.5, panelW - 1.2));
    const h = Math.max(4, Math.min(12, panelH - 2.0));
    return { ...placeWithinPanel(x, y, w, h, 0.6, 0.8), w, h };
  }

  if (orientation === 'horizontal') {
    const w = Math.max(4, Math.min(panelW * 0.45, 30, panelW - 2.0));
    const h = Math.min(1.6, Math.max(0.5, panelH - 1.2));
    return { ...placeWithinPanel(x, y, w, h, 0.8, 0.5), w, h };
  }
  const w = Math.min(1.5, Math.max(0.5, panelW - 1.2));
  const h = Math.max(4, Math.min(18, panelH - 2.0));
  return { ...placeWithinPanel(x, y, w, h, 0.6, 0.8), w, h };
}

export function isHandleWithinPanel(
  box: { cx: number; cy: number; w: number; h: number },
  panelW: number,
  panelH: number,
  panelCenterX: number,
  panelCenterY: number,
  epsilon = 0.05
): boolean {
  const left = box.cx - box.w / 2;
  const right = box.cx + box.w / 2;
  const bottom = box.cy - box.h / 2;
  const top = box.cy + box.h / 2;
  return (
    left >= panelCenterX - panelW / 2 - epsilon &&
    right <= panelCenterX + panelW / 2 + epsilon &&
    bottom >= panelCenterY - panelH / 2 - epsilon &&
    top <= panelCenterY + panelH / 2 + epsilon
  );
}


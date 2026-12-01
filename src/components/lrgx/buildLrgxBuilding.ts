/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-2 — Detyra 2.1: Gjeneratori 3D Three.js për ndërtesën LRGX 0.6.
 * Të gjitha njësitë në cm; konvertimi në Three.js ndjek `maxPointToThree`: [x, z, -y].
 * Përdor `lrgxWallSubdivide` (xs/zs pa CSG), `THREE.Shape` + `holes` për soletat,
 * dhe `InstancedMesh` për shkallët.
 */

import * as THREE from 'three';
import type { LrgxOpening, LrgxPoint2D, LrgxSettings, LrgxWallDisplayMode } from '../../types/lrgx';
import {
  lrgxGableEndWalls,
  lrgxOffset,
  lrgxOffsetSingle,
  lrgxRoofBasis,
  lrgxRoofZ,
  lrgxStairData,
  lrgxTopSlabData,
  lrgxWallSubdivide,
} from '../../engine/lrgx/lrgxMath';
import { lrgxValidate } from '../../engine/lrgx/lrgxValidation';

export interface LrgxMaterialSet {
  wall: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  door: THREE.MeshStandardMaterial;
  stair: THREE.MeshStandardMaterial;
  riser: THREE.MeshStandardMaterial;
  rail: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  chimney: THREE.MeshStandardMaterial;
}

function createLrgxMaterials(): LrgxMaterialSet {
  return {
    wall: new THREE.MeshStandardMaterial({ color: 0xdcd7c8, roughness: 0.85, metalness: 0.05 }),
    floor: new THREE.MeshStandardMaterial({ color: 0xb4b4b9, roughness: 0.8, metalness: 0.05 }),
    ceiling: new THREE.MeshStandardMaterial({ color: 0xebe8df, roughness: 0.85, metalness: 0.02 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.6, metalness: 0.05 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x785f46, roughness: 0.65, metalness: 0.05 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x699bb9,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.45,
    }),
    door: new THREE.MeshStandardMaterial({ color: 0x9b734b, roughness: 0.6, metalness: 0.05 }),
    stair: new THREE.MeshStandardMaterial({ color: 0xa58764, roughness: 0.65, metalness: 0.05 }),
    riser: new THREE.MeshStandardMaterial({ color: 0x917350, roughness: 0.7, metalness: 0.05 }),
    rail: new THREE.MeshStandardMaterial({ color: 0x3c3c41, roughness: 0.4, metalness: 0.5 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x6e7887, roughness: 0.75, metalness: 0.1 }),
    chimney: new THREE.MeshStandardMaterial({ color: 0xa06455, roughness: 0.85, metalness: 0.05 }),
  };
}

function toThree(x: number, y: number, z: number): [number, number, number] {
  return [x, z, -y];
}

function pushQuad(
  positions: number[],
  p0: [number, number, number],
  p1: [number, number, number],
  p2: [number, number, number],
  p3: [number, number, number],
  flipWinding = false
) {
  if (flipWinding) {
    positions.push(...p0, ...p3, ...p2, ...p0, ...p2, ...p1);
  } else {
    positions.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
  }
}

function lerp2D(a: LrgxPoint2D, b: LrgxPoint2D, t: number): LrgxPoint2D {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function buildWallGeometry(
  wallIndex: number,
  p1: LrgxPoint2D,
  p2: LrgxPoint2D,
  in1: LrgxPoint2D,
  in2: LrgxPoint2D,
  out1: LrgxPoint2D,
  out2: LrgxPoint2D,
  zBase: number,
  wallHeight: number,
  areaSign: 1 | -1,
  openings: LrgxOpening[]
): THREE.BufferGeometry {
  const grid = lrgxWallSubdivide(wallIndex, p1, p2, wallHeight, openings);
  const segLen = grid.segmentLength || 1;
  const nx = grid.xs.length - 1;
  const nz = grid.zs.length - 1;
  const positions: number[] = [];

  // Kur areaSign = 1 (CCW), outer është në të djathtë dhe inner në të majtë.
  const flipOuter = areaSign < 0;
  const flipInner = areaSign > 0;

  const isSolid = (ix: number, iz: number) => {
    if (ix < 0 || ix >= nx || iz < 0 || iz >= nz) return false;
    return grid.cells[ix * nz + iz].solid;
  };

  for (let ix = 0; ix < nx; ix++) {
    const x0 = grid.xs[ix];
    const x1 = grid.xs[ix + 1];
    const t0 = x0 / segLen;
    const t1 = x1 / segLen;

    const o0 = lerp2D(out1, out2, t0);
    const o1 = lerp2D(out1, out2, t1);
    const i0 = lerp2D(in1, in2, t0);
    const i1 = lerp2D(in1, in2, t1);

    for (let iz = 0; iz < nz; iz++) {
      if (!isSolid(ix, iz)) continue;
      const z0 = zBase + grid.zs[iz];
      const z1 = zBase + grid.zs[iz + 1];

      // Faqja e jashtme
      pushQuad(
        positions,
        toThree(o0.x, o0.y, z0),
        toThree(o1.x, o1.y, z0),
        toThree(o1.x, o1.y, z1),
        toThree(o0.x, o0.y, z1),
        flipOuter
      );

      // Faqja e brendshme
      pushQuad(
        positions,
        toThree(i0.x, i0.y, z0),
        toThree(i1.x, i1.y, z0),
        toThree(i1.x, i1.y, z1),
        toThree(i0.x, i0.y, z1),
        flipInner
      );

      // Faqet e poshtme/sipërme/anësore ku ka hapje ose kufi
      if (!isSolid(ix, iz - 1)) {
        pushQuad(
          positions,
          toThree(i0.x, i0.y, z0),
          toThree(i1.x, i1.y, z0),
          toThree(o1.x, o1.y, z0),
          toThree(o0.x, o0.y, z0),
          flipOuter
        );
      }
      if (!isSolid(ix, iz + 1)) {
        pushQuad(
          positions,
          toThree(o0.x, o0.y, z1),
          toThree(o1.x, o1.y, z1),
          toThree(i1.x, i1.y, z1),
          toThree(i0.x, i0.y, z1),
          flipOuter
        );
      }
      if (ix > 0 && !isSolid(ix - 1, iz)) {
        pushQuad(
          positions,
          toThree(i0.x, i0.y, z0),
          toThree(o0.x, o0.y, z0),
          toThree(o0.x, o0.y, z1),
          toThree(i0.x, i0.y, z1),
          flipOuter
        );
      }
      if (ix < nx - 1 && !isSolid(ix + 1, iz)) {
        pushQuad(
          positions,
          toThree(o1.x, o1.y, z0),
          toThree(i1.x, i1.y, z0),
          toThree(i1.x, i1.y, z1),
          toThree(o1.x, o1.y, z1),
          flipOuter
        );
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

function buildSlabMesh(
  contour: LrgxPoint2D[],
  holes: LrgxPoint2D[][],
  zBottom: number,
  thickness: number,
  material: THREE.Material,
  name: string
): THREE.Mesh {
  const shape = new THREE.Shape();
  contour.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x, p.y);
    else shape.lineTo(p.x, p.y);
  });
  shape.closePath();

  for (const hole of holes) {
    if (hole.length < 3) continue;
    const hPath = new THREE.Path();
    hole.forEach((p, idx) => {
      if (idx === 0) hPath.moveTo(p.x, p.y);
      else hPath.lineTo(p.x, p.y);
    });
    hPath.closePath();
    shape.holes.push(hPath);
  }

  const geom = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geom.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.y = zBottom;
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addOrientedBox(
  group: THREE.Group,
  name: string,
  lenX: number,
  lenY: number,
  heightZ: number,
  centerMax: [number, number, number],
  angleRad: number,
  material: THREE.Material
) {
  const geom = new THREE.BoxGeometry(lenX, heightZ, lenY);
  const mesh = new THREE.Mesh(geom, material);
  mesh.name = name;
  mesh.position.set(...toThree(centerMax[0], centerMax[1], centerMax[2]));
  mesh.rotation.y = angleRad;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

function addOpeningVisuals(
  group: THREE.Group,
  opening: LrgxOpening,
  p1: LrgxPoint2D,
  p2: LrgxPoint2D,
  zBase: number,
  wallThickness: number,
  areaSign: 1 | -1,
  mats: LrgxMaterialSet
) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const segLen = Math.hypot(dx, dy);
  if (segLen < 1) return;

  const angle = Math.atan2(dy, dx);
  const tx = dx / segLen;
  const ty = dy / segLen;
  const inX = -ty * areaSign;
  const inY = tx * areaSign;

  const centerDist = (opening.centerPercent / 100) * segLen;
  const cx = p1.x + tx * centerDist;
  const cy = p1.y + ty * centerDist;

  const frameThk = 5;
  const frameDepth = wallThickness + 2;
  const w = opening.width;
  const h = opening.height;
  const zSill = zBase + opening.sillHeight;

  // Korniza e majtë, e djathtë, e sipërme (dhe e poshtme për dritaret)
  const leftX = cx - tx * (w * 0.5 - frameThk * 0.5);
  const leftY = cy - ty * (w * 0.5 - frameThk * 0.5);
  addOrientedBox(group, `${opening.id}_FrameL`, frameThk, frameDepth, h, [leftX, leftY, zSill + h * 0.5], angle, mats.frame);

  const rightX = cx + tx * (w * 0.5 - frameThk * 0.5);
  const rightY = cy + ty * (w * 0.5 - frameThk * 0.5);
  addOrientedBox(group, `${opening.id}_FrameR`, frameThk, frameDepth, h, [rightX, rightY, zSill + h * 0.5], angle, mats.frame);

  addOrientedBox(
    group,
    `${opening.id}_FrameTop`,
    w,
    frameDepth,
    frameThk,
    [cx, cy, zSill + h - frameThk * 0.5],
    angle,
    mats.frame
  );

  if (opening.type === 'Window') {
    addOrientedBox(
      group,
      `${opening.id}_FrameBot`,
      w,
      frameDepth,
      frameThk,
      [cx, cy, zSill + frameThk * 0.5],
      angle,
      mats.frame
    );
    addOrientedBox(
      group,
      `${opening.id}_Glass`,
      Math.max(4, w - frameThk * 2),
      2,
      Math.max(4, h - frameThk * 2),
      [cx, cy, zSill + h * 0.5],
      angle,
      mats.glass
    );
  } else if (opening.type === 'Door' || opening.type === 'SlidingDoor') {
    const leafW = Math.max(10, w - frameThk * 2);
    const leafH = Math.max(10, h - frameThk);
    const leafThk = 4;

    if (opening.type === 'SlidingDoor') {
      addOrientedBox(group, `${opening.id}_Glass`, leafW, 2, leafH, [cx, cy, zSill + leafH * 0.5], angle, mats.glass);
    } else {
      const hingeSign = opening.hinge === 2 ? 1 : -1;
      const openAngle = (opening.doorOpenPercent / 100) * (Math.PI * 0.5) * (hingeSign === -1 ? 1 : -1);
      const pivotMaxX = cx + tx * (hingeSign * leafW * 0.5) + inX * (wallThickness * 0.25);
      const pivotMaxY = cy + ty * (hingeSign * leafW * 0.5) + inY * (wallThickness * 0.25);

      const pivotGroup = new THREE.Group();
      pivotGroup.position.set(...toThree(pivotMaxX, pivotMaxY, zSill + leafH * 0.5));
      pivotGroup.rotation.y = angle + openAngle;

      const doorGeom = new THREE.BoxGeometry(leafW, leafH, leafThk);
      const doorMesh = new THREE.Mesh(doorGeom, mats.door);
      doorMesh.name = `${opening.id}_Leaf`;
      doorMesh.position.x = -hingeSign * leafW * 0.5;
      doorMesh.castShadow = true;
      doorMesh.receiveShadow = true;
      pivotGroup.add(doorMesh);
      group.add(pivotGroup);
    }
  }
}

function addRoofPanelGeometry(
  p00: [number, number, number],
  p10: [number, number, number],
  p11: [number, number, number],
  p01: [number, number, number],
  thickness: number,
  material: THREE.Material,
  name: string
): THREE.Mesh {
  const b00: [number, number, number] = toThree(p00[0], p00[1], p00[2]);
  const b10: [number, number, number] = toThree(p10[0], p10[1], p10[2]);
  const b11: [number, number, number] = toThree(p11[0], p11[1], p11[2]);
  const b01: [number, number, number] = toThree(p01[0], p01[1], p01[2]);

  const t00: [number, number, number] = toThree(p00[0], p00[1], p00[2] + thickness);
  const t10: [number, number, number] = toThree(p10[0], p10[1], p10[2] + thickness);
  const t11: [number, number, number] = toThree(p11[0], p11[1], p11[2] + thickness);
  const t01: [number, number, number] = toThree(p01[0], p01[1], p01[2] + thickness);

  const pos: number[] = [];
  // Poshtë, Sipër, dhe 4 anët
  pushQuad(pos, b00, b01, b11, b10);
  pushQuad(pos, t00, t10, t11, t01);
  pushQuad(pos, b00, b10, t10, t00);
  pushQuad(pos, b10, b11, t11, t10);
  pushQuad(pos, b11, b01, t01, t11);
  pushQuad(pos, b01, b00, t00, t01);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export interface BuildLrgxBuildingOptions {
  wallDisplayMode?: LrgxWallDisplayMode;
}

/**
 * Ndërton grupin e plotë 3D të ndërtesës LRGX 0.6.
 */
export function buildLrgxBuildingGroup(
  settings: LrgxSettings,
  options?: BuildLrgxBuildingOptions
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'LRGX_Building';

  const validation = lrgxValidate(settings);
  root.userData.validation = validation;
  if (!validation.valid || settings.outline.length < 3) {
    return root;
  }

  const mats = createLrgxMaterials();
  const mode = options?.wallDisplayMode ?? 'solid';
  if (mode === 'transparent') {
    mats.wall.transparent = true;
    mats.wall.opacity = 0.25;
    mats.wall.depthWrite = false;
    mats.ceiling.visible = false;
    mats.roof.visible = false;
  } else if (mode === 'hidden') {
    mats.wall.visible = false;
    mats.ceiling.visible = false;
    mats.roof.visible = false;
  }
  const pts = settings.outline;
  const n = pts.length;
  const baseZ = pts[0].z ?? 0;
  const { inner, outer, areaSign } = lrgxOffset(pts, settings.wallThickness);
  const storyGap = settings.wallHeight + settings.floorThickness;
  const stairData0 = settings.stairs ? lrgxStairData(settings, 0) : null;

  // 1. Muret, soletat, tavanet, plintat dhe hapjet për çdo kat
  for (let level = 0; level < settings.stories; level++) {
    const z0 = baseZ + level * storyGap;

    // Dyshemeja e katit
    if (settings.floors) {
      const holes = level > 0 && stairData0 ? [stairData0.hole] : [];
      root.add(buildSlabMesh(outer, holes, z0 - settings.floorThickness, settings.floorThickness, mats.floor, `LRGX_Floor_L${level}`));
    }

    // Tavani i varur
    if (settings.addCeilings) {
      const holes = level < settings.stories - 1 && stairData0 ? [stairData0.hole] : [];
      root.add(
        buildSlabMesh(
          inner,
          holes,
          z0 + settings.wallHeight - settings.ceilingThickness,
          settings.ceilingThickness,
          mats.ceiling,
          `LRGX_Ceiling_L${level}`
        )
      );
    }

    // Muret dhe hapjet
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const wallOps = settings.openings.filter(
        (o) => o.wallIndex === i && ((o.level ?? 0) === 0 || o.level === level + 1)
      );

      const wallGeom = buildWallGeometry(
        i,
        pts[i],
        pts[j],
        inner[i],
        inner[j],
        outer[i],
        outer[j],
        z0,
        settings.wallHeight,
        areaSign,
        wallOps
      );
      const wallMesh = new THREE.Mesh(wallGeom, mats.wall);
      wallMesh.name = `LRGX_Wall_L${level}_W${i}`;
      wallMesh.castShadow = true;
      wallMesh.receiveShadow = true;
      root.add(wallMesh);

      if (settings.visuals) {
        for (const op of wallOps) {
          addOpeningVisuals(root, op, pts[i], pts[j], z0, settings.wallThickness, areaSign, mats);
        }
      }

      // Plinta (skirting) & korniza (crown) përgjatë murit të brendshëm
      const inLen = Math.hypot(inner[j].x - inner[i].x, inner[j].y - inner[i].y);
      if (inLen > 1) {
        const angle = Math.atan2(inner[j].y - inner[i].y, inner[j].x - inner[i].x);
        const mx = (inner[i].x + inner[j].x) * 0.5;
        const my = (inner[i].y + inner[j].y) * 0.5;
        const inNx = (-(inner[j].y - inner[i].y) / inLen) * areaSign;
        const inNy = ((inner[j].x - inner[i].x) / inLen) * areaSign;
        const offsetTrim = settings.trimDepth * 0.5;

        if (settings.skirting) {
          addOrientedBox(
            root,
            `LRGX_Skirting_L${level}_W${i}`,
            inLen,
            settings.trimDepth,
            settings.skirtingHeight,
            [mx + inNx * offsetTrim, my + inNy * offsetTrim, z0 + settings.skirtingHeight * 0.5],
            angle,
            mats.trim
          );
        }
        if (settings.crown) {
          addOrientedBox(
            root,
            `LRGX_Crown_L${level}_W${i}`,
            inLen,
            settings.trimDepth,
            settings.crownHeight,
            [mx + inNx * offsetTrim, my + inNy * offsetTrim, z0 + settings.wallHeight - settings.crownHeight * 0.5],
            angle,
            mats.trim
          );
        }
      }
    }

    // Muret ndarëse të brendshme (interiorWalls) për këtë kat
    for (const iw of settings.interiorWalls ?? []) {
      if (iw.level !== 0 && iw.level !== level + 1) continue;
      const dx = iw.end.x - iw.start.x;
      const dy = iw.end.y - iw.start.y;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const h = iw.height ?? settings.wallHeight;
      const angle = Math.atan2(dy, dx);
      addOrientedBox(
        root,
        `LRGX_InteriorWall_L${level}_${iw.id}`,
        len,
        iw.thickness,
        h,
        [(iw.start.x + iw.end.x) * 0.5, (iw.start.y + iw.end.y) * 0.5, z0 + h * 0.5],
        angle,
        mats.wall
      );
    }
  }

  // Soleta e tavanit të katit të fundit (`LRGX_TopSlab`) për roof === 1 ose roof === 2 (ose kur mungon mbulimi i sipërm)
  const topSlabData = lrgxTopSlabData(settings);
  if (topSlabData) {
    root.add(
      buildSlabMesh(
        topSlabData.contour,
        [],
        topSlabData.zBottomCm,
        topSlabData.thicknessCm,
        mats.floor,
        topSlabData.name
      )
    );
  } else if (settings.floors && settings.roof === 2 && !settings.addCeilings) {
    const zTop = baseZ + (settings.stories - 1) * storyGap + settings.wallHeight;
    root.add(
      buildSlabMesh(
        outer,
        [],
        zTop - settings.floorThickness,
        settings.floorThickness,
        mats.floor,
        'LRGX_TopSlab'
      )
    );
  }

  // 2. Shkallët (`InstancedMesh` për hapat & ballinat + sheshpushimet L/U + stringers & rails)
  if (settings.stairs && settings.stories >= 2 && stairData0) {
    const totalFlights = settings.stories - 1;
    const totalSteps = totalFlights * stairData0.steps.length;
    const stepGeom = new THREE.BoxGeometry(
      settings.stairWidth,
      Math.min(4, stairData0.riserHeight * 0.3),
      stairData0.treadDepth
    );
    const riserGeom = new THREE.BoxGeometry(settings.stairWidth, stairData0.riserHeight, 2);
    const stepInst = new THREE.InstancedMesh(stepGeom, mats.stair, totalSteps);
    const riserInst = new THREE.InstancedMesh(riserGeom, mats.riser, totalSteps);
    stepInst.name = 'LRGX_StairSteps';
    riserInst.name = 'LRGX_StairRisers';
    stepInst.castShadow = true;
    stepInst.receiveShadow = true;
    riserInst.castShadow = true;
    riserInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    let idx = 0;

    for (let level = 0; level < totalFlights; level++) {
      const data = lrgxStairData(settings, level);
      if (!data) continue;

      for (const st of data.steps) {
        const stepDir = st.dir ?? data.inward;
        const flightAngle = Math.atan2(stepDir.y, stepDir.x);
        dummy.position.set(...toThree(st.center.x, st.center.y, st.center.z + st.height * 0.5 - 2));
        dummy.rotation.set(0, flightAngle + Math.PI * 0.5, 0);
        dummy.updateMatrix();
        stepInst.setMatrixAt(idx, dummy.matrix);

        const rx = st.center.x - stepDir.x * (data.treadDepth * 0.5 - 1);
        const ry = st.center.y - stepDir.y * (data.treadDepth * 0.5 - 1);
        dummy.position.set(...toThree(rx, ry, st.center.z));
        dummy.updateMatrix();
        riserInst.setMatrixAt(idx, dummy.matrix);
        idx++;
      }

      if (data.landingBox) {
        const lb = data.landingBox;
        addOrientedBox(
          root,
          `LRGX_StairLanding_L${level}`,
          lb.depth,
          lb.width,
          lb.thickness,
          [lb.center.x, lb.center.y, lb.center.z],
          lb.angleRad,
          mats.stair
        );
      }

      // Parmakët (Rails + Posts) për çdo krah (Straight, L-Shape, U-Shape)
      if (settings.rails) {
        for (let fIdx = 0; fIdx < data.flights.length; fIdx++) {
          const fl = data.flights[fIdx];
          if (fl.runLength <= 0 || fl.steps.length === 0) continue;
          const flightAngle = Math.atan2(fl.dir.y, fl.dir.x);
          const dz = fl.zEnd - fl.zStart;
          const slopeLen = Math.hypot(fl.runLength, dz);
          const slopeAngle = Math.atan2(dz, fl.runLength);

          for (const sign of [-1, 1]) {
            const offX = fl.lateral.x * sign * (settings.stairWidth * 0.5 - 3);
            const offY = fl.lateral.y * sign * (settings.stairWidth * 0.5 - 3);
            const aX = fl.start.x + offX + fl.dir.x * (data.treadDepth * 0.5);
            const aY = fl.start.y + offY + fl.dir.y * (data.treadDepth * 0.5);
            const aZ = fl.zStart + data.riserHeight + settings.railHeight;
            const bX = fl.start.x + offX + fl.dir.x * (fl.runLength - data.treadDepth * 0.5);
            const bY = fl.start.y + offY + fl.dir.y * (fl.runLength - data.treadDepth * 0.5);
            const bZ = fl.zEnd + settings.railHeight;

            const railGeom = new THREE.BoxGeometry(slopeLen, 4, 4);
            const railMesh = new THREE.Mesh(railGeom, mats.rail);
            railMesh.name = `LRGX_Rail_L${level}_F${fIdx}_${sign}`;
            railMesh.position.set(...toThree((aX + bX) * 0.5, (aY + bY) * 0.5, (aZ + bZ) * 0.5));
            railMesh.rotation.order = 'YXZ';
            railMesh.rotation.y = flightAngle;
            railMesh.rotation.z = slopeAngle;
            railMesh.castShadow = true;
            root.add(railMesh);

            for (const t of [0, 0.5, 1]) {
              const qx = aX + (bX - aX) * t;
              const qy = aY + (bY - aY) * t;
              const qz = aZ + (bZ - aZ) * t;
              addOrientedBox(
                root,
                `LRGX_Post_L${level}_F${fIdx}_${sign}_${t}`,
                4,
                4,
                settings.railHeight,
                [qx, qy, qz - settings.railHeight * 0.5],
                flightAngle,
                mats.rail
              );
            }
          }
        }
      }
    }

    stepInst.instanceMatrix.needsUpdate = true;
    riserInst.instanceMatrix.needsUpdate = true;
    root.add(stepInst);
    root.add(riserInst);
  }

  // 3. Çatia & Oxhaku
  if (settings.roof > 1) {
    const basis = lrgxRoofBasis(pts, settings, outer);
    const zRoofBase = baseZ + (settings.stories - 1) * storyGap + settings.wallHeight;

    const uvToWorld = (u: number, v: number): [number, number, number] => {
      const wx = basis.origin.x + basis.axisU.x * u + basis.axisV.x * v;
      const wy = basis.origin.y + basis.axisU.y * u + basis.axisV.y * v;
      const wz = lrgxRoofZ(wx, wy, basis, settings);
      return [wx, wy, wz];
    };

    if (settings.roof === 2) {
      const roofPath = lrgxOffsetSingle(pts, -settings.wallThickness * 0.5 - settings.overhang);
      root.add(buildSlabMesh(roofPath, [], zRoofBase, settings.roofThickness, mats.roof, 'LRGX_Roof_Flat'));
    } else if (settings.roof === 3) {
      root.add(
        addRoofPanelGeometry(
          uvToWorld(basis.minU, basis.minV),
          uvToWorld(basis.maxU, basis.minV),
          uvToWorld(basis.maxU, basis.maxV),
          uvToWorld(basis.minU, basis.maxV),
          settings.roofThickness,
          mats.roof,
          'LRGX_Roof_Shed'
        )
      );
    } else if (settings.roof === 5) {
      // Hip (4 ujëra)
      const midV = (basis.minV + basis.maxV) * 0.5;
      const halfSpanV = (basis.maxV - basis.minV) * 0.5;
      const halfSpanU = (basis.maxU - basis.minU) * 0.5;
      const inset = Math.min(halfSpanV, halfSpanU * 0.9);
      const ridgeU0 = basis.minU + inset;
      const ridgeU1 = basis.maxU - inset;
      const apexZ = zRoofBase + halfSpanV * Math.tan((settings.pitch * Math.PI) / 180);

      const ptAt = (u: number, v: number, z: number): [number, number, number] => [
        basis.origin.x + basis.axisU.x * u + basis.axisV.x * v,
        basis.origin.y + basis.axisU.y * u + basis.axisV.y * v,
        z,
      ];

      // 2 panelet anësore (trapeze)
      root.add(
        addRoofPanelGeometry(
          ptAt(basis.minU, basis.minV, zRoofBase),
          ptAt(basis.maxU, basis.minV, zRoofBase),
          ptAt(ridgeU1, midV, apexZ),
          ptAt(ridgeU0, midV, apexZ),
          settings.roofThickness,
          mats.roof,
          'LRGX_Roof_Hip_1'
        )
      );
      root.add(
        addRoofPanelGeometry(
          ptAt(ridgeU0, midV, apexZ),
          ptAt(ridgeU1, midV, apexZ),
          ptAt(basis.maxU, basis.maxV, zRoofBase),
          ptAt(basis.minU, basis.maxV, zRoofBase),
          settings.roofThickness,
          mats.roof,
          'LRGX_Roof_Hip_2'
        )
      );
      // 2 panelet e skajeve (trekëndësha si kuadrate të degjeneruara në kreshtë)
      root.add(
        addRoofPanelGeometry(
          ptAt(basis.minU, basis.maxV, zRoofBase),
          ptAt(basis.minU, basis.minV, zRoofBase),
          ptAt(ridgeU0, midV, apexZ),
          ptAt(ridgeU0, midV, apexZ),
          settings.roofThickness,
          mats.roof,
          'LRGX_Roof_Hip_3'
        )
      );
      root.add(
        addRoofPanelGeometry(
          ptAt(basis.maxU, basis.minV, zRoofBase),
          ptAt(basis.maxU, basis.maxV, zRoofBase),
          ptAt(ridgeU1, midV, apexZ),
          ptAt(ridgeU1, midV, apexZ),
          settings.roofThickness,
          mats.roof,
          'LRGX_Roof_Hip_4'
        )
      );
    } else {
      // Gable (4)
      const midV = (basis.minV + basis.maxV) * 0.5;
      root.add(
        addRoofPanelGeometry(
          uvToWorld(basis.minU, basis.minV),
          uvToWorld(basis.maxU, basis.minV),
          uvToWorld(basis.maxU, midV),
          uvToWorld(basis.minU, midV),
          settings.roofThickness,
          mats.roof,
          'LRGX_Roof_Panel_1'
        )
      );
      root.add(
        addRoofPanelGeometry(
          uvToWorld(basis.minU, midV),
          uvToWorld(basis.maxU, midV),
          uvToWorld(basis.maxU, basis.maxV),
          uvToWorld(basis.minU, basis.maxV),
          settings.roofThickness,
          mats.roof,
          'LRGX_Roof_Panel_2'
        )
      );

      // Trekëndëshat e fasadës (gable ends) për Gable
      if (settings.roof === 4) {
        const gables = lrgxGableEndWalls(settings);
        const gablePos: number[] = [];
        for (const g of gables) {
          const w1 = toThree(g.vertices[0].x, g.vertices[0].y, g.vertices[0].z);
          const w2 = toThree(g.vertices[1].x, g.vertices[1].y, g.vertices[1].z);
          const wTop = toThree(g.vertices[2].x, g.vertices[2].y, g.vertices[2].z);
          gablePos.push(...w1, ...w2, ...wTop, ...w2, ...w1, ...wTop);
        }
        const gableGeom = new THREE.BufferGeometry();
        gableGeom.setAttribute('position', new THREE.Float32BufferAttribute(gablePos, 3));
        gableGeom.computeVertexNormals();
        const gableMesh = new THREE.Mesh(gableGeom, mats.wall);
        gableMesh.name = 'LRGX_GableEnds';
        gableMesh.castShadow = true;
        gableMesh.receiveShadow = true;
        root.add(gableMesh);
      }
    }

    if (settings.addChimney) {
      const u = basis.minU + (basis.maxU - basis.minU) * (settings.chimneyX / 100);
      const v = basis.minV + (basis.maxV - basis.minV) * (settings.chimneyY / 100);
      const cx = basis.origin.x + basis.axisU.x * u + basis.axisV.x * v;
      const cy = basis.origin.y + basis.axisU.y * u + basis.axisV.y * v;
      const half = settings.chimneySize * 0.5;
      const cornerZs = [
        lrgxRoofZ(cx - half, cy - half, basis, settings),
        lrgxRoofZ(cx + half, cy - half, basis, settings),
        lrgxRoofZ(cx + half, cy + half, basis, settings),
        lrgxRoofZ(cx - half, cy + half, basis, settings),
      ];
      const bottomZ = Math.min(...cornerZs);
      const topZ = Math.max(...cornerZs) + settings.roofThickness + settings.chimneyHeight;
      const angle = Math.atan2(basis.axisU.y, basis.axisU.x);
      addOrientedBox(
        root,
        'LRGX_Chimney',
        settings.chimneySize,
        settings.chimneySize,
        topZ - bottomZ,
        [cx, cy, (bottomZ + topZ) * 0.5],
        angle,
        mats.chimney
      );
    }
  }

  return root;
}

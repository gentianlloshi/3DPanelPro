/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-1 — Detyra 1.2: Motori Matematikor LRGX (të gjitha njësitë në cm).
 * Portim i saktë i `Room_Generator_Next_0_6.ms`: LRGX_Area, LRGX_ValidatePolygon,
 * LRGX_Offset, LRGX_Inside, LRGX_InsideContour, LRGX5_Wall (xs/zs grid),
 * LRGX_StairData, LRGX_RoofBasis dhe LRGX_RoofZ.
 */

import type { LrgxOpening, LrgxPoint2D, LrgxSettings } from '../../types/lrgx';

/** Toleranca standarde e LRGX (`0.1 mm` = `0.01 cm`). */
export const LRGX_TOL_CM = 0.01;
const MAX_SEGMENTS = 256;
const COLLINEAR_EPS = 1e-6;

export interface LrgxBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  baseZ: number;
}

export interface LrgxOffsetResult {
  inner: LrgxPoint2D[];
  outer: LrgxPoint2D[];
  areaSign: 1 | -1;
}

export interface LrgxPolygonValidation {
  ok: boolean;
  area: number;
  error?: string;
}

export interface LrgxWallCell {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  solid: boolean;
}

export interface LrgxWallGrid {
  wallIndex: number;
  segmentLength: number;
  angleRad: number;
  xs: number[];
  zs: number[];
  cells: LrgxWallCell[];
}

export interface LrgxStairStep {
  index: number;
  center: { x: number; y: number; z: number };
  width: number;
  depth: number;
  height: number;
  angleRad: number;
  /** Drejtimi njësi 2D i krahut ku ndodhet ky hap (cm). */
  dir?: { x: number; y: number };
}

export interface LrgxStairFlight {
  start: LrgxPoint2D;
  dir: { x: number; y: number };
  lateral: { x: number; y: number };
  runLength: number;
  zStart: number;
  zEnd: number;
  steps: LrgxStairStep[];
}

export interface LrgxStairLandingBox {
  center: { x: number; y: number; z: number };
  width: number;
  depth: number;
  thickness: number;
  angleRad: number;
}

export interface LrgxStairData {
  wallIndex: number;
  stairKind: 1 | 2 | 3;
  turnSide: 1 | 2;
  start: LrgxPoint2D;
  tangent: { x: number; y: number };
  inward: { x: number; y: number };
  steps: LrgxStairStep[];
  flights: LrgxStairFlight[];
  landingBox?: LrgxStairLandingBox;
  /** Poligoni 2D i vrimës në soletë (4 kulme në cm) për `THREE.Shape.holes`. */
  hole: LrgxPoint2D[];
  /** Poligoni 2D i sheshpushimit të sipërm. */
  landing: LrgxPoint2D[];
  treadDepth: number;
  riserHeight: number;
}

export interface LrgxRoofBasis {
  origin: LrgxPoint2D;
  axisU: { x: number; y: number };
  axisV: { x: number; y: number };
  minU: number;
  maxU: number;
  minV: number;
  maxV: number;
}

function cross2D(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

function dist2D(a: LrgxPoint2D, b: LrgxPoint2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Sipërfaqja me shenjë e poligonit (pozitive = CCW, negative = CW). */
export function lrgxArea(pts: LrgxPoint2D[]): number {
  if (pts.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += cross2D(a.x, a.y, b.x, b.y);
  }
  return area * 0.5;
}

export function lrgxGetBounds(pts: LrgxPoint2D[]): LrgxBounds | null {
  if (pts.length < 3) return null;
  let minX = pts[0].x;
  let maxX = pts[0].x;
  let minY = pts[0].y;
  let maxY = pts[0].y;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY, baseZ: pts[0].z ?? 0 };
}

export function lrgxOnSegment(a: LrgxPoint2D, b: LrgxPoint2D, p: LrgxPoint2D, eps = LRGX_TOL_CM): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (Math.abs(cross2D(dx, dy, p.x - a.x, p.y - a.y)) > eps * len) return false;
  const dotA = (p.x - a.x) * dx + (p.y - a.y) * dy;
  const dotB = (p.x - b.x) * dx + (p.y - b.y) * dy;
  return dotA >= -eps * len && dotB <= eps * len;
}

export function lrgxIntersects(
  a: LrgxPoint2D,
  b: LrgxPoint2D,
  c: LrgxPoint2D,
  d: LrgxPoint2D,
  eps = LRGX_TOL_CM
): boolean {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const cdx = d.x - c.x;
  const cdy = d.y - c.y;
  const lenAB = Math.hypot(abx, aby);
  const lenCD = Math.hypot(cdx, cdy);
  const den = cross2D(abx, aby, cdx, cdy);

  if (Math.abs(den) <= eps * Math.max(lenAB, lenCD)) {
    return (
      lrgxOnSegment(a, b, c, eps) ||
      lrgxOnSegment(a, b, d, eps) ||
      lrgxOnSegment(c, d, a, eps) ||
      lrgxOnSegment(c, d, b, eps)
    );
  }

  const cax = c.x - a.x;
  const cay = c.y - a.y;
  const t = cross2D(cax, cay, cdx, cdy) / den;
  const u = cross2D(cax, cay, abx, aby) / den;
  const ta = eps / (lenAB || 1);
  const tb = eps / (lenCD || 1);
  return t >= -ta && t <= 1 + ta && u >= -tb && u <= 1 + tb;
}

/** Validon poligonin e konturit (`LRGX_ValidatePolygon` në 0.6). */
export function lrgxValidatePolygon(pts: LrgxPoint2D[]): LrgxPolygonValidation {
  if (pts.length < 3) {
    return { ok: false, area: 0, error: 'Konturi duhet të ketë të paktën 3 pika.' };
  }
  if (pts.length > MAX_SEGMENTS) {
    return { ok: false, area: 0, error: `Konturi mbështet maksimumi ${MAX_SEGMENTS} segmente.` };
  }

  const n = pts.length;
  const baseZ = pts[0].z ?? 0;

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[j];

    if (dist2D(curr, next) <= LRGX_TOL_CM) {
      return { ok: false, area: 0, error: `Pika të dyfishuara ose mur me gjatësi zero në brinjën ${i + 1}.` };
    }
    if (Math.abs((curr.z ?? 0) - baseZ) > LRGX_TOL_CM) {
      return { ok: false, area: 0, error: 'Konturi duhet të jetë horizontal në rrafshin XY.' };
    }

    const len1 = dist2D(prev, curr);
    const len2 = dist2D(curr, next);
    const vax = (curr.x - prev.x) / len1;
    const vay = (curr.y - prev.y) / len1;
    const vbx = (next.x - curr.x) / len2;
    const vby = (next.y - curr.y) / len2;

    if (Math.abs(cross2D(vax, vay, vbx, vby)) < COLLINEAR_EPS) {
      return { ok: false, area: 0, error: `Hiqni kulmet kolineare ose kthyese në kulmin ${i + 1}.` };
    }

    for (let k = i + 1; k < n; k++) {
      const l = (k + 1) % n;
      if (k !== j && l !== i) {
        if (lrgxIntersects(curr, next, pts[k], pts[l], LRGX_TOL_CM)) {
          return { ok: false, area: 0, error: `Konturi vetë-pritet ose prek veten midis brinjës ${i + 1} dhe ${k + 1}.` };
        }
      }
    }
  }

  const area = lrgxArea(pts);
  if (Math.abs(area) < LRGX_TOL_CM * LRGX_TOL_CM) {
    return { ok: false, area, error: 'Sipërfaqja e poligonit është zero ose e papërdorshme.' };
  }

  return { ok: true, area };
}

/**
 * Llogarit një poligon të zhvendosur me `offset` cm (pozitiv = brenda, negativ = jashtë)
 * duke zbatuar kontrollet e sakta të `LRGX_Offset` në 0.6.
 */
export function lrgxOffsetSingle(pts: LrgxPoint2D[], offset: number): LrgxPoint2D[] {
  const n = pts.length;
  const origArea = lrgxArea(pts);
  const side = origArea > 0 ? 1 : -1;
  const result: LrgxPoint2D[] = [];

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const p = pts[i];
    const next = pts[(i + 1) % n];

    const l1 = dist2D(prev, p) || 1;
    const ax = (p.x - prev.x) / l1;
    const ay = (p.y - prev.y) / l1;

    const l2 = dist2D(p, next) || 1;
    const bx = (next.x - p.x) / l2;
    const by = (next.y - p.y) / l2;

    const nax = -ay * side;
    const nay = ax * side;
    const nbx = -by * side;
    const nby = bx * side;

    const ux = p.x + nax * offset;
    const uy = p.y + nay * offset;
    const vx = p.x + nbx * offset;
    const vy = p.y + nby * offset;

    const den = cross2D(ax, ay, bx, by);
    if (Math.abs(den) < COLLINEAR_EPS) {
      throw new Error(`Kënd i degjeneruar në kulmin ${i + 1}.`);
    }

    const t = cross2D(vx - ux, vy - uy, bx, by) / den;
    const hit: LrgxPoint2D = {
      x: ux + ax * t,
      y: uy + ay * t,
      z: p.z ?? 0,
    };

    if (dist2D(hit, p) > Math.abs(offset) * 10 + LRGX_TOL_CM) {
      throw new Error(`Këndi i mprehtë në kulmin ${i + 1} tejkalon kufirin miter.`);
    }
    result.push(hit);
  }

  const check = lrgxValidatePolygon(result);
  if (!check.ok) {
    throw new Error(check.error ?? 'Poligoni i zhvendosur nuk është i vlefshëm.');
  }
  if (origArea * check.area <= 0) {
    throw new Error('Trashësia e murit e shemb konturin.');
  }

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const len = dist2D(pts[i], pts[j]) || 1;
    const ux = (pts[j].x - pts[i].x) / len;
    const uy = (pts[j].y - pts[i].y) / len;
    const dot = (result[j].x - result[i].x) * ux + (result[j].y - result[i].y) * uy;
    if (dot <= LRGX_TOL_CM) {
      throw new Error(`Trashësia e murit është shumë e madhe për brinjën e shkurtër ${i + 1}.`);
    }
  }

  return result;
}

/**
 * Llogarit konturin e brendshëm (`+wallThickness/2`) dhe të jashtëm (`-wallThickness/2`)
 * nga vija qendrore (`outline`) duke përdorur prerjen e saktë miter.
 */
export function lrgxOffset(pts: LrgxPoint2D[], wallThickness: number): LrgxOffsetResult {
  const area = lrgxArea(pts);
  const areaSign: 1 | -1 = area >= 0 ? 1 : -1;
  const half = wallThickness * 0.5;
  return {
    inner: lrgxOffsetSingle(pts, half),
    outer: lrgxOffsetSingle(pts, -half),
    areaSign,
  };
}

/** Testi ray-casting nëse pika 2D është brenda poligonit (`LRGX_Inside`). */
export function lrgxInside(pt: LrgxPoint2D, poly: LrgxPoint2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Kontrollon nëse poligoni `small` është tërësisht brenda `large` pa asnjë prerje brinjësh
 * (`LRGX_InsideContour` në 0.6).
 */
export function lrgxInsideContour(large: LrgxPoint2D[], small: LrgxPoint2D[]): boolean {
  if (large.length < 3 || small.length === 0) return false;
  if (!small.every((p) => lrgxInside(p, large))) return false;
  for (let i = 0; i < small.length; i++) {
    const s1 = small[i];
    const s2 = small[(i + 1) % small.length];
    for (let j = 0; j < large.length; j++) {
      const l1 = large[j];
      const l2 = large[(j + 1) % large.length];
      if (lrgxIntersects(s1, s2, l1, l2, LRGX_TOL_CM)) {
        return false;
      }
    }
  }
  return true;
}

function uniqueSorted(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of sorted) {
    if (out.length === 0 || Math.abs(v - out[out.length - 1]) > 1e-4) {
      out.push(v);
    }
  }
  return out;
}

/**
 * Ndan murin në qeliza rrjete `(xs, zs)` rreth hapjeve (pa CSG/Boolean, `LRGX5_Wall`).
 */
export function lrgxWallSubdivide(
  wallIndex: number,
  p1: LrgxPoint2D,
  p2: LrgxPoint2D,
  wallHeight: number,
  openingsOnWall: LrgxOpening[]
): LrgxWallGrid {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const segmentLength = Math.hypot(dx, dy);
  const angleRad = Math.atan2(dy, dx);

  const xsRaw = [0, segmentLength];
  const zsRaw = [0, wallHeight];

  const rects = openingsOnWall.map((op) => {
    const center = (op.centerPercent / 100) * segmentLength;
    const x0 = Math.max(0, center - op.width * 0.5);
    const x1 = Math.min(segmentLength, center + op.width * 0.5);
    const z0 = Math.max(0, op.sillHeight);
    const z1 = Math.min(wallHeight, op.sillHeight + op.height);
    xsRaw.push(x0, x1);
    zsRaw.push(z0, z1);
    return { x0, x1, z0, z1 };
  });

  const xs = uniqueSorted(xsRaw);
  const zs = uniqueSorted(zsRaw);
  const cells: LrgxWallCell[] = [];

  for (let ix = 0; ix < xs.length - 1; ix++) {
    const x0 = xs[ix];
    const x1 = xs[ix + 1];
    const mx = (x0 + x1) * 0.5;
    for (let iz = 0; iz < zs.length - 1; iz++) {
      const z0 = zs[iz];
      const z1 = zs[iz + 1];
      const mz = (z0 + z1) * 0.5;
      const inOpening = rects.some((r) => mx > r.x0 && mx < r.x1 && mz > r.z0 && mz < r.z1);
      cells.push({ x0, x1, z0, z1, solid: !inOpening });
    }
  }

  return { wallIndex, segmentLength, angleRad, xs, zs, cells };
}

/** Llogarit gjeometrinë e shkallëve (të drejta, L-Shape, U-Shape) dhe vrimën e soletës (`LRGX_StairData` në 0.6). */
export function lrgxStairData(settings: LrgxSettings, level = 0): LrgxStairData | null {
  if (!settings.stairs || settings.stories < 2 || settings.outline.length < 3) return null;
  const n = settings.outline.length;
  const wallIndex = Math.max(0, Math.min(n - 1, settings.stairWall));
  const p1 = settings.outline[wallIndex];
  const p2 = settings.outline[(wallIndex + 1) % n];

  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const segLen = Math.hypot(dx, dy);
  if (segLen < LRGX_TOL_CM || settings.stairSteps < 1 || settings.stairRun <= 0) return null;

  const angleRad = Math.atan2(dy, dx);
  const tx = dx / segLen;
  const ty = dy / segLen;
  const areaSign = lrgxArea(settings.outline) >= 0 ? 1 : -1;
  const inX = -ty * areaSign;
  const inY = tx * areaSign;

  const storyGap = settings.wallHeight + settings.floorThickness;
  const baseZ = (p1.z ?? 0) + level * storyGap;
  const stairKind: 1 | 2 | 3 = settings.stairKind === 2 ? 2 : settings.stairKind === 3 ? 3 : 1;
  const turnSide: 1 | 2 = settings.turnSide === 2 ? 2 : 1;
  const turnSign = turnSide === 2 ? -1 : 1;
  const turnDir = { x: tx * turnSign, y: ty * turnSign };

  const treadDepth = settings.stairRun / settings.stairSteps;
  const riserHeight = storyGap / settings.stairSteps;

  const midX = (p1.x + p2.x) * 0.5;
  const midY = (p1.y + p2.y) * 0.5;
  const startDist = settings.wallThickness * 0.5 + settings.stairOffset;
  const start: LrgxPoint2D = {
    x: midX + inX * startDist,
    y: midY + inY * startDist,
    z: baseZ,
  };

  const buildFlightSteps = (
    flightStart: LrgxPoint2D,
    dir: { x: number; y: number },
    count: number,
    zOffset: number,
    startIndex: number
  ): LrgxStairStep[] => {
    const flightAngle = Math.atan2(dir.y, dir.x);
    const out: LrgxStairStep[] = [];
    for (let i = 1; i <= count; i++) {
      const dist = treadDepth * (i - 0.5);
      out.push({
        index: startIndex + i - 1,
        center: {
          x: flightStart.x + dir.x * dist,
          y: flightStart.y + dir.y * dist,
          z: zOffset + riserHeight * i - riserHeight * 0.5,
        },
        width: settings.stairWidth,
        depth: treadDepth,
        height: riserHeight,
        angleRad: flightAngle,
        dir,
      });
    }
    return out;
  };

  const clearance = 5.0;
  const steps: LrgxStairStep[] = [];
  const flights: LrgxStairFlight[] = [];
  let landingBox: LrgxStairLandingBox | undefined;
  let hole: LrgxPoint2D[];
  let landing: LrgxPoint2D[];

  if (stairKind === 1 || settings.stairSteps < 2) {
    const flightSteps = buildFlightSteps(start, { x: inX, y: inY }, settings.stairSteps, baseZ, 1);
    steps.push(...flightSteps);
    flights.push({
      start,
      dir: { x: inX, y: inY },
      lateral: { x: tx, y: ty },
      runLength: settings.stairRun,
      zStart: baseZ,
      zEnd: baseZ + storyGap,
      steps: flightSteps,
    });

    const halfW = settings.stairWidth * 0.5 + clearance;
    hole = [
      { x: start.x - tx * halfW - inX * clearance, y: start.y - ty * halfW - inY * clearance },
      { x: start.x + tx * halfW - inX * clearance, y: start.y + ty * halfW - inY * clearance },
      {
        x: start.x + tx * halfW + inX * (settings.stairRun + clearance),
        y: start.y + ty * halfW + inY * (settings.stairRun + clearance),
      },
      {
        x: start.x - tx * halfW + inX * (settings.stairRun + clearance),
        y: start.y - ty * halfW + inY * (settings.stairRun + clearance),
      },
    ];
    landing = [
      hole[2],
      hole[3],
      { x: hole[3].x + inX * settings.stairWidth, y: hole[3].y + inY * settings.stairWidth },
      { x: hole[2].x + inX * settings.stairWidth, y: hole[2].y + inY * settings.stairWidth },
    ];
  } else if (stairKind === 2) {
    const steps1 = Math.max(1, Math.floor(settings.stairSteps / 2));
    const steps2 = Math.max(1, settings.stairSteps - steps1);
    const run1 = treadDepth * steps1;
    const run2 = treadDepth * steps2;
    const zMid = baseZ + steps1 * riserHeight;
    const landingD = Math.max(settings.stairWidth, settings.landingDepth);
    const slabThick = Math.min(8, Math.max(4, riserHeight * 0.5));

    const f1Steps = buildFlightSteps(start, { x: inX, y: inY }, steps1, baseZ, 1);
    steps.push(...f1Steps);
    flights.push({
      start,
      dir: { x: inX, y: inY },
      lateral: { x: tx, y: ty },
      runLength: run1,
      zStart: baseZ,
      zEnd: zMid,
      steps: f1Steps,
    });

    const landCx = start.x + inX * (run1 + landingD * 0.5);
    const landCy = start.y + inY * (run1 + landingD * 0.5);
    landingBox = {
      center: { x: landCx, y: landCy, z: zMid - slabThick * 0.5 },
      width: settings.stairWidth,
      depth: landingD,
      thickness: slabThick,
      angleRad: Math.atan2(inY, inX),
    };

    const f2Start: LrgxPoint2D = {
      x: start.x + inX * (run1 + landingD - settings.stairWidth * 0.5) + turnDir.x * (settings.stairWidth * 0.5),
      y: start.y + inY * (run1 + landingD - settings.stairWidth * 0.5) + turnDir.y * (settings.stairWidth * 0.5),
      z: zMid,
    };
    const f2Steps = buildFlightSteps(f2Start, turnDir, steps2, zMid, steps1 + 1);
    steps.push(...f2Steps);
    flights.push({
      start: f2Start,
      dir: turnDir,
      lateral: { x: -inX, y: -inY },
      runLength: run2,
      zStart: zMid,
      zEnd: baseZ + storyGap,
      steps: f2Steps,
    });

    // Kufizimi 2D i vrimës së soletës përgjatë (turnDir, inward)
    const minLat = -settings.stairWidth * 0.5 - clearance;
    const maxLat = settings.stairWidth * 0.5 + run2 + clearance;
    const minIn = -clearance;
    const maxIn = run1 + landingD + clearance;
    const pt = (lat: number, inDist: number): LrgxPoint2D => ({
      x: start.x + turnDir.x * lat + inX * inDist,
      y: start.y + turnDir.y * lat + inY * inDist,
    });
    hole = [pt(minLat, minIn), pt(maxLat, minIn), pt(maxLat, maxIn), pt(minLat, maxIn)];
    landing = [pt(minLat, run1), pt(settings.stairWidth * 0.5 + clearance, run1), pt(settings.stairWidth * 0.5 + clearance, run1 + landingD), pt(minLat, run1 + landingD)];
  } else {
    // U-Shape (stairKind === 3): dy krahë paralelë të kthyer 180° me sheshpushim ndërmjetës
    const steps1 = Math.max(1, Math.floor(settings.stairSteps / 2));
    const steps2 = Math.max(1, settings.stairSteps - steps1);
    const run1 = treadDepth * steps1;
    const run2 = treadDepth * steps2;
    const zMid = baseZ + steps1 * riserHeight;
    const gap = Math.max(0, settings.stairGap);
    const landingD = Math.max(settings.stairWidth, settings.landingDepth);
    const landingW = settings.stairWidth * 2 + gap;
    const lateralShift = settings.stairWidth + gap;
    const slabThick = Math.min(8, Math.max(4, riserHeight * 0.5));

    const f1Steps = buildFlightSteps(start, { x: inX, y: inY }, steps1, baseZ, 1);
    steps.push(...f1Steps);
    flights.push({
      start,
      dir: { x: inX, y: inY },
      lateral: { x: tx, y: ty },
      runLength: run1,
      zStart: baseZ,
      zEnd: zMid,
      steps: f1Steps,
    });

    const landCx = start.x + inX * (run1 + landingD * 0.5) + turnDir.x * (lateralShift * 0.5);
    const landCy = start.y + inY * (run1 + landingD * 0.5) + turnDir.y * (lateralShift * 0.5);
    landingBox = {
      center: { x: landCx, y: landCy, z: zMid - slabThick * 0.5 },
      width: landingW,
      depth: landingD,
      thickness: slabThick,
      angleRad: Math.atan2(inY, inX),
    };

    const backDir = { x: -inX, y: -inY };
    const f2Start: LrgxPoint2D = {
      x: start.x + inX * run1 + turnDir.x * lateralShift,
      y: start.y + inY * run1 + turnDir.y * lateralShift,
      z: zMid,
    };
    const f2Steps = buildFlightSteps(f2Start, backDir, steps2, zMid, steps1 + 1);
    steps.push(...f2Steps);
    flights.push({
      start: f2Start,
      dir: backDir,
      lateral: { x: -tx, y: -ty },
      runLength: run2,
      zStart: zMid,
      zEnd: baseZ + storyGap,
      steps: f2Steps,
    });

    const minLat = -settings.stairWidth * 0.5 - clearance;
    const maxLat = lateralShift + settings.stairWidth * 0.5 + clearance;
    const minIn = Math.min(0, run1 - run2) - clearance;
    const maxIn = run1 + landingD + clearance;
    const pt = (lat: number, inDist: number): LrgxPoint2D => ({
      x: start.x + turnDir.x * lat + inX * inDist,
      y: start.y + turnDir.y * lat + inY * inDist,
    });
    hole = [pt(minLat, minIn), pt(maxLat, minIn), pt(maxLat, maxIn), pt(minLat, maxIn)];
    landing = [pt(minLat, run1), pt(maxLat, run1), pt(maxLat, run1 + landingD), pt(minLat, run1 + landingD)];
  }

  return {
    wallIndex,
    stairKind,
    turnSide,
    start,
    tangent: { x: tx, y: ty },
    inward: { x: inX, y: inY },
    steps,
    flights,
    landingBox,
    hole,
    landing,
    treadDepth,
    riserHeight,
  };
}

/** Llogarit sistemin lokal të koordinatave të çatisë (`LRGX_RoofBasis` në 0.6). */
export function lrgxRoofBasis(
  pts: LrgxPoint2D[],
  settings: LrgxSettings,
  outer: LrgxPoint2D[]
): LrgxRoofBasis {
  const p1 = pts[0];
  const p2 = pts[1];
  const len = dist2D(p1, p2) || 1;
  let ux = (p2.x - p1.x) / len;
  let uy = (p2.y - p1.y) / len;
  if (settings.ridge90) {
    const tmp = ux;
    ux = -uy;
    uy = tmp;
  }
  const vx = -uy;
  const vy = ux;
  const origin = { x: p1.x, y: p1.y, z: p1.z ?? 0 };

  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const pt of outer) {
    const dx = pt.x - origin.x;
    const dy = pt.y - origin.y;
    const u = dx * ux + dy * uy;
    const v = dx * vx + dy * vy;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  return {
    origin,
    axisU: { x: ux, y: uy },
    axisV: { x: vx, y: vy },
    minU: minU - settings.overhang,
    maxU: maxU + settings.overhang,
    minV: minV - settings.overhang,
    maxV: maxV + settings.overhang,
  };
}

/** Llogarit lartësinë Z të çatisë në pikën `(x, y)` sipas `LRGX_RoofZ` në 0.6. */
export function lrgxRoofZ(x: number, y: number, basis: LrgxRoofBasis, settings: LrgxSettings): number {
  const storyGap = settings.wallHeight + settings.floorThickness;
  const wallTop = (basis.origin.z ?? 0) + (settings.stories - 1) * storyGap + settings.wallHeight;
  if (settings.roof === 1 || settings.roof === 2) {
    return wallTop;
  }

  const dx = x - basis.origin.x;
  const dy = y - basis.origin.y;
  const v = dx * basis.axisV.x + dy * basis.axisV.y;
  const tanPitch = Math.tan((settings.pitch * Math.PI) / 180);

  if (settings.roof === 3) {
    return wallTop + (v - basis.minV) * tanPitch;
  }
  if (settings.roof === 4) {
    return wallTop + Math.min(v - basis.minV, basis.maxV - v) * tanPitch;
  }
  return wallTop;
}

export interface LrgxPoint3D {
  x: number;
  y: number;
  z: number;
}

export interface LrgxGableEndWallSpec {
  id: string;
  name: 'LRGX_GableEnds_1' | 'LRGX_GableEnds_2';
  side: 'minU' | 'maxU';
  vertices: [LrgxPoint3D, LrgxPoint3D, LrgxPoint3D];
  thicknessCm: number;
  zBaseCm: number;
  apexZCm: number;
}

export interface LrgxTopSlabSpec {
  name: 'LRGX_TopSlab';
  zBottomCm: number;
  thicknessCm: number;
  contour: LrgxPoint3D[];
}

function roundLrgxCm(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/**
 * Llogarit koordinatat e sakta trekëndore (`cm`, Z-up) të timpanëve të çatisë Gable (`roof === 4`)
 * për përdorim të unifikuar në Three.js (`LRGX_GableEnds`) dhe recetën e 3ds Max.
 */
export function lrgxGableEndWalls(settings: LrgxSettings): LrgxGableEndWallSpec[] {
  if (settings.roof !== 4 || settings.outline.length < 3) return [];
  const val = lrgxValidatePolygon(settings.outline);
  if (!val.ok) return [];

  let outer: LrgxPoint2D[];
  try {
    outer = lrgxOffset(settings.outline, settings.wallThickness).outer;
  } catch {
    return [];
  }

  const pts = settings.outline;
  const baseZ = pts[0]?.z ?? 0;
  const storyGap = settings.wallHeight + settings.floorThickness;
  const zRoofBase = baseZ + (settings.stories - 1) * storyGap + settings.wallHeight;
  const basis = lrgxRoofBasis(pts, settings, outer);
  const midV = (basis.minV + basis.maxV) * 0.5;
  const apexZ = lrgxRoofZ(
    basis.origin.x + basis.axisU.x * basis.minU + basis.axisV.x * midV,
    basis.origin.y + basis.axisU.y * basis.minU + basis.axisV.y * midV,
    basis,
    settings
  );

  const uInMin = basis.minU + settings.overhang;
  const uInMax = basis.maxU - settings.overhang;
  const vInMin = basis.minV + settings.overhang;
  const vInMax = basis.maxV - settings.overhang;

  const toWorld = (u: number, v: number, z: number): LrgxPoint3D => ({
    x: roundLrgxCm(basis.origin.x + basis.axisU.x * u + basis.axisV.x * v),
    y: roundLrgxCm(basis.origin.y + basis.axisU.y * u + basis.axisV.y * v),
    z: roundLrgxCm(z),
  });

  const sides: Array<{ side: 'minU' | 'maxU'; uEdge: number; name: 'LRGX_GableEnds_1' | 'LRGX_GableEnds_2' }> = [
    { side: 'minU', uEdge: uInMin, name: 'LRGX_GableEnds_1' },
    { side: 'maxU', uEdge: uInMax, name: 'LRGX_GableEnds_2' },
  ];

  return sides.map(({ side, uEdge, name }) => ({
    id: `gable_${side}`,
    name,
    side,
    vertices: [
      toWorld(uEdge, vInMin, zRoofBase),
      toWorld(uEdge, vInMax, zRoofBase),
      toWorld(uEdge, midV, apexZ),
    ],
    thicknessCm: settings.wallThickness,
    zBaseCm: roundLrgxCm(zRoofBase),
    apexZCm: roundLrgxCm(apexZ),
  }));
}

/**
 * Llogarit pllakën e sipërme (`LRGX_TopSlab`) kur çatia mungon (`roof === 1`)
 * ose kur mbulimi i sipërm/tavani mungon mbi katin e fundit.
 */
export function lrgxTopSlabData(settings: LrgxSettings): LrgxTopSlabSpec | null {
  if (!settings.floors || settings.outline.length < 3) return null;
  const roofCoversTop = settings.roof === 2 && settings.roofThickness > 0;
  const needsTopSlab =
    settings.roof === 1 || (!roofCoversTop && !settings.addCeilings);
  if (!needsTopSlab) return null;

  const val = lrgxValidatePolygon(settings.outline);
  if (!val.ok) return null;

  let outer: LrgxPoint2D[];
  try {
    outer = lrgxOffset(settings.outline, settings.wallThickness).outer;
  } catch {
    return null;
  }

  const baseZ = settings.outline[0]?.z ?? 0;
  const storyGap = settings.wallHeight + settings.floorThickness;
  const zTop = baseZ + (settings.stories - 1) * storyGap + settings.wallHeight;
  const zBottomCm = settings.roof === 1 ? zTop : zTop - settings.floorThickness;

  return {
    name: 'LRGX_TopSlab',
    zBottomCm: roundLrgxCm(zBottomCm),
    thicknessCm: settings.floorThickness,
    contour: outer.map((p) => ({
      x: roundLrgxCm(p.x),
      y: roundLrgxCm(p.y),
      z: roundLrgxCm(zBottomCm),
    })),
  };
}


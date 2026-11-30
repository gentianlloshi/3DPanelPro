/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-3 — Detyra 3.2: Wall Snapping për vendosjen e mobiljeve 3DPanel
 * përgjatë mureve të brendshme (`inner`) të ndërtesës LRGX, pa bllokuar dyert/dritaret.
 */

import type { LrgxOpening, LrgxPoint2D, LrgxSettings } from '../types/lrgx';
import { lrgxArea, lrgxOffset, lrgxValidatePolygon } from '../engine/lrgx/lrgxMath';

export interface LrgxIntervalCm {
  startCm: number;
  endCm: number;
  lengthCm: number;
}

export interface LrgxSnapWallZone {
  wallIndex: number;
  level: number;
  start: LrgxPoint2D;
  end: LrgxPoint2D;
  lengthCm: number;
  angleDeg: number;
  tangent: { x: number; y: number };
  inwardNormal: { x: number; y: number };
  /** Segmentet e lira përgjatë murit (pa dyer dhe pa dritare të ulëta). */
  usableIntervals: LrgxIntervalCm[];
}

export interface LrgxSnapResult {
  snapped: boolean;
  wallIndex: number | null;
  x: number;
  y: number;
  rotationDeg: number;
  distanceCm: number;
  blockedByOpening: boolean;
}

const DEFAULT_MAX_SNAP_DIST_CM = 60;
const OPENING_MARGIN_CM = 5;

function subtractIntervals(totalLength: number, blocked: Array<{ start: number; end: number }>): LrgxIntervalCm[] {
  if (totalLength <= 0) return [];
  const sorted = [...blocked]
    .map((b) => ({ start: Math.max(0, b.start), end: Math.min(totalLength, b.end) }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start);

  const usable: LrgxIntervalCm[] = [];
  let cursor = 0;
  for (const b of sorted) {
    if (b.start > cursor + 1) {
      usable.push({ startCm: cursor, endCm: b.start, lengthCm: b.start - cursor });
    }
    if (b.end > cursor) cursor = b.end;
  }
  if (totalLength > cursor + 1) {
    usable.push({ startCm: cursor, endCm: totalLength, lengthCm: totalLength - cursor });
  }
  return usable;
}

/**
 * Ekspozon muret e brendshme (`inner`) për një kat të caktuar si zona magnetike (Wall Snapping).
 */
export function extractLrgxWallSnapZones(settings: LrgxSettings, level = 0): LrgxSnapWallZone[] {
  const polyCheck = lrgxValidatePolygon(settings.outline);
  if (!polyCheck.ok) return [];

  const { inner } = lrgxOffset(settings.outline, settings.wallThickness);
  const areaSign = lrgxArea(settings.outline) >= 0 ? 1 : -1;
  const n = inner.length;
  const zones: LrgxSnapWallZone[] = [];

  for (let i = 0; i < n; i++) {
    const start = inner[i];
    const end = inner[(i + 1) % n];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthCm = Math.hypot(dx, dy);
    if (lengthCm < 1) continue;

    const tx = dx / lengthCm;
    const ty = dy / lengthCm;
    const inwardNormal = { x: -ty * areaSign, y: tx * areaSign };
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

    const wallOpenings: LrgxOpening[] = settings.openings.filter(
      (op) => op.wallIndex === i && ((op.level ?? 0) === 0 || op.level === level + 1)
    );

    const blocked = wallOpenings
      .filter((op) => op.type !== 'Window' || op.sillHeight < 100)
      .map((op) => {
        const center = (op.centerPercent / 100) * lengthCm;
        return {
          start: center - op.width * 0.5 - OPENING_MARGIN_CM,
          end: center + op.width * 0.5 + OPENING_MARGIN_CM,
        };
      });

    zones.push({
      wallIndex: i,
      level,
      start,
      end,
      lengthCm,
      angleDeg,
      tangent: { x: tx, y: ty },
      inwardNormal,
      usableIntervals: subtractIntervals(lengthCm, blocked),
    });
  }

  return zones;
}

/**
 * Ngjit një mobilje me gjerësi `widthCm` dhe thellësi `depthCm` te muri më i afërt LRGX,
 * duke kontrolluar nëse hyn në një interval të lirë pa bllokuar hapjet.
 */
export function snapFurnitureToLrgxWall(
  positionCm: { x: number; y: number },
  widthCm: number,
  depthCm: number,
  zones: LrgxSnapWallZone[],
  maxDistCm = DEFAULT_MAX_SNAP_DIST_CM
): LrgxSnapResult {
  let bestZone: LrgxSnapWallZone | null = null;
  let bestDist = Infinity;
  let bestProj = 0;

  for (const zone of zones) {
    const vx = positionCm.x - zone.start.x;
    const vy = positionCm.y - zone.start.y;
    const proj = Math.max(widthCm * 0.5, Math.min(zone.lengthCm - widthCm * 0.5, vx * zone.tangent.x + vy * zone.tangent.y));
    const closestX = zone.start.x + zone.tangent.x * proj;
    const closestY = zone.start.y + zone.tangent.y * proj;
    const dist = Math.hypot(positionCm.x - closestX, positionCm.y - closestY);
    if (dist < bestDist) {
      bestDist = dist;
      bestZone = zone;
      bestProj = proj;
    }
  }

  if (!bestZone || bestDist > maxDistCm) {
    return {
      snapped: false,
      wallIndex: null,
      x: positionCm.x,
      y: positionCm.y,
      rotationDeg: 0,
      distanceCm: bestDist,
      blockedByOpening: false,
    };
  }

  const left = bestProj - widthCm * 0.5;
  const right = bestProj + widthCm * 0.5;
  const fitsUsable = bestZone.usableIntervals.some((iv) => left >= iv.startCm && right <= iv.endCm);

  const halfDepth = depthCm * 0.5;
  const snappedX = bestZone.start.x + bestZone.tangent.x * bestProj + bestZone.inwardNormal.x * halfDepth;
  const snappedY = bestZone.start.y + bestZone.tangent.y * bestProj + bestZone.inwardNormal.y * halfDepth;

  return {
    snapped: true,
    wallIndex: bestZone.wallIndex,
    x: snappedX,
    y: snappedY,
    rotationDeg: bestZone.angleDeg,
    distanceCm: bestDist,
    blockedByOpening: !fitsUsable,
  };
}

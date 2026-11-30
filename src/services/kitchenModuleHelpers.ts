/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  KITCHEN_PRODUCTION_STANDARDS,
  type ModularItem,
  type IslandItem,
  type KitchenLayoutShape,
  type HandleType,
} from '../types/kitchen';

export interface ErgonomicsCheckResult {
  hasBoth: boolean;
  minDistanceCm: number | null;
  isTooClose: boolean;
}

export const MIN_SINK_COOKTOP_DISTANCE_CM = 60;

export function checkSinkCooktopErgonomics(params: {
  modulesA?: ModularItem[];
  modulesB?: ModularItem[];
  modulesC?: ModularItem[];
  layoutShape?: KitchenLayoutShape;
  islands?: IslandItem[];
}): ErgonomicsCheckResult {
  const {
    modulesA = [],
    modulesB = [],
    modulesC = [],
    layoutShape = 'Straight',
    islands = [],
  } = params;

  type Rect = { x1: number; y1: number; x2: number; y2: number };
  const sinks: Rect[] = [];
  const cooktops: Rect[] = [];

  const totalA = modulesA.reduce((sum, m) => sum + m.widthCm, 0);
  const wtDepth = KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;

  let cursorX = 0;
  for (const mod of modulesA) {
    const rect: Rect = {
      x1: cursorX,
      y1: 0,
      x2: cursorX + mod.widthCm,
      y2: mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm,
    };
    if (mod.baseType === 'SinkUnit') sinks.push(rect);
    if (mod.baseType === 'CooktopUnit') cooktops.push(rect);
    cursorX += mod.widthCm;
  }

  if (layoutShape === 'LShape' || layoutShape === 'UShape') {
    let cursorY = wtDepth;
    const isLeftArm = layoutShape === 'UShape';
    for (const mod of modulesB) {
      const depth = mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
      const x1 = isLeftArm ? 0 : Math.max(0, totalA - depth);
      const rect: Rect = {
        x1,
        y1: cursorY,
        x2: x1 + depth,
        y2: cursorY + mod.widthCm,
      };
      if (mod.baseType === 'SinkUnit') sinks.push(rect);
      if (mod.baseType === 'CooktopUnit') cooktops.push(rect);
      cursorY += mod.widthCm;
    }
  }

  if (layoutShape === 'UShape') {
    let cursorY = wtDepth;
    for (const mod of modulesC) {
      const depth = mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
      const x1 = Math.max(0, totalA - depth);
      const rect: Rect = {
        x1,
        y1: cursorY,
        x2: x1 + depth,
        y2: cursorY + mod.widthCm,
      };
      if (mod.baseType === 'SinkUnit') sinks.push(rect);
      if (mod.baseType === 'CooktopUnit') cooktops.push(rect);
      cursorY += mod.widthCm;
    }
  }

  let islandY = wtDepth;
  for (const isl of islands) {
    islandY += isl.walkwayClearanceCm;
    const rect: Rect = {
      x1: 0,
      y1: islandY,
      x2: isl.lengthCm,
      y2: islandY + isl.depthCm,
    };
    if (isl.fixture === 'sink') sinks.push(rect);
    if (isl.fixture === 'hob') cooktops.push(rect);
    islandY += isl.depthCm;
  }

  if (sinks.length === 0 || cooktops.length === 0) {
    return { hasBoth: false, minDistanceCm: null, isTooClose: false };
  }

  let minDist = Infinity;
  for (const s of sinks) {
    for (const c of cooktops) {
      const dx = Math.max(0, s.x1 - c.x2, c.x1 - s.x2);
      const dy = Math.max(0, s.y1 - c.y2, c.y1 - s.y2);
      const dist = Math.hypot(dx, dy);
      if (dist < minDist) minDist = dist;
    }
  }

  const rounded = Math.round(minDist * 10) / 10;
  return {
    hasBoth: true,
    minDistanceCm: rounded,
    isTooClose: rounded < MIN_SINK_COOKTOP_DISTANCE_CM,
  };
}

export interface CooktopOvenDrawerDimensions {
  totalModuleHeightCm: number;
  minRequiredHeightCm: number;
  ovenOpeningHeightCm: number;
  panelThicknessCm: number;
  enclosingPanelsThicknessCm: number;
  internalDrawerHeightCm: number;
  ovenNicheBottomCm: number;
  ovenShelfBottomCm: number;
  drawerFrontBottomCm: number;
  drawerFrontTopCm: number;
  drawerFrontHeightCm: number;
  drawerFrontCenterCm: number;
}

export function calculateCooktopOvenDrawerDimensions(options: {
  totalModuleHeightCm?: number;
  plinthHeightCm: number;
  handle?: HandleType;
  panelThicknessCm?: number;
}): CooktopOvenDrawerDimensions {
  const ovenOpeningHeightCm = KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm; // 59.5 cm
  const panelThicknessCm = options.panelThicknessCm ?? KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm; // 1.8 cm
  const enclosingPanelsThicknessCm = Math.round(panelThicknessCm * 2 * 10) / 10; // bottom + oven support shelf
  const plinthH = options.plinthHeightCm;
  const minRequiredHeightCm =
    Math.round((plinthH + ovenOpeningHeightCm + enclosingPanelsThicknessCm + 6) * 10) / 10;
  const totalModuleHeightCm = Math.max(options.totalModuleHeightCm || 82, minRequiredHeightCm);
  const internalDrawerHeightCm = Math.max(
    6,
    Math.round((totalModuleHeightCm - plinthH - ovenOpeningHeightCm - enclosingPanelsThicknessCm) * 10) / 10
  );
  const ovenNicheBottomCm = Math.round((totalModuleHeightCm - ovenOpeningHeightCm) * 10) / 10;
  const ovenShelfBottomCm = Math.round((ovenNicheBottomCm - panelThicknessCm) * 10) / 10;
  const isGola = options.handle === 'GolaProfile';
  const drawerFrontBottomCm = Math.round((plinthH + 0.2) * 10) / 10;
  const drawerFrontTopCm = Math.round((ovenNicheBottomCm - (isGola ? 2.0 : 0.4)) * 10) / 10;
  const drawerFrontHeightCm = Math.max(6, Math.round((drawerFrontTopCm - drawerFrontBottomCm) * 10) / 10);
  const drawerFrontCenterCm = Math.round((drawerFrontBottomCm + drawerFrontHeightCm / 2) * 10) / 10;

  return {
    totalModuleHeightCm,
    minRequiredHeightCm,
    ovenOpeningHeightCm,
    panelThicknessCm,
    enclosingPanelsThicknessCm,
    internalDrawerHeightCm,
    ovenNicheBottomCm,
    ovenShelfBottomCm,
    drawerFrontBottomCm,
    drawerFrontTopCm,
    drawerFrontHeightCm,
    drawerFrontCenterCm,
  };
}

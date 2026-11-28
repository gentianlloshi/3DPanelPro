/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ModularItem,
  KITCHEN_PRODUCTION_STANDARDS,
  RULES_CONFIG,
  isTallModuleType,
} from '../types/kitchen';

export interface SchematicElevationHeightParams {
  ceilingHeightCm: number;
  modules: ModularItem[];
  worktopThicknessCm: number;
  corniceEnabled?: boolean;
}

/**
 * Llogarit lartësinë referencë të pamjes 2D në cm duke përdorur `ceilingHeightCm`
 * (p.sh. 270 cm / 2700 mm) si bazë parësore dysheme-tavan, në vend të lartësisë së kabinetit.
 */
export function computeSchematicElevationHeightCm({
  ceilingHeightCm,
  modules,
  worktopThicknessCm,
  corniceEnabled = false,
}: SchematicElevationHeightParams): number {
  const safeCeilingCm =
    Number.isFinite(ceilingHeightCm) && ceilingHeightCm > 0
      ? ceilingHeightCm
      : RULES_CONFIG.ceiling.defaultHeightCm;

  const worktopThk = worktopThicknessCm || RULES_CONFIG.worktop.defaultThicknessCm;
  const corniceCm = corniceEnabled ? 8 : 0;

  let maxCabinetTopCm = 0;
  for (const mod of modules) {
    if (isTallModuleType(mod.baseType)) {
      const tallHeightCm = Math.max(
        KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm,
        mod.heightCm || 0
      );
      maxCabinetTopCm = Math.max(
        maxCabinetTopCm,
        tallHeightCm + corniceCm
      );
    } else if (mod.baseType === 'WallFiller' || mod.baseType === 'EndPanel') {
      maxCabinetTopCm = Math.max(maxCabinetTopCm, 82);
    } else if (mod.wallType !== 'None') {
      const wallTopCm =
        82 +
        worktopThk +
        KITCHEN_PRODUCTION_STANDARDS.wallClearanceCm +
        (mod.wallHeightCm || 72) +
        corniceCm;
      maxCabinetTopCm = Math.max(maxCabinetTopCm, wallTopCm);
    } else {
      maxCabinetTopCm = Math.max(maxCabinetTopCm, 82 + worktopThk);
    }
  }

  return Math.max(safeCeilingCm, maxCabinetTopCm);
}

export interface SchematicViewportScaleParams {
  viewportWidthPx: number;
  viewportHeightPx: number;
  svgWidthPx: number;
  bandHeightPx: number;
  baselineScale?: number;
  containerPaddingPx?: number;
}

export interface SchematicViewportScaleResult {
  fitRatio: number;
  effectiveScalePxPerCm: number;
}

/**
 * Llogarit shkallën proporcionale të vizatimit (viewport scale) që e gjithë lartësia
 * dysheme-tavan (dhe gjerësia e plotë) të shfaqet pa prerje në dritaren 2D.
 */
export function computeSchematicViewportScale({
  viewportWidthPx,
  viewportHeightPx,
  svgWidthPx,
  bandHeightPx,
  baselineScale = 3.2,
  containerPaddingPx = 32,
}: SchematicViewportScaleParams): SchematicViewportScaleResult {
  if (
    viewportWidthPx <= 0 ||
    viewportHeightPx <= 0 ||
    svgWidthPx <= 0 ||
    bandHeightPx <= 0
  ) {
    return {
      fitRatio: 1,
      effectiveScalePxPerCm: baselineScale,
    };
  }

  const availW = Math.max(160, viewportWidthPx - containerPaddingPx);
  const availH = Math.max(160, viewportHeightPx - containerPaddingPx);
  const rawFit = Math.min(availW / svgWidthPx, availH / bandHeightPx);
  const fitRatio = Math.max(0.25, Math.min(1.5, rawFit));

  return {
    fitRatio,
    effectiveScalePxPerCm: baselineScale * fitRatio,
  };
}

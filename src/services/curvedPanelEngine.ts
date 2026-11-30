/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CURVED_STANDARDS, FLUTED_STANDARDS, type CurvedPanelMethod } from '../types/kitchen';
import type { CuttablePanelPart } from '../types/cutList';

/**
 * Computes the developed 90-degree arc length along the neutral axis of an 18 mm kerf-bent MDF panel:
 * L_arc = pi * (R_outer - 9 mm) / 2
 */
export function computeCurvedArcLengthMm(radiusMm: number, angleDeg = 90): number {
  const neutralRadiusMm = Math.max(10, radiusMm - 9);
  return Math.round((Math.PI * neutralRadiusMm * (angleDeg / 180)) * 10) / 10;
}

/**
 * Validates curved panel radius against workshop bounds: 15 cm <= R <= min(50 cm, depthCm).
 */
export function validateCurvedRadius(radiusCm: number, depthCm: number): string | null {
  const minR = CURVED_STANDARDS.minRadiusCm;
  const maxR = Math.min(CURVED_STANDARDS.maxRadiusCm, depthCm);
  if (!Number.isFinite(radiusCm) || radiusCm < minR || radiusCm > maxR) {
    return `Rrezja e kurbës (${radiusCm} cm) duhet të jetë midis ${minR} cm dhe ${maxR} cm.`;
  }
  return null;
}

/**
 * Computes the number of fluted grooves/lamellas across panel width A_mm with groove width b_mm:
 * N = 1 + floor((A_mm - b_mm) / 20 mm)
 */
export function computeFlutedLamellaCount(
  widthMm: number,
  grooveWidthMm = 8,
  pitchMm = FLUTED_STANDARDS.pitchMm
): number {
  if (widthMm <= grooveWidthMm || pitchMm <= 0) return 0;
  return 1 + Math.floor((widthMm - grooveWidthMm) / pitchMm);
}

export interface CurvedPanelCutInput {
  moduleId: string;
  moduleLabel: string;
  heightMm: number;
  radiusMm: number;
  straightLegMm?: number;
  method: CurvedPanelMethod;
  materialKey: string;
}

/**
 * Generates CuttablePanelPart entries for curved cabinetry panels using either:
 * - 'kerf_mdf_18': 1 flat 18mm rectangular panel (H x developedLength) for 2D nesting + [CNC: KERF 90°]
 * - 'flex_mdf_2x8': 2 flexible 8mm MDF layers (outer R, inner R-8mm) + 3 semicircular 18mm MDF ribs
 */
export function generateCurvedPanelCutParts(input: CurvedPanelCutInput): CuttablePanelPart[] {
  const {
    moduleId,
    moduleLabel,
    heightMm,
    radiusMm,
    straightLegMm = 0,
    method,
    materialKey,
  } = input;

  if (method === 'kerf_mdf_18') {
    const arcMm = computeCurvedArcLengthMm(radiusMm, 90);
    const developedLengthMm = Math.round(arcMm + straightLegMm * 2);
    return [
      {
        id: `${moduleId}_kerf_panel`,
        moduleId,
        moduleLabel,
        partName: 'Panel i Lakuar 90° [CNC: KERF 90°]',
        lengthMm: heightMm,
        widthMm: developedLengthMm,
        thicknessMm: 18,
        materialKey,
        grainLocked: true,
        edgeBandingMm: { top: 2, bottom: 2, left: 2, right: 2 },
        quantity: 1,
        notes: `[CNC: KERF 90°] Frezim kerf nga brenda (lëkurë 1.5–2mm, hap 10–12mm), L_hark=${Math.round(arcMm)}mm`,
      },
    ];
  }

  // 'flex_mdf_2x8': 2 flexible 8mm MDF sheets + 3 structural 18mm semicircular ribs
  const outerArcMm = Math.round((Math.PI * radiusMm) / 2 + straightLegMm * 2);
  const innerArcMm = Math.round((Math.PI * Math.max(10, radiusMm - 8)) / 2 + straightLegMm * 2);
  return [
    {
      id: `${moduleId}_flex_outer_8mm`,
      moduleId,
      moduleLabel,
      partName: 'Shtresë e Jashtme MDF Fleksibël 8mm',
      lengthMm: heightMm,
      widthMm: outerArcMm,
      thicknessMm: 8,
      materialKey: `${materialKey} (MDF Flex 8mm)`,
      grainLocked: false,
      edgeBandingMm: { top: 2, bottom: 2, left: 2, right: 2 },
      quantity: 1,
    },
    {
      id: `${moduleId}_flex_inner_8mm`,
      moduleId,
      moduleLabel,
      partName: 'Shtresë e Brendshme MDF Fleksibël 8mm',
      lengthMm: heightMm,
      widthMm: innerArcMm,
      thicknessMm: 8,
      materialKey: `${materialKey} (MDF Flex 8mm)`,
      grainLocked: false,
      edgeBandingMm: { top: 0, bottom: 0, left: 0, right: 0 },
      quantity: 1,
    },
    {
      id: `${moduleId}_flex_ribs_18mm`,
      moduleId,
      moduleLabel,
      partName: 'Brinjë Gjysmëharkore Strukturore MDF 18mm',
      lengthMm: Math.round(radiusMm),
      widthMm: Math.round(radiusMm),
      thicknessMm: 18,
      materialKey: 'MDF Strukturor 18mm',
      grainLocked: false,
      edgeBandingMm: { top: 0, bottom: 0, left: 0, right: 0 },
      quantity: 3,
      notes: '3 brinjë gjysmëharkore (poshtë, mes, lart) për MDF fleksibël 2×8mm',
    },
  ];
}

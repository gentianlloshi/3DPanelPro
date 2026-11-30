/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CuttablePanelPart, PanelOverride } from '../types/cutList';
import type {
  NestingResult,
  NestingSheet,
  PlacedPart,
  SheetOffcut,
  SheetStockConfig,
} from '../types/nesting';
import {
  computeCutListRevisionHash,
  normalizeMaterialKey,
  isNestableSheetMaterial,
} from './cutListAdapter';

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ExpandedPartItem {
  instanceId: string;
  part: CuttablePanelPart;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  materialKey: string;
  grainLocked: boolean;
}

/**
 * Motori i pastër 2D Guillotine Bin-Packing për nesting të paneleve në fletë industriale.
 * Zbaton:
 * - Kufijtë trimMarginMm perimetral
 * - Saw kerf mes çdo prerjeje
 * - Respektim të prerë të fijeve të drurit (grainLocked)
 * - Grupim strikt sipas (materialKey, thicknessMm)
 * - Zbulim të paneleve oversized para prerjes (Pre-flight check)
 * - Hash deterministik modelRevisionHash për invalidim automatik të planit
 */
export function runSheetNesting(
  parts: CuttablePanelPart[],
  config: SheetStockConfig,
  overrides?: Record<string, PanelOverride>
): NestingResult {
  const minOffcut = config.minOffcutDimensionMm ?? 200;
  const usableLength = Math.max(0, config.sheetLengthMm - 2 * config.trimMarginMm);
  const usableWidth = Math.max(0, config.sheetWidthMm - 2 * config.trimMarginMm);

  const oversizedParts: CuttablePanelPart[] = [];
  const validParts: CuttablePanelPart[] = [];
  const nonSheetParts: CuttablePanelPart[] = [];

  // 1. Apliko overrides, normalizo materialet dhe filtro materialet jo-drusore (stone, glass, alu, plinth)
  for (const rawPart of parts) {
    const override = overrides?.[rawPart.id];
    const rawMat = override?.materialKey ?? rawPart.materialKey;
    const normMat = normalizeMaterialKey(rawMat);

    const part: CuttablePanelPart = {
      ...rawPart,
      grainLocked: override?.grainLocked ?? rawPart.grainLocked,
      materialKey: normMat,
      edgeBandingMm: override?.edgeBandingMm ?? rawPart.edgeBandingMm,
    };

    if (!isNestableSheetMaterial(part.materialKey)) {
      nonSheetParts.push(part);
      continue;
    }

    // Pre-flight check: A mund të hyjë pjesa në fletë?
    const normalFits = part.lengthMm <= usableLength && part.widthMm <= usableWidth;
    const canRotate = !(part.grainLocked && config.respectGrain);
    const rotatedFits = canRotate && part.widthMm <= usableLength && part.lengthMm <= usableWidth;

    if (!normalFits && !rotatedFits) {
      oversizedParts.push(part);
    } else {
      validParts.push(part);
    }
  }

  // 2. Grupo pjesët sipas (materialKey, thicknessMm)
  const groups = new Map<string, ExpandedPartItem[]>();
  let totalRequestedCount = 0;

  for (const part of validParts) {
    const key = `${part.materialKey}__${part.thicknessMm}mm`;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    const groupList = groups.get(key)!;
    const qty = Math.max(1, part.quantity || 1);
    totalRequestedCount += qty;

    for (let q = 1; q <= qty; q++) {
      groupList.push({
        instanceId: `${part.id}_inst_${q}`,
        part,
        lengthMm: part.lengthMm,
        widthMm: part.widthMm,
        thicknessMm: part.thicknessMm,
        materialKey: part.materialKey,
        grainLocked: part.grainLocked,
      });
    }
  }

  const allSheets: NestingSheet[] = [];
  const unplacedParts: CuttablePanelPart[] = [];

  // 3. Ekzekuto Guillotine Bin-Packing për çdo grup
  for (const [, items] of groups.entries()) {
    if (items.length === 0) continue;

    const { materialKey, thicknessMm } = items[0];

    // Renditje Best-Fit Decreasing: nga dimensioni më i madh te më i vogli
    items.sort((a, b) => {
      const maxA = Math.max(a.lengthMm, a.widthMm);
      const maxB = Math.max(b.lengthMm, b.widthMm);
      if (maxA !== maxB) return maxB - maxA;
      return b.lengthMm * b.widthMm - a.lengthMm * a.widthMm;
    });

    interface SheetWorkState {
      sheetIndex: number;
      placedParts: PlacedPart[];
      freeRects: FreeRect[];
    }

    const groupSheets: SheetWorkState[] = [];

    const createNewSheet = (): SheetWorkState => {
      const newSheetIndex = allSheets.length + groupSheets.length + 1;
      return {
        sheetIndex: newSheetIndex,
        placedParts: [],
        freeRects: [
          {
            x: config.trimMarginMm,
            y: config.trimMarginMm,
            w: usableLength,
            h: usableWidth,
          },
        ],
      };
    };

    for (const item of items) {
      let placed = false;
      const allowRotation = !(item.grainLocked && config.respectGrain);

      // Kërko fletën dhe drejtkëndëshin më optimal (Best Short Side Fit)
      let bestSheet: SheetWorkState | null = null;
      let bestRectIndex = -1;
      let bestRotated = false;
      let bestPlacedW = 0;
      let bestPlacedH = 0;
      let bestScore = Number.POSITIVE_INFINITY;

      const minX = config.trimMarginMm;
      const minY = config.trimMarginMm;
      const maxX = config.sheetLengthMm - config.trimMarginMm;
      const maxY = config.sheetWidthMm - config.trimMarginMm;

      for (const sheet of groupSheets) {
        for (let rIdx = 0; rIdx < sheet.freeRects.length; rIdx++) {
          const R = sheet.freeRects[rIdx];

          // Opsioni A: Pa rrotullim (gjithmonë i lejuar)
          if (
            R.x >= minX &&
            R.y >= minY &&
            R.x + item.lengthMm <= maxX &&
            R.y + item.widthMm <= maxY &&
            item.lengthMm <= R.w &&
            item.widthMm <= R.h
          ) {
            const shortSideRemaining = Math.min(R.w - item.lengthMm, R.h - item.widthMm);
            const areaRemaining = R.w * R.h - item.lengthMm * item.widthMm;
            const score = shortSideRemaining * 100000 + areaRemaining;
            if (score < bestScore) {
              bestScore = score;
              bestSheet = sheet;
              bestRectIndex = rIdx;
              bestRotated = false;
              bestPlacedW = item.lengthMm;
              bestPlacedH = item.widthMm;
            }
          }

          // Opsioni B: Me rrotullim 90° (VETËM nëse nuk është grainLocked)
          if (
            allowRotation &&
            R.x >= minX &&
            R.y >= minY &&
            R.x + item.widthMm <= maxX &&
            R.y + item.lengthMm <= maxY &&
            item.widthMm <= R.w &&
            item.lengthMm <= R.h
          ) {
            const shortSideRemaining = Math.min(R.w - item.widthMm, R.h - item.lengthMm);
            const areaRemaining = R.w * R.h - item.widthMm * item.lengthMm;
            const score = shortSideRemaining * 100000 + areaRemaining;
            if (score < bestScore) {
              bestScore = score;
              bestSheet = sheet;
              bestRectIndex = rIdx;
              bestRotated = true;
              bestPlacedW = item.widthMm;
              bestPlacedH = item.lengthMm;
            }
          }
        }
      }

      // Nëse nuk u gjet hapësirë në fletët ekzistuese, hap një fletë të re
      if (!bestSheet || bestRectIndex === -1) {
        const freshSheet = createNewSheet();
        groupSheets.push(freshSheet);

        const R = freshSheet.freeRects[0];
        const fitsUnrotated =
          R.x >= minX &&
          R.y >= minY &&
          R.x + item.lengthMm <= maxX &&
          R.y + item.widthMm <= maxY &&
          item.lengthMm <= R.w &&
          item.widthMm <= R.h;

        const fitsRotated =
          allowRotation &&
          R.x >= minX &&
          R.y >= minY &&
          R.x + item.widthMm <= maxX &&
          R.y + item.lengthMm <= maxY &&
          item.widthMm <= R.w &&
          item.lengthMm <= R.h;

        if (fitsUnrotated || fitsRotated) {
          bestSheet = freshSheet;
          bestRectIndex = 0;
          if (fitsUnrotated) {
            bestRotated = false;
            bestPlacedW = item.lengthMm;
            bestPlacedH = item.widthMm;
          } else {
            bestRotated = true;
            bestPlacedW = item.widthMm;
            bestPlacedH = item.lengthMm;
          }
        }
      }

      if (bestSheet && bestRectIndex !== -1) {
        const targetRect = bestSheet.freeRects.splice(bestRectIndex, 1)[0];
        const placeX = targetRect.x;
        const placeY = targetRect.y;

        // Verifikim strikt i kufijve të fletës para vendosjes
        if (
          placeX >= minX &&
          placeY >= minY &&
          placeX + bestPlacedW <= maxX &&
          placeY + bestPlacedH <= maxY
        ) {
          bestSheet.placedParts.push({
            instanceId: item.instanceId,
            part: item.part,
            sheetIndex: bestSheet.sheetIndex,
            xMm: placeX,
            yMm: placeY,
            placedLengthMm: bestPlacedW,
            placedWidthMm: bestPlacedH,
            rotated90: bestRotated,
          });

          // Guillotine cut split duke llogaritur sawKerfMm dhe kufijtë e jashtëm
          const kerf = config.sawKerfMm;
          const remW = targetRect.w - bestPlacedW;
          const remH = targetRect.h - bestPlacedH;

          const addSafeRect = (rx: number, ry: number, rw: number, rh: number) => {
            if (rx < minX) {
              rw -= (minX - rx);
              rx = minX;
            }
            if (ry < minY) {
              rh -= (minY - ry);
              ry = minY;
            }
            if (rx + rw > maxX) {
              rw = maxX - rx;
            }
            if (ry + rh > maxY) {
              rh = maxY - ry;
            }
            if (rw > 0 && rh > 0 && rx >= minX && ry >= minY && rx + rw <= maxX && ry + rh <= maxY) {
              bestSheet.freeRects.push({ x: rx, y: ry, w: rw, h: rh });
            }
          };

          // Vendosim prerjen sipas boshtit më të shkurtër (Shorter Axis Split)
          if (remW <= remH) {
            // Horizontal split
            // 1. Drejtkëndëshi djathtas
            if (remW > kerf) {
              addSafeRect(placeX + bestPlacedW + kerf, placeY, remW - kerf, bestPlacedH);
            }
            // 2. Drejtkëndëshi poshtë
            if (remH > kerf) {
              addSafeRect(placeX, placeY + bestPlacedH + kerf, targetRect.w, remH - kerf);
            }
          } else {
            // Vertical split
            // 1. Drejtkëndëshi djathtas
            if (remW > kerf) {
              addSafeRect(placeX + bestPlacedW + kerf, placeY, remW - kerf, targetRect.h);
            }
            // 2. Drejtkëndëshi poshtë
            if (remH > kerf) {
              addSafeRect(placeX, placeY + bestPlacedH + kerf, bestPlacedW, remH - kerf);
            }
          }

          placed = true;
        } else {
          // Nëse kufiri shkelet, ktheje rect-in dhe mos e vendos këtu
          bestSheet.freeRects.push(targetRect);
        }
      }

      if (!placed) {
        unplacedParts.push(item.part);
      }
    }

    // Përfundo strukturën e fletëve për këtë grup
    for (const sheetWork of groupSheets) {
      const usedAreaMm2 = sheetWork.placedParts.reduce(
        (sum, p) => sum + p.part.lengthMm * p.part.widthMm,
        0
      );
      const totalAreaMm2 = config.sheetLengthMm * config.sheetWidthMm;
      const usableAreaMm2 = usableLength * usableWidth;

      const efficiencyPct =
        totalAreaMm2 > 0 ? Number(((usedAreaMm2 / totalAreaMm2) * 100).toFixed(1)) : 0;
      const wastePct = Number(Math.max(0, 100 - efficiencyPct).toFixed(1));

      // Filtro mbetjet e dobishme (offcuts)
      const offcuts: SheetOffcut[] = sheetWork.freeRects
        .filter((r) => r.w >= minOffcut && r.h >= minOffcut)
        .map((r) => ({
          xMm: r.x,
          yMm: r.y,
          lengthMm: r.w,
          widthMm: r.h,
          areaMm2: r.w * r.h,
        }));

      allSheets.push({
        sheetIndex: sheetWork.sheetIndex,
        materialKey,
        thicknessMm,
        sheetLengthMm: config.sheetLengthMm,
        sheetWidthMm: config.sheetWidthMm,
        usableLengthMm: usableLength,
        usableWidthMm: usableWidth,
        placedParts: sheetWork.placedParts,
        usedAreaMm2,
        partsAreaM2: Number((usedAreaMm2 / 1_000_000).toFixed(4)),
        totalAreaMm2,
        usableAreaMm2,
        efficiencyPct,
        wastePct,
        offcuts,
      });
    }
  }

  // 4. Statistikat e Përgjithshme
  const totalSheets = allSheets.length;
  const totalPartsPlaced = allSheets.reduce((sum, s) => sum + s.placedParts.length, 0);
  const totalUsedArea = allSheets.reduce((sum, s) => sum + s.usedAreaMm2, 0);
  const totalAreaAllSheets = totalSheets * config.sheetLengthMm * config.sheetWidthMm;

  const overallEfficiencyPct =
    totalAreaAllSheets > 0
      ? Number(((totalUsedArea / totalAreaAllSheets) * 100).toFixed(1))
      : 0;
  const overallWastePct = Number(Math.max(0, 100 - overallEfficiencyPct).toFixed(1));

  const modelRevisionHash = computeCutListRevisionHash(parts, overrides);

  return {
    sheets: allSheets,
    oversizedParts,
    unplacedParts,
    nonSheetParts,
    totalSheets,
    totalPartsPlaced,
    totalPartsRequested: totalRequestedCount + oversizedParts.length,
    overallEfficiencyPct,
    overallWastePct,
    modelRevisionHash,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Llogarit KPI-të përmbledhëse për një bashkësi fletësh nesting-u.
 */
export function calculateSheetNestingKpis(sheets: NestingSheet[]) {
  const totalSheetsCount = sheets.length;
  const totalUsedPartsAreaMm2 = sheets.reduce((sum, s) => sum + s.usedAreaMm2, 0);
  const totalSheetStockAreaMm2 = sheets.reduce((sum, s) => sum + s.totalAreaMm2, 0);
  const overallEfficiencyPct =
    totalSheetStockAreaMm2 > 0
      ? Number(((totalUsedPartsAreaMm2 / totalSheetStockAreaMm2) * 100).toFixed(1))
      : 0;

  return {
    totalSheetsCount,
    totalUsedPartsAreaMm2,
    totalUsedPartsAreaM2: totalUsedPartsAreaMm2 / 1_000_000,
    totalSheetStockAreaMm2,
    totalSheetStockAreaM2: totalSheetStockAreaMm2 / 1_000_000,
    overallEfficiencyPct,
    overallWastePct: Math.max(0, 100 - overallEfficiencyPct),
  };
}

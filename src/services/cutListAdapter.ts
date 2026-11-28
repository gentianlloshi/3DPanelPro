/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PartSpec } from '../types/kitchen';
import type { CuttingPiece } from './bomCalculator';
import type { WardrobeCuttingPiece } from './wardrobeBom';
import type { HallwayCuttingPiece } from './hallwayBom';
import type { TvFurnitureCuttingPiece } from './tvFurnitureBom';
import type { CuttablePanelPart, EdgeBandingSidesMm, PanelOverride } from '../types/cutList';
import type { FactoryProfile } from '../types/factory';

export type PartCategory = 'sheet' | 'stone' | 'glass' | 'linear_profile' | 'accessory';

export const CANONICAL_MATERIAL_MAP: Record<string, string> = {
  // Anthracite variants
  matteanthracite: 'Antracit Mat',
  'antracit mat': 'Antracit Mat',
  'melaminë antracit': 'Antracit Mat',
  'melamine antracit': 'Antracit Mat',

  // Natural Oak variants
  oakwood: 'Lisi Natyral (Oak)',
  naturaloak: 'Lisi Natyral (Oak)',
  'lisi natyral': 'Lisi Natyral (Oak)',
  'lisi natyral (oak)': 'Lisi Natyral (Oak)',
  'melaminë lisi': 'Lisi Natyral (Oak)',

  // Walnut variants
  walnutwood: 'Arre Canaletto',
  canalettowalnut: 'Arre Canaletto',
  'arre canaletto': 'Arre Canaletto',
  'arrë canaletto': 'Arre Canaletto',
  'melaminë arre': 'Arre Canaletto',

  // Cashmere variants
  cashmere: 'Kashmir',
  cashmerebeige: 'Kashmir',
  kashmir: 'Kashmir',
  'kashmir / bezhë mat': 'Kashmir',
  'kashmir / bezhe mat': 'Kashmir',
  'melaminë kashmir': 'Kashmir',

  // Glossy White variants
  glosswhite: 'E Bardhë me Shkëlqim',
  glossywhite: 'E Bardhë me Shkëlqim',
  'e bardhë me shkëlqim': 'E Bardhë me Shkëlqim',
  'e bardhe me shkelqim': 'E Bardhë me Shkëlqim',

  // Forest Green variants
  forestgreen: 'Jeshile Pylli Mat',
  'jeshile pylli mat': 'Jeshile Pylli Mat',

  // v3.0.0 materials
  smokedoak: 'Lis i Tymosur (Smoked Oak)',
  rusticoak: 'Lis Rustik (Rustic Oak)',
  darkash: 'Frashër i Errët (Dark Ash)',
  lattematte: 'Latte Mat',
  slategreymatte: 'Gri Ardezie Mat (Slate Grey)',
  cashmeregreymatte: 'Gri Kashmir Mat',
  dustybluematte: 'Blu e Përhimtë Mat (Dusty Blue)',
  forestgreenmatte: 'Jeshile Pylli Satin Mat',
  marblecalacatta: 'Mermer Calacatta',
  terrazzocream: 'Terrazzo Krem',
  herringbonemarbletile: 'Pllakë Mermeri Herringbone',
  flutedivorypanel: 'Panel Fluted Fildishi (Ivory)',

  // Light Grey variants
  lightgrey: 'Melaminë Gri e Çelët',
  'melaminë gri e çelët': 'Melaminë Gri e Çelët',
  'melamine gri e celet': 'Melaminë Gri e Çelët',

  // HDF 3mm variants
  hdf_3mm: 'HDF 3mm',
  'hdf 3mm': 'HDF 3mm',
};

/**
 * Normalizon çelësat e materialeve nga të 5 vertikalet në një emërtim të unifikuar kanonik.
 * P.sh. MatteAnthracite dhe Antracit Mat shkrihen në 'Antracit Mat'.
 */
export function normalizeMaterialKey(rawKey: string): string {
  if (!rawKey) return 'Melaminë e Bardhë 18mm';
  let trimmed = rawKey.trim();

  // Pastro prapashtesat e finish-it apo formatit fletor
  trimmed = trimmed
    .replace(/\s*\(\s*melamin[ëe]\s*18\s*mm\s*\(flet[ëe]\)\s*\)/gi, '')
    .replace(/\s*\(\s*flet[ëe]\s*\)/gi, '')
    .trim();

  const lower = trimmed.toLowerCase();

  if (CANONICAL_MATERIAL_MAP[lower]) {
    return CANONICAL_MATERIAL_MAP[lower];
  }

  // Ruaj çelësat e materialeve jo-fletore ashtu siç janë
  if (lower === 'stone') return 'stone';
  if (lower.startsWith('glass_')) return lower;
  if (lower === 'alu_black') return 'alu_black';
  if (lower.startsWith('plinth_')) return lower;

  // Unifikimi i HDF të bardhë me HDF standard
  if (lower === 'hdf e bardhë 4mm' || lower === 'hdf e bardhe 4mm' || lower === 'hdf_white_4mm') {
    return 'HDF 4mm';
  }

  // Unifikimi i Lisi Natyral me variante emërtimesh
  if (lower.startsWith('lisi natyral (oak)') || lower === 'lisi natyral' || lower === 'melaminë lisi') {
    return 'Lisi Natyral (Oak)';
  }

  // Unifikimi i karkasës/sirtarëve të melaminës 18mm
  if (
    lower === 'melaminë 18mm' ||
    lower === 'melamine 18mm' ||
    lower === 'carcass_melamine' ||
    lower === 'melaminë bazë 18mm'
  ) {
    return 'Melaminë e Bardhë 18mm';
  }

  // Unifikimi i sirtarëve/pjesëve të melaminës 16mm
  if (
    lower === 'melaminë 16mm' ||
    lower === 'melamine 16mm' ||
    lower === 'carcass_melamine_16mm' ||
    lower === 'melaminë bazë 16mm' ||
    lower === 'melaminë e bardhë 16mm' ||
    lower === 'melamine e bardhe 16mm'
  ) {
    return 'Melaminë e Bardhë 16mm';
  }

  return trimmed;
}

/**
 * Kategorizon materialin e një pjese për të dalluar fletët drusore nga kuarci, xhami dhe profilet.
 */
export function getPartCategory(rawKey: string): PartCategory {
  const lower = (rawKey || '').toLowerCase().trim();
  if (
    lower === 'stone' ||
    lower.includes('stone') ||
    lower.includes('kuarc') ||
    lower.includes('quartz') ||
    lower.includes('granit') ||
    lower.includes('mermer') ||
    lower.includes('marble')
  ) {
    return 'stone';
  }
  if (
    lower.startsWith('glass_') ||
    lower.includes('glass') ||
    lower.includes('xham') ||
    lower.includes('pasqyr') ||
    lower.includes('mirror')
  ) {
    return 'glass';
  }
  if (
    lower.startsWith('plinth_') ||
    lower.includes('plinth') ||
    lower.startsWith('alu_') ||
    lower.includes('alu_') ||
    lower.includes('alumini') ||
    lower.includes('profile') ||
    lower.includes('profil') ||
    lower.includes('gola')
  ) {
    return 'linear_profile';
  }
  if (
    lower.includes('stof') ||
    lower.includes('tapicer') ||
    lower.includes('jastëk') ||
    lower.includes('jastek')
  ) {
    return 'accessory';
  }
  return 'sheet';
}

/**
 * Përcakton nëse një material është fletë drusore e përshtatshme për nesting guillotine 2800×2070mm.
 * Përjashton materialet jo-drusore si stone, glass_*, alu_*, plinth_pvc.
 */
export function isNestableSheetMaterial(materialKey: string): boolean {
  if (!materialKey) return false;
  return getPartCategory(materialKey) === 'sheet';
}

/**
 * Përcakton nëse materiali ka teksturë/fije druri (p.sh. Lis, Arrë, Oak, Walnut).
 * Pjesët me dru marrin grainLocked: true by default për të parandaluar prerjen tërthore të fibrave.
 */
export function isWoodGrainMaterial(materialKey: string): boolean {
  if (!materialKey) return false;
  const lower = materialKey.toLowerCase();
  return (
    lower.includes('oak') ||
    lower.includes('walnut') ||
    lower.includes('wood') ||
    lower.includes('lis') ||
    lower.includes('arr') ||
    lower.includes('dru') ||
    lower.includes('timber') ||
    lower.includes('veneer')
  );
}

const ZERO_EDGES: EdgeBandingSidesMm = { top: 0, bottom: 0, left: 0, right: 0 };

/**
 * Aplikon kompensimin opsional të kantit. Dimensionet e hyrjes trajtohen si
 * dimensione të gatshme; vetëm profili i fabrikës i kthen në dimensione prerjeje.
 */
export function applyFactoryCutCompensation(
  part: CuttablePanelPart,
  factoryProfile?: FactoryProfile,
): CuttablePanelPart {
  if (!factoryProfile?.deductEdgeBandingFromCutSize) return part;
  const edge = part.edgeBandingMm;
  const finishedLengthMm = part.finishedLengthMm ?? part.lengthMm;
  const finishedWidthMm = part.finishedWidthMm ?? part.widthMm;
  const lengthDeduction = (edge.top >= 2 ? edge.top : 0) + (edge.bottom >= 2 ? edge.bottom : 0);
  const widthDeduction = (edge.left >= 2 ? edge.left : 0) + (edge.right >= 2 ? edge.right : 0);
  return {
    ...part,
    lengthMm: Math.max(1, Math.round(finishedLengthMm - lengthDeduction)),
    widthMm: Math.max(1, Math.round(finishedWidthMm - widthDeduction)),
    finishedLengthMm,
    finishedWidthMm,
  };
}

/**
 * Llogarit hash-in e revizionit të listës së prerjes për invalidim automatik.
 * Përfshin edhe mbishkrimet manuale (PanelOverride) për fije druri, material dhe kanto,
 * në mënyrë që çdo ndryshim ta shënojë planin e vjetër të skaduar.
 */
export function computeCutListRevisionHash(
  parts: CuttablePanelPart[],
  overrides?: Record<string, PanelOverride>
): string {
  const normalized = parts
    .map((p) => {
      const ov = overrides?.[p.id];
      const mat = ov?.materialKey ?? p.materialKey;
      const grain = ov?.grainLocked ?? p.grainLocked;
      const eb = ov?.edgeBandingMm ?? p.edgeBandingMm ?? ZERO_EDGES;
      const ebStr = `${eb.top ?? 0}/${eb.bottom ?? 0}/${eb.left ?? 0}/${eb.right ?? 0}`;
      return `${p.id}:${p.lengthMm}x${p.widthMm}x${p.thicknessMm}:${mat}:${p.quantity}:${grain}:${ebStr}`;
    })
    .sort()
    .join('|');

  let h = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * Konverton PartSpec[] të Kuzhinës (nga partSpecGenerator.ts) në CuttablePanelPart[].
 */
export function kitchenPartSpecsToCuttableParts(
  specs: PartSpec[],
  factoryProfile?: FactoryProfile,
): CuttablePanelPart[] {
  return specs
    .filter((s) => s.lengthMm > 0 && s.widthMm > 0 && s.quantity > 0)
    .map((s) => {
      const eb = s.edgeBandsMm ?? ZERO_EDGES;
      const thickness = Math.round(s.thicknessMm || 18);
      let matStr = normalizeMaterialKey(s.materialId || 'carcass_melamine');
      if (thickness === 16 && (matStr === 'Melaminë e Bardhë 18mm' || s.materialId === 'carcass_melamine')) {
        matStr = 'Melaminë e Bardhë 16mm';
      }
      const cncOp =
        thickness === 22
          ? '[CNC: FLUTED 22mm]'
          : s.notes?.includes('KERF 90°')
            ? '[CNC: KERF 90°]'
            : undefined;
      return {
        id: s.id,
        moduleId: s.moduleId ?? `mod_${s.moduleIndex}`,
        moduleLabel: s.moduleName || `Moduli #${s.moduleIndex}`,
        partName: cncOp && !s.partName.includes('[CNC:') ? `${s.partName} ${cncOp}` : s.partName,
        lengthMm: Math.round(s.lengthMm),
        widthMm: Math.round(s.widthMm),
        thicknessMm: thickness,
        materialKey: matStr,
        grainLocked:
          s.grain !== 'none' &&
          (isWoodGrainMaterial(matStr) || isWoodGrainMaterial(s.partName)),
        edgeBandingMm: {
          top: eb.top ?? 0,
          bottom: eb.bottom ?? 0,
          left: eb.left ?? 0,
          right: eb.right ?? 0,
        },
        cncOperation: cncOp,
        notes: s.notes,
        quantity: s.quantity,
      };
    })
    .map((part) => applyFactoryCutCompensation(part, factoryProfile));
}

/**
 * Konverton CuttingPiece[] të Kuzhinës (nga bomCalculator.ts) në CuttablePanelPart[].
 */
export function kitchenCuttingPiecesToCuttableParts(
  pieces: CuttingPiece[],
  factoryProfile?: FactoryProfile,
): CuttablePanelPart[] {
  return pieces
    .filter((p) => p.lengthMm > 0 && p.widthMm > 0 && p.quantity > 0)
    .map((p) => {
      const pRecord = p as unknown as Record<string, unknown>;
      const rawEb = (pRecord.edgeBandsMm || pRecord.edgeBanding || ZERO_EDGES) as EdgeBandingSidesMm;
      const thickness = Math.round(p.thicknessMm || 18);
      let matStr = normalizeMaterialKey(p.material || 'carcass_melamine');
      if (thickness === 16 && (matStr === 'Melaminë e Bardhë 18mm' || p.material === 'carcass_melamine')) {
        matStr = 'Melaminë e Bardhë 16mm';
      }
      const cncOp =
        thickness === 22
          ? '[CNC: FLUTED 22mm]'
          : p.notes?.includes('KERF 90°')
            ? '[CNC: KERF 90°]'
            : undefined;
      return {
        id: p.id,
        moduleId: p.id.split('_')[1] ?? `mod_${p.moduleIndex}`,
        moduleLabel: p.moduleName || `Moduli #${p.moduleIndex}`,
        partName: cncOp && !p.partName.includes('[CNC:') ? `${p.partName} ${cncOp}` : p.partName,
        lengthMm: Math.round(p.lengthMm),
        widthMm: Math.round(p.widthMm),
        thicknessMm: thickness,
        materialKey: matStr,
        grainLocked: isWoodGrainMaterial(p.material),
        edgeBandingMm: {
          top: rawEb.top ?? 0,
          bottom: rawEb.bottom ?? 0,
          left: rawEb.left ?? 0,
          right: rawEb.right ?? 0,
        },
        cncOperation: cncOp,
        notes: p.notes,
        quantity: p.quantity,
      };
    })
    .map((part) => applyFactoryCutCompensation(part, factoryProfile));
}

/**
 * Konverton WardrobeCuttingPiece[] të Dollapit (nga wardrobeBom.ts) në CuttablePanelPart[].
 */
export function wardrobeCuttingPiecesToCuttableParts(
  pieces: WardrobeCuttingPiece[],
  factoryProfile?: FactoryProfile,
): CuttablePanelPart[] {
  return pieces
    .filter((p) => p.lengthMm > 0 && p.widthMm > 0 && p.quantity > 0 && p.role !== 'glass')
    .map((p) => {
      const isWood = isWoodGrainMaterial(p.material) || p.finishType === 'veneer' || isWoodGrainMaterial(p.partName);

      let topEb = p.edgeL1Mm ?? 0;
      let bottomEb = p.edgeL2Mm ?? 0;
      let leftEb = p.edgeW1Mm ?? 0;
      let rightEb = p.edgeW2Mm ?? 0;

      if (topEb === 0 && bottomEb === 0 && leftEb === 0 && rightEb === 0) {
        if (typeof p.edgeBanding2mm === 'string' && p.edgeBanding2mm && p.edgeBanding2mm !== '-') {
          if (p.edgeBanding2mm.includes('1 gjatësi') || p.edgeBanding2mm.includes('1L')) {
            leftEb = 2;
          } else if (p.edgeBanding2mm.includes('2 gjatësi') || p.edgeBanding2mm.includes('2L')) {
            leftEb = 2;
            rightEb = 2;
          } else {
            leftEb = 2;
          }
        }
        const pRecord = p as unknown as Record<string, unknown>;
        if (
          typeof pRecord.edgeBanding04mm === 'string' &&
          pRecord.edgeBanding04mm &&
          pRecord.edgeBanding04mm !== '-'
        ) {
          const s = pRecord.edgeBanding04mm as string;
          if (s.includes('1 gjatësi') && !rightEb) rightEb = 0.4;
          if (s.includes('1 gjerësi') && !topEb) topEb = 0.4;
          if (s.includes('2 gjerësi')) {
            if (!topEb) topEb = 0.4;
            if (!bottomEb) bottomEb = 0.4;
          }
        }
      }

      return {
        id: p.id,
        moduleId: p.id.split('_')[0] ?? `mod_${p.moduleIndex}`,
        moduleLabel: p.moduleName || `Dollap #${p.moduleIndex}`,
        partName: p.partName,
        lengthMm: Math.round(p.lengthMm),
        widthMm: Math.round(p.widthMm),
        thicknessMm: Math.round(p.thicknessMm || 18),
        materialKey: normalizeMaterialKey(p.material || 'Melaminë 18mm'),
        grainLocked: isWood,
        edgeBandingMm: {
          top: topEb,
          bottom: bottomEb,
          left: leftEb,
          right: rightEb,
        },
        quantity: p.quantity,
      };
    })
    .map((part) => applyFactoryCutCompensation(part, factoryProfile));
}

/**
 * Konverton HallwayCuttingPiece[] të Korridorit (nga hallwayBom.ts) në CuttablePanelPart[].
 */
export function hallwayCuttingPiecesToCuttableParts(
  pieces: HallwayCuttingPiece[],
  factoryProfile?: FactoryProfile,
): CuttablePanelPart[] {
  return pieces
    .filter((p) => p.lengthMm > 0 && p.widthMm > 0 && p.quantity > 0)
    .map((p) => {
      const isHdfOrBacking =
        (p.thicknessMm && p.thicknessMm <= 4) ||
        p.material.toLowerCase().includes('hdf') ||
        p.role === 'back' ||
        p.role === 'drawer_bottom';
      const isSlat =
        p.role === 'slat' ||
        p.partName.toLowerCase().includes('brinjë') ||
        p.partName.toLowerCase().includes('listel');

      let edgeVal = 0;
      if (!isHdfOrBacking && !isSlat) {
        const has2mm = Boolean(p.edgeBanding2mm && p.edgeBanding2mm !== '-' && p.edgeBanding2mm !== '0');
        const has04mm = Boolean(p.edgeBanding04mm && p.edgeBanding04mm !== '-' && p.edgeBanding04mm !== '0');
        edgeVal = has2mm ? 2 : has04mm ? 0.4 : 0;
      }

      return {
        id: p.id,
        moduleId: p.id.split('_')[0] ?? `mod_${p.moduleIndex}`,
        moduleLabel: p.moduleName || `Korridor #${p.moduleIndex}`,
        partName: p.partName,
        lengthMm: Math.round(p.lengthMm),
        widthMm: Math.round(p.widthMm),
        thicknessMm: Math.round(p.thicknessMm || 18),
        materialKey: normalizeMaterialKey(p.material || 'Melaminë 18mm'),
        grainLocked: isWoodGrainMaterial(p.material),
        edgeBandingMm: {
          top: edgeVal,
          bottom: edgeVal,
          left: edgeVal,
          right: edgeVal,
        },
        quantity: p.quantity,
      };
    })
    .map((part) => applyFactoryCutCompensation(part, factoryProfile));
}

/**
 * Konverton TvFurnitureCuttingPiece[] të Mobiljeve TV (nga tvFurnitureBom.ts) në CuttablePanelPart[].
 */
export function tvFurnitureCuttingPiecesToCuttableParts(
  pieces: TvFurnitureCuttingPiece[],
  factoryProfile?: FactoryProfile,
): CuttablePanelPart[] {
  return pieces
    .filter((p) => p.lengthMm > 0 && p.widthMm > 0 && p.quantity > 0 && p.role !== 'glass')
    .map((p) => {
      const isHdfOrBacking =
        (p.thicknessMm && p.thicknessMm <= 4) ||
        p.material.toLowerCase().includes('hdf') ||
        p.role === 'back' ||
        p.role === 'drawer_bottom';
      const isSlat =
        p.role === 'slat' ||
        p.partName.toLowerCase().includes('listel') ||
        p.partName.toLowerCase().includes('brinjë');

      let leftEb = 0;
      let rightEb = 0;
      let topEb = 0;
      let bottomEb = 0;

      if (!isHdfOrBacking && !isSlat) {
        const eb2 = p.edgeBanding2mm || '';
        const eb04 = p.edgeBanding04mm || '';
        const has2mm = Boolean(eb2 && eb2 !== '-' && eb2 !== '0');
        const has04mm = Boolean(eb04 && eb04 !== '-' && eb04 !== '0');
        const edge2 = has2mm ? 2 : 0;
        const edge04 = has04mm ? 0.4 : 0;
        leftEb = edge2 || edge04;
        rightEb = eb2.includes('2L') ? 2 : edge04;
        topEb = eb2.includes('2G') ? 2 : edge04;
        bottomEb = eb2.includes('2G') ? 2 : edge04;
      }

      return {
        id: p.id,
        moduleId: p.id.split('_')[0] ?? `tv_${p.moduleIndex}`,
        moduleLabel: p.moduleName || `Mobilje TV #${p.moduleIndex}`,
        partName: p.partName,
        lengthMm: Math.round(p.lengthMm),
        widthMm: Math.round(p.widthMm),
        thicknessMm: Math.round(p.thicknessMm || 18),
        materialKey: normalizeMaterialKey(p.material || 'Melaminë 18mm'),
        grainLocked: isWoodGrainMaterial(p.material) || isWoodGrainMaterial(p.partName),
        edgeBandingMm: {
          top: topEb,
          bottom: bottomEb,
          left: leftEb,
          right: rightEb,
        },
        quantity: p.quantity,
      };
    })
    .map((part) => applyFactoryCutCompensation(part, factoryProfile));
}

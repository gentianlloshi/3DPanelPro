/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Standardi Kanonik CAD 2D i 3DPanel (SSOT për Pamjen Ballore, Planimetrinë dhe Prerjen Anësore).
 * Aplikohet në të gjitha modulet ekzistuese (Kuzhinë, Dollap, Korridor, Linkage Pocket Door)
 * dhe është i detyrueshëm për çdo modul të ardhshëm (p.sh. Mobilje TV).
 */

import { KITCHEN_PRODUCTION_STANDARDS } from '../types/kitchen';
import { WARDROBE_PRODUCTION_STANDARDS } from '../types/wardrobe';
import { HALLWAY_PRODUCTION_STANDARDS } from '../types/hallway';

export type Cad2dViewMode = 'front' | 'top' | 'side';
export type Cad2dModuleDomain = 'kitchen' | 'wardrobe' | 'hallway' | 'tv_furniture';

export interface Cad2dLegendItemSpec {
  id: string;
  kind: 'line' | 'arc' | 'dashedRect' | 'solidRect' | 'circle' | 'dashedLine';
  color: string;
  label: string;
}

export const CAD_2D_STANDARD = {
  version: '2026.11-cad2d-v1',
  scales: {
    moduleBaselinePxPerCm: 2.1,
    kitchenBaselinePxPerCm: 3.2,
    sectionBaselinePxPerCm: 3.8,
  },
  dimensions: {
    boardThicknessCm: 1.8,
    /** Vlera bazë për Dollap/Korridor/Mobilje TV (4 mm); për Kuzhinën lexohet dinamikisht 0.3 cm nga rules.json */
    hdfThicknessCm: 0.4,
    hdfThicknessByDomainCm: {
      kitchen: KITCHEN_PRODUCTION_STANDARDS.backThicknessCm, // 0.3 cm (3 mm) nga rules.json
      wardrobe: WARDROBE_PRODUCTION_STANDARDS.backThicknessMm / 10, // 0.4 cm (4 mm)
      hallway: HALLWAY_PRODUCTION_STANDARDS.backThicknessMm / 10, // 0.4 cm (4 mm)
      tv_furniture: 0.4,
    } as Record<Cad2dModuleDomain, number>,
    hdfSetbackCm: 1.4,
    plinthRecessSetbackCm: 3.5,
    shoeShelfTiltDeg: 14,
    doorSwingDeg: 90,
    hangingRodDiameterCm: 2.2,
    doorGapCm: 0.2,
  },
  margins: {
    sideHeaderTopPx: 54,
    bottomRulerAndLegendPx: 92,
    minSideBandHeightPx: 620,
    minTopFooterLegendPx: 58,
  },
  palette: {
    canvasBg: '#09090b',
    wallFill: '#1f2937',
    wallStroke: '#52525b',
    floorStroke: '#52525b',
    ceilingStroke: '#3f3f46',
    ceilingAccentStroke: '#10b981',
    carcassStroke: '#71717a',
    boardStroke: '#d4d4d8',
    dividerStroke: '#94a3b8',
    hdfFill: '#cbd5e1',
    selectionStroke: '#38bdf8',
    swingArcStroke: '#38bdf8',
    openLeafStroke: '#60a5fa',
    hangingRodStroke: '#38bdf8',
    hangingSilhouetteStroke: '#7dd3fc',
    drawerAccent: '#fbbf24',
    shoeRackAccent: '#34d399',
    glassFill: '#0284c7',
    glassStroke: '#38bdf8',
    ledAccent: '#fbbf24',
    handleAccent: '#f59e0b',
    dimensionText: '#e4e4e7',
    mutedText: '#a1a1aa',
  },
  mandatoryParityLayers: {
    front: [
      'Dyshemeja (±0.00 cm) dhe Tavani (ceilingHeightCm / roomHeightCm)',
      'Plinthi aktiv (respekton sidesToFloor ose recessed notch)',
      'Karkasa 1.8 cm, ndarësit vertikalë, raftet, TopBox dhe Kornisha',
      'Kalimi X-Ray (brendësia) vs Pamje me Dyer (doreza dhe stili i kanatit)',
      'Kuotat individuale të gjerësisë dhe aksin vertikal të lartësisë',
    ],
    top: [
      'Muri strukturor pasëm/anësor me mbushje grafike ose brinjë akustike',
      'Gjurma e plinthit të tërhequr (dashed footprint)',
      'Anësoret 1.8 cm, shpina HDF (0.3 cm Kuzhina / 0.4 cm Dollap & Korridor) dhe ndarësit vertikalë të brendshëm',
      'Detajet e brendshme në plan: shufër varëse paralele me murin, rafte, sirtarë + pull-out',
      'Kanatat 1.8 cm me harqe hapjeje 90° ose shina rrëshqitëse të shkallëzuara + dorezat',
      'Legjenda teknike e unifikuar CAD brenda kanvasit SVG (White-Mode PDF compatible)',
    ],
    side: [
      'Shiriti klikues i përzgjedhjes së modulit (#1 · W×D) për çdo krah aktiv',
      'Muri strukturor i hijeëzuar (wallBrickHatch), tavani dhe dyshemeja ±0.00 cm',
      'Prerja e plotë e pllakave 1.8 cm, kanalit HDF (3 mm Kuzhina / 4 mm Dollap & Korridor) dhe plinthit të tërhequr',
      'Prerja e brendësisë: shufra rrethore me siluetë varëseje & kuotë H, rafte me pina, rafte këpucësh 14°, sirtarë me shina',
      'Prerja e kanatit ballor + profili anësor i dorezës dhe TopBox me raft të brendshëm (>=45 cm)',
      'Vizorja vertikale e lartësisë dhe kuota e thellësisë së karkasës pa prerje (y >= 0)',
    ],
  },
} as const;

export function getCadHdfThicknessCm(domain: Cad2dModuleDomain): number {
  return CAD_2D_STANDARD.dimensions.hdfThicknessByDomainCm[domain] ?? CAD_2D_STANDARD.dimensions.hdfThicknessCm;
}

/**
 * Specifikimi i detyrueshëm CAD 2D për modulin e ardhshëm: Mobilje TV (TV Wall & Media Console).
 */
export interface FutureModuleCadBlueprintSpec {
  moduleKey: 'tv_furniture';
  titleSq: string;
  defaultsCm: {
    consoleDepthCm: number;
    consoleHeightCm: number;
    upperCabinetDepthCm: number;
    slatPanelThicknessCm: number;
    tvMountClearanceCm: number;
  };
  viewRequirements: Record<Cad2dViewMode, string[]>;
}

export const TV_FURNITURE_2D_BLUEPRINT: FutureModuleCadBlueprintSpec = {
  moduleKey: 'tv_furniture',
  titleSq: 'Mobilje TV (Lowboard + Panel me Brinjë + Rafte/Vitrinë)',
  defaultsCm: {
    consoleDepthCm: 45,
    consoleHeightCm: 48,
    upperCabinetDepthCm: 35,
    slatPanelThicknessCm: 3.4,
    tvMountClearanceCm: 18,
  },
  viewRequirements: {
    front: [
      'Konzola e poshtme (lowboard) me ndarje 1.8 cm, sirtarë ose kanate flip-down dhe kalim kabllosh (grommet)',
      'Paneli dekorativ prapa TV (slatted acoustic / mermer HPL) me shirit LED perimetral',
      'Konturi i ekranit TV me diagonale referencë (55"/65"/75") dhe lartësi ergonomike qendre ~105 cm',
      'Dollapët e sipërm / vitrinat anësore me rafte xhami dhe X-Ray të ndarjeve të brendshme',
    ],
    top: [
      'Anësoret 1.8 cm, shpina HDF/panel akustik me brinjë 1.8×2.2 cm dhe kanali i fshehur i kabllove',
      'Kutia e sirtarëve të konzoles + gjurma pull-out me vija të ndërprera dhe/ose hark hapjeje 90°',
      'Projektimi i dollapëve të sipërm (35 cm me vija të ndërprera) mbi konzolën 45 cm',
      'Legjenda standarde CAD dhe kuotat e gjerësisë/thellësisë',
    ],
    side: [
      'Shiriti klikues i përzgjedhjes së modulit (#1 · W×D) dhe muri me wallBrickHatch',
      'Prerja e konzolës së poshtme (45 cm) me sirtar/shina ose kanat poshtë',
      'Prerja e panelit akustik prapa TV + kllapa VESA + ekrani TV + aureola LED prapa panelit',
      'Prerja e dollapëve të sipërm (35 cm) me rafte, pina dhe kanat 1.8 cm + vizorja vertikale e lartësisë',
    ],
  },
};

export function computeNonClippingSvgHeight(params: {
  maxVerticalCm: number;
  scale: number;
  armCount?: number;
  topHeaderMarginPx?: number;
  bottomRulerAndLegendMarginPx?: number;
  minBandHeightPx?: number;
}): { bandHeightPx: number; totalHeightPx: number } {
  const topM = params.topHeaderMarginPx ?? CAD_2D_STANDARD.margins.sideHeaderTopPx;
  const botM = params.bottomRulerAndLegendMarginPx ?? CAD_2D_STANDARD.margins.bottomRulerAndLegendPx;
  const minBand = params.minBandHeightPx ?? CAD_2D_STANDARD.margins.minSideBandHeightPx;
  const bandHeightPx = Math.max(minBand, Math.ceil(params.maxVerticalCm * params.scale + topM + botM));
  const arms = Math.max(1, params.armCount ?? 1);
  return {
    bandHeightPx,
    totalHeightPx: Math.max(bandHeightPx, arms * bandHeightPx + 24),
  };
}

export function computeUniformShelfPositions(
  startCoord: number,
  endCoord: number,
  count: number
): number[] {
  if (count <= 0) return [];
  const span = endCoord - startCoord;
  return Array.from({ length: count }, (_, idx) => startCoord + ((idx + 1) * span) / (count + 1));
}

export function computeDoorSwingArcPath(params: {
  hingeX: number;
  frontY: number;
  leafW: number;
  isLeftDoor: boolean;
  depthSign?: 1 | -1;
}): {
  openLine: { x1: number; y1: number; x2: number; y2: number };
  arcPath: string;
} {
  const { hingeX, frontY, leafW, isLeftDoor, depthSign = 1 } = params;
  const safeR = Math.max(2, leafW);
  const freeX = isLeftDoor ? hingeX + safeR : hingeX - safeR;
  const openY = frontY + depthSign * safeR;
  const sweepFlag =
    depthSign === 1 ? (isLeftDoor ? 1 : 0) : isLeftDoor ? 0 : 1;
  return {
    openLine: { x1: hingeX, y1: frontY, x2: hingeX, y2: openY },
    arcPath: `M ${freeX} ${frontY} A ${safeR} ${safeR} 0 0 ${sweepFlag} ${hingeX} ${openY}`,
  };
}

export const DEFAULT_CABINET_LEGEND_ITEMS: Cad2dLegendItemSpec[] = [
  {
    id: 'rod',
    kind: 'line',
    color: CAD_2D_STANDARD.palette.hangingRodStroke,
    label: 'Shufër varëse (paralel me murin)',
  },
  {
    id: 'swing',
    kind: 'arc',
    color: CAD_2D_STANDARD.palette.swingArcStroke,
    label: 'Hapja e kanatave 90°',
  },
  {
    id: 'drawer',
    kind: 'dashedRect',
    color: CAD_2D_STANDARD.palette.drawerAccent,
    label: 'Kutia e sirtarit & Pull-out',
  },
  {
    id: 'divider',
    kind: 'solidRect',
    color: CAD_2D_STANDARD.palette.hdfFill,
    label: 'Ndarës & Anësore 1.8 cm',
  },
];

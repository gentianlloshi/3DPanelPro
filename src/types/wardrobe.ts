/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HANDLE_METAS, type CabinetMaterial, type HandleType } from './kitchen';

export type WardrobeDoorSystem = 'Hinged' | 'Sliding' | 'Open';

export type WardrobeInteriorKind =
  | 'HangLong'
  | 'HangShort'
  | 'HangDouble'
  | 'Shelves'
  | 'Drawers'
  | 'ShoeRack'
  | 'Empty';

export type WardrobeDoorStyle =
  | 'Flat'
  | 'Shaker'
  | 'Glass'
  | 'Slatted'
  | 'Mirror'
  | 'Arched'
  | 'PartialFluted'
  | 'BlackFrameGlass'
  | 'TwoTone'
  | 'MilledInlay';

export type WardrobeHandleType =
  | HandleType
  | 'LongVerticalBar'
  | 'RingPull'
  | 'HalfMoon'
  | 'Butterfly';

export type WardrobeFinishType = 'melamine' | 'painted_mdf' | 'veneer' | 'glass' | 'fabric';
export type WardrobePartShape = 'rect' | 'arched' | 'curved';

export type WardrobeLedZoneKind =
  | 'inside_hanging'
  | 'shelf_edge'
  | 'vertical_profile'
  | 'under_bridge_niche';

export type WardrobeLayoutShape = 'Straight' | 'LShape' | 'UShape';

export type WardrobeModulePresetKind =
  | 'HangLong'
  | 'HangDouble'
  | 'Shelves'
  | 'Drawers'
  | 'ShoeRack'
  | 'Mixed'
  | 'Corner'
  | 'TopBox'
  | 'OpenTower'
  | 'GlassVitrine'
  | 'WalkInCorner'
  | 'ScribeFiller'
  | 'BedBridge'
  | 'IntegratedDesk'
  | 'VanityTable'
  | 'TvTower'
  | 'Nightstand';

export interface WardrobeInteriorZone {
  id: string;
  kind: WardrobeInteriorKind;
  heightCm: number;
  shelfCount?: number;
  drawerCount?: number;
  frontType?: 'internal' | 'external';
}

export interface WardrobeBay {
  id: string;
  widthCm: number;
  zones: WardrobeInteriorZone[];
}

export interface WardrobeTopRow {
  id: string;
  heightCm: number;
  doorCount: number;
  doorStyle?: WardrobeDoorStyle;
  material?: CabinetMaterial;
}

export interface WardrobeCompositeSpec {
  bridgeClearanceCm?: number; // height from floor to underside of bridge (e.g. 145 cm)
  bedWidthCm?: number; // e.g. 160 or 180 cm
  hasUpholsteredPanel?: boolean;
  upholsteredColor?: string;
  hasBedDrawers?: boolean;
  hasMirrorLed?: boolean;
  mirrorShape?: 'rect' | 'round';
  hasStool?: boolean;
  hasFloatingShelves?: boolean;
  hasCornice?: boolean;
}

export interface WardrobeModule {
  id: string;
  presetKind?: WardrobeModulePresetKind;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  plinthCm: number;
  topBoxCm: number; // total topbox height; synced with topRows when topRows present
  topRows?: WardrobeTopRow[];
  doorSystem: WardrobeDoorSystem;
  doorCount: number; // 1–4 (Hinged), 2–4 (Sliding), 0 (Open)
  doorStyle: WardrobeDoorStyle;
  handle: WardrobeHandleType;
  material?: CabinetMaterial;
  secondaryMaterial?: CabinetMaterial;
  finishType?: WardrobeFinishType;
  hasCurvedEnd?: boolean;
  plinthSideMode?: 'onPlinth' | 'sidesToFloor';
  interior: WardrobeInteriorZone[];
  verticalDividers: number; // 0–3
  bays?: WardrobeBay[];
  hasLedStrip: boolean;
  ledSensor: boolean;
  ledZones?: WardrobeLedZoneKind[];
  composite?: WardrobeCompositeSpec;
}

export interface WardrobeConfig {
  kind: 'wardrobe';
  projectId?: string;
  wallLengthCm: number;
  roomHeightCm: number;
  layoutShape: WardrobeLayoutShape;
  globalDoorSystem: WardrobeDoorSystem;
  globalDoorStyle: WardrobeDoorStyle;
  globalHandle: WardrobeHandleType;
  globalMaterial: CabinetMaterial;
  modulesA: WardrobeModule[];
  modulesB: WardrobeModule[];
  modulesC: WardrobeModule[];
}

export const WARDROBE_PRODUCTION_STANDARDS = {
  carcassThicknessMm: 18,
  carcassThicknessCm: 1.8,
  backThicknessMm: 4,
  backGrooveWidthMm: 4,
  backGrooveDepthMm: 8,
  backGrooveSetbackMm: 14, // N-06: distance from rear edge to groove
  backOversizeMm: 12,
  edgeVisibleMm: 2,
  edgeInternalMm: 0.4,
  plinthSetbackCm: 3, // N-07: unified front setback
  defaultDepthCm: 60,
  minDepthCm: 35, // allows scribe/desk/nightstand, closed wardrobe validated >=45 (or sliding dynamic)
  closedMinDepthCm: 45,
  maxDepthCm: 75,
  defaultHeightCm: 240,
  minHeightCm: 70, // allows Nightstand/Desk bases, full wardrobes >= 180/200
  fullModuleMinHeightCm: 200,
  maxHeightCm: 280,
  defaultTopBoxCm: 0,
  minTopBoxCm: 20,
  maxTopBoxCm: 60,
  defaultPlinthCm: 6,
  minPlinthCm: 0,
  maxPlinthCm: 15,
  defaultWidthCm: 60,
  minWidthCm: 10, // allows ScribeFiller 5–20 cm, standard modules >= 45
  standardMinWidthCm: 45,
  maxWidthCm: 220, // allows BedBridge spanning 160–220 cm
  standardMaxWidthCm: 120,
  defaultRoomHeightCm: 265,
  doorGapBetweenMm: 2, // N-15
  doorEdgeRevealMm: 1, // N-15
  doorRevealMm: 3,
  system32StepMm: 32,
  system32StepCm: 3.2,
  system32FrontSetbackMm: 37,
  hingeCupDiameterMm: 35,
  hingeCupDepthMm: 12.5,
  hingeEdgeOffsetMm: 22,
  maxUnbracedShelfCm: 80,
  maxUnbracedRodCm: 100,
  maxHingedDoorWidthCm: 60,
  antiTipHeightThresholdCm: 180,
  antiTipBracketsPerModule: 2,
  slidingOverlapCm: 3,
  slidingRailDepthCm: 4.5,
  slidingMinDepthCm: 45,
  slidingHangClearanceCm: 50, // N-08 internal clear depth when hanging rod present
  minShortHangCm: 100,
  minLongHangCm: 150,
  maxRodHeightFromFloorCm: 190,
  minShelfSpacingCm: 30,
  maxShelfSpacingCm: 35,
  drawerFrontMinCm: 18,
  drawerFrontMaxCm: 25,
  drawerGapMm: 3,
  drawerRunnerLengthsCm: [40, 45, 50, 55] as const,
} as const;

export interface WardrobeModuleMeta {
  kind: WardrobeModulePresetKind;
  typeId: string;
  label: string;
  description: string;
  defaultWidthCm: number;
  minWidthCm: number;
  maxWidthCm: number;
  allowedWidthsCm: number[];
  category: 'wardrobe' | 'specialty' | 'composite';
}

export const WARDROBE_MODULE_METAS: Record<WardrobeModulePresetKind, WardrobeModuleMeta> = {
  HangLong: {
    kind: 'HangLong',
    typeId: 'WRD_HANG_LONG',
    label: 'Varëse e Gjatë',
    description: '1 shufër për pallto / fustane (≥150 cm) + raft i sipërm',
    defaultWidthCm: 80,
    minWidthCm: 60,
    maxWidthCm: 120,
    allowedWidthsCm: [60, 80, 90, 100, 120],
    category: 'wardrobe',
  },
  HangDouble: {
    kind: 'HangDouble',
    typeId: 'WRD_HANG_DOUBLE',
    label: 'Varëse e Dyfishtë',
    description: 'Dy shufra varëse (lart 100 cm, poshtë 90 cm) + raft sipër',
    defaultWidthCm: 80,
    minWidthCm: 60,
    maxWidthCm: 120,
    allowedWidthsCm: [60, 80, 90, 100, 120],
    category: 'wardrobe',
  },
  Shelves: {
    kind: 'Shelves',
    typeId: 'WRD_SHELVES',
    label: 'Rafte Rrobash',
    description: '5–6 rafte me hapa 32–35 cm për rroba të palosura',
    defaultWidthCm: 60,
    minWidthCm: 45,
    maxWidthCm: 100,
    allowedWidthsCm: [45, 50, 60, 80, 100],
    category: 'wardrobe',
  },
  Drawers: {
    kind: 'Drawers',
    typeId: 'WRD_DRAWERS',
    label: 'Bllok Sirtarësh',
    description: 'Sirtarë të jashtëm ose të brendshëm + zonë sipër',
    defaultWidthCm: 60,
    minWidthCm: 45,
    maxWidthCm: 100,
    allowedWidthsCm: [45, 50, 60, 80, 100],
    category: 'wardrobe',
  },
  ShoeRack: {
    kind: 'ShoeRack',
    typeId: 'WRD_SHOE_RACK',
    label: 'Raft Këpucësh',
    description: 'Rafte të pjerrëta 20–25 cm secili + raft sipër',
    defaultWidthCm: 80,
    minWidthCm: 60,
    maxWidthCm: 100,
    allowedWidthsCm: [60, 80, 90, 100],
    category: 'wardrobe',
  },
  Mixed: {
    kind: 'Mixed',
    typeId: 'WRD_MULTI_BAY',
    label: 'Multi-Bay (I Përzier)',
    description: 'Hapësira vertikale të pavarura (p.sh. varëse majtas + rafte/sirtarë djathtas)',
    defaultWidthCm: 100,
    minWidthCm: 80,
    maxWidthCm: 120,
    allowedWidthsCm: [80, 90, 100, 110, 120],
    category: 'wardrobe',
  },
  Corner: {
    kind: 'Corner',
    typeId: 'WRD_CORNER',
    label: 'Modul Qosheje (L/U)',
    description: '100 cm fiks me dy krahë varëse për konfigurime L / U',
    defaultWidthCm: 100,
    minWidthCm: 100,
    maxWidthCm: 100,
    allowedWidthsCm: [100],
    category: 'wardrobe',
  },
  TopBox: {
    kind: 'TopBox',
    typeId: 'WRD_TOPBOX',
    label: 'Dollap me TopBox',
    description: 'Modul i lartë me rresht të sipërm 1–2 nivele të pavarura',
    defaultWidthCm: 80,
    minWidthCm: 45,
    maxWidthCm: 120,
    allowedWidthsCm: [45, 60, 80, 90, 100, 120],
    category: 'wardrobe',
  },
  OpenTower: {
    kind: 'OpenTower',
    typeId: 'WRD_OPEN_TOWER',
    label: 'Kullë e Hapur + LED',
    description: 'Kullë anësore e hapur me rafte ekspozuese, LED dhe skaj opsional të rrumbullakosur',
    defaultWidthCm: 45,
    minWidthCm: 35,
    maxWidthCm: 80,
    allowedWidthsCm: [35, 40, 45, 50, 60, 80],
    category: 'specialty',
  },
  GlassVitrine: {
    kind: 'GlassVitrine',
    typeId: 'WRD_GLASS_VITRINE',
    label: 'Vitrinë Xhami',
    description: 'Vitrinë me xham të plotë / kornizë të zezë, LED dhe sirtarë poshtë',
    defaultWidthCm: 80,
    minWidthCm: 45,
    maxWidthCm: 120,
    allowedWidthsCm: [45, 60, 80, 90, 100],
    category: 'specialty',
  },
  WalkInCorner: {
    kind: 'WalkInCorner',
    typeId: 'WRD_WALKIN_CORNER',
    label: 'Walk-in L / Qoshe',
    description: 'Qoshe Walk-in me krahë të hapur / xhami dhe ndriçim të integruar',
    defaultWidthCm: 100,
    minWidthCm: 90,
    maxWidthCm: 120,
    allowedWidthsCm: [90, 100, 120],
    category: 'specialty',
  },
  ScribeFiller: {
    kind: 'ScribeFiller',
    typeId: 'WRD_SCRIBE_FILLER',
    label: 'Mbyllje Nikë (Scribe)',
    description: 'Panel mbyllës 5–20 cm për puthitje në mur / nikë deri në tavan',
    defaultWidthCm: 10,
    minWidthCm: 5,
    maxWidthCm: 20,
    allowedWidthsCm: [5, 8, 10, 12, 15, 20],
    category: 'specialty',
  },
  BedBridge: {
    kind: 'BedBridge',
    typeId: 'COMP_BED_BRIDGE',
    label: 'Urë mbi Shtrat (C1)',
    description: 'Urë sipër shtratit me kabinete, nikë të tapicuar, LED poshtë & sirtarë shtrati',
    defaultWidthCm: 180,
    minWidthCm: 140,
    maxWidthCm: 220,
    allowedWidthsCm: [140, 160, 180, 200, 220],
    category: 'composite',
  },
  IntegratedDesk: {
    kind: 'IntegratedDesk',
    typeId: 'COMP_DESK',
    label: 'Tavolinë Pune (C2)',
    description: 'Tavolinë pune e integruar me rafte lundruese, sirtarë dhe kabinete sipër',
    defaultWidthCm: 110,
    minWidthCm: 80,
    maxWidthCm: 160,
    allowedWidthsCm: [80, 100, 110, 120, 140],
    category: 'composite',
  },
  VanityTable: {
    kind: 'VanityTable',
    typeId: 'COMP_VANITY',
    label: 'Tavolinë Tualeti (C3)',
    description: 'Tavolinë tualeti me pasqyrë LED (e rrumbullakët/drejtkëndëshe), sirtarë dhe stol',
    defaultWidthCm: 100,
    minWidthCm: 70,
    maxWidthCm: 140,
    allowedWidthsCm: [70, 80, 90, 100, 120],
    category: 'composite',
  },
  TvTower: {
    kind: 'TvTower',
    typeId: 'COMP_TV_TOWER',
    label: 'Kullë TV Klasike (C4)',
    description: 'Nikë televizori midis dollapëve me sirtarë poshtë, kabinete dhe kornishë',
    defaultWidthCm: 120,
    minWidthCm: 90,
    maxWidthCm: 160,
    allowedWidthsCm: [90, 100, 120, 140, 160],
    category: 'composite',
  },
  Nightstand: {
    kind: 'Nightstand',
    typeId: 'COMP_NIGHTSTAND',
    label: 'Komodinë e Integruar (C5)',
    description: 'Komodinë e integruar me 2 sirtarë + raft/LED sipër anash shtratit',
    defaultWidthCm: 50,
    minWidthCm: 40,
    maxWidthCm: 70,
    allowedWidthsCm: [40, 45, 50, 60],
    category: 'composite',
  },
};

export const WARDROBE_INTERIOR_LABELS: Record<WardrobeInteriorKind, string> = {
  HangLong: 'Varëse e Gjatë',
  HangShort: 'Varëse e Shkurtër',
  HangDouble: 'Varëse e Dyfishtë',
  Shelves: 'Rafte të Palosura',
  Drawers: 'Sirtarë',
  ShoeRack: 'Raft Këpucësh',
  Empty: 'Hapësirë e Lirë',
};

export const WARDROBE_DOOR_STYLE_LABELS: Record<WardrobeDoorStyle, string> = {
  Flat: 'E Sheshtë (Flat)',
  Shaker: 'Kornizë Shaker',
  Glass: 'Xham me Kornizë',
  BlackFrameGlass: 'Xham Kornizë e Zezë',
  Slatted: 'Me Brinjë (Slatted)',
  PartialFluted: 'Brinjë të Pjesshme',
  Arched: 'Me Hark / Kontur (Arched)',
  TwoTone: 'Dy Ngjyra (Two-Tone)',
  MilledInlay: 'Frezim & Inlay Metalik',
  Mirror: 'Pasqyrë (Mirror)',
};

export const WARDROBE_HANDLE_METAS: Record<
  WardrobeHandleType,
  { label: string; desc: string }
> = {
  ...HANDLE_METAS,
  LongVerticalBar: {
    label: 'Shufër e Gjatë Vertikale',
    desc: 'Pullë e gjatë vertikale (90–140 cm) për kanata të larta dollapi',
  },
  RingPull: {
    label: 'Pullë Rrethore (Ring)',
    desc: 'Dorezë dekorative rrethore / unazë e frezuar',
  },
  HalfMoon: {
    label: 'Pullë Gjysmëhënë (Half-Moon)',
    desc: 'Gjysmëhënë e bashkuar në çiftin e kanatave',
  },
  Butterfly: {
    label: 'Pullë Dekorative Fluture',
    desc: 'Dorezë tematike për dhoma fëmijësh / dyer me hark',
  },
};

export const WARDROBE_FINISH_LABELS: Record<WardrobeFinishType, string> = {
  melamine: 'Melaminë 18 mm (Fletë)',
  painted_mdf: 'MDF i Lyer (m² + CNC)',
  veneer: 'Rimeso Natyrale (Veneer)',
  glass: 'Xham i Temperuar',
  fabric: 'Panel i Tapicuar',
};

export const WARDROBE_LED_ZONE_LABELS: Record<WardrobeLedZoneKind, string> = {
  inside_hanging: 'L1 · Brenda varëses / tavanit',
  shelf_edge: 'L2 · Buzë rafti',
  vertical_profile: 'L3 · Profil vertikal anash',
  under_bridge_niche: 'L4 · Nën urë / nikë / pasqyrë',
};

export const WARDROBE_DOOR_SYSTEM_LABELS: Record<WardrobeDoorSystem, string> = {
  Hinged: 'Me Mentesha (Hinged)',
  Sliding: 'Rrëshqitëse (Sliding)',
  Open: 'I Hapur (Pa Dyer)',
};

export function isWardrobeCompositeKind(kind?: WardrobeModulePresetKind): boolean {
  return (
    kind === 'BedBridge' ||
    kind === 'IntegratedDesk' ||
    kind === 'VanityTable' ||
    kind === 'TvTower' ||
    kind === 'Nightstand'
  );
}

export function getModuleTopBoxTotalCm(mod: Pick<WardrobeModule, 'topBoxCm' | 'topRows'>): number {
  if (mod.topRows && mod.topRows.length > 0) {
    return Math.round(mod.topRows.reduce((s, r) => s + r.heightCm, 0) * 10) / 10;
  }
  return mod.topBoxCm ?? 0;
}

export function getWardrobeInternalHeightCm(
  heightCm: number,
  plinthCm: number,
  topBoxCm: number
): number {
  const carcassHeightCm = heightCm - plinthCm - topBoxCm;
  return Math.round((carcassHeightCm - 2 * WARDROBE_PRODUCTION_STANDARDS.carcassThicknessCm) * 10) / 10;
}

/**
 * N-09: Real sum of interior zone heights accounting for (zones.length - 1) × 1.8 cm horizontal divider boards
 */
export function getZonesDividerThicknessCm(zoneCount: number): number {
  return Math.round(Math.max(0, zoneCount - 1) * WARDROBE_PRODUCTION_STANDARDS.carcassThicknessCm * 10) / 10;
}

export function getBayZonesTotalHeightCm(zones: WardrobeInteriorZone[]): number {
  const zonesOnly = zones.reduce((s, z) => s + (z.heightCm || 0), 0);
  return Math.round((zonesOnly + getZonesDividerThicknessCm(zones.length)) * 10) / 10;
}

export function getHingeCountForDoorHeightCm(doorHeightCm: number): number {
  if (doorHeightCm <= 90) return 2;
  if (doorHeightCm <= 150) return 3;
  if (doorHeightCm <= 200) return 4;
  if (doorHeightCm <= 240) return 5;
  return 6;
}

/**
 * N-10: Runner lengths 40/45/50/55 constrained strictly <= depthCm - 5 cm
 */
export function getDrawerRunnerLengthCm(depthCm: number): number {
  const maxAllowed = depthCm - 5;
  const candidates = [...WARDROBE_PRODUCTION_STANDARDS.drawerRunnerLengthsCm].reverse();
  return candidates.find((len) => len <= maxAllowed) ?? 40;
}

/**
 * N-08: Dynamic minimum depth for Sliding doors based on track count and hanging rod clearance
 */
export function getSlidingRequiredDepthCm(
  doorCount: number,
  hasHangingZone: boolean
): number {
  const tracks = Math.max(2, Math.min(4, doorCount));
  const railDepthCm = tracks * WARDROBE_PRODUCTION_STANDARDS.slidingRailDepthCm;
  if (hasHangingZone) {
    // 50 cm internal hanging clearance + rail depth (e.g., 2 tracks -> 59 cm)
    return Math.ceil(WARDROBE_PRODUCTION_STANDARDS.slidingHangClearanceCm + railDepthCm);
  }
  return tracks >= 3 ? 45 + (tracks - 2) * 5 : WARDROBE_PRODUCTION_STANDARDS.slidingMinDepthCm;
}

export function getDefaultDoorCount(widthCm: number, doorSystem: WardrobeDoorSystem): number {
  if (doorSystem === 'Open') return 0;
  if (doorSystem === 'Sliding') {
    return widthCm >= 110 ? 3 : 2;
  }
  return Math.max(1, Math.min(4, Math.ceil(widthCm / 60)));
}

export function getHingedDoorWidthMm(totalWidthMm: number, doorCount: number): number {
  const n = Math.max(1, doorCount);
  const g = WARDROBE_PRODUCTION_STANDARDS.doorGapBetweenMm; // 2mm
  const r = WARDROBE_PRODUCTION_STANDARDS.doorEdgeRevealMm; // 1mm
  return Math.round((totalWidthMm - (n - 1) * g - 2 * r) / n);
}

export function buildDefaultInteriorForPreset(
  preset: WardrobeModulePresetKind,
  internalHeightCm: number
): WardrobeInteriorZone[] {
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const uid = () => crypto.randomUUID().slice(0, 8);
  const div = WARDROBE_PRODUCTION_STANDARDS.carcassThicknessCm; // 1.8 cm

  if (preset === 'HangLong' || preset === 'Corner' || preset === 'WalkInCorner') {
    const usable = round1(internalHeightCm - div);
    const hangH = Math.max(150, round1(usable - 40));
    const topH = Math.max(10, round1(usable - hangH));
    return [
      { id: `z_${uid()}`, kind: 'HangLong', heightCm: hangH },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: topH, shelfCount: 1 },
    ];
  }

  if (preset === 'HangDouble') {
    const usable = round1(internalHeightCm - div);
    const topShelf = Math.max(20, round1(usable - 190));
    const doubleH = round1(usable - topShelf);
    return [
      { id: `z_${uid()}`, kind: 'HangDouble', heightCm: doubleH },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: topShelf, shelfCount: 1 },
    ];
  }

  if (preset === 'Shelves' || preset === 'OpenTower') {
    return [
      {
        id: `z_${uid()}`,
        kind: 'Shelves',
        heightCm: round1(internalHeightCm),
        shelfCount: preset === 'OpenTower' ? 6 : 5,
      },
    ];
  }

  if (preset === 'Drawers') {
    const usable = round1(internalHeightCm - div);
    const drawerH = Math.min(86, round1(usable * 0.38));
    const shelfH = round1(usable - drawerH);
    return [
      { id: `z_${uid()}`, kind: 'Drawers', heightCm: drawerH, drawerCount: 4, frontType: 'external' },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: shelfH, shelfCount: 3 },
    ];
  }

  if (preset === 'GlassVitrine') {
    const usable = round1(internalHeightCm - div);
    const drawerH = 44;
    const shelfH = round1(usable - drawerH);
    return [
      { id: `z_${uid()}`, kind: 'Drawers', heightCm: drawerH, drawerCount: 2, frontType: 'external' },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: shelfH, shelfCount: 4 },
    ];
  }

  if (preset === 'ShoeRack') {
    const usable = round1(internalHeightCm - div);
    const shoeH = Math.min(130, round1(usable * 0.56));
    const shelfH = round1(usable - shoeH);
    return [
      { id: `z_${uid()}`, kind: 'ShoeRack', heightCm: shoeH, shelfCount: 5 },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: shelfH, shelfCount: 2 },
    ];
  }

  if (preset === 'Mixed') {
    const usable = round1(internalHeightCm - 2 * div);
    const drawerH = 44;
    const hangH = Math.min(125, round1(usable - drawerH - 45));
    const topH = Math.max(10, round1(usable - drawerH - hangH));
    return [
      { id: `z_${uid()}`, kind: 'Drawers', heightCm: drawerH, drawerCount: 2, frontType: 'internal' },
      { id: `z_${uid()}`, kind: 'HangShort', heightCm: hangH },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: topH, shelfCount: 1 },
    ];
  }

  if (preset === 'ScribeFiller') {
    return [{ id: `z_${uid()}`, kind: 'Empty', heightCm: round1(internalHeightCm) }];
  }

  if (preset === 'BedBridge') {
    const usable = round1(internalHeightCm - div);
    const lowerH = Math.min(148, round1(usable * 0.64));
    const upperH = Math.max(20, round1(usable - lowerH));
    return [
      { id: `z_${uid()}`, kind: 'Empty', heightCm: lowerH },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: upperH, shelfCount: 1 },
    ];
  }

  if (preset === 'IntegratedDesk' || preset === 'VanityTable') {
    const usable = round1(internalHeightCm - div);
    const lowerH = Math.min(162, round1(usable * 0.72));
    const upperH = Math.max(20, round1(usable - lowerH));
    return [
      { id: `z_${uid()}`, kind: 'Empty', heightCm: lowerH },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: upperH, shelfCount: 1 },
    ];
  }

  if (preset === 'TvTower') {
    const usable = round1(internalHeightCm - 2 * div);
    const consoleH = 52;
    const tvNicheH = Math.min(110, Math.max(70, round1(usable - consoleH - 42)));
    const upperH = Math.max(20, round1(usable - consoleH - tvNicheH));
    return [
      { id: `z_${uid()}`, kind: 'Drawers', heightCm: consoleH, drawerCount: 2, frontType: 'external' },
      { id: `z_${uid()}`, kind: 'Empty', heightCm: tvNicheH },
      { id: `z_${uid()}`, kind: 'Shelves', heightCm: upperH, shelfCount: 1 },
    ];
  }

  if (preset === 'Nightstand') {
    const usable = round1(internalHeightCm - div);
    const drH = Math.max(24, round1(usable * 0.66));
    const cubbyH = Math.max(12, round1(usable - drH));
    return [
      { id: `z_${uid()}`, kind: 'Drawers', heightCm: drH, drawerCount: 2, frontType: 'external' },
      { id: `z_${uid()}`, kind: 'Empty', heightCm: cubbyH },
    ];
  }

  // TopBox preset -> HangShort + Shelves
  const usable = round1(internalHeightCm - div);
  const hangH = Math.max(105, round1(usable * 0.65));
  const shelfH = Math.max(10, round1(usable - hangH));
  return [
    { id: `z_${uid()}`, kind: 'HangShort', heightCm: hangH },
    { id: `z_${uid()}`, kind: 'Shelves', heightCm: shelfH, shelfCount: 2 },
  ];
}

export function buildDefaultBaysForPreset(
  preset: WardrobeModulePresetKind,
  widthCm: number,
  verticalDividers: number,
  internalHeightCm: number
): WardrobeBay[] {
  const uid = () => crypto.randomUUID().slice(0, 8);
  const baysCount = Math.max(1, verticalDividers + 1);

  if (preset === 'Mixed' && baysCount === 2) {
    const leftW = Math.round(widthCm * 0.55);
    const rightW = Math.round((widthCm - leftW) * 10) / 10;
    const usable2 = Math.round((internalHeightCm - 1.8) * 10) / 10;
    const hangH = Math.min(145, Math.round((usable2 - 36) * 10) / 10);
    const topLeft = Math.max(15, Math.round((usable2 - hangH) * 10) / 10);

    const drawerH = 68;
    const shelfRight = Math.max(20, Math.round((usable2 - drawerH) * 10) / 10);

    return [
      {
        id: `bay_${uid()}`,
        widthCm: leftW,
        zones: [
          { id: `z_${uid()}`, kind: 'HangShort', heightCm: hangH },
          { id: `z_${uid()}`, kind: 'Shelves', heightCm: topLeft, shelfCount: 1 },
        ],
      },
      {
        id: `bay_${uid()}`,
        widthCm: rightW,
        zones: [
          { id: `z_${uid()}`, kind: 'Drawers', heightCm: drawerH, drawerCount: 4, frontType: 'internal' },
          { id: `z_${uid()}`, kind: 'Shelves', heightCm: shelfRight, shelfCount: 4 },
        ],
      },
    ];
  }

  const baseW = Math.round((widthCm / baysCount) * 10) / 10;
  return Array.from({ length: baysCount }).map((_, idx) => ({
    id: `bay_${uid()}`,
    widthCm:
      idx === baysCount - 1
        ? Math.round((widthCm - baseW * (baysCount - 1)) * 10) / 10
        : baseW,
    zones: buildDefaultInteriorForPreset(preset, internalHeightCm),
  }));
}

export function fitZonesToInternalHeight(
  zones: WardrobeInteriorZone[],
  targetInternalHeightCm: number
): WardrobeInteriorZone[] {
  const round1 = (n: number) => Math.round(n * 10) / 10;
  if (zones.length === 0) {
    return [{ id: `z_${crypto.randomUUID().slice(0, 8)}`, kind: 'Empty', heightCm: round1(targetInternalHeightCm) }];
  }
  const usableTarget = Math.max(10 * zones.length, round1(targetInternalHeightCm - getZonesDividerThicknessCm(zones.length)));
  const currentSum = zones.reduce((acc, z) => acc + z.heightCm, 0);
  if (currentSum <= 0) {
    const each = round1(usableTarget / zones.length);
    return zones.map((z, idx) => ({
      ...z,
      heightCm:
        idx === zones.length - 1
          ? Math.max(10, round1(usableTarget - each * (zones.length - 1)))
          : each,
    }));
  }
  const ratio = usableTarget / currentSum;
  let running = 0;
  return zones.map((z, idx) => {
    if (idx === zones.length - 1) {
      return { ...z, heightCm: Math.max(10, round1(usableTarget - running)) };
    }
    const scaled = Math.max(10, round1(z.heightCm * ratio));
    running += scaled;
    return { ...z, heightCm: scaled };
  });
}

export function fitBayWidthsToModule(bays: WardrobeBay[], targetWidthCm: number): WardrobeBay[] {
  if (bays.length === 0) return [];
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const currentSum = bays.reduce((s, b) => s + b.widthCm, 0);
  if (currentSum <= 0) {
    const each = round1(targetWidthCm / bays.length);
    return bays.map((b, i) => ({
      ...b,
      widthCm: i === bays.length - 1 ? round1(targetWidthCm - each * (bays.length - 1)) : each,
    }));
  }
  const ratio = targetWidthCm / currentSum;
  let running = 0;
  return bays.map((b, i) => {
    if (i === bays.length - 1) {
      return { ...b, widthCm: Math.max(15, round1(targetWidthCm - running)) };
    }
    const nextW = Math.max(15, round1(b.widthCm * ratio));
    running += nextW;
    return { ...b, widthCm: nextW };
  });
}

export function getEffectiveModuleBays(mod: WardrobeModule): WardrobeBay[] {
  if (mod.bays && mod.bays.length > 0) {
    return mod.bays;
  }
  const baysCount = Math.max(1, (mod.verticalDividers ?? 0) + 1);
  const round1 = (n: number) => Math.round(n * 10) / 10;
  const eachW = round1(mod.widthCm / baysCount);
  return Array.from({ length: baysCount }).map((_, idx) => ({
    id: `${mod.id}_bay_${idx + 1}`,
    widthCm: idx === baysCount - 1 ? round1(mod.widthCm - eachW * (baysCount - 1)) : eachW,
    zones: mod.interior,
  }));
}

export function createWardrobeModule(
  preset: WardrobeModulePresetKind,
  overrides: Partial<WardrobeModule> = {}
): WardrobeModule {
  const meta = WARDROBE_MODULE_METAS[preset];
  const widthCm = overrides.widthCm ?? meta.defaultWidthCm;
  const defaultH =
    preset === 'Nightstand'
      ? 72
      : WARDROBE_PRODUCTION_STANDARDS.defaultHeightCm;
  const heightCm = overrides.heightCm ?? defaultH;
  const defaultD =
    preset === 'OpenTower' || preset === 'Nightstand'
      ? 45
      : WARDROBE_PRODUCTION_STANDARDS.defaultDepthCm;
  const depthCm = overrides.depthCm ?? defaultD;
  const plinthCm = overrides.plinthCm ?? (preset === 'ScribeFiller' ? 0 : WARDROBE_PRODUCTION_STANDARDS.defaultPlinthCm);

  const topRows: WardrobeTopRow[] | undefined =
    overrides.topRows ??
    (preset === 'TopBox'
      ? [
          {
            id: `tr_${crypto.randomUUID().slice(0, 6)}`,
            heightCm: 40,
            doorCount: getDefaultDoorCount(widthCm, 'Hinged'),
          },
        ]
      : undefined);

  const topBoxCm =
    overrides.topBoxCm ??
    (topRows ? topRows.reduce((s, r) => s + r.heightCm, 0) : WARDROBE_PRODUCTION_STANDARDS.defaultTopBoxCm);

  const defaultDoorSys: WardrobeDoorSystem =
    preset === 'OpenTower' || preset === 'ScribeFiller'
      ? 'Open'
      : 'Hinged';
  const doorSystem = overrides.doorSystem ?? defaultDoorSys;
  const doorCount = overrides.doorCount ?? getDefaultDoorCount(widthCm, doorSystem);
  const internalH = getWardrobeInternalHeightCm(heightCm, plinthCm, topBoxCm);
  const verticalDividers =
    overrides.verticalDividers ??
    (preset === 'ScribeFiller' || preset === 'OpenTower' || isWardrobeCompositeKind(preset)
      ? 0
      : widthCm > 80
        ? 1
        : 0);

  const bays =
    overrides.bays ??
    buildDefaultBaysForPreset(preset, widthCm, verticalDividers, internalH);
  const interior = overrides.interior ?? bays[0]?.zones ?? buildDefaultInteriorForPreset(preset, internalH);

  const defaultComposite: WardrobeCompositeSpec | undefined =
    preset === 'BedBridge'
      ? {
          bridgeClearanceCm: 150,
          bedWidthCm: widthCm,
          hasUpholsteredPanel: true,
          upholsteredColor: '#475569',
          hasBedDrawers: true,
        }
      : preset === 'IntegratedDesk'
        ? {
            bridgeClearanceCm: 75,
            hasFloatingShelves: true,
          }
        : preset === 'VanityTable'
          ? {
              bridgeClearanceCm: 76,
              hasMirrorLed: true,
              mirrorShape: 'round',
              hasStool: true,
            }
          : preset === 'TvTower'
            ? {
                bridgeClearanceCm: 60,
                hasCornice: true,
              }
            : undefined;

  const hasLedStrip = overrides.hasLedStrip ?? true;
  const defaultLedZones: WardrobeLedZoneKind[] =
    overrides.ledZones ??
    (preset === 'OpenTower' || preset === 'GlassVitrine'
      ? ['vertical_profile', 'shelf_edge']
      : isWardrobeCompositeKind(preset)
        ? ['under_bridge_niche', 'shelf_edge']
        : ['inside_hanging']);

  return {
    id: overrides.id ?? `wrd_${crypto.randomUUID().slice(0, 8)}`,
    presetKind: preset,
    widthCm,
    heightCm,
    depthCm,
    plinthCm,
    topBoxCm,
    topRows,
    doorSystem,
    doorCount,
    doorStyle:
      overrides.doorStyle ??
      (preset === 'GlassVitrine' ? 'BlackFrameGlass' : 'Flat'),
    handle: overrides.handle ?? 'LinearBar',
    material: overrides.material ?? 'OakWood',
    secondaryMaterial: overrides.secondaryMaterial,
    finishType: overrides.finishType ?? (preset === 'GlassVitrine' ? 'glass' : 'melamine'),
    hasCurvedEnd: overrides.hasCurvedEnd ?? false,
    plinthSideMode: overrides.plinthSideMode ?? 'onPlinth',
    interior,
    verticalDividers,
    bays,
    hasLedStrip,
    ledSensor: overrides.ledSensor ?? true,
    ledZones: hasLedStrip ? defaultLedZones : [],
    composite: overrides.composite ?? defaultComposite,
  };
}

export function convertModulePresetKind(
  current: WardrobeModule,
  nextKind: WardrobeModulePresetKind
): WardrobeModule {
  const meta = WARDROBE_MODULE_METAS[nextKind];
  const nextWidthCm =
    current.widthCm >= meta.minWidthCm && current.widthCm <= meta.maxWidthCm
      ? current.widthCm
      : meta.defaultWidthCm;
  const nextHeightCm =
    nextKind === 'Nightstand'
      ? Math.min(85, Math.max(WARDROBE_PRODUCTION_STANDARDS.minHeightCm, 72))
      : current.heightCm < WARDROBE_PRODUCTION_STANDARDS.fullModuleMinHeightCm
        ? WARDROBE_PRODUCTION_STANDARDS.defaultHeightCm
        : current.heightCm;
  const nextDepthCm =
    nextKind === 'OpenTower' || nextKind === 'Nightstand'
      ? Math.min(current.depthCm, 45)
      : Math.max(current.depthCm, WARDROBE_PRODUCTION_STANDARDS.defaultDepthCm);

  const nextDoorSystem: WardrobeDoorSystem =
    nextKind === 'OpenTower' || nextKind === 'ScribeFiller'
      ? 'Open'
      : current.doorSystem === 'Open'
        ? 'Hinged'
        : current.doorSystem;

  const nextDoorStyle: WardrobeDoorStyle =
    nextKind === 'GlassVitrine'
      ? 'BlackFrameGlass'
      : current.doorStyle;

  return createWardrobeModule(nextKind, {
    id: current.id,
    widthCm: nextWidthCm,
    heightCm: nextHeightCm,
    depthCm: nextDepthCm,
    plinthCm: nextKind === 'ScribeFiller' ? 0 : Math.max(WARDROBE_PRODUCTION_STANDARDS.minPlinthCm, current.plinthCm || WARDROBE_PRODUCTION_STANDARDS.defaultPlinthCm),
    topRows: nextKind === 'ScribeFiller' || nextKind === 'Nightstand' || isWardrobeCompositeKind(nextKind) ? undefined : current.topRows,
    topBoxCm: nextKind === 'ScribeFiller' || nextKind === 'Nightstand' || isWardrobeCompositeKind(nextKind) ? 0 : current.topBoxCm,
    doorSystem: nextDoorSystem,
    doorStyle: nextDoorStyle,
    handle: current.handle,
    material: current.material,
    secondaryMaterial: current.secondaryMaterial,
    finishType: nextKind === 'GlassVitrine' ? 'glass' : current.finishType,
    hasCurvedEnd: nextKind === 'OpenTower' ? current.hasCurvedEnd : false,
    plinthSideMode: current.plinthSideMode,
    hasLedStrip: current.hasLedStrip,
    ledSensor: current.ledSensor,
  });
}

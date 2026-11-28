/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CabinetMaterial, HandleType } from './kitchen';

export type HallwayDoorStyle = 'Flat' | 'Shaker' | 'Glass' | 'Slatted' | 'Mirror';

export type HallwayLayoutShape = 'Straight' | 'LShape';

export type HallwayCushionColor =
  | 'AnthraciteFabric'
  | 'WarmBeigeLinen'
  | 'CognacLeather'
  | 'SageVelvet';

export type HallwayModulePresetKind =
  | 'TallCloset'
  | 'BenchWithCoatRack'
  | 'ShoeCabinet'
  | 'MirrorPanel'
  | 'SlattedCoatPanel'
  | 'OpenNiche'
  | 'TopBridge';

export interface HallwayModule {
  id: string;
  presetKind: HallwayModulePresetKind;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  plinthCm: number;
  benchHeightCm: number;
  topBoxCm: number;
  doorCount: number;
  doorStyle: HallwayDoorStyle;
  handle: HandleType;
  material?: CabinetMaterial;
  hookCount: number;
  shoeShelfCount: number;
  drawerCount: number;
  shelfCount: number;
  hasMirror: boolean;
  hasSlattedBack: boolean;
  hasBenchCushion: boolean;
  cushionColor: HallwayCushionColor;
  hasHangingRod: boolean;
  verticalDividers: number;
  hasLedStrip: boolean;
  ledSensor: boolean;
}

export interface HallwayConfig {
  kind: 'hallway';
  projectId?: string;
  wallLengthCm: number;
  roomHeightCm: number;
  layoutShape: HallwayLayoutShape;
  globalDoorStyle: HallwayDoorStyle;
  globalHandle: HandleType;
  globalMaterial: CabinetMaterial;
  modulesA: HallwayModule[];
  modulesB: HallwayModule[];
}

export const HALLWAY_PRODUCTION_STANDARDS = {
  carcassThicknessMm: 18,
  carcassThicknessCm: 1.8,
  backThicknessMm: 4,
  backGrooveWidthMm: 4,
  backGrooveDepthMm: 8,
  backOversizeMm: 12,
  edgeVisibleMm: 2,
  edgeInternalMm: 0.4,
  defaultDepthCm: 38,
  minDepthCm: 30,
  maxDepthCm: 55,
  defaultHeightCm: 230,
  minHeightCm: 180,
  maxHeightCm: 270,
  defaultBenchHeightCm: 45,
  minBenchHeightCm: 40,
  maxBenchHeightCm: 50,
  defaultTopBoxCm: 0,
  minTopBoxCm: 20,
  maxTopBoxCm: 60,
  defaultPlinthCm: 8,
  minPlinthCm: 0,
  maxPlinthCm: 15,
  defaultWidthCm: 80,
  minWidthCm: 40,
  maxWidthCm: 120,
  defaultRoomHeightCm: 265,
  doorRevealMm: 3,
  system32StepMm: 32,
  hingeCupDiameterMm: 35,
  maxUnbracedShelfCm: 80,
  maxHingedDoorWidthCm: 60,
  pullOutHangerDepthThresholdCm: 48,
  antiTipHeightThresholdCm: 180,
  antiTipBracketsPerModule: 2,
  cushionThicknessCm: 5,
  slatWidthCm: 2.5,
  slatGapCm: 2.5,
} as const;

export interface HallwayModuleMeta {
  kind: HallwayModulePresetKind;
  label: string;
  shortLabel: string;
  description: string;
  defaultWidthCm: number;
  minWidthCm: number;
  maxWidthCm: number;
  allowedWidthsCm: number[];
}

export const HALLWAY_MODULE_METAS: Record<HallwayModulePresetKind, HallwayModuleMeta> = {
  TallCloset: {
    kind: 'TallCloset',
    label: 'Dollap i Lartë Palltosh',
    shortLabel: 'Dollap Palltosh',
    description: 'Dollap i mbyllur me varëse palltosh (tërthore nën 48 cm), rafte dhe dyer',
    defaultWidthCm: 80,
    minWidthCm: 50,
    maxWidthCm: 120,
    allowedWidthsCm: [50, 60, 80, 90, 100, 120],
  },
  BenchWithCoatRack: {
    kind: 'BenchWithCoatRack',
    label: 'Stol Uljeje & Panel Varëse',
    shortLabel: 'Stol & Grepa',
    description: 'Stol ergonomik 45 cm me jastëk + këpucë poshtë + panel me brinjë, grepa dhe raft kapelash',
    defaultWidthCm: 90,
    minWidthCm: 60,
    maxWidthCm: 120,
    allowedWidthsCm: [60, 80, 90, 100, 120],
  },
  ShoeCabinet: {
    kind: 'ShoeCabinet',
    label: 'Dollap Këpucësh',
    shortLabel: 'Dollap Këpucësh',
    description: 'Rafte të pjerrëta këpucësh + sirtar çelësash + njësi e sipërme magazinimi',
    defaultWidthCm: 80,
    minWidthCm: 45,
    maxWidthCm: 120,
    allowedWidthsCm: [45, 60, 80, 90, 100, 120],
  },
  MirrorPanel: {
    kind: 'MirrorPanel',
    label: 'Panel me Pasqyrë të Plotë',
    shortLabel: 'Pasqyrë & Konsolë',
    description: 'Pasqyrë e plotë korridori me konsolë / sirtar të poshtëm dhe ndriçim LED',
    defaultWidthCm: 60,
    minWidthCm: 40,
    maxWidthCm: 100,
    allowedWidthsCm: [40, 50, 60, 80, 100],
  },
  SlattedCoatPanel: {
    kind: 'SlattedCoatPanel',
    label: 'Panel me Brinjë & Grepa',
    shortLabel: 'Panel me Brinjë',
    description: 'Panel dekorativ me brinjë druri (slatted), grepa metalikë dhe raft sipër',
    defaultWidthCm: 60,
    minWidthCm: 40,
    maxWidthCm: 120,
    allowedWidthsCm: [40, 50, 60, 80, 100, 120],
  },
  OpenNiche: {
    kind: 'OpenNiche',
    label: 'Kënd i Hapur & Konsolë',
    shortLabel: 'Kënd i Hapur',
    description: 'Niche e hapur hyrjeje për çelësa, çanta dhe objekte dekorative + dollap poshtë',
    defaultWidthCm: 50,
    minWidthCm: 40,
    maxWidthCm: 100,
    allowedWidthsCm: [40, 45, 50, 60, 80, 100],
  },
  TopBridge: {
    kind: 'TopBridge',
    label: 'Dollap me TopBox',
    shortLabel: 'Dollap + TopBox',
    description: 'Dollap korridori me kuti të sipërme (TopBox 40 cm) për valixhe dhe aksesorë sezonalë',
    defaultWidthCm: 80,
    minWidthCm: 50,
    maxWidthCm: 120,
    allowedWidthsCm: [50, 60, 80, 90, 100, 120],
  },
};

export const HALLWAY_DOOR_STYLE_LABELS: Record<HallwayDoorStyle, string> = {
  Flat: 'E Sheshtë (Flat)',
  Shaker: 'Kornizë Shaker',
  Glass: 'Xham me Kornizë',
  Slatted: 'Me Brinjë (Slatted)',
  Mirror: 'Pasqyrë (Mirror)',
};

export const HALLWAY_CUSHION_COLORS: Record<
  HallwayCushionColor,
  { label: string; colorHex: string }
> = {
  AnthraciteFabric: { label: 'Stof Antracit', colorHex: '#3f3f46' },
  WarmBeigeLinen: { label: 'Lino Bezhë e Ngrohtë', colorHex: '#d6cbb8' },
  CognacLeather: { label: 'Lëkurë Konjak', colorHex: '#9a5b32' },
  SageVelvet: { label: 'Kadife e Gjelbër Sage', colorHex: '#6b7f6e' },
};

export function getHallwayHingeCountForDoorHeightCm(doorHeightCm: number): number {
  if (doorHeightCm <= 90) return 2;
  if (doorHeightCm <= 150) return 3;
  if (doorHeightCm <= 200) return 4;
  if (doorHeightCm <= 240) return 5;
  return 6;
}

export function getHallwayRunnerLengthCm(depthCm: number): number {
  if (depthCm >= 48) return 45;
  if (depthCm >= 42) return 40;
  if (depthCm >= 35) return 30;
  return 25;
}

export function getDefaultHallwayDoorCount(
  preset: HallwayModulePresetKind,
  widthCm: number
): number {
  if (preset === 'SlattedCoatPanel') return 0;
  if (preset === 'MirrorPanel') return 0;
  if (preset === 'BenchWithCoatRack') return widthCm >= 80 ? 2 : 1;
  return Math.max(1, Math.min(4, Math.ceil(widthCm / 60)));
}

export function createHallwayModule(
  preset: HallwayModulePresetKind,
  overrides: Partial<HallwayModule> = {}
): HallwayModule {
  const meta = HALLWAY_MODULE_METAS[preset];
  const widthCm = overrides.widthCm ?? meta.defaultWidthCm;
  const heightCm = overrides.heightCm ?? HALLWAY_PRODUCTION_STANDARDS.defaultHeightCm;
  const depthCm = overrides.depthCm ?? HALLWAY_PRODUCTION_STANDARDS.defaultDepthCm;
  const plinthCm = overrides.plinthCm ?? HALLWAY_PRODUCTION_STANDARDS.defaultPlinthCm;
  const benchHeightCm = overrides.benchHeightCm ?? HALLWAY_PRODUCTION_STANDARDS.defaultBenchHeightCm;
  const topBoxCm =
    overrides.topBoxCm ?? (preset === 'TopBridge' ? 40 : HALLWAY_PRODUCTION_STANDARDS.defaultTopBoxCm);

  const doorCount =
    overrides.doorCount ?? getDefaultHallwayDoorCount(preset, widthCm);

  const defaultDoorStyle: HallwayDoorStyle =
    overrides.doorStyle ?? (preset === 'TallCloset' ? 'Flat' : 'Flat');

  const hookCount =
    overrides.hookCount ??
    (preset === 'BenchWithCoatRack' || preset === 'SlattedCoatPanel'
      ? Math.max(3, Math.round(widthCm / 22))
      : preset === 'OpenNiche'
        ? 2
        : 0);

  const shoeShelfCount =
    overrides.shoeShelfCount ??
    (preset === 'ShoeCabinet' ? 5 : preset === 'BenchWithCoatRack' ? 2 : 0);

  const drawerCount =
    overrides.drawerCount ??
    (preset === 'MirrorPanel' || preset === 'OpenNiche' || preset === 'ShoeCabinet' ? 1 : 0);

  const shelfCount =
    overrides.shelfCount ??
    (preset === 'TallCloset' || preset === 'TopBridge'
      ? 2
      : preset === 'BenchWithCoatRack' || preset === 'SlattedCoatPanel'
        ? 1
        : preset === 'OpenNiche'
          ? 3
          : preset === 'MirrorPanel'
            ? 0
            : 2);

  return {
    id: overrides.id ?? `hrw_${crypto.randomUUID().slice(0, 8)}`,
    presetKind: preset,
    widthCm,
    heightCm,
    depthCm,
    plinthCm,
    benchHeightCm,
    topBoxCm,
    doorCount,
    doorStyle: defaultDoorStyle,
    handle: overrides.handle ?? 'LinearBar',
    material: overrides.material ?? 'OakWood',
    hookCount,
    shoeShelfCount,
    drawerCount,
    shelfCount,
    hasMirror: overrides.hasMirror ?? preset === 'MirrorPanel',
    hasSlattedBack:
      overrides.hasSlattedBack ??
      (preset === 'BenchWithCoatRack' || preset === 'SlattedCoatPanel'),
    hasBenchCushion: overrides.hasBenchCushion ?? preset === 'BenchWithCoatRack',
    cushionColor: overrides.cushionColor ?? 'AnthraciteFabric',
    hasHangingRod:
      overrides.hasHangingRod ?? (preset === 'TallCloset' || preset === 'TopBridge'),
    verticalDividers: overrides.verticalDividers ?? (widthCm > 80 ? 1 : 0),
    hasLedStrip: overrides.hasLedStrip ?? true,
    ledSensor: overrides.ledSensor ?? true,
  };
}

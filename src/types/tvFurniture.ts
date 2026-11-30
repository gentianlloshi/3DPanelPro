/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CabinetMaterial, HandleType } from './kitchen';

export type TvScreenSizeInch = 55 | 65 | 75 | 85;

export type TvLowboardBayKind = 'Drawers' | 'DropDownDoor' | 'HingedDoors' | 'OpenMediaShelf';

export type TvUpperBayKind = 'ClosedCabinet' | 'GlassVitrine' | 'OpenShelf';

export interface TvBayItem {
  id: string;
  label: string;
  kind: TvLowboardBayKind;
  widthCm: number;
  shelfCount: number;
  drawerCount: number;
  hasCableGrommet: boolean;
}

export interface TvUpperBayItem {
  id: string;
  label: string;
  kind: TvUpperBayKind;
  widthCm: number;
  heightCm: number;
  shelfCount: number;
  hasLedStrip: boolean;
}

export interface TvFurnitureConfig {
  kind: 'tvFurniture';
  projectId?: string;
  name?: string;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  lowboardHeightCm: number;
  plinthHeightCm: number;
  tvMountCenterYCm: number;
  tvScreenSizeInch: TvScreenSizeInch;
  hasAcousticSlats: boolean;
  acousticZoneWidthCm: number;
  hasLedBacklight: boolean;
  hasUpperCabinets: boolean;
  upperCabinetDepthCm: number;
  upperCabinetHeightCm: number;
  carcassMaterial: CabinetMaterial;
  frontMaterial: CabinetMaterial;
  slatsMaterial: CabinetMaterial;
  handleType: HandleType;
  lowboardBays: TvBayItem[];
  upperBays: TvUpperBayItem[];
}

export const TV_SCREEN_DIMENSIONS_CM: Record<
  TvScreenSizeInch,
  { inch: TvScreenSizeInch; widthCm: number; heightCm: number; depthCm: number; label: string }
> = {
  55: { inch: 55, widthCm: 123, heightCm: 71, depthCm: 4.5, label: '55" (123 × 71 cm)' },
  65: { inch: 65, widthCm: 145, heightCm: 83, depthCm: 4.8, label: '65" (145 × 83 cm)' },
  75: { inch: 75, widthCm: 168, heightCm: 96, depthCm: 5.2, label: '75" (168 × 96 cm)' },
  85: { inch: 85, widthCm: 190, heightCm: 109, depthCm: 5.5, label: '85" (190 × 109 cm)' },
};

export const TV_FURNITURE_PRODUCTION_STANDARDS = {
  carcassThicknessMm: 18,
  carcassThicknessCm: 1.8,
  backThicknessMm: 4,
  backThicknessCm: 0.4,
  backOversizeMm: 12,
  edgeVisibleMm: 2,
  edgeInternalMm: 0.4,
  slatPanelBaseMm: 12,
  slatRibDepthMm: 22,
  slatPanelThicknessCm: 3.4,
  slatWidthMm: 25,
  slatGapMm: 25,
  minWidthCm: 160,
  maxWidthCm: 400,
  defaultWidthCm: 240,
  minHeightCm: 200,
  maxHeightCm: 300,
  defaultHeightCm: 265,
  minLowboardDepthCm: 35,
  maxLowboardDepthCm: 55,
  defaultLowboardDepthCm: 45,
  minLowboardHeightCm: 30,
  maxLowboardHeightCm: 65,
  defaultLowboardHeightCm: 45,
  minPlinthCm: 0,
  maxPlinthCm: 15,
  defaultPlinthCm: 6,
  minUpperDepthCm: 25,
  maxUpperDepthCm: 45,
  defaultUpperDepthCm: 35,
  minUpperHeightCm: 25,
  maxUpperHeightCm: 90,
  defaultUpperHeightCm: 40,
  defaultTvCenterYCm: 105,
  tvSideToleranceCm: 10,
  tvMinBottomGapCm: 10,
  tvRecommendedBottomGapCm: 18,
  tvMinTopGapCm: 8,
} as const;

export const TV_LOWBOARD_BAY_LABELS: Record<TvLowboardBayKind, string> = {
  Drawers: 'Sirtarë Media',
  DropDownDoor: 'Kanat poshtë (Flip-Down)',
  HingedDoors: 'Kanata me Mentesha',
  OpenMediaShelf: 'Raft i Hapur Pajisjesh',
};

export const TV_UPPER_BAY_LABELS: Record<TvUpperBayKind, string> = {
  ClosedCabinet: 'Dollap i Mbyllur',
  GlassVitrine: 'Vitrinë me Xham',
  OpenShelf: 'Raft i Hapur Dekorativ',
};

export function createTvLowboardBay(
  kind: TvLowboardBayKind,
  widthCm = 80,
  overrides: Partial<TvBayItem> = {}
): TvBayItem {
  return {
    id: overrides.id ?? `tv_bay_${crypto.randomUUID().slice(0, 8)}`,
    label: overrides.label ?? TV_LOWBOARD_BAY_LABELS[kind],
    kind,
    widthCm,
    shelfCount: overrides.shelfCount ?? (kind === 'OpenMediaShelf' ? 1 : 0),
    drawerCount: overrides.drawerCount ?? (kind === 'Drawers' ? 1 : 0),
    hasCableGrommet: overrides.hasCableGrommet ?? (kind === 'OpenMediaShelf' || kind === 'DropDownDoor'),
  };
}

export function createTvUpperBay(
  kind: TvUpperBayKind,
  widthCm = 80,
  heightCm = 40,
  overrides: Partial<TvUpperBayItem> = {}
): TvUpperBayItem {
  return {
    id: overrides.id ?? `tv_up_${crypto.randomUUID().slice(0, 8)}`,
    label: overrides.label ?? TV_UPPER_BAY_LABELS[kind],
    kind,
    widthCm,
    heightCm,
    shelfCount: overrides.shelfCount ?? (kind === 'GlassVitrine' ? 2 : 1),
    hasLedStrip: overrides.hasLedStrip ?? (kind === 'GlassVitrine' || kind === 'OpenShelf'),
  };
}

export interface TvScreenBounds {
  tvWidthCm: number;
  tvHeightCm: number;
  tvDepthCm: number;
  tvBottomCm: number;
  tvTopCm: number;
  lowboardTopCm: number;
  upperBottomCm: number | null;
  acousticSpanCm: number;
}

export function computeTvScreenBounds(config: TvFurnitureConfig): TvScreenBounds {
  const screen = TV_SCREEN_DIMENSIONS_CM[config.tvScreenSizeInch] ?? TV_SCREEN_DIMENSIONS_CM[65];
  const tvBottomCm = Math.round((config.tvMountCenterYCm - screen.heightCm / 2) * 10) / 10;
  const tvTopCm = Math.round((config.tvMountCenterYCm + screen.heightCm / 2) * 10) / 10;
  const upperBottomCm = config.hasUpperCabinets
    ? Math.round((config.heightCm - config.upperCabinetHeightCm) * 10) / 10
    : null;
  return {
    tvWidthCm: screen.widthCm,
    tvHeightCm: screen.heightCm,
    tvDepthCm: screen.depthCm,
    tvBottomCm,
    tvTopCm,
    lowboardTopCm: config.lowboardHeightCm,
    upperBottomCm,
    acousticSpanCm: config.hasAcousticSlats ? config.acousticZoneWidthCm : config.widthCm,
  };
}

export function distributeWidthsEvenly(totalWidthCm: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(totalWidthCm / count);
  const remainder = Math.round(totalWidthCm - base * count);
  return Array.from({ length: count }, (_, idx) => (idx === count - 1 ? base + remainder : base));
}

export function createDefaultTvFurnitureConfig(
  overrides: Partial<TvFurnitureConfig> = {}
): TvFurnitureConfig {
  const widthCm = overrides.widthCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultWidthCm;
  const bayWidths = distributeWidthsEvenly(widthCm, 3);
  const lowboardBays = overrides.lowboardBays ?? [
    createTvLowboardBay('Drawers', bayWidths[0], { id: 'tv_b1', label: 'Ndarja Majtas (Sirtar)' }),
    createTvLowboardBay('DropDownDoor', bayWidths[1], { id: 'tv_b2', label: 'Qendra Media (Flip-Down)' }),
    createTvLowboardBay('Drawers', bayWidths[2], { id: 'tv_b3', label: 'Ndarja Djathtas (Sirtar)' }),
  ];

  const upperHeightCm = overrides.upperCabinetHeightCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultUpperHeightCm;
  const upperBays = overrides.upperBays ?? [
    createTvUpperBay('ClosedCabinet', bayWidths[0], upperHeightCm, { id: 'tv_u1', label: 'Dollap Sipër Majtas' }),
    createTvUpperBay('OpenShelf', bayWidths[1], upperHeightCm, { id: 'tv_u2', label: 'Raft Dekorativ Qendër' }),
    createTvUpperBay('GlassVitrine', bayWidths[2], upperHeightCm, { id: 'tv_u3', label: 'Vitrinë Xhami Djathtas' }),
  ];

  return {
    kind: 'tvFurniture',
    projectId: overrides.projectId ?? crypto.randomUUID(),
    name: overrides.name ?? 'Mobilje TV Murale',
    widthCm,
    heightCm: overrides.heightCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultHeightCm,
    depthCm: overrides.depthCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultLowboardDepthCm,
    lowboardHeightCm: overrides.lowboardHeightCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultLowboardHeightCm,
    plinthHeightCm: overrides.plinthHeightCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultPlinthCm,
    tvMountCenterYCm: overrides.tvMountCenterYCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultTvCenterYCm,
    tvScreenSizeInch: overrides.tvScreenSizeInch ?? 65,
    hasAcousticSlats: overrides.hasAcousticSlats ?? true,
    acousticZoneWidthCm: overrides.acousticZoneWidthCm ?? widthCm,
    hasLedBacklight: overrides.hasLedBacklight ?? true,
    hasUpperCabinets: overrides.hasUpperCabinets ?? false,
    upperCabinetDepthCm: overrides.upperCabinetDepthCm ?? TV_FURNITURE_PRODUCTION_STANDARDS.defaultUpperDepthCm,
    upperCabinetHeightCm: upperHeightCm,
    carcassMaterial: overrides.carcassMaterial ?? 'MatteAnthracite',
    frontMaterial: overrides.frontMaterial ?? 'OakWood',
    slatsMaterial: overrides.slatsMaterial ?? 'WalnutWood',
    handleType: overrides.handleType ?? 'ProfileIncaso',
    lowboardBays,
    upperBays,
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import rulesJson from '../config/rules.json';
import catalogJson from '../config/catalog.json';
import type { CurvedPanelMethod } from './factory';

export type { CurvedPanelMethod };

export const RULES_CONFIG = rulesJson;
export const CATALOG_CONFIG = catalogJson;

export const FLUTED_STANDARDS = rulesJson.fluted;
export const CURVED_STANDARDS = rulesJson.curved;
export const NICHE_BACKSPLASH_STANDARDS = rulesJson.nicheBacksplash;

export type InteriorMechanismType =
  | 'none'
  | 'magic_corner'
  | 'lazy_susan'
  | 'larder_trays_7'
  | 'larder_carousel_360'
  | 'tandem_door_baskets'
  | 'pull_out_coffee'
  | 'drawer_in_drawer'
  | 'stay_lift'
  | 'bifold_lift'
  | 'elevator_pulldown'
  | 'electric_drop'
  | 'spice_dropdown';

export type BaseModuleType =
  | 'StandardDoors'
  | 'DrawerPack'
  | 'SinkUnit'
  | 'CooktopUnit'
  | 'DishwasherPanel'
  | 'TallOvenTower'
  | 'TallFridge'
  | 'TallPantry'
  | 'TallDisplay'
  | 'OpenShelfBase'
  | 'CornerBase'
  | 'BaseBlindCorner'
  | 'BaseDiagonalCorner'
  | 'BaseCornerBiFold'
  | 'BaseSpiceCabinet'
  | 'DustbinCabinet'
  | 'EndPanel'
  | 'WallFiller';

export type ModuleTypeIdV2 =
  | 'BASE_DOOR'
  | 'BASE_DRAWER'
  | 'BASE_SINK'
  | 'BASE_HOB'
  | 'BASE_DW'
  | 'TALL_OVEN'
  | 'TALL_FRIDGE'
  | 'TALL_PANTRY'
  | 'TALL_DISPLAY'
  | 'BASE_OPEN'
  | 'BASE_CORNER'
  | 'BASE_BLIND_CORNER'
  | 'BASE_DIAGONAL_CORNER'
  | 'BASE_CORNER_BIFOLD'
  | 'BASE_SPICE'
  | 'BASE_DUSTBIN'
  | 'END_PANEL'
  | 'FILLER';

export type WallModuleType =
  | 'None'
  | 'StandardDoor'
  | 'GlassCabinet'
  | 'HoodIntegrated'
  | 'OpenShelfWall'
  | 'LiftUp'
  | 'WallCorner'
  | 'PocketDoors';

export type WallTypeIdV2 =
  | 'NONE'
  | 'WALL_DOOR'
  | 'WALL_GLASS'
  | 'WALL_HOOD'
  | 'WALL_OPEN'
  | 'WALL_LIFTUP'
  | 'WALL_CORNER'
  | 'POCKET_DOORS';

export type KitchenLayoutShape = 'Straight' | 'LShape' | 'UShape';
export type KitchenLayoutV2 = 'Straight' | 'L' | 'U';

export type CornerVariant = 'blind' | 'meeting' | 'diagonal' | 'leMans';
export type CooktopVariant = 'oven_drawer' | 'two_drawers';
export type PlinthVariant = 'recessed' | 'flush' | 'black' | 'inset_grille';
export type ModuleWidthMode = 'Fixed' | 'Auto';

export type HandleType =
  | 'None'
  | 'LinearBar'
  | 'ProfileIncaso'
  | 'GolaProfile'
  | 'Knob'
  | 'FingerPull'
  | 'LongVerticalBar'
  | 'RingPull'
  | 'HalfMoon'
  | 'Butterfly';

export type HandleTypeV2 =
  | 'handleless_push'
  | 'handleless_J'
  | 'handleless_gola'
  | 'bar'
  | 'knob'
  | 'finger_pull'
  | 'long_vertical_bar'
  | 'ring_pull'
  | 'half_moon'
  | 'butterfly';

export type DoorStyle =
  | 'Flat'
  | 'Shaker'
  | 'Slatted'
  | 'Classic'
  | 'FramedGlass'
  | 'Fluted';

export type CabinetMaterial =
  | 'MatteAnthracite'
  | 'OakWood'
  | 'GlossWhite'
  | 'WalnutWood'
  | 'CashmereBeige'
  | 'ForestGreen'
  | 'SmokedOak'
  | 'RusticOak'
  | 'DarkAsh'
  | 'LatteMatte'
  | 'SlateGreyMatte'
  | 'CashmereGreyMatte'
  | 'DustyBlueMatte'
  | 'ForestGreenMatte'
  | 'MarbleCalacatta'
  | 'TerrazzoCream'
  | 'HerringboneMarbleTile'
  | 'FlutedIvoryPanel';

export type CarcassMaterial =
  | 'White'
  | 'LightGrey'
  | 'CashmereBeige'
  | 'OakWood'
  | 'WalnutWood'
  | 'MatteAnthracite';

export type WorktopMaterial = 'stone' | 'laminate' | 'wood';
export type BacksplashMaterial = 'stone' | 'tile' | 'wood';
export type GlassFinish = 'clear' | 'fluted' | 'smoked';
export type GlassFrameFinish = 'alu_black' | 'alu_bronze';
export type WaterfallEdge = 'none' | 'left' | 'right' | 'both';
export type TallSlotType = 'oven60' | 'compact45' | 'microwave' | 'coffee';

export type GolaVariant = 'legacy_gola' | 'fitted_gola' | 'gla_l6' | 'gla_u6';
export type GolaFinish = 'alu_black' | 'alu_silver' | 'alu_bronze' | 'champagne';
export type GolaRunMode = 'through' | 'stop_inside';

export interface GolaConfig {
  variant: GolaVariant;
  finish: GolaFinish;
  runMode: GolaRunMode;
  hasLeftEndCap?: boolean;
  hasRightEndCap?: boolean;
}

export const DEFAULT_GOLA_CONFIG: GolaConfig = {
  variant: 'gla_l6',
  finish: 'alu_black',
  runMode: 'through',
  hasLeftEndCap: false,
  hasRightEndCap: false,
};

export const GOLA_VARIANT_METAS: Record<
  GolaVariant,
  {
    id: GolaVariant;
    label: string;
    shape: 'L' | 'U' | 'J';
    heightCm: number;
    depthCm: number;
    desc: string;
  }
> = {
  legacy_gola: {
    id: 'legacy_gola',
    label: 'Legacy Gola (Profil Klasik)',
    shape: 'L',
    heightCm: 5.7,
    depthCm: 2.6,
    desc: 'Profil L klasik 57×26mm me montim standard në ballin e karkasës',
  },
  fitted_gola: {
    id: 'fitted_gola',
    label: 'Fitted Gola (I Fshehur në Karkasë)',
    shape: 'J',
    heightCm: 5.2,
    depthCm: 2.4,
    desc: 'Profil i futur në kanal të karkasës për hapësirë maksimale të brendshme',
  },
  gla_l6: {
    id: 'gla_l6',
    label: 'GLA L 6 (Kanal L i Sipërm)',
    shape: 'L',
    heightCm: 5.6,
    depthCm: 2.6,
    desc: 'Profil L 6mm për dyer të sipërme dhe sirtarin e parë',
  },
  gla_u6: {
    id: 'gla_u6',
    label: 'GLA U 6 (Kanal U Ndërmjetës)',
    shape: 'U',
    heightCm: 7.4,
    depthCm: 2.6,
    desc: 'Profil U/C 74×26mm për sirtarët e mesëm dhe kolona vertikale',
  },
};

export const GOLA_FINISH_METAS: Record<
  GolaFinish,
  {
    id: GolaFinish;
    label: string;
    colorHex: string;
  }
> = {
  alu_black: { id: 'alu_black', label: 'Alumin i Zi Mat', colorHex: '#18181b' },
  alu_silver: { id: 'alu_silver', label: 'Alumin Argjend Anodizuar', colorHex: '#cbd5e1' },
  alu_bronze: { id: 'alu_bronze', label: 'Alumin Bronz i Errët', colorHex: '#6b4f35' },
  champagne: { id: 'champagne', label: 'Alumin Shampanjë', colorHex: '#c8b393' },
};

export function supportsInnerDrawers(baseType: BaseModuleType, _cornerVariant?: CornerVariant): boolean {
  return baseType === 'StandardDoors' || baseType === 'DrawerPack' || baseType === 'TallPantry';
}

export function getDrawerHeightsCm(carcassHCm: number, count: 2 | 3 | 4 = 3): number[] {
  if (count === 2) {
    const h = carcassHCm / 2;
    return [h, h];
  }
  if (count === 4) {
    const topShallow = 14;
    const rem = Math.max(20, carcassHCm - topShallow * 2);
    return [topShallow, topShallow, rem / 2, rem / 2];
  }
  const topShallow = 14;
  const rem = Math.max(20, carcassHCm - topShallow);
  return [topShallow, rem / 2, rem / 2];
}

export type KitchenHandleSurface =
  | 'base_door'
  | 'drawer'
  | 'wall_door'
  | 'tall_door'
  | 'dishwasher'
  | 'lift_up';

export function getEffectiveHandleOrientation(
  handleType: HandleType,
  surface: KitchenHandleSurface
): 'vertical' | 'horizontal' {
  if (handleType === 'GolaProfile') {
    return 'horizontal';
  }
  if (handleType === 'ProfileIncaso' || handleType === 'FingerPull') {
    return surface === 'tall_door' ? 'vertical' : 'horizontal';
  }
  return surface === 'drawer' || surface === 'dishwasher' || surface === 'lift_up'
    ? 'horizontal'
    : 'vertical';
}

export interface DrawerFrontLayout {
  index: number;
  centerY: number;
  panelHeightCm: number;
  nominalHeightCm: number;
  bottomEdgeCm: number;
  topEdgeCm: number;
}

export function getDrawerFrontLayouts(
  plinthHCm: number,
  carcassHCm: number,
  count: 2 | 3 | 4,
  handleType: HandleType
): DrawerFrontLayout[] {
  const nominalHeights = getDrawerHeightsCm(carcassHCm, count);
  const baseTopCm = plinthHCm + carcassHCm;
  const isGola = handleType === 'GolaProfile';
  let cursorTop = baseTopCm;

  return nominalHeights.map((dh, idx) => {
    const nominalTop = cursorTop;
    const nominalBot = nominalTop - dh;
    cursorTop = nominalBot;

    if (!isGola) {
      const panelHeightCm = Math.max(6, dh - 0.4);
      return {
        index: idx,
        centerY: nominalTop - dh / 2,
        panelHeightCm,
        nominalHeightCm: dh,
        topEdgeCm: nominalTop - 0.2,
        bottomEdgeCm: nominalBot + 0.2,
      };
    }

    // Gola C/L-profile splits:
    // - Track 1 (top L-profile) occupies the top 2.5 cm reveal above Drawer 1
    // - Track 2 (intermediate U-profile) occupies a 2.4 cm reveal centered at nominalBot of Drawer 1
    const topInset = idx === 0 ? 2.5 : idx === 1 ? 1.2 : 0.2;
    const bottomInset = idx === 0 && nominalHeights.length >= 2 ? 1.2 : 0.2;
    const topEdgeCm = nominalTop - topInset;
    const bottomEdgeCm = nominalBot + bottomInset;
    const panelHeightCm = Math.max(6, topEdgeCm - bottomEdgeCm);
    return {
      index: idx,
      centerY: (topEdgeCm + bottomEdgeCm) / 2,
      panelHeightCm,
      nominalHeightCm: dh,
      topEdgeCm,
      bottomEdgeCm,
    };
  });
}

const BASE_DEPTH_CM = rulesJson.baseDepthCm; // 56
const WALL_DEPTH_CM = rulesJson.wallDepthCm; // 35

export const KITCHEN_PRODUCTION_STANDARDS = {
  plinthHeightCm: rulesJson.plinth.defaultHeightCm,
  baseCarcassHeightCm: 72,
  baseDepthCm: BASE_DEPTH_CM,
  wallDepthCm: WALL_DEPTH_CM,
  tallDepthCm: rulesJson.defaultTallDepthCm, // 58 (selectable 56 or 58 per D-04)
  tallOverallHeightCm: rulesJson.tallOverallHeightCm, // 217.8
  tallCarcassHeightCm: rulesJson.tallCarcassHeightCm, // 207.8
  ovenBaseHeightCm: 72,
  ovenOpeningHeightCm: 59.5,
  microwaveOpeningHeightCm: 39,
  ovenUpperCabinetHeightCm: 37.3,
  fridgeApplianceOpeningHeightCm: 178,
  fridgeFreezerHeightCm: 72,
  dishwasherPanelHeightCm: 72,
  cornerWallBridgeWidthCm: BASE_DEPTH_CM - WALL_DEPTH_CM,
  cornerPostSizeCm: 5,
  // D-03: canonical worktop depth = baseDepth (56) + door (1.8) + overhang (2) = 59.8 cm
  worktopDepthCm: rulesJson.worktop.canonicalDepthCm,
  doorThicknessCm: rulesJson.doorThicknessCm,
  carcassThicknessCm: rulesJson.carcassThicknessCm,
  backThicknessCm: rulesJson.backThicknessCm,
  wallClearanceCm: rulesJson.wallClearanceCm,
  defaultCeilingHeightCm: rulesJson.ceiling.defaultHeightCm,
  topBoxGapCm: rulesJson.ceiling.topBoxGapCm,
} as const;

export const LEGACY_TO_V2_TYPE: Record<BaseModuleType, ModuleTypeIdV2> = {
  StandardDoors: 'BASE_DOOR',
  DrawerPack: 'BASE_DRAWER',
  SinkUnit: 'BASE_SINK',
  CooktopUnit: 'BASE_HOB',
  DishwasherPanel: 'BASE_DW',
  TallOvenTower: 'TALL_OVEN',
  TallFridge: 'TALL_FRIDGE',
  TallPantry: 'TALL_PANTRY',
  TallDisplay: 'TALL_DISPLAY',
  OpenShelfBase: 'BASE_OPEN',
  CornerBase: 'BASE_CORNER',
  BaseBlindCorner: 'BASE_BLIND_CORNER',
  BaseDiagonalCorner: 'BASE_DIAGONAL_CORNER',
  BaseCornerBiFold: 'BASE_CORNER_BIFOLD',
  BaseSpiceCabinet: 'BASE_SPICE',
  DustbinCabinet: 'BASE_DUSTBIN',
  EndPanel: 'END_PANEL',
  WallFiller: 'FILLER',
};

export const V2_TO_LEGACY_TYPE: Record<ModuleTypeIdV2, BaseModuleType> = {
  BASE_DOOR: 'StandardDoors',
  BASE_DRAWER: 'DrawerPack',
  BASE_SINK: 'SinkUnit',
  BASE_HOB: 'CooktopUnit',
  BASE_DW: 'DishwasherPanel',
  TALL_OVEN: 'TallOvenTower',
  TALL_FRIDGE: 'TallFridge',
  TALL_PANTRY: 'TallPantry',
  TALL_DISPLAY: 'TallDisplay',
  BASE_OPEN: 'OpenShelfBase',
  BASE_CORNER: 'CornerBase',
  BASE_BLIND_CORNER: 'BaseBlindCorner',
  BASE_DIAGONAL_CORNER: 'BaseDiagonalCorner',
  BASE_CORNER_BIFOLD: 'BaseCornerBiFold',
  BASE_SPICE: 'BaseSpiceCabinet',
  BASE_DUSTBIN: 'DustbinCabinet',
  END_PANEL: 'EndPanel',
  FILLER: 'WallFiller',
};

export const HANDLE_LEGACY_TO_V2: Record<HandleType, HandleTypeV2> = {
  None: 'handleless_push',
  ProfileIncaso: 'handleless_J',
  GolaProfile: 'handleless_gola',
  LinearBar: 'bar',
  Knob: 'knob',
  FingerPull: 'finger_pull',
  LongVerticalBar: 'long_vertical_bar',
  RingPull: 'ring_pull',
  HalfMoon: 'half_moon',
  Butterfly: 'butterfly',
};

export const HANDLE_V2_TO_LEGACY: Record<HandleTypeV2, HandleType> = {
  handleless_push: 'None',
  handleless_J: 'ProfileIncaso',
  handleless_gola: 'GolaProfile',
  bar: 'LinearBar',
  knob: 'Knob',
  finger_pull: 'FingerPull',
  long_vertical_bar: 'LongVerticalBar',
  ring_pull: 'RingPull',
  half_moon: 'HalfMoon',
  butterfly: 'Butterfly',
};

export const WALL_LEGACY_TO_V2: Record<WallModuleType, WallTypeIdV2> = {
  None: 'NONE',
  StandardDoor: 'WALL_DOOR',
  GlassCabinet: 'WALL_GLASS',
  HoodIntegrated: 'WALL_HOOD',
  OpenShelfWall: 'WALL_OPEN',
  LiftUp: 'WALL_LIFTUP',
  WallCorner: 'WALL_CORNER',
  PocketDoors: 'POCKET_DOORS',
};

export function isTallModuleType(type: BaseModuleType): boolean {
  return (
    type === 'TallOvenTower' ||
    type === 'TallFridge' ||
    type === 'TallPantry' ||
    type === 'TallDisplay'
  );
}

const AUTO_WIDTH_CAPABLE_TYPES = new Set<BaseModuleType>([
  'StandardDoors',
  'DrawerPack',
  'OpenShelfBase',
  'WallFiller',
]);

/**
 * Kthen regjimin e paracaktuar të gjerësisë për module të reja sipas llojit.
 * Pajisjet, kolonat dhe qoshet janë 'Fixed'; kabinetet fleksibël dhe fashat janë 'Auto'.
 */
export function getDefaultWidthMode(type: BaseModuleType): ModuleWidthMode {
  return AUTO_WIDTH_CAPABLE_TYPES.has(type) ? 'Auto' : 'Fixed';
}

/**
 * Përputhshmëri prapa: modulet ekzistuese pa fushën `widthMode` konsiderohen 'Fixed'.
 */
export function getEffectiveWidthMode(module: Pick<ModularItem, 'widthMode'>): ModuleWidthMode {
  return module.widthMode === 'Auto' ? 'Auto' : 'Fixed';
}

export function getModuleProductionSpec(module: ModularItem) {
  const standards = KITCHEN_PRODUCTION_STANDARDS;
  const common = {
    typeId: LEGACY_TO_V2_TYPE[module.baseType],
    overallHeightCm: isTallModuleType(module.baseType)
      ? standards.tallOverallHeightCm
      : module.heightCm,
    plinthHeightCm: standards.plinthHeightCm,
    ...(module.handle === 'GolaProfile'
      ? { golaConfig: module.golaConfig ?? DEFAULT_GOLA_CONFIG }
      : {}),
    ...(supportsInnerDrawers(module.baseType, module.cornerVariant)
      ? { innerDrawerCount: module.innerDrawerCount ?? 0 }
      : {}),
  };

  if (module.baseType === 'TallOvenTower') {
    const slots = module.tallSlots ?? ['oven60', 'microwave'];
    return {
      ...common,
      carcassHeightCm: standards.tallCarcassHeightCm,
      slots,
      compartments: [
        { name: 'lowerStorage', bottomCm: 10, topCm: 82, heightCm: 72 },
        { name: slots[0] ?? 'oven60', bottomCm: 82, topCm: 141.5, heightCm: 59.5 },
        {
          name: slots[1] ?? 'microwave',
          bottomCm: 141.5,
          topCm: slots[1] === 'compact45' ? 187 : 180.5,
          heightCm: slots[1] === 'compact45' ? 45.5 : 39,
        },
        {
          name: 'upperCabinet',
          bottomCm: slots[1] === 'compact45' ? 187 : 180.5,
          topCm: 217.8,
          heightCm: slots[1] === 'compact45' ? 30.8 : 37.3,
        },
      ],
    };
  }

  if (module.baseType === 'TallFridge') {
    const nicheCm = module.fridgeNicheCm ?? standards.fridgeApplianceOpeningHeightCm;
    return {
      ...common,
      carcassHeightCm: standards.tallCarcassHeightCm,
      applianceOpeningHeightCm: nicheCm,
      isFreestandingFridge: Boolean(module.isFreestandingFridge),
      compartments: [
        { name: 'freezer', bottomCm: 10, topCm: 82, heightCm: standards.fridgeFreezerHeightCm },
        { name: 'refrigerator', bottomCm: 82, topCm: 10 + nicheCm, heightCm: nicheCm - standards.fridgeFreezerHeightCm },
        { name: 'upperCabinet', bottomCm: 10 + nicheCm, topCm: 217.8, heightCm: Math.max(20, 217.8 - (10 + nicheCm)) },
      ],
    };
  }

  if (module.baseType === 'TallPantry' || module.baseType === 'TallDisplay') {
    return {
      ...common,
      carcassHeightCm: standards.tallCarcassHeightCm,
      compartments: [
        { name: 'pantryStorage', bottomCm: 10, topCm: 217.8, heightCm: standards.tallCarcassHeightCm },
      ],
    };
  }

  if (module.baseType === 'DishwasherPanel') {
    return {
      ...common,
      panelHeightCm: standards.dishwasherPanelHeightCm,
    };
  }

  if (module.baseType === 'CooktopUnit') {
    return {
      ...common,
      cooktopVariant: module.cooktopVariant ?? 'two_drawers',
      hobWidthCm: module.widthCm,
      standardHobWidthsCm: [60, 75, 80, 90],
    };
  }

  if (module.baseType === 'DrawerPack') {
    return {
      ...common,
      drawerCount: module.drawerCount ?? 3,
      drawerSystem: module.drawerSystem ?? 'metal',
      hasCutleryOrganizer: Boolean(module.hasCutleryOrganizer),
    };
  }

  if (module.baseType === 'BaseBlindCorner') {
    const blindWidthCm = module.blindWidthCm ?? 60;
    const fillerWidthCm = module.fillerWidthCm ?? 4;
    const doorWidthCm = Math.max(25, Math.round((module.widthCm - blindWidthCm - fillerWidthCm - 0.4) * 10) / 10);
    return {
      ...common,
      blindSide: module.blindSide ?? 'left',
      blindWidthCm,
      fillerWidthCm,
      doorWidthCm,
    };
  }

  if (module.baseType === 'BaseDiagonalCorner') {
    const armCm = module.widthCm;
    const depthCm = module.depthCm || standards.baseDepthCm;
    const diagSpanCm = Math.SQRT2 * Math.max(10, armCm - depthCm);
    return {
      ...common,
      armFootprintCm: armCm,
      diagonalDoorWidthCm: Math.round((diagSpanCm - 3.6) * 10) / 10,
      angleDeg: 45,
    };
  }

  if (module.baseType === 'BaseCornerBiFold') {
    const armCm = module.widthCm;
    const depthCm = module.depthCm || standards.baseDepthCm;
    return {
      ...common,
      armFootprintCm: armCm,
      biFoldLeafWidthCm: Math.max(20, Math.round((armCm - depthCm - 2.0) * 10) / 10),
    };
  }

  if (module.baseType === 'BaseSpiceCabinet') {
    return {
      ...common,
      pullOutBasketTiers: 3,
    };
  }

  if (module.baseType === 'DustbinCabinet') {
    return {
      ...common,
      binCount: 2,
      binVolumeLitersEach: module.widthCm >= 50 ? 20 : 16,
    };
  }

  return common;
}

export interface CabinetMaterialMeta {
  id: CabinetMaterial;
  name: string;
  category: 'matte' | 'wood' | 'gloss';
  colorHex: string;
  roughness: number;
  metalness: number;
  clearcoat?: number;
  swatchBg: string;
  textColor: string;
  description: string;
}

export const CABINET_MATERIALS: Record<CabinetMaterial, CabinetMaterialMeta> = {
  MatteAnthracite: {
    id: 'MatteAnthracite',
    name: 'Antracit Mat',
    category: 'matte',
    colorHex: '#2b2d35',
    roughness: 0.35,
    metalness: 0.05,
    swatchBg: 'bg-[#2b2d35]',
    textColor: 'text-zinc-200',
    description: 'Finiaturë moderne mat me prekje të mëndafshtë super-matte',
  },
  OakWood: {
    id: 'OakWood',
    name: 'Lisi Natyral (Oak)',
    category: 'wood',
    colorHex: '#b48a56',
    roughness: 0.55,
    metalness: 0.02,
    swatchBg: 'bg-[#b48a56]',
    textColor: 'text-amber-100',
    description: 'Dru lisi natyral i ngrohtë me teksturë vije druri',
  },
  GlossWhite: {
    id: 'GlossWhite',
    name: 'E Bardhë me Shkëlqim',
    category: 'gloss',
    colorHex: '#f8fafc',
    roughness: 0.08,
    metalness: 0.04,
    clearcoat: 0.8,
    swatchBg: 'bg-white',
    textColor: 'text-zinc-900',
    description: 'LLak me shkëlqim të lartë pasqyre (High Gloss)',
  },
  WalnutWood: {
    id: 'WalnutWood',
    name: 'Arre Canaletto',
    category: 'wood',
    colorHex: '#5c4033',
    roughness: 0.5,
    metalness: 0.02,
    swatchBg: 'bg-[#5c4033]',
    textColor: 'text-amber-200',
    description: 'Dru arre luksoze italiane me teksturë të thellë',
  },
  CashmereBeige: {
    id: 'CashmereBeige',
    name: 'Kashmir / Bezhë Mat',
    category: 'matte',
    colorHex: '#cfc6b8',
    roughness: 0.38,
    metalness: 0.04,
    swatchBg: 'bg-[#cfc6b8]',
    textColor: 'text-zinc-800',
    description: 'Ton i butë neutral kashmiri me reflektim delikat',
  },
  ForestGreen: {
    id: 'ForestGreen',
    name: 'Jeshile Pylli Mat',
    category: 'matte',
    colorHex: '#1e382b',
    roughness: 0.35,
    metalness: 0.05,
    swatchBg: 'bg-[#1e382b]',
    textColor: 'text-emerald-100',
    description: 'E gjelbër e thellë pylli mat arkitekturor',
  },
  SmokedOak: {
    id: 'SmokedOak',
    name: 'Lis i Tymosur (Smoked Oak)',
    category: 'wood',
    colorHex: '#6c5340',
    roughness: 0.52,
    metalness: 0.02,
    swatchBg: 'bg-[#6c5340]',
    textColor: 'text-amber-100',
    description: 'Lis i tymosur me nuancë të ngrohtë kafe të errët',
  },
  RusticOak: {
    id: 'RusticOak',
    name: 'Lis Rustik (Rustic Oak)',
    category: 'wood',
    colorHex: '#9d764c',
    roughness: 0.58,
    metalness: 0.02,
    swatchBg: 'bg-[#9d764c]',
    textColor: 'text-amber-100',
    description: 'Dru lisi rustik me nyje natyrale',
  },
  DarkAsh: {
    id: 'DarkAsh',
    name: 'Frashër i Errët (Dark Ash)',
    category: 'wood',
    colorHex: '#3e3834',
    roughness: 0.5,
    metalness: 0.02,
    swatchBg: 'bg-[#3e3834]',
    textColor: 'text-zinc-200',
    description: 'Fije druri frashëri të errët arkitekturor',
  },
  LatteMatte: {
    id: 'LatteMatte',
    name: 'Latte Mat',
    category: 'matte',
    colorHex: '#c8b9a6',
    roughness: 0.36,
    metalness: 0.03,
    swatchBg: 'bg-[#c8b9a6]',
    textColor: 'text-zinc-900',
    description: 'Bezhë e ngrohtë latte super-mat',
  },
  SlateGreyMatte: {
    id: 'SlateGreyMatte',
    name: 'Gri Ardezie Mat (Slate Grey)',
    category: 'matte',
    colorHex: '#4f5661',
    roughness: 0.36,
    metalness: 0.04,
    swatchBg: 'bg-[#4f5661]',
    textColor: 'text-zinc-100',
    description: 'Gri ardezie moderne mat',
  },
  CashmereGreyMatte: {
    id: 'CashmereGreyMatte',
    name: 'Gri Kashmir Mat',
    category: 'matte',
    colorHex: '#b4afa8',
    roughness: 0.37,
    metalness: 0.03,
    swatchBg: 'bg-[#b4afa8]',
    textColor: 'text-zinc-900',
    description: 'Gri kashmir me reflektim të butë mat',
  },
  DustyBlueMatte: {
    id: 'DustyBlueMatte',
    name: 'Blu e Përhimtë Mat (Dusty Blue)',
    category: 'matte',
    colorHex: '#5b7388',
    roughness: 0.36,
    metalness: 0.04,
    swatchBg: 'bg-[#5b7388]',
    textColor: 'text-sky-50',
    description: 'Blu e butë nordike me përfundim mat',
  },
  ForestGreenMatte: {
    id: 'ForestGreenMatte',
    name: 'Jeshile Pylli Satin Mat',
    category: 'matte',
    colorHex: '#254233',
    roughness: 0.34,
    metalness: 0.05,
    swatchBg: 'bg-[#254233]',
    textColor: 'text-emerald-100',
    description: 'Jeshile pylli satin-mat me thellësi ngjyre',
  },
  MarbleCalacatta: {
    id: 'MarbleCalacatta',
    name: 'Mermer Calacatta',
    category: 'gloss',
    colorHex: '#eeeae2',
    roughness: 0.16,
    metalness: 0.06,
    swatchBg: 'bg-[#eeeae2]',
    textColor: 'text-zinc-900',
    description: 'Mermer italian Calacatta me vena gri-ari',
  },
  TerrazzoCream: {
    id: 'TerrazzoCream',
    name: 'Terrazzo Krem',
    category: 'matte',
    colorHex: '#e3dacb',
    roughness: 0.32,
    metalness: 0.03,
    swatchBg: 'bg-[#e3dacb]',
    textColor: 'text-zinc-900',
    description: 'Teksture terrazzo krem me kokrriza minerale',
  },
  HerringboneMarbleTile: {
    id: 'HerringboneMarbleTile',
    name: 'Pllakë Mermeri Herringbone',
    category: 'gloss',
    colorHex: '#e6e3dd',
    roughness: 0.2,
    metalness: 0.05,
    swatchBg: 'bg-[#e6e3dd]',
    textColor: 'text-zinc-900',
    description: 'Pllakë mermeri me shtrim herringbone',
  },
  FlutedIvoryPanel: {
    id: 'FlutedIvoryPanel',
    name: 'Panel Fluted Fildishi (Ivory)',
    category: 'matte',
    colorHex: '#eae3d5',
    roughness: 0.4,
    metalness: 0.02,
    swatchBg: 'bg-[#eae3d5]',
    textColor: 'text-zinc-900',
    description: 'MDF 22 mm me kanale vertikale fildishi',
  },
};

export interface CarcassMaterialMeta {
  id: CarcassMaterial;
  name: string;
  category: 'solid' | 'wood';
  colorHex: string;
  roughness: number;
  metalness: number;
  description: string;
}

export const CARCASS_MATERIALS: Record<CarcassMaterial, CarcassMaterialMeta> = {
  White: {
    id: 'White',
    name: 'Melaminë e Bardhë',
    category: 'solid',
    colorHex: '#f1f5f9',
    roughness: 0.42,
    metalness: 0.04,
    description: 'Melaminë standarde e bardhë 18mm për trupin e kabinetit',
  },
  LightGrey: {
    id: 'LightGrey',
    name: 'Melaminë Gri e Çelët',
    category: 'solid',
    colorHex: '#cbd5e1',
    roughness: 0.45,
    metalness: 0.04,
    description: 'Melaminë gri e çelët arkitekturale 18mm',
  },
  CashmereBeige: {
    id: 'CashmereBeige',
    name: 'Melaminë Kashmir',
    category: 'solid',
    colorHex: '#cfc6b8',
    roughness: 0.45,
    metalness: 0.04,
    description: 'Melaminë kashmir / bezhë e ngrohtë për brendësinë',
  },
  OakWood: {
    id: 'OakWood',
    name: 'Melaminë Lisi',
    category: 'wood',
    colorHex: '#b48a56',
    roughness: 0.55,
    metalness: 0.02,
    description: 'Melaminë me teksturë lisi natyral 18mm',
  },
  WalnutWood: {
    id: 'WalnutWood',
    name: 'Melaminë Arre',
    category: 'wood',
    colorHex: '#5c4033',
    roughness: 0.52,
    metalness: 0.02,
    description: 'Melaminë me teksturë arre të errët 18mm',
  },
  MatteAnthracite: {
    id: 'MatteAnthracite',
    name: 'Melaminë Antracit',
    category: 'solid',
    colorHex: '#333640',
    roughness: 0.42,
    metalness: 0.05,
    description: 'Melaminë antracit e errët për karkasë moderne',
  },
};

export interface ModularItem {
  id: string;
  baseType: BaseModuleType;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  wallType: WallModuleType;
  wallHeightCm: number;
  wallDepthCm: number;
  handle: HandleType;
  hasLedStrip: boolean;
  material?: CabinetMaterial;
  carcassMaterial?: CarcassMaterial;
  interiorCarcassMaterial?: CarcassMaterial;
  curvedMethod?: CurvedPanelMethod;
  curvedRadiusCm?: number;
  interiorMechanism?: InteriorMechanismType;
  hasHiddenBacksplashNiche?: boolean;
  // Extended v2 module parameters (all mapped to canonical contract & PartSpec)
  doorStyle?: DoorStyle;
  drawerCount?: 2 | 3 | 4;
  drawerSystem?: 'metal' | 'board';
  hasCutleryOrganizer?: boolean;
  tallSlots?: TallSlotType[];
  fridgeNicheCm?: 88 | 122 | 178;
  isFreestandingFridge?: boolean;
  glassFinish?: GlassFinish;
  glassFrame?: GlassFrameFinish;
  cornerVariant?: CornerVariant;
  blindSide?: 'left' | 'right';
  blindWidthCm?: number;
  fillerWidthCm?: number;
  cooktopVariant?: CooktopVariant;
  hasNicheFrame?: boolean;
  golaConfig?: GolaConfig;
  innerDrawerCount?: 0 | 1 | 2 | 3;
  doorsHidden?: boolean;
  doorsOpen?: boolean;
  widthMode?: ModuleWidthMode;
}

export interface IslandItem {
  id: string;
  typeId: 'ISLAND' | 'PENINSULA';
  lengthCm: number;
  depthCm: number;
  heightCm: number;
  waterfall: WaterfallEdge;
  seatingSide: 'none' | 'back';
  seatingOverhangCm: number;
  fixture: 'none' | 'sink' | 'hob';
  hoodType: 'none' | 'island_cylinder';
  hasSideOpenShelf: boolean;
  hasWineRack: boolean;
  frontStyle?: DoorStyle;
  material: CabinetMaterial;
  carcassMaterial?: CarcassMaterial;
  walkwayClearanceCm: number;
}

export interface EdgeBandsMm {
  top: number;
  bottom: number;
  left: number;
  right: number;
  front: number;
  back: number;
}

export type PartRole =
  | 'side'
  | 'bottom'
  | 'top'
  | 'shelf'
  | 'back'
  | 'plinth'
  | 'panel'
  | 'stile'
  | 'rail'
  | 'backing'
  | 'slat'
  | 'worktop'
  | 'drawer_front'
  | 'drawer_side'
  | 'drawer_back'
  | 'drawer_bottom'
  | 'partition'
  | 'niche_panel'
  | 'end_panel'
  | 'filler'
  | 'glass'
  | 'frame_profile'
  | 'cornice'
  | 'backsplash'
  | 'waterfall_leg'
  | 'overhang_support'
  | 'blind_filler'
  | 'corner_post';

export interface PartOperation {
  kind: 'cutout' | 'cnc_notch' | 'miter_45' | 'groove_led' | 'hinge_cup';
  label: string;
  lengthMm?: number;
  widthMm?: number;
  cornerRadiusMm?: number;
}

export interface PartSpec {
  id: string;
  moduleId: string;
  moduleIndex: number;
  moduleName: string;
  partName: string;
  role: PartRole;
  materialId: string;
  grain: 'vertical' | 'horizontal' | 'none';
  thicknessMm: number;
  lengthMm: number;
  widthMm: number;
  quantity: number;
  edgeBandsMm: EdgeBandsMm;
  boundsCm: {
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
    h: number;
  };
  operations: PartOperation[];
  notes: string;
  canOpen?: boolean;
  isOperable?: boolean;
}

export type FixtureTypeId =
  | 'OVEN60'
  | 'COMPACT45'
  | 'FRIDGE'
  | 'DISHWASHER'
  | 'HOB'
  | 'SINK'
  | 'HOOD'
  | 'LED';

export interface FixtureSpec {
  id: string;
  typeId: FixtureTypeId;
  atModuleId: string;
  label: string;
  widthCm: number;
  heightCm?: number;
  depthCm?: number;
  variant?: string;
  linearMeters?: number;
}

export interface KitchenConfigV2 {
  schema: '3dpanel.kitchen.v2';
  catalogVersion: string;
  projectId: string;
  units: 'cm';
  room: {
    wallA: number;
    wallB: number;
    wallC: number;
    ceilingHeight: number;
  };
  layout: {
    type: KitchenLayoutV2;
    cornerAB: CornerVariant | 'none';
    cornerAC: CornerVariant | 'none';
  };
  globals: {
    baseDepth: number;
    wallDepth: number;
    tallDepth: number;
    plinthHeight: number;
    plinthVariant: PlinthVariant;
    topBoxEnabled: boolean;
    corniceEnabled: boolean;
    backsplashMode: 'to_wall' | 'to_ceiling';
    backsplashMaterial: BacksplashMaterial;
    worktop: {
      thickness: number;
      depth: number;
      frontOverhang: number;
      material: WorktopMaterial;
      cornerJoint: 'straight' | 'miter45';
    };
    wallClearance: number;
    front: {
      style: DoorStyle;
      material: CabinetMaterial;
      handle: HandleTypeV2;
      gola?: GolaConfig;
    };
    carcassMaterial?: CarcassMaterial;
  };
  runs: {
    A: Array<Record<string, unknown>>;
    B?: Array<Record<string, unknown>>;
    C?: Array<Record<string, unknown>>;
  };
  islands: IslandItem[];
  fixtures: FixtureSpec[];
  viewportState?: {
    doorsOpen: boolean;
    doorsHidden: boolean;
  };
}

export interface ModuleTypeMeta {
  type: BaseModuleType;
  typeId: ModuleTypeIdV2;
  label: string;
  description: string;
  defaultWidth: number;
  allowedWidths: number[];
  category: 'base' | 'tall' | 'filler';
  isAppliance: boolean;
}

export const BASE_MODULE_METAS: Record<BaseModuleType, ModuleTypeMeta> = {
  StandardDoors: {
    type: 'StandardDoors',
    typeId: 'BASE_DOOR',
    label: 'Dyer Standarde',
    description: 'Modul baze me 1 ose 2 dyer hapëse dhe 1 raft të brendshëm',
    defaultWidth: 60,
    allowedWidths: catalogJson.modules.BASE_DOOR.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  DrawerPack: {
    type: 'DrawerPack',
    typeId: 'BASE_DRAWER',
    label: 'Sirtarë Tandembox',
    description: 'Sirtarë 2–4 me nxjerrje totale dhe organizer takëmesh opsional',
    defaultWidth: 60,
    allowedWidths: catalogJson.modules.BASE_DRAWER.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  SinkUnit: {
    type: 'SinkUnit',
    typeId: 'BASE_SINK',
    label: 'Modul Lavamani',
    description: 'Pjesë me trarë mbështetës, zonë sifoni dhe prerje lavamani në banak',
    defaultWidth: 80,
    allowedWidths: catalogJson.modules.BASE_SINK.allowedWidthsCm,
    category: 'base',
    isAppliance: true,
  },
  CooktopUnit: {
    type: 'CooktopUnit',
    typeId: 'BASE_HOB',
    label: 'Vatër Gatimi',
    description: 'Prerje për pllakë induksioni/gazi me furrë të integruar dhe sirtar poshtë',
    defaultWidth: 60,
    allowedWidths: catalogJson.modules.BASE_HOB.allowedWidthsCm,
    category: 'base',
    isAppliance: true,
  },
  DishwasherPanel: {
    type: 'DishwasherPanel',
    typeId: 'BASE_DW',
    label: 'Lavastovilje me Panel',
    description: 'Panel 72cm i integruar pa fund/raft për lavastovilje 45 ose 60 cm',
    defaultWidth: 60,
    allowedWidths: catalogJson.modules.BASE_DW.allowedWidthsCm,
    category: 'base',
    isAppliance: true,
  },
  TallOvenTower: {
    type: 'TallOvenTower',
    typeId: 'TALL_OVEN',
    label: 'Kolonë Furre',
    description: 'Kolonë e lartë 217.8cm me slote për furrë 60, kompakt 45, mikrovalë ose kafe',
    defaultWidth: 60,
    allowedWidths: catalogJson.modules.TALL_OVEN.allowedWidthsCm,
    category: 'tall',
    isAppliance: true,
  },
  TallFridge: {
    type: 'TallFridge',
    typeId: 'TALL_FRIDGE',
    label: 'Frigorifer Incaso / Nikë',
    description: 'Kolonë 217.8cm me nikë 88/122/178cm dhe grilë ventilimi në plint',
    defaultWidth: 60,
    allowedWidths: catalogJson.modules.TALL_FRIDGE.allowedWidthsCm,
    category: 'tall',
    isAppliance: true,
  },
  TallPantry: {
    type: 'TallPantry',
    typeId: 'TALL_PANTRY',
    label: 'Kolonë Dispense',
    description: 'Kolonë dispense me 4–7 rafte deri në datum 217.8cm',
    defaultWidth: 60,
    allowedWidths: catalogJson.modules.TALL_PANTRY.allowedWidthsCm,
    category: 'tall',
    isAppliance: false,
  },
  TallDisplay: {
    type: 'TallDisplay',
    typeId: 'TALL_DISPLAY',
    label: 'Kolonë Vitrinë Xhami',
    description: 'Kolonë me xham clear/fluted/smoked, kornizë alumini dhe LED',
    defaultWidth: 45,
    allowedWidths: catalogJson.modules.TALL_DISPLAY.allowedWidthsCm,
    category: 'tall',
    isAppliance: false,
  },
  OpenShelfBase: {
    type: 'OpenShelfBase',
    typeId: 'BASE_OPEN',
    label: 'Raft i Hapur / Nikë',
    description: 'Kabinë pa dyer me anë të kantuara 2mm dhe LED opsional',
    defaultWidth: 30,
    allowedWidths: catalogJson.modules.BASE_OPEN.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  CornerBase: {
    type: 'CornerBase',
    typeId: 'BASE_CORNER',
    label: 'Modul Qosheje (Corner)',
    description: 'Modul qosheje me variante blind, meeting, diagonal 45° ose LeMans',
    defaultWidth: 100,
    allowedWidths: catalogJson.modules.BASE_CORNER.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  BaseBlindCorner: {
    type: 'BaseBlindCorner',
    typeId: 'BASE_BLIND_CORNER',
    label: 'Qoshe e Verbër (Blind)',
    description: 'Karkasë drejtkëndëshe me panel të verbër (≥59.8 cm), filler 4 cm dhe 1 kanat 95°',
    defaultWidth: 105,
    allowedWidths: catalogJson.modules.BASE_BLIND_CORNER.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  BaseDiagonalCorner: {
    type: 'BaseDiagonalCorner',
    typeId: 'BASE_DIAGONAL_CORNER',
    label: 'Qoshe Diagonale 45°',
    description: 'Karkasë pentagonale CNC me derë diagonale 45° (~44.5 cm) dhe plint të futur 50 mm',
    defaultWidth: 90,
    allowedWidths: catalogJson.modules.BASE_DIAGONAL_CORNER.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  BaseCornerBiFold: {
    type: 'BaseCornerBiFold',
    typeId: 'BASE_CORNER_BIFOLD',
    label: 'Qoshe L 90° Bi-Fold',
    description: 'Karkasë CNC formë L me 2 dyer të palosshme (165°–170° + 135° bi-fold)',
    defaultWidth: 90,
    allowedWidths: catalogJson.modules.BASE_CORNER_BIFOLD.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  BaseSpiceCabinet: {
    type: 'BaseSpiceCabinet',
    typeId: 'BASE_SPICE',
    label: 'Erëzues Tërheqës',
    description: 'Kabinë e ngushtë me shportë metalike 3-katëshe dhe shina amortizuese (pa raft druri)',
    defaultWidth: 20,
    allowedWidths: catalogJson.modules.BASE_SPICE.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  DustbinCabinet: {
    type: 'DustbinCabinet',
    typeId: 'BASE_DUSTBIN',
    label: 'Bazë me Kosh Mbeturinash',
    description: 'Mekanizëm teleskopik 40kg soft-close me 2 kosha plastikë riciklimi 16L/20L',
    defaultWidth: 45,
    allowedWidths: catalogJson.modules.BASE_DUSTBIN.allowedWidthsCm,
    category: 'base',
    isAppliance: false,
  },
  EndPanel: {
    type: 'EndPanel',
    typeId: 'END_PANEL',
    label: 'Panel Mbyllës (End Panel)',
    description: 'Panel anësor dekorativ anash kolonave ose skajit të rreshtit',
    defaultWidth: 2,
    allowedWidths: catalogJson.modules.END_PANEL.allowedWidthsCm,
    category: 'filler',
    isAppliance: false,
  },
  WallFiller: {
    type: 'WallFiller',
    typeId: 'FILLER',
    label: 'Fashë Muri (Filler)',
    description: 'Panel përshtatës 2–20 cm për mbylljen e hapësirës me murin',
    defaultWidth: 10,
    allowedWidths: catalogJson.modules.FILLER.allowedWidthsCm,
    category: 'filler',
    isAppliance: false,
  },
};

export const WALL_MODULE_METAS: Record<WallModuleType, { label: string; desc: string }> = {
  None: {
    label: 'Pa Kabinet',
    desc: 'Hapësirë e lirë muri ose backsplash',
  },
  StandardDoor: {
    label: 'Dyer të Sipërme',
    desc: 'Kabinë muri me dyer MDF/Melaminë dhe 2 rafte',
  },
  GlassCabinet: {
    label: 'Vitrinë me Xham',
    desc: 'Kornizë alumini (e zezë/bronz) me xham clear/fluted/smoked dhe LED',
  },
  OpenShelfWall: {
    label: 'Nikë / Raft i Hapur',
    desc: 'Kuti e hapur me anë 2mm ABS dhe ndriçim LED',
  },
  LiftUp: {
    label: 'Hapje Lart (Lift-Up)',
    desc: 'Dy fronte horizontale me mekanizëm ngritës Aventos',
  },
  HoodIntegrated: {
    label: 'Aspirator i Integruar',
    desc: 'Kabinet me kapak dhe vend për hood të integruar',
  },
  WallCorner: {
    label: 'Qoshe e Sipërme',
    desc: 'Kabinet qosheje i sipërm (diagonal, blind ose i hapur)',
  },
  PocketDoors: {
    label: 'Dyer Pocket (Rrëshqitëse)',
    desc: 'Dyer që futen në nikë anash me shina pocket',
  },
};

export const HANDLE_METAS: Record<HandleType, { label: string; v2Id: HandleTypeV2; desc: string }> = {
  None: {
    label: 'Push-to-Open (Pa Dorezë)',
    v2Id: 'handleless_push',
    desc: 'Mekanizëm me shtytje Tip-On pwr pamje ultra-minimale',
  },
  LinearBar: {
    label: 'Shufër Lineare',
    v2Id: 'bar',
    desc: 'Dorezë metalike e montuar në sipërfaqe (160mm / 320mm)',
  },
  ProfileIncaso: {
    label: 'Profil Alumini J-Pull',
    v2Id: 'handleless_J',
    desc: 'Profil alumini i integruar në skajin e sipërm të derës',
  },
  GolaProfile: {
    label: 'Profil Gola (C/L Shape)',
    v2Id: 'handleless_gola',
    desc: 'Kanal horizontal Gola i integruar në karkasë, stil italian',
  },
  Knob: {
    label: 'Dorezë Topth (Knob)',
    v2Id: 'knob',
    desc: 'Dorezë klasike pikë e vetme me shpim standard',
  },
  FingerPull: {
    label: 'Profil Kapjeje (Finger Pull)',
    v2Id: 'finger_pull',
    desc: 'Profil i frezuar në buzë të frontit',
  },
  LongVerticalBar: {
    label: 'Shufër e Gjatë Vertikale',
    v2Id: 'long_vertical_bar',
    desc: 'Pullë e gjatë vertikale PBR për kanata të larta',
  },
  RingPull: {
    label: 'Pullë Rrethore (Ring)',
    v2Id: 'ring_pull',
    desc: 'Dorezë dekorative rrethore / unazë PBR',
  },
  HalfMoon: {
    label: 'Pullë Gjysmëhënë (Half-Moon)',
    v2Id: 'half_moon',
    desc: 'Gjysmëhënë PBR e bashkuar në çiftin e kanatave',
  },
  Butterfly: {
    label: 'Pullë Dekorative Fluture',
    v2Id: 'butterfly',
    desc: 'Dorezë dekorative me profil fluture PBR',
  },
};

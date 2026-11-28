/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BaseModuleType,
  CooktopVariant,
  CornerVariant,
  KITCHEN_PRODUCTION_STANDARDS,
  ModularItem,
  RULES_CONFIG,
  WallModuleType,
  isTallModuleType,
} from '../types/kitchen';

export type HingeKind =
  | 'clip_top_110'
  | 'alu_profile'
  | 'corner_45'
  | 'blind_corner'
  | 'bifold_165'
  | 'none';

export function resolveCooktopVariant(mod: Pick<ModularItem, 'cooktopVariant'>): CooktopVariant {
  // Backwards-compatible migration: saved/legacy projects without `cooktopVariant` stay `two_drawers`.
  return mod.cooktopVariant === 'oven_drawer' ? 'oven_drawer' : 'two_drawers';
}

export interface CooktopOvenDrawerSpec {
  variant: CooktopVariant;
  ovenNicheBottomCm: number;
  ovenNicheHeightCm: number;
  ovenShelfBottomCm: number;
  ovenShelfDepthSetbackCm: number;
  drawerZoneBottomCm: number;
  drawerCavityHeightCm: number;
  drawerFrontBottomCm: number;
  drawerFrontHeightCm: number;
  drawerFrontCenterCm: number;
  golaChannelCenterCm?: number;
}

export interface ModuleShelfSpec {
  count: number;
  fractions: number[];
  levelCms?: number[];
  thicknessCm: number;
  materialKind: 'melamine' | 'glass';
}

export interface ModuleDoorSpec {
  key: string;
  label: string;
  bottomCm: number;
  heightCm: number;
  xOffsetCm: number;
  widthCm: number;
  pivotSide: 'left' | 'right' | 'bottom' | 'top';
  hasHingeCup: boolean;
  hingeCount: number;
  hingeKind: HingeKind;
  isGlassFrame?: boolean;
  isDouble?: boolean;
}

export interface WallCabinetStructureSpec {
  wallType: Exclude<WallModuleType, 'None'>;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  shelfCount: number;
  shelfThicknessCm: number;
  shelfMaterialKind: 'melamine' | 'glass';
  hasVerticalPartition: boolean;
  isDoubleDoor: boolean;
  hasBackPanel: boolean;
  hasHingeCup: boolean;
  hingeCount: number;
  hingeKind: HingeKind;
}

export interface TopBoxStructureSpec {
  enabled: boolean;
  bottomCm: number;
  heightCm: number;
  depthCm: number;
  widthCm: number;
  hasShelf: boolean;
  hasVerticalPartition: boolean;
  doorCount: 1 | 2;
  hasHingeCup: boolean;
  hingeCount: number;
  hingeKind: HingeKind;
}

export interface KitchenModuleStructureSpec {
  baseType: BaseModuleType;
  isTall: boolean;
  isFillerOrEndPanel: boolean;
  carcassMode:
    | 'hollow_base'
    | 'hollow_wall'
    | 'hollow_sink'
    | 'appliance_niche'
    | 'appliance_panel_only'
    | 'filler';
  cornerVariant?: CornerVariant;
  cooktop?: CooktopOvenDrawerSpec;
  hasBackPanel: boolean;
  baseShelves: ModuleShelfSpec;
  baseDrawerCount: number;
  baseDoors: ModuleDoorSpec[];
  baseHingeCount: number;
  baseHingeKind: HingeKind;
  extraBaseHinges?: Array<{ kind: 'bifold_135'; count: number }>;
  wall: WallCabinetStructureSpec | null;
  topBox: TopBoxStructureSpec | null;
}

export function getKitchenModuleStructureSpec(
  mod: ModularItem,
  options?: {
    plinthHeightCm?: number;
    worktopThicknessCm?: number;
    ceilingHeightCm?: number;
    topBoxEnabled?: boolean;
    wallWidthOverrideCm?: number;
  }
): KitchenModuleStructureSpec {
  const plinthH = options?.plinthHeightCm ?? RULES_CONFIG.plinth.defaultHeightCm;
  const worktopThk = options?.worktopThicknessCm ?? RULES_CONFIG.worktop.defaultThicknessCm;
  const ceilingH = options?.ceilingHeightCm ?? RULES_CONFIG.ceiling.defaultHeightCm;
  const topBoxEnabled = Boolean(options?.topBoxEnabled);
  const carThk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
  const isTall = isTallModuleType(mod.baseType);
  const isFillerOrEndPanel = mod.baseType === 'WallFiller' || mod.baseType === 'EndPanel';
  const width = mod.widthCm;

  if (isFillerOrEndPanel) {
    return {
      baseType: mod.baseType,
      isTall: false,
      isFillerOrEndPanel: true,
      carcassMode: 'filler',
      hasBackPanel: false,
      baseShelves: { count: 0, fractions: [], thicknessCm: 1.8, materialKind: 'melamine' },
      baseDrawerCount: 0,
      baseDoors: [],
      baseHingeCount: 0,
      baseHingeKind: 'none',
      wall: null,
      topBox: null,
    };
  }

  let carcassMode: KitchenModuleStructureSpec['carcassMode'] = 'hollow_base';
  let hasBackPanel = true;
  let baseShelves: ModuleShelfSpec = {
    count: 0,
    fractions: [],
    thicknessCm: 1.8,
    materialKind: 'melamine',
  };
  let baseDrawerCount = 0;
  let cooktop: CooktopOvenDrawerSpec | undefined;
  const baseDoors: ModuleDoorSpec[] = [];
  const extraBaseHinges: Array<{ kind: 'bifold_135'; count: number }> = [];

  if (isTall) {
    const tallPlinth = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm;
    const tallH = KITCHEN_PRODUCTION_STANDARDS.tallCarcassHeightCm;

    if (mod.baseType === 'TallPantry') {
      carcassMode = 'hollow_wall';
      // Canonical 5 shelves evenly spaced across the 207.8cm pantry carcass
      baseShelves = {
        count: 5,
        fractions: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6],
        thicknessCm: 1.8,
        materialKind: 'melamine',
      };
      const lowerH = Math.round(((tallH - 0.6) / 2) * 10) / 10;
      const upperH = Math.round((tallH - 0.6 - lowerH) * 10) / 10;
      baseDoors.push(
        {
          key: 'pantry_lower',
          label: 'Derë Kolone (Poshtë)',
          bottomCm: tallPlinth + 0.2,
          heightCm: lowerH,
          xOffsetCm: 0.2,
          widthCm: width - 0.4,
          pivotSide: 'left',
          hasHingeCup: true,
          hingeCount: 3,
          hingeKind: 'clip_top_110',
        },
        {
          key: 'pantry_upper',
          label: 'Derë Kolone (Sipër)',
          bottomCm: tallPlinth + 0.4 + lowerH,
          heightCm: upperH,
          xOffsetCm: 0.2,
          widthCm: width - 0.4,
          pivotSide: 'left',
          hasHingeCup: true,
          hingeCount: 3,
          hingeKind: 'clip_top_110',
        }
      );
    } else if (mod.baseType === 'TallDisplay') {
      carcassMode = 'hollow_wall';
      // Canonical 4 glass shelves
      baseShelves = {
        count: 4,
        fractions: [0.2, 0.4, 0.6, 0.8],
        thicknessCm: 0.6,
        materialKind: 'glass',
      };
      baseDoors.push({
        key: 'display_glass',
        label: 'Derë Vitrine me Xham',
        bottomCm: tallPlinth + 0.2,
        heightCm: tallH - 0.4,
        xOffsetCm: 0.2,
        widthCm: width - 0.4,
        pivotSide: 'left',
        hasHingeCup: true,
        hingeCount: 4,
        hingeKind: 'alu_profile',
        isGlassFrame: true,
      });
    } else if (mod.baseType === 'TallOvenTower') {
      carcassMode = 'hollow_wall';
      const slots = mod.tallSlots ?? ['oven60', 'microwave'];
      const ovenBaseH = KITCHEN_PRODUCTION_STANDARDS.ovenBaseHeightCm;
      const ovenOpenH = KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm;
      const secondOpenH =
        slots[1] === 'compact45' ? 45.5 : KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm;
      const ovenBaseTopCm = tallPlinth + ovenBaseH;
      const ovenTopCm = ovenBaseTopCm + ovenOpenH;
      const microwaveTopCm = ovenTopCm + secondOpenH;
      const upperOvenH = Math.max(12, KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm - microwaveTopCm);

      baseShelves = {
        count: 3,
        fractions: [],
        levelCms: [ovenBaseTopCm, ovenTopCm, microwaveTopCm],
        thicknessCm: 1.8,
        materialKind: 'melamine',
      };
      baseDoors.push(
        {
          key: 'oven_lower',
          label: 'Derë Poshtë Furrës',
          bottomCm: tallPlinth + 0.2,
          heightCm: ovenBaseH - 0.4,
          xOffsetCm: 0.2,
          widthCm: width - 0.4,
          pivotSide: 'left',
          hasHingeCup: true,
          hingeCount: 2,
          hingeKind: 'clip_top_110',
        },
        {
          key: 'oven_upper',
          label: 'Derë Sipër Mikrovalës',
          bottomCm: microwaveTopCm + 0.2,
          heightCm: upperOvenH - 0.4,
          xOffsetCm: 0.2,
          widthCm: width - 0.4,
          pivotSide: 'left',
          hasHingeCup: true,
          hingeCount: 2,
          hingeKind: 'clip_top_110',
        }
      );
    } else if (mod.baseType === 'TallFridge') {
      const nicheCm = mod.fridgeNicheCm ?? KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
      const fridgeOpeningTopCm = tallPlinth + nicheCm;
      const upperH = Math.max(20, KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm - fridgeOpeningTopCm);

      if (mod.isFreestandingFridge) {
        carcassMode = 'appliance_niche';
        hasBackPanel = false;
        baseDoors.push({
          key: 'fridge_upper',
          label: 'Derë Kabineti Sipër Frigoriferit',
          bottomCm: fridgeOpeningTopCm + 0.2,
          heightCm: upperH - 0.4,
          xOffsetCm: carThk + 0.2,
          widthCm: Math.max(10, width - carThk * 2 - 0.4),
          pivotSide: 'left',
          hasHingeCup: true,
          hingeCount: 2,
          hingeKind: 'clip_top_110',
        });
      } else {
        carcassMode = 'hollow_wall';
        const freezerH = KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm;
        const freezerTopCm = tallPlinth + freezerH;
        const refrigeratorH = Math.max(20, nicheCm - freezerH);

        baseShelves = {
          count: 1,
          fractions: [],
          levelCms: [fridgeOpeningTopCm],
          thicknessCm: 1.8,
          materialKind: 'melamine',
        };
        baseDoors.push(
          {
            key: 'fridge_freezer',
            label: 'Derë Ngrirësi (Freezer)',
            bottomCm: tallPlinth + 0.2,
            heightCm: freezerH - 0.4,
            xOffsetCm: 0.2,
            widthCm: width - 0.4,
            pivotSide: 'left',
            hasHingeCup: true,
            hingeCount: 2,
            hingeKind: 'clip_top_110',
          },
          {
            key: 'fridge_main',
            label: 'Derë Frigoriferi',
            bottomCm: freezerTopCm + 0.2,
            heightCm: refrigeratorH - 0.4,
            xOffsetCm: 0.2,
            widthCm: width - 0.4,
            pivotSide: 'left',
            hasHingeCup: true,
            hingeCount: 2,
            hingeKind: 'clip_top_110',
          },
          {
            key: 'fridge_upper',
            label: 'Derë e Sipërme Frigoriferi',
            bottomCm: fridgeOpeningTopCm + 0.2,
            heightCm: upperH - 0.4,
            xOffsetCm: 0.2,
            widthCm: width - 0.4,
            pivotSide: 'left',
            hasHingeCup: true,
            hingeCount: 2,
            hingeKind: 'clip_top_110',
          }
        );
      }
    }
  } else {
    const baseCarcassH = (mod.heightCm || 82) - plinthH;

    if (mod.baseType === 'DishwasherPanel') {
      carcassMode = 'appliance_panel_only';
      hasBackPanel = false;
      baseDoors.push({
        key: 'dw_panel',
        label: 'Panel Front Lavastovilje',
        bottomCm: plinthH + 0.2,
        heightCm: baseCarcassH - 0.4,
        xOffsetCm: 0.2,
        widthCm: width - 0.4,
        pivotSide: 'bottom',
        hasHingeCup: false,
        hingeCount: 0,
        hingeKind: 'none',
      });
    } else if (mod.baseType === 'DrawerPack') {
      carcassMode = 'hollow_base';
      baseDrawerCount = mod.drawerCount ?? 3;
    } else if (mod.baseType === 'CooktopUnit') {
      carcassMode = 'hollow_base';
      const variant = resolveCooktopVariant(mod);
      if (variant === 'oven_drawer') {
        const baseTopCm = mod.heightCm || 82;
        const ovenNicheHeightCm = KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm; // 59.5 cm
        const ovenNicheBottomCm = Math.round((baseTopCm - ovenNicheHeightCm) * 10) / 10;
        const ovenShelfBottomCm = Math.round((ovenNicheBottomCm - carThk) * 10) / 10;
        const drawerZoneBottomCm = Math.round((plinthH + carThk) * 10) / 10;
        // Internal drawer cavity = total height - plinth - oven opening (59.5cm) - bottom & shelf panels (2 * 1.8cm)
        const drawerCavityHeightCm = Math.max(
          6,
          Math.round((baseTopCm - plinthH - ovenNicheHeightCm - carThk * 2) * 10) / 10
        );
        const isGola = mod.handle === 'GolaProfile';
        const drawerFrontBottomCm = Math.round((plinthH + 0.2) * 10) / 10;
        const drawerFrontTopCm = isGola
          ? Math.round((ovenNicheBottomCm - 2.0) * 10) / 10
          : Math.round((ovenNicheBottomCm - 0.4) * 10) / 10;
        const drawerFrontHeightCm = Math.max(6, Math.round((drawerFrontTopCm - drawerFrontBottomCm) * 10) / 10);
        const drawerFrontCenterCm = Math.round((drawerFrontBottomCm + drawerFrontHeightCm / 2) * 10) / 10;

        baseDrawerCount = 1;
        cooktop = {
          variant: 'oven_drawer',
          ovenNicheBottomCm,
          ovenNicheHeightCm,
          ovenShelfBottomCm,
          ovenShelfDepthSetbackCm: 6,
          drawerZoneBottomCm,
          drawerCavityHeightCm,
          drawerFrontBottomCm,
          drawerFrontHeightCm,
          drawerFrontCenterCm,
          golaChannelCenterCm: isGola ? Math.round((ovenNicheBottomCm - 1.0) * 10) / 10 : undefined,
        };
      } else {
        baseDrawerCount = 2;
        cooktop = {
          variant: 'two_drawers',
          ovenNicheBottomCm: 0,
          ovenNicheHeightCm: 0,
          ovenShelfBottomCm: 0,
          ovenShelfDepthSetbackCm: 0,
          drawerZoneBottomCm: plinthH + carThk,
          drawerCavityHeightCm: baseCarcassH - carThk,
          drawerFrontBottomCm: plinthH + 0.2,
          drawerFrontHeightCm: Math.round(((baseCarcassH - 0.6) / 2) * 10) / 10,
          drawerFrontCenterCm: plinthH + baseCarcassH / 4,
        };
      }
    } else if (mod.baseType === 'OpenShelfBase') {
      carcassMode = 'hollow_base';
      baseShelves = {
        count: 2,
        fractions: [0.33, 0.66],
        thicknessCm: 1.8,
        materialKind: 'melamine',
      };
    } else if (mod.baseType === 'SinkUnit') {
      carcassMode = 'hollow_sink';
      hasBackPanel = false;
      const isDouble = width >= 80;
      if (isDouble) {
        const doorW = Math.round((width / 2 - 0.3) * 10) / 10;
        baseDoors.push(
          {
            key: 'sink_left',
            label: 'Derë Lavamani (Majtas)',
            bottomCm: plinthH + 0.2,
            heightCm: baseCarcassH - 0.4,
            xOffsetCm: 0.2,
            widthCm: doorW,
            pivotSide: 'left',
            hasHingeCup: true,
            hingeCount: 2,
            hingeKind: 'clip_top_110',
            isDouble: true,
          },
          {
            key: 'sink_right',
            label: 'Derë Lavamani (Djathtas)',
            bottomCm: plinthH + 0.2,
            heightCm: baseCarcassH - 0.4,
            xOffsetCm: width - doorW - 0.2,
            widthCm: doorW,
            pivotSide: 'right',
            hasHingeCup: true,
            hingeCount: 2,
            hingeKind: 'clip_top_110',
            isDouble: true,
          }
        );
      } else {
        baseDoors.push({
          key: 'sink_single',
          label: 'Derë Lavamani',
          bottomCm: plinthH + 0.2,
          heightCm: baseCarcassH - 0.4,
          xOffsetCm: 0.2,
          widthCm: width - 0.4,
          pivotSide: 'left',
          hasHingeCup: true,
          hingeCount: 2,
          hingeKind: 'clip_top_110',
        });
      }
    } else if (mod.baseType === 'CornerBase') {
      carcassMode = 'hollow_base';
      const variant = mod.cornerVariant ?? 'meeting';
      if (variant !== 'leMans') {
        baseShelves = {
          count: 1,
          fractions: [0.52],
          thicknessCm: 1.8,
          materialKind: 'melamine',
        };
      }
      baseDoors.push({
        key: 'corner_door',
        label: `Derë Qoshe (${variant})`,
        bottomCm: plinthH + 0.2,
        heightCm: baseCarcassH - 0.4,
        xOffsetCm: 0.2,
        widthCm: variant === 'blind' ? Math.max(35, width * 0.45 - 0.4) : width - 0.4,
        pivotSide: 'left',
        hasHingeCup: true,
        hingeCount: 2,
        hingeKind: variant === 'diagonal' ? 'corner_45' : 'clip_top_110',
      });
    } else if (mod.baseType === 'BaseBlindCorner') {
      carcassMode = 'hollow_base';
      baseShelves = {
        count: 1,
        fractions: [0.52],
        thicknessCm: 1.8,
        materialKind: 'melamine',
      };
      const blindSide = mod.blindSide ?? 'left';
      const blindWidthCm = mod.blindWidthCm ?? 60;
      const fillerWidthCm = mod.fillerWidthCm ?? 4;
      const doorW = Math.max(25, Math.round((width - blindWidthCm - fillerWidthCm - 0.4) * 10) / 10);
      const xOffsetCm = blindSide === 'left' ? blindWidthCm + fillerWidthCm + 0.2 : 0.2;
      baseDoors.push({
        key: 'blind_corner_door',
        label: 'Derë Qoshe e Verbër',
        bottomCm: plinthH + 0.2,
        heightCm: baseCarcassH - 0.4,
        xOffsetCm,
        widthCm: doorW,
        pivotSide: blindSide === 'left' ? 'left' : 'right',
        hasHingeCup: true,
        hingeCount: doorW >= 45 ? 3 : 2,
        hingeKind: 'blind_corner',
      });
    } else if (mod.baseType === 'BaseDiagonalCorner') {
      carcassMode = 'hollow_base';
      baseShelves = {
        count: 1,
        fractions: [0.52],
        thicknessCm: 1.8,
        materialKind: 'melamine',
      };
      const modDepth = mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
      const diagSpanCm = Math.SQRT2 * Math.max(10, width - modDepth);
      const doorW = Math.round((diagSpanCm - 3.6) * 10) / 10;
      baseDoors.push({
        key: 'diagonal_corner_door',
        label: 'Derë Diagonale 45°',
        bottomCm: plinthH + 0.2,
        heightCm: baseCarcassH - 0.4,
        xOffsetCm: 0.2,
        widthCm: doorW,
        pivotSide: 'left',
        hasHingeCup: true,
        hingeCount: width >= 95 ? 3 : 2,
        hingeKind: 'corner_45',
      });
    } else if (mod.baseType === 'BaseCornerBiFold') {
      carcassMode = 'hollow_base';
      baseShelves = {
        count: 1,
        fractions: [0.52],
        thicknessCm: 1.8,
        materialKind: 'melamine',
      };
      const modDepth = mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
      const leafW = Math.max(20, Math.round((width - modDepth - 2.0) * 10) / 10);
      baseDoors.push(
        {
          key: 'bifold_leaf_1',
          label: 'Derë Bi-Fold 1 (Karkasë 165°)',
          bottomCm: plinthH + 0.2,
          heightCm: baseCarcassH - 0.4,
          xOffsetCm: modDepth + 1.8,
          widthCm: leafW,
          pivotSide: 'right',
          hasHingeCup: true,
          hingeCount: 2,
          hingeKind: 'bifold_165',
          isDouble: true,
        },
        {
          key: 'bifold_leaf_2',
          label: 'Derë Bi-Fold 2 (Ndhëmëse 135°)',
          bottomCm: plinthH + 0.2,
          heightCm: baseCarcassH - 0.4,
          xOffsetCm: modDepth + 1.8,
          widthCm: leafW,
          pivotSide: 'left',
          hasHingeCup: true,
          hingeCount: 0,
          hingeKind: 'none',
          isDouble: true,
        }
      );
      extraBaseHinges.push({ kind: 'bifold_135', count: 2 });
    } else if (mod.baseType === 'BaseSpiceCabinet') {
      carcassMode = 'hollow_base';
      baseDoors.push({
        key: 'spice_pullout_front',
        label: 'Front Erëzuesi Tërheqës',
        bottomCm: plinthH + 0.2,
        heightCm: baseCarcassH - 0.4,
        xOffsetCm: 0.2,
        widthCm: width - 0.4,
        pivotSide: 'bottom',
        hasHingeCup: false,
        hingeCount: 0,
        hingeKind: 'none',
      });
    } else if (mod.baseType === 'DustbinCabinet') {
      carcassMode = 'hollow_base';
      baseDoors.push({
        key: 'dustbin_pullout_front',
        label: 'Front Koshi Tërheqës',
        bottomCm: plinthH + 0.2,
        heightCm: baseCarcassH - 0.4,
        xOffsetCm: 0.2,
        widthCm: width - 0.4,
        pivotSide: 'bottom',
        hasHingeCup: false,
        hingeCount: 0,
        hingeKind: 'none',
      });
    } else {
      // StandardDoors
      carcassMode = 'hollow_base';
      baseShelves = {
        count: 1,
        fractions: [0.52],
        thicknessCm: 1.8,
        materialKind: 'melamine',
      };
      const isDouble = width >= 80;
      if (isDouble) {
        const doorW = Math.round((width / 2 - 0.3) * 10) / 10;
        baseDoors.push(
          {
            key: 'base_left',
            label: 'Derë Baze (Majtas)',
            bottomCm: plinthH + 0.2,
            heightCm: baseCarcassH - 0.4,
            xOffsetCm: 0.2,
            widthCm: doorW,
            pivotSide: 'left',
            hasHingeCup: true,
            hingeCount: 2,
            hingeKind: 'clip_top_110',
            isDouble: true,
          },
          {
            key: 'base_right',
            label: 'Derë Baze (Djathtas)',
            bottomCm: plinthH + 0.2,
            heightCm: baseCarcassH - 0.4,
            xOffsetCm: width - doorW - 0.2,
            widthCm: doorW,
            pivotSide: 'right',
            hasHingeCup: true,
            hingeCount: 2,
            hingeKind: 'clip_top_110',
            isDouble: true,
          }
        );
      } else {
        baseDoors.push({
          key: 'base_single',
          label: 'Derë Baze',
          bottomCm: plinthH + 0.2,
          heightCm: baseCarcassH - 0.4,
          xOffsetCm: 0.2,
          widthCm: width - 0.4,
          pivotSide: 'left',
          hasHingeCup: true,
          hingeCount: 2,
          hingeKind: 'clip_top_110',
        });
      }
    }
  }

  const baseHingeCount = baseDoors.reduce((sum, d) => sum + d.hingeCount, 0);
  const firstHingedDoor = baseDoors.find((d) => d.hasHingeCup);
  const baseHingeKind: HingeKind = firstHingedDoor ? firstHingedDoor.hingeKind : 'none';

  // Wall cabinet spec
  let wall: WallCabinetStructureSpec | null = null;
  if (!isTall && mod.wallType && mod.wallType !== 'None') {
    const wallWidthCm = options?.wallWidthOverrideCm ?? width;
    const wallHeightCm = mod.wallHeightCm || 72;
    const wallDepthCm = mod.wallDepthCm || 35;
    const isGlass = mod.wallType === 'GlassCabinet';
    const isOpenWall = mod.wallType === 'OpenShelfWall';
    const isHood = mod.wallType === 'HoodIntegrated';
    const isLiftUp = mod.wallType === 'LiftUp';
    const isCorner = mod.wallType === 'WallCorner';
    const isPocket = mod.wallType === 'PocketDoors';

    const shelfCount = isHood
      ? 1
      : isOpenWall
        ? wallHeightCm >= 65
          ? 2
          : 1
        : wallHeightCm >= 55
          ? 2
          : 1;

    const hasVerticalPartition =
      wallWidthCm >= 80 && !isLiftUp && !isCorner && !isHood;
    const isDoubleDoor = wallWidthCm >= 80 && !isLiftUp && !isCorner;
    const hasHingeCup =
      mod.wallType === 'StandardDoor' ||
      mod.wallType === 'GlassCabinet' ||
      mod.wallType === 'WallCorner';
    const hingeCount =
      mod.wallType === 'StandardDoor' || mod.wallType === 'GlassCabinet'
        ? isDoubleDoor
          ? 4
          : 2
        : mod.wallType === 'WallCorner'
          ? 2
          : 0;
    const hingeKind: HingeKind = isGlass
      ? 'alu_profile'
      : mod.wallType === 'StandardDoor' || mod.wallType === 'WallCorner'
        ? 'clip_top_110'
        : isPocket
          ? 'none'
          : 'none';

    wall = {
      wallType: mod.wallType,
      widthCm: wallWidthCm,
      heightCm: wallHeightCm,
      depthCm: wallDepthCm,
      shelfCount,
      shelfThicknessCm: isGlass ? 0.6 : 1.8,
      shelfMaterialKind: isGlass ? 'glass' : 'melamine',
      hasVerticalPartition,
      isDoubleDoor,
      hasBackPanel: true,
      hasHingeCup,
      hingeCount,
      hingeKind,
    };
  }

  // TopBox spec (W5 above tall modules or wall cabinets)
  let topBox: TopBoxStructureSpec | null = null;
  if (topBoxEnabled && (isTall || wall !== null)) {
    const wallBotCm = (mod.heightCm || 82) + worktopThk + RULES_CONFIG.wallClearanceCm;
    const parentTopCm = isTall
      ? KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm
      : wallBotCm + (wall?.heightCm ?? 72);
    const tbWidth = isTall ? width : wall?.widthCm ?? width;
    const tbDepth = isTall
      ? mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.tallDepthCm
      : wall?.depthCm ?? (mod.wallDepthCm || 35);
    const tbHeight =
      Math.round((ceilingH - parentTopCm - RULES_CONFIG.ceiling.topBoxGapCm) * 10) / 10;

    if (tbHeight >= RULES_CONFIG.ceiling.minTopBoxHeightCm && tbWidth > 0) {
      const hasVerticalPartition = tbWidth >= 80;
      const doorCount: 1 | 2 = tbWidth >= 80 ? 2 : 1;
      topBox = {
        enabled: true,
        bottomCm: parentTopCm,
        heightCm: tbHeight,
        depthCm: tbDepth,
        widthCm: tbWidth,
        hasShelf: tbHeight >= 45,
        hasVerticalPartition,
        doorCount,
        hasHingeCup: true,
        hingeCount: doorCount === 2 ? 4 : 2,
        hingeKind: 'clip_top_110',
      };
    }
  }

  return {
    baseType: mod.baseType,
    isTall,
    isFillerOrEndPanel: false,
    carcassMode,
    cornerVariant: mod.baseType === 'CornerBase' ? (mod.cornerVariant ?? 'meeting') : undefined,
    cooktop,
    hasBackPanel,
    baseShelves,
    baseDrawerCount,
    baseDoors,
    baseHingeCount,
    baseHingeKind,
    ...(extraBaseHinges.length > 0 ? { extraBaseHinges } : {}),
    wall,
    topBox,
  };
}

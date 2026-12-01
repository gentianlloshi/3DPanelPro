/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ModularItem,
  IslandItem,
  KitchenLayoutShape,
  HandleType,
  DoorStyle,
  CabinetMaterial,
  CarcassMaterial,
  CornerVariant,
  PlinthVariant,
  WorktopMaterial,
  BacksplashMaterial,
  GolaConfig,
  DEFAULT_GOLA_CONFIG,
  KitchenConfigV2,
  FixtureSpec,
  KITCHEN_PRODUCTION_STANDARDS,
  LEGACY_TO_V2_TYPE,
  WALL_LEGACY_TO_V2,
  HANDLE_LEGACY_TO_V2,
  RULES_CONFIG,
  CATALOG_CONFIG,
  getModuleProductionSpec,
  isTallModuleType,
} from '../types/kitchen';
import { resolveCooktopVariant } from './kitchenInteriorSpec';

export interface KitchenBuildConfig {
  projectId?: string;
  modulesA: ModularItem[];
  modulesB: ModularItem[];
  modulesC: ModularItem[];
  islands?: IslandItem[];
  layoutShape: KitchenLayoutShape;
  cornerAB?: CornerVariant;
  cornerAC?: CornerVariant;
  globalHandle: HandleType;
  globalGolaConfig?: GolaConfig;
  globalDoorStyle: DoorStyle;
  globalMaterial?: CabinetMaterial;
  globalCarcassMaterial?: CarcassMaterial;
  plinthHeightCm: number;
  plinthVariant?: PlinthVariant;
  worktopThicknessCm: number;
  worktopMaterial?: WorktopMaterial;
  worktopCornerJoint?: 'straight' | 'miter45';
  backsplashMode?: 'to_wall' | 'to_ceiling';
  backsplashMaterial?: BacksplashMaterial;
  wallLengthCm: number;
  wallLengthBCm?: number;
  wallLengthCCm?: number;
  ceilingHeightCm?: number;
  tallDepthCm?: 56 | 58;
  topBoxEnabled?: boolean;
  corniceEnabled?: boolean;
  doorsOpen?: boolean;
  doorsHidden?: boolean;
}

export function extractFixturesFromConfig(config: KitchenBuildConfig): FixtureSpec[] {
  const fixtures: FixtureSpec[] = [];
  const activeRuns =
    config.layoutShape === 'Straight'
      ? config.modulesA
      : config.layoutShape === 'LShape'
        ? [...config.modulesA, ...config.modulesB]
        : [...config.modulesA, ...config.modulesB, ...config.modulesC];

  for (const mod of activeRuns) {
    if (mod.baseType === 'SinkUnit') {
      fixtures.push({
        id: `fix_sink_${mod.id}`,
        typeId: 'SINK',
        atModuleId: mod.id,
        label: 'Lavaman Incaso',
        widthCm: Math.min(76, mod.widthCm - 4),
        depthCm: 48,
      });
    } else if (mod.baseType === 'CooktopUnit') {
      fixtures.push({
        id: `fix_hob_${mod.id}`,
        typeId: 'HOB',
        atModuleId: mod.id,
        label: 'Pjatë Gatimi (Induksion/Gaz)',
        widthCm: mod.widthCm >= 80 ? 75 : 56,
        depthCm: 49,
      });
      if (resolveCooktopVariant(mod) === 'oven_drawer') {
        fixtures.push({
          id: `fix_oven_${mod.id}`,
          typeId: 'OVEN60',
          atModuleId: mod.id,
          label: 'Furrë Incaso Nën Vatër (60cm)',
          widthCm: 56,
          heightCm: KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm,
          depthCm: 55,
          variant: 'under_hob',
        });
      }
    } else if (mod.baseType === 'DishwasherPanel') {
      fixtures.push({
        id: `fix_dw_${mod.id}`,
        typeId: 'DISHWASHER',
        atModuleId: mod.id,
        label: 'Lavastovilje e Integruar',
        widthCm: mod.widthCm,
        heightCm: 82,
      });
    } else if (mod.baseType === 'TallOvenTower') {
      const slots = mod.tallSlots ?? ['oven60', 'microwave'];
      slots.forEach((slot, idx) => {
        if (slot === 'oven60') {
          fixtures.push({
            id: `fix_oven_${mod.id}_${idx}`,
            typeId: 'OVEN60',
            atModuleId: mod.id,
            label: 'Furrë Incaso 60cm',
            widthCm: 56,
            heightCm: 59.5,
            depthCm: 55,
          });
        } else {
          fixtures.push({
            id: `fix_compact_${mod.id}_${idx}`,
            typeId: 'COMPACT45',
            atModuleId: mod.id,
            label:
              slot === 'coffee'
                ? 'Makinë Kafeje Incaso'
                : slot === 'microwave'
                  ? 'Mikrovalë Incaso'
                  : 'Furrë Kompakte 45cm',
            widthCm: 56,
            heightCm: slot === 'microwave' ? 39 : 45.5,
            depthCm: 55,
            variant: slot,
          });
        }
      });
    } else if (mod.baseType === 'TallFridge') {
      fixtures.push({
        id: `fix_fridge_${mod.id}`,
        typeId: 'FRIDGE',
        atModuleId: mod.id,
        label: mod.isFreestandingFridge ? 'Frigorifer i Lirë në Nikë' : 'Frigorifer Incaso',
        widthCm: mod.widthCm,
        heightCm: mod.fridgeNicheCm ?? 178,
        depthCm: 55,
        variant: mod.isFreestandingFridge ? 'freestanding' : 'built_in',
      });
    }

    if (!isTallModuleType(mod.baseType) && mod.baseType !== 'WallFiller' && mod.baseType !== 'EndPanel') {
      if (mod.wallType === 'HoodIntegrated') {
        fixtures.push({
          id: `fix_hood_${mod.id}`,
          typeId: 'HOOD',
          atModuleId: mod.id,
          label: 'Aspirator i Integruar',
          widthCm: mod.widthCm,
          variant: 'integrated',
        });
      }
      if (mod.wallType !== 'None' && mod.hasLedStrip) {
        fixtures.push({
          id: `fix_led_${mod.id}`,
          typeId: 'LED',
          atModuleId: mod.id,
          label: 'Shirit LED nën Kabinet (3000K)',
          widthCm: mod.widthCm,
          linearMeters: Math.round((mod.widthCm / 100) * 100) / 100,
          variant: 'under_wall',
        });
      }
    }
    if (mod.hasLedStrip && (mod.baseType === 'TallDisplay' || mod.baseType === 'OpenShelfBase')) {
      const hasWallLed = !isTallModuleType(mod.baseType) && mod.wallType !== 'None';
      fixtures.push({
        id: hasWallLed ? `fix_led_niche_${mod.id}` : `fix_led_${mod.id}`,
        typeId: 'LED',
        atModuleId: mod.id,
        label: 'Shirit LED Dekorativ',
        widthCm: mod.widthCm,
        linearMeters: Math.round((mod.heightCm / 100) * 100) / 100,
        variant: mod.baseType === 'TallDisplay' ? 'tall_display' : 'niche',
      });
    }
  }

  for (const isl of config.islands ?? []) {
    if (isl.fixture === 'sink') {
      fixtures.push({
        id: `fix_isl_sink_${isl.id}`,
        typeId: 'SINK',
        atModuleId: isl.id,
        label: 'Lavaman në Ishull',
        widthCm: 76,
        depthCm: 48,
      });
    } else if (isl.fixture === 'hob') {
      fixtures.push({
        id: `fix_isl_hob_${isl.id}`,
        typeId: 'HOB',
        atModuleId: isl.id,
        label: 'Pjatë Gatimi në Ishull',
        widthCm: 75,
        depthCm: 49,
      });
    }
    if (isl.hoodType === 'island_cylinder') {
      fixtures.push({
        id: `fix_isl_hood_${isl.id}`,
        typeId: 'HOOD',
        atModuleId: isl.id,
        label: 'Aspirator Cilindrik Ishulli (Ø40cm)',
        widthCm: 40,
        variant: 'island_cylinder',
      });
    }
  }

  return fixtures;
}

export function buildKitchenConfigV2(config: KitchenBuildConfig): KitchenConfigV2 {
  const layoutType = config.layoutShape === 'LShape' ? 'L' : config.layoutShape === 'UShape' ? 'U' : 'Straight';
  const globalDoorsHidden = Boolean(config.doorsHidden);
  const globalDoorsOpen = !globalDoorsHidden && Boolean(config.doorsOpen);
  const serializeModule = (m: ModularItem): Record<string, unknown> => {
    const modDoorsHidden = m.doorsHidden ?? globalDoorsHidden;
    const modDoorsOpen = !modDoorsHidden && (m.doorsOpen ?? globalDoorsOpen);
    const drawerCount = m.drawerCount ?? 3;
    const drawerPullOutCm =
      drawerCount >= 4
        ? (modDoorsOpen ? [22, 18, 14, 10] : [0, 0, 0, 0])
        : drawerCount === 2
          ? (modDoorsOpen ? [22, 18] : [0, 0])
          : (modDoorsOpen ? [22, 18, 14] : [0, 0, 0]);
    return {
      id: m.id,
      typeId: LEGACY_TO_V2_TYPE[m.baseType] ?? m.baseType,
      width: m.widthCm,
      depth: m.depthCm,
      height: m.heightCm,
      openState: {
        isOpen: modDoorsOpen,
        isHidden: modDoorsHidden,
        hingeAngleDeg: modDoorsOpen ? 75.6 : 0,
        drawerPullOutCm,
        dishwasherTiltDeg: m.baseType === 'DishwasherPanel' && modDoorsOpen ? 50.4 : 0,
        wallLiftUpDeg: m.wallType === 'LiftUp' && modDoorsOpen ? 45 : 0,
        wallPocketSetbackRatio: m.wallType === 'PocketDoors' && modDoorsOpen ? 0.55 : 0,
      },
      wall: {
        typeId: WALL_LEGACY_TO_V2[m.wallType] ?? m.wallType,
        height: m.wallHeightCm,
        depth: m.wallDepthCm,
        hasLedStrip: m.hasLedStrip,
        glassFinish: m.glassFinish ?? 'clear',
        glassFrame: m.glassFrame ?? 'alu_black',
      },
      finish: {
        front: m.material ?? config.globalMaterial ?? 'MatteAnthracite',
        carcass: m.carcassMaterial ?? config.globalCarcassMaterial ?? 'White',
        ...(m.interiorCarcassMaterial ? { interiorCarcass: m.interiorCarcassMaterial } : {}),
        style: m.doorStyle ?? config.globalDoorStyle,
        doorThicknessMm: (m.doorStyle ?? config.globalDoorStyle) === 'Fluted' ? 22 : 18,
        handle: HANDLE_LEGACY_TO_V2[m.handle] ?? 'handleless_J',
        ...(m.handle === 'GolaProfile'
          ? { gola: m.golaConfig ?? config.globalGolaConfig ?? DEFAULT_GOLA_CONFIG }
          : {}),
      },
      params: {
        ...(m.curvedMethod ? { curvedMethod: m.curvedMethod } : {}),
        ...(m.curvedRadiusCm ? { curvedRadiusCm: m.curvedRadiusCm } : {}),
        ...(m.interiorMechanism && m.interiorMechanism !== 'none'
          ? { interiorMechanism: m.interiorMechanism }
          : {}),
        ...(m.hasHiddenBacksplashNiche ? { hasHiddenBacksplashNiche: true } : {}),
        drawerCount: m.drawerCount ?? 3,
        drawerSystem: m.drawerSystem ?? 'metal',
        innerDrawerCount: m.innerDrawerCount ?? 0,
        hasCutleryOrganizer: Boolean(m.hasCutleryOrganizer),
        slots: m.tallSlots ?? (m.baseType === 'TallOvenTower' ? ['oven60', 'microwave'] : undefined),
        niche: m.fridgeNicheCm ?? (m.baseType === 'TallFridge' ? 178 : undefined),
        isFreestandingFridge: Boolean(m.isFreestandingFridge),
        cornerVariant: m.cornerVariant ?? (m.baseType === 'CornerBase' ? config.cornerAB ?? 'meeting' : undefined),
        blindSide: m.baseType === 'BaseBlindCorner' ? (m.blindSide ?? 'left') : undefined,
        blindWidthCm: m.baseType === 'BaseBlindCorner' ? (m.blindWidthCm ?? 60) : undefined,
        fillerWidthCm: m.baseType === 'BaseBlindCorner' ? (m.fillerWidthCm ?? 4) : undefined,
        cooktopVariant: m.baseType === 'CooktopUnit' ? resolveCooktopVariant(m) : undefined,
        hasNicheFrame: Boolean(m.hasNicheFrame),
      },
    };
  };

  const runBLength = config.modulesB.reduce((s, m) => s + m.widthCm, 0);
  const runCLength = config.modulesC.reduce((s, m) => s + m.widthCm, 0);

  return {
    schema: '3dpanel.kitchen.v2',
    catalogVersion: CATALOG_CONFIG.catalogVersion,
    projectId: config.projectId ?? '00000000-0000-4000-8000-000000000001',
    units: 'cm',
    viewportState: {
      doorsOpen: globalDoorsOpen,
      doorsHidden: globalDoorsHidden,
    },
    room: {
      wallA: config.wallLengthCm,
      wallB: config.layoutShape !== 'Straight' ? (config.wallLengthBCm ?? Math.max(runBLength + 60, 240)) : 0,
      wallC: config.layoutShape === 'UShape' ? (config.wallLengthCCm ?? Math.max(runCLength + 60, 240)) : 0,
      ceilingHeight: config.ceilingHeightCm ?? RULES_CONFIG.ceiling.defaultHeightCm,
    },
    layout: {
      type: layoutType,
      cornerAB: config.layoutShape === 'Straight' ? 'none' : (config.cornerAB ?? 'meeting'),
      cornerAC: config.layoutShape === 'UShape' ? (config.cornerAC ?? 'meeting') : 'none',
    },
    globals: {
      baseDepth: RULES_CONFIG.baseDepthCm,
      wallDepth: RULES_CONFIG.wallDepthCm,
      tallDepth: config.tallDepthCm ?? RULES_CONFIG.defaultTallDepthCm,
      plinthHeight: config.plinthHeightCm,
      plinthVariant: config.plinthVariant ?? 'recessed',
      topBoxEnabled: Boolean(config.topBoxEnabled),
      corniceEnabled: Boolean(config.corniceEnabled),
      backsplashMode: config.backsplashMode ?? 'to_wall',
      backsplashMaterial: config.backsplashMaterial ?? 'stone',
      worktop: {
        thickness: config.worktopThicknessCm,
        depth: KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm,
        frontOverhang: RULES_CONFIG.worktop.frontOverhangCm,
        material: config.worktopMaterial ?? 'stone',
        cornerJoint: config.worktopCornerJoint ?? 'straight',
      },
      wallClearance: RULES_CONFIG.wallClearanceCm,
      front: {
        style: config.globalDoorStyle,
        material: config.globalMaterial ?? 'MatteAnthracite',
        handle: HANDLE_LEGACY_TO_V2[config.globalHandle] ?? 'handleless_J',
        ...(config.globalHandle === 'GolaProfile'
          ? { gola: config.globalGolaConfig ?? DEFAULT_GOLA_CONFIG }
          : {}),
      },
      carcassMaterial: config.globalCarcassMaterial ?? 'White',
    },
    runs: {
      A: config.modulesA.map(serializeModule),
      B: config.layoutShape !== 'Straight' ? config.modulesB.map(serializeModule) : undefined,
      C: config.layoutShape === 'UShape' ? config.modulesC.map(serializeModule) : undefined,
    },
    islands: config.islands ?? [],
    fixtures: extractFixturesFromConfig(config),
  };
}

export function buildKitchenPayload(config: KitchenBuildConfig) {
  const {
    modulesA,
    modulesB,
    modulesC,
    layoutShape,
    globalHandle,
    globalDoorStyle,
    plinthHeightCm,
    worktopThicknessCm,
    wallLengthCm,
  } = config;

  const normalizeRun = (run: ModularItem[]) =>
    run.map((module) => ({
      ...module,
      productionSpec: getModuleProductionSpec(module),
    }));

  const bridgeRuns =
    layoutShape === 'Straight'
      ? []
      : layoutShape === 'UShape'
        ? (['B', 'C'] as const)
        : (['B'] as const);

  const cornerWallBridges = bridgeRuns.map((run) => ({
    run,
    widthCm: KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm,
    depthCm: KITCHEN_PRODUCTION_STANDARDS.wallDepthCm,
    heightCm: 72,
    baseDepthCm: KITCHEN_PRODUCTION_STANDARDS.baseDepthCm,
    wallDepthCm: KITCHEN_PRODUCTION_STANDARDS.wallDepthCm,
    topDatumCm: 217.8,
    startModuleId: (run === 'B' ? modulesB : modulesC)[0]?.id ?? null,
  }));

  const v2 = buildKitchenConfigV2(config);

  return {
    ...v2,
    schemaVersion: '3dpanel.kitchen.v2',
    productionStandards: KITCHEN_PRODUCTION_STANDARDS,
    layoutType: layoutShape,
    runA: normalizeRun(modulesA),
    runB: layoutShape !== 'Straight' ? normalizeRun(modulesB) : undefined,
    runC: layoutShape === 'UShape' ? normalizeRun(modulesC) : undefined,
    cornerWallBridges,
    cornerPost: {
      sizeCm: KITCHEN_PRODUCTION_STANDARDS.cornerPostSizeCm,
      runs:
        layoutShape === 'LShape'
          ? ['A-B']
          : layoutShape === 'UShape'
            ? ['A-B', 'A-C']
            : [],
    },
    wallCabinetCornerClearanceCm:
      KITCHEN_PRODUCTION_STANDARDS.baseDepthCm + KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm,
    modules: normalizeRun(
      layoutShape === 'Straight'
        ? modulesA
        : layoutShape === 'LShape'
          ? [...modulesA, ...modulesB]
          : [...modulesA, ...modulesB, ...modulesC]
    ),
    globalHandle,
    style: globalDoorStyle,
    plinthVariant: config.plinthVariant ?? 'recessed',
    plinthHeightCm,
    worktopThicknessCm,
    wallLengthCm,
  };
}

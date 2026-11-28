/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BASE_MODULE_METAS,
  DEFAULT_GOLA_CONFIG,
  KITCHEN_PRODUCTION_STANDARDS,
  getDefaultWidthMode,
  getEffectiveWidthMode,
  isTallModuleType,
  type BaseModuleType,
  type CabinetMaterial,
  type CarcassMaterial,
  type DoorStyle,
  type GolaConfig,
  type HandleType,
  type ModularItem,
} from '../types/kitchen';
import {
  checkSinkCooktopErgonomics,
  calculateCooktopOvenDrawerDimensions,
} from './kitchenModuleHelpers';

export interface ModuleWidthBounds {
  minWidthCm: number;
  maxWidthCm: number;
  allowedWidths: number[];
  discreteOnly: boolean;
}

export interface StretchKitchenRunParams {
  modules: ModularItem[];
  targetWallLengthCm: number;
  armId?: 'A' | 'B' | 'C';
}

export interface StretchWidthChange {
  moduleId: string;
  label: string;
  oldWidthCm: number;
  newWidthCm: number;
  isNewFiller?: boolean;
}

export interface StretchKitchenRunResult {
  ok: boolean;
  armId: 'A' | 'B' | 'C';
  modules: ModularItem[];
  targetWallLengthCm: number;
  resultingLengthCm: number;
  residualGapCm: number;
  adjustedCount: number;
  fillerAddedOrUpdated: boolean;
  changes: StretchWidthChange[];
  suggestions: string[];
  error?: string;
}

export interface AutoFillKitchenParams {
  wallLengthCm: number;
  includeSink?: boolean;
  includeCooktop?: boolean;
  includeFridge?: boolean;
  globalHandle?: HandleType;
  globalGolaConfig?: GolaConfig;
  globalDoorStyle?: DoorStyle;
  globalMaterial?: CabinetMaterial;
  globalCarcassMaterial?: CarcassMaterial;
  tallDepthCm?: 56 | 58;
  plinthHeightCm?: number;
}

export interface AutoFillKitchenResult {
  ok: boolean;
  modules: ModularItem[];
  wallLengthCm: number;
  resultingLengthCm: number;
  ergonomicsDistanceCm: number | null;
  error?: string;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Kthen kufijtë min/max të gjerësisë për çdo tip moduli nga BASE_MODULE_METAS / kitchenValidation.
 */
export function getModuleWidthBounds(baseType: BaseModuleType): ModuleWidthBounds {
  const meta = BASE_MODULE_METAS[baseType];
  if (baseType === 'WallFiller') {
    return {
      minWidthCm: 0.5,
      maxWidthCm: 20,
      allowedWidths: meta.allowedWidths,
      discreteOnly: false,
    };
  }
  const minWidthCm = Math.min(...meta.allowedWidths);
  const maxWidthCm = Math.max(...meta.allowedWidths);
  const discreteOnly = meta.isAppliance || baseType === 'DustbinCabinet' || baseType === 'EndPanel';
  return {
    minWidthCm,
    maxWidthCm,
    allowedWidths: meta.allowedWidths,
    discreteOnly,
  };
}

function createModuleItem(params: {
  id: string;
  baseType: BaseModuleType;
  widthCm: number;
  globalHandle: HandleType;
  globalGolaConfig: GolaConfig;
  globalDoorStyle: DoorStyle;
  globalMaterial: CabinetMaterial;
  globalCarcassMaterial: CarcassMaterial;
  tallDepthCm: 56 | 58;
  plinthHeightCm: number;
  widthMode?: 'Fixed' | 'Auto';
}): ModularItem {
  const {
    id,
    baseType,
    widthCm,
    globalHandle,
    globalGolaConfig,
    globalDoorStyle,
    globalMaterial,
    globalCarcassMaterial,
    tallDepthCm,
    plinthHeightCm,
  } = params;
  const tall = isTallModuleType(baseType);
  const isFiller = baseType === 'WallFiller' || baseType === 'EndPanel';
  const heightCm = tall
    ? KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm
    : baseType === 'CooktopUnit'
      ? calculateCooktopOvenDrawerDimensions({
          totalModuleHeightCm: 82,
          plinthHeightCm,
          handle: globalHandle,
        }).totalModuleHeightCm
      : 82;

  return {
    id,
    baseType,
    widthCm: round1(widthCm),
    depthCm: tall ? tallDepthCm : KITCHEN_PRODUCTION_STANDARDS.baseDepthCm,
    heightCm,
    wallType: tall || isFiller ? 'None' : baseType === 'CooktopUnit' ? 'HoodIntegrated' : 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: KITCHEN_PRODUCTION_STANDARDS.wallDepthCm,
    handle: isFiller ? 'None' : globalHandle,
    ...(globalHandle === 'GolaProfile' && !isFiller ? { golaConfig: globalGolaConfig } : {}),
    hasLedStrip: !tall && !isFiller,
    material: globalMaterial,
    carcassMaterial: globalCarcassMaterial,
    doorStyle: globalDoorStyle,
    widthMode: params.widthMode ?? getDefaultWidthMode(baseType),
    ...(baseType === 'CooktopUnit' ? { cooktopVariant: 'oven_drawer' as const } : {}),
    ...(baseType === 'BaseBlindCorner' ? { blindSide: 'left' as const, blindWidthCm: 60, fillerWidthCm: 4 } : {}),
  };
}

function pickNearestAllowed(target: number, allowedWidths: number[]): number {
  let best = allowedWidths[0];
  let bestDiff = Math.abs(target - best);
  for (const w of allowedWidths) {
    const diff = Math.abs(target - w);
    if (diff < bestDiff) {
      best = w;
      bestDiff = diff;
    }
  }
  return best;
}

/**
 * Zgjeron ose ngushton rreshtin e kuzhinës duke mbajtur modulet `'Fixed'` të paprekura,
 * duke shpërndarë diferencën te modulet `'Auto'` brenda kufijve min/max, dhe duke shtuar
 * ose rregulluar një `WallFiller` për mbetjet e vogla (`0.5 – 15 cm`).
 */
export function stretchKitchenRun(params: StretchKitchenRunParams): StretchKitchenRunResult {
  const armId = params.armId ?? 'A';
  const targetWallLengthCm = round1(params.targetWallLengthCm);
  const modules = params.modules ?? [];

  if (!modules.length) {
    return {
      ok: false,
      armId,
      modules: [],
      targetWallLengthCm,
      resultingLengthCm: 0,
      residualGapCm: targetWallLengthCm,
      adjustedCount: 0,
      fillerAddedOrUpdated: false,
      changes: [],
      suggestions: [],
      error: `Krahu ${armId} nuk ka asnjë modul për t'u përshtatur.`,
    };
  }

  if (!Number.isFinite(targetWallLengthCm) || targetWallLengthCm < 50 || targetWallLengthCm > 2000) {
    return {
      ok: false,
      armId,
      modules: modules.map((m) => ({ ...m })),
      targetWallLengthCm,
      resultingLengthCm: round1(modules.reduce((s, m) => s + m.widthCm, 0)),
      residualGapCm: 0,
      adjustedCount: 0,
      fillerAddedOrUpdated: false,
      changes: [],
      suggestions: [],
      error: 'Gjatësia e synuar e murit duhet të jetë midis 50 dhe 2000 cm.',
    };
  }

  const fixedSumCm = round1(
    modules.reduce((sum, m) => sum + (getEffectiveWidthMode(m) === 'Fixed' ? m.widthCm : 0), 0)
  );

  const autoCabinetIndices: number[] = [];
  const autoFillerIndices: number[] = [];

  modules.forEach((m, idx) => {
    if (getEffectiveWidthMode(m) !== 'Auto') return;
    if (m.baseType === 'WallFiller') autoFillerIndices.push(idx);
    else autoCabinetIndices.push(idx);
  });

  const minAutoCabinetsCm = round1(
    autoCabinetIndices.reduce((sum, idx) => sum + getModuleWidthBounds(modules[idx].baseType).minWidthCm, 0)
  );
  const maxAutoCabinetsCm = round1(
    autoCabinetIndices.reduce((sum, idx) => sum + getModuleWidthBounds(modules[idx].baseType).maxWidthCm, 0)
  );

  const minPossibleTotalCm = round1(fixedSumCm + minAutoCabinetsCm);
  if (targetWallLengthCm < minPossibleTotalCm - 0.01) {
    return {
      ok: false,
      armId,
      modules: modules.map((m) => ({ ...m })),
      targetWallLengthCm,
      resultingLengthCm: round1(modules.reduce((s, m) => s + m.widthCm, 0)),
      residualGapCm: round1(targetWallLengthCm - minPossibleTotalCm),
      adjustedCount: 0,
      fillerAddedOrUpdated: false,
      changes: [],
      suggestions: [],
      error: `Muri i synuar (${targetWallLengthCm} cm) është më i vogël se minimumi fizik i moduleve (${minPossibleTotalCm} cm: ${fixedSumCm} cm fiks + ${minAutoCabinetsCm} cm min. auto).`,
    };
  }

  const nextModules: ModularItem[] = modules.map((m) => ({ ...m }));

  // Shpërndarja te kabinetet Auto (jo-filler) brenda kufijve [min, max]
  const targetAutoCabinetsCm =
    autoCabinetIndices.length > 0
      ? Math.min(maxAutoCabinetsCm, Math.max(minAutoCabinetsCm, round1(targetWallLengthCm - fixedSumCm)))
      : 0;

  if (autoCabinetIndices.length > 0) {
    const working = autoCabinetIndices.map((idx) => {
      const m = nextModules[idx];
      const bounds = getModuleWidthBounds(m.baseType);
      return {
        idx,
        bounds,
        width: Math.min(bounds.maxWidthCm, Math.max(bounds.minWidthCm, m.widthCm)),
      };
    });

    // Shpërndarje iterative proporcionale brenda kufijve min/max
    for (let iter = 0; iter < 12; iter++) {
      const curSum = working.reduce((s, item) => s + item.width, 0);
      const diff = targetAutoCabinetsCm - curSum;
      if (Math.abs(diff) < 0.001) break;

      const unlocked = working.filter((item) =>
        diff > 0 ? item.width < item.bounds.maxWidthCm - 1e-4 : item.width > item.bounds.minWidthCm + 1e-4
      );
      if (unlocked.length === 0) break;

      const weightSum = unlocked.reduce((s, item) => s + Math.max(1, item.width), 0);
      for (const item of unlocked) {
        const share = diff * (Math.max(1, item.width) / weightSum);
        item.width = Math.min(
          item.bounds.maxWidthCm,
          Math.max(item.bounds.minWidthCm, item.width + share)
        );
      }
    }

    // Rrumbullakosje e pastër në cm të plotë për kabinetet fleksibël duke ruajtur shumën e saktë
    const integerTarget = Math.floor(targetAutoCabinetsCm + 1e-6);
    for (const item of working) {
      if (item.bounds.discreteOnly) {
        item.width = pickNearestAllowed(item.width, item.bounds.allowedWidths);
      } else {
        item.width = Math.min(
          item.bounds.maxWidthCm,
          Math.max(item.bounds.minWidthCm, Math.round(item.width))
        );
      }
    }

    // Balanco gabimin ±1cm nga rrumbullakosja te kabinetet e lira
    if (working.every((item) => !item.bounds.discreteOnly)) {
      let guard = 0;
      while (guard++ < 40) {
        const curIntSum = working.reduce((s, item) => s + item.width, 0);
        const rem = integerTarget - curIntSum;
        if (Math.abs(rem) < 0.5) break;
        const step = rem > 0 ? 1 : -1;
        const candidates = working.filter((item) =>
          step > 0 ? item.width + 1 <= item.bounds.maxWidthCm : item.width - 1 >= item.bounds.minWidthCm
        );
        if (candidates.length === 0) break;
        candidates.sort((a, b) => (step > 0 ? a.width - b.width : b.width - a.width));
        candidates[0].width += step;
      }
    }

    for (const item of working) {
      nextModules[item.idx] = { ...nextModules[item.idx], widthCm: round1(item.width) };
    }
  }

  // Llogarit mbetjen pa llogaritur Auto WallFiller-at ekzistues
  const sumWithoutAutoFillers = round1(
    nextModules.reduce(
      (sum, m, idx) => sum + (autoFillerIndices.includes(idx) ? 0 : m.widthCm),
      0
    )
  );
  const gapAfterCabinets = round1(targetWallLengthCm - sumWithoutAutoFillers);

  let fillerAddedOrUpdated = false;
  const suggestions: string[] = [];

  // Heq fillimisht Auto WallFiller-at e vjetër (do ruajmë/përditësojmë një nëse duhet)
  const existingAutoFiller =
    autoFillerIndices.length > 0 ? nextModules[autoFillerIndices[autoFillerIndices.length - 1]] : null;
  const filteredModules = nextModules.filter((_, idx) => !autoFillerIndices.includes(idx));

  if (gapAfterCabinets >= 0.5 && gapAfterCabinets <= 15) {
    const template = nextModules[nextModules.length - 1];
    const fillerWidth = round1(gapAfterCabinets);
    const updatedFiller: ModularItem = existingAutoFiller
      ? { ...existingAutoFiller, widthCm: fillerWidth, widthMode: 'Auto' }
      : createModuleItem({
          id: `mod_filler_${Date.now().toString(36)}`,
          baseType: 'WallFiller',
          widthCm: fillerWidth,
          globalHandle: 'None',
          globalGolaConfig: template.golaConfig ?? DEFAULT_GOLA_CONFIG,
          globalDoorStyle: template.doorStyle ?? 'Flat',
          globalMaterial: template.material ?? 'MatteAnthracite',
          globalCarcassMaterial: template.carcassMaterial ?? 'White',
          tallDepthCm: 58,
          plinthHeightCm: KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm,
          widthMode: 'Auto',
        });
    filteredModules.push(updatedFiller);
    fillerAddedOrUpdated = true;
  } else if (gapAfterCabinets > 15 && gapAfterCabinets <= 20 && existingAutoFiller) {
    filteredModules.push({
      ...existingAutoFiller,
      widthCm: round1(gapAfterCabinets),
      widthMode: 'Auto',
    });
    fillerAddedOrUpdated = true;
  } else if (gapAfterCabinets > 15 && gapAfterCabinets <= 30) {
    suggestions.push(
      `Mbeten ${gapAfterCabinets} cm bosh — rekomandohet shtimi i një Erëzuesi Tërheqës (BaseSpiceCabinet, 15–30 cm).`
    );
  } else if (gapAfterCabinets > 30) {
    suggestions.push(
      `Mbeten ${gapAfterCabinets} cm bosh pasi modulet Auto arritën gjerësinë maksimale; shtoni një modul shtesë.`
    );
  }

  // Ndërto listën e ndryshimeve për preview
  const changes: StretchWidthChange[] = [];
  const origById = new Map<string, ModularItem>(modules.map((m) => [m.id, m]));
  for (const m of filteredModules) {
    const prev = origById.get(m.id);
    const label = BASE_MODULE_METAS[m.baseType].label;
    if (!prev) {
      changes.push({
        moduleId: m.id,
        label,
        oldWidthCm: 0,
        newWidthCm: m.widthCm,
        isNewFiller: true,
      });
    } else if (Math.abs(prev.widthCm - m.widthCm) >= 0.05) {
      changes.push({
        moduleId: m.id,
        label,
        oldWidthCm: prev.widthCm,
        newWidthCm: m.widthCm,
      });
    }
  }
  for (const old of modules) {
    if (!filteredModules.some((m) => m.id === old.id)) {
      changes.push({
        moduleId: old.id,
        label: BASE_MODULE_METAS[old.baseType].label,
        oldWidthCm: old.widthCm,
        newWidthCm: 0,
      });
    }
  }

  const resultingLengthCm = round1(filteredModules.reduce((s, m) => s + m.widthCm, 0));
  const residualGapCm = round1(targetWallLengthCm - resultingLengthCm);

  if (autoCabinetIndices.length === 0 && Math.abs(residualGapCm) > 0.05 && !fillerAddedOrUpdated) {
    suggestions.unshift(
      'Asnjë modul i rreshtit nuk është në regjimin "Auto" — kaloni të paktën një modul në "Auto" që gjerësia e tij të përshtatet automatikisht.'
    );
  }

  return {
    ok: true,
    armId,
    modules: filteredModules,
    targetWallLengthCm,
    resultingLengthCm,
    residualGapCm,
    adjustedCount: changes.length,
    fillerAddedOrUpdated,
    changes,
    suggestions,
  };
}

const STANDARD_CABINET_WIDTHS = [90, 80, 60, 45, 40, 30];
const SPICE_CABINET_WIDTHS = [30, 25, 20, 15];

function decomposeGapToStandardCabinets(gapCm: number): Array<{ baseType: BaseModuleType; widthCm: number }> {
  const result: Array<{ baseType: BaseModuleType; widthCm: number }> = [];
  let rem = round1(gapCm);
  let toggleDrawer = false;

  const nextCabinetType = (): BaseModuleType => {
    toggleDrawer = !toggleDrawer;
    return toggleDrawer ? 'StandardDoors' : 'DrawerPack';
  };

  while (rem >= 30) {
    if (STANDARD_CABINET_WIDTHS.includes(rem)) {
      result.push({ baseType: nextCabinetType(), widthCm: rem });
      rem = 0;
      break;
    }

    // Kontrollo kombinim të saktë prej 2 modulesh standarde për hapësira 60–180 cm
    let pairFound: [number, number] | null = null;
    if (rem <= 180) {
      for (const a of STANDARD_CABINET_WIDTHS) {
        const b = round1(rem - a);
        if (b >= 30 && STANDARD_CABINET_WIDTHS.includes(b)) {
          pairFound = [a, b];
          break;
        }
      }
    }
    if (pairFound) {
      result.push({ baseType: nextCabinetType(), widthCm: pairFound[0] });
      result.push({ baseType: nextCabinetType(), widthCm: pairFound[1] });
      rem = 0;
      break;
    }

    // Zgjidh gjerësinë më të madhe standarde që lë mbetje të përshtatshme
    let chosen = 30;
    for (const w of STANDARD_CABINET_WIDTHS) {
      if (w <= rem) {
        chosen = w;
        break;
      }
    }
    result.push({ baseType: nextCabinetType(), widthCm: chosen });
    rem = round1(rem - chosen);
  }

  if (rem >= 15) {
    const spiceW = SPICE_CABINET_WIDTHS.find((w) => w <= rem) ?? 15;
    result.push({ baseType: 'BaseSpiceCabinet', widthCm: spiceW });
    rem = round1(rem - spiceW);
  }

  if (rem >= 0.5) {
    result.push({ baseType: 'WallFiller', widthCm: rem });
    rem = 0;
  } else if (rem > 0) {
    // Mbetje mikro (< 0.5 cm): shtohet te moduli i fundit jopajisje ose konvertohet te WallFiller min 0.5
    const lastFlex = [...result].reverse().find((r) => r.baseType !== 'BaseSpiceCabinet');
    if (lastFlex) {
      lastFlex.widthCm = round1(lastFlex.widthCm + rem);
    } else {
      result.push({ baseType: 'WallFiller', widthCm: 0.5 });
    }
  }

  return result;
}

/**
 * Gjeneron nga e para një rresht të plotë kuzhine brenda `wallLengthCm`,
 * me pajisjet e zgjedhura (`TallFridge`, `SinkUnit`, `CooktopUnit`), distancë ergonomike `>= 60 cm`
 * mes lavamanit dhe vatrës, dhe plotësim me module standarde, `BaseSpiceCabinet` ose `WallFiller`.
 */
export function autoFillKitchenRun(params: AutoFillKitchenParams): AutoFillKitchenResult {
  const wallLengthCm = round1(params.wallLengthCm);
  const includeSink = params.includeSink ?? true;
  const includeCooktop = params.includeCooktop ?? true;
  const includeFridge = params.includeFridge ?? false;

  const globalHandle = params.globalHandle ?? 'ProfileIncaso';
  const globalGolaConfig = params.globalGolaConfig ?? DEFAULT_GOLA_CONFIG;
  const globalDoorStyle = params.globalDoorStyle ?? 'Flat';
  const globalMaterial = params.globalMaterial ?? 'MatteAnthracite';
  const globalCarcassMaterial = params.globalCarcassMaterial ?? 'White';
  const tallDepthCm = params.tallDepthCm ?? 58;
  const plinthHeightCm = params.plinthHeightCm ?? KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm;

  if (!Number.isFinite(wallLengthCm) || wallLengthCm < 50 || wallLengthCm > 2000) {
    return {
      ok: false,
      modules: [],
      wallLengthCm,
      resultingLengthCm: 0,
      ergonomicsDistanceCm: null,
      error: 'Gjatësia e murit duhet të jetë midis 50 dhe 2000 cm.',
    };
  }

  const fridgeW = includeFridge ? 60 : 0;
  const minSinkW = includeSink ? 60 : 0;
  const minCooktopW = includeCooktop ? 60 : 0;
  const minErgonomicSpacerW = includeSink && includeCooktop ? 60 : 0;
  const minRequiredCm = fridgeW + minSinkW + minErgonomicSpacerW + minCooktopW;

  if (wallLengthCm < minRequiredCm) {
    return {
      ok: false,
      modules: [],
      wallLengthCm,
      resultingLengthCm: 0,
      ergonomicsDistanceCm: null,
      error: `Muri (${wallLengthCm} cm) nuk mjafton për pajisjet e zgjedhura dhe distancën ergonomike ≥ 60 cm (minimumi ${minRequiredCm} cm).`,
    };
  }

  // Zgjidh 80 cm për lavaman kur ka hapësirë të mjaftueshme, përndryshe 60 cm
  const sinkW = includeSink
    ? wallLengthCm >= fridgeW + 80 + minErgonomicSpacerW + minCooktopW
      ? 80
      : 60
    : 0;

  const coreFixedCm = fridgeW + sinkW + minErgonomicSpacerW + minCooktopW;
  const remainingGapCm = round1(wallLengthCm - coreFixedCm);

  const suffixSpecs = remainingGapCm > 0 ? decomposeGapToStandardCabinets(remainingGapCm) : [];

  const modules: ModularItem[] = [];
  const seed = Date.now().toString(36);
  let seq = 1;
  const pushMod = (baseType: BaseModuleType, widthCm: number) => {
    modules.push(
      createModuleItem({
        id: `auto_${seed}_${seq++}_${baseType.toLowerCase()}`,
        baseType,
        widthCm,
        globalHandle,
        globalGolaConfig,
        globalDoorStyle,
        globalMaterial,
        globalCarcassMaterial,
        tallDepthCm,
        plinthHeightCm,
      })
    );
  };

  if (includeFridge) {
    pushMod('TallFridge', 60);
  }
  if (includeSink) {
    pushMod('SinkUnit', sinkW);
  }
  if (includeSink && includeCooktop) {
    // Hapësira minimale e punës 60 cm midis lavamanit dhe vatrës
    pushMod('DrawerPack', 60);
  }
  if (includeCooktop) {
    pushMod('CooktopUnit', 60);
  }

  for (const spec of suffixSpecs) {
    pushMod(spec.baseType, spec.widthCm);
  }

  // Garanto të paktën 1 modul nëse asnjë pajisje nuk u zgjodh
  if (modules.length === 0) {
    const fallbackSpecs = decomposeGapToStandardCabinets(wallLengthCm);
    for (const spec of fallbackSpecs) {
      pushMod(spec.baseType, spec.widthCm);
    }
  }

  const resultingLengthCm = round1(modules.reduce((s, m) => s + m.widthCm, 0));
  const ergo = checkSinkCooktopErgonomics({ modulesA: modules });

  return {
    ok: true,
    modules,
    wallLengthCm,
    resultingLengthCm,
    ergonomicsDistanceCm: ergo.minDistanceCm,
  };
}

export const generateAutoFilledRun = autoFillKitchenRun;

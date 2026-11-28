/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BASE_MODULE_METAS,
  CABINET_MATERIALS,
  WALL_MODULE_METAS,
  HANDLE_METAS,
  GOLA_VARIANT_METAS,
  GOLA_FINISH_METAS,
  CATALOG_CONFIG,
  RULES_CONFIG,
  isTallModuleType,
  supportsInnerDrawers,
  type GolaConfig,
  type ModularItem,
  type KitchenConfigV2,
} from '../types/kitchen';
import { buildKitchenConfigV2, type KitchenBuildConfig } from './kitchenBuildRequest';

export type ValidationSeverity = 'error' | 'warning';

export type ValidationRuleCode =
  | 'V-01'
  | 'V-02'
  | 'V-03'
  | 'V-04'
  | 'V-05'
  | 'V-06'
  | 'V-07'
  | 'V-08'
  | 'V-09'
  | 'V-10'
  | 'V-11'
  | 'V-12'
  | 'V-13'
  | 'V-14';

export type BridgeErrorCode =
  | 'UNKNOWN_ACTION'
  | 'UNKNOWN_TYPE'
  | 'SCHEMA_MISMATCH'
  | 'OUT_OF_RANGE'
  | 'WIDTH_NOT_ALLOWED'
  | 'EXCEEDS_WALL'
  | 'EXCEEDS_CEILING'
  | 'FIXTURE_SLOT_INVALID'
  | 'PROJECT_NOT_OWNED'
  | 'ORIGIN_REJECTED'
  | 'PAYLOAD_TOO_LARGE'
  | 'MAXSCRIPT_ERROR'
  | 'CANCELLED'
  | 'TIMEOUT';

export interface ValidationIssue {
  rule: ValidationRuleCode;
  code: BridgeErrorCode;
  severity: ValidationSeverity;
  path: string;
  message: string;
}

export interface ValidationReport {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

const VALID_DOOR_STYLES = new Set(Object.keys(CATALOG_CONFIG.frontStyles));
const VALID_CORNER_VARIANTS = new Set(CATALOG_CONFIG.cornerVariants);
const VALID_PLINTH_VARIANTS = new Set(CATALOG_CONFIG.plinthVariants);

const isFiniteInRange = (n: unknown, min: number, max: number): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;

const isValidGolaConfig = (g: unknown): g is GolaConfig => {
  if (!g || typeof g !== 'object') return false;
  const cfg = g as GolaConfig;
  return (
    Object.hasOwn(GOLA_VARIANT_METAS, cfg.variant) &&
    Object.hasOwn(GOLA_FINISH_METAS, cfg.finish) &&
    (cfg.runMode === 'through' || cfg.runMode === 'stop_inside')
  );
};

/**
 * Pure, side-effect-free validator covering V-01..V-14 (§5.4) and Appendix B error codes.
 * Rejects unknown types/enums without silent defaults (Principle A3 / D-09).
 */
export function validateKitchenReport(
  config: KitchenBuildConfig,
  options?: { expectedProjectId?: string; payloadBytes?: number }
): ValidationReport {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const push = (
    rule: ValidationRuleCode,
    code: BridgeErrorCode,
    severity: ValidationSeverity,
    path: string,
    message: string
  ) => {
    const issue: ValidationIssue = { rule, code, severity, path, message };
    if (severity === 'error') errors.push(issue);
    else warnings.push(issue);
  };

  if (!config || !['Straight', 'LShape', 'UShape'].includes(config.layoutShape)) {
    push('V-02', 'UNKNOWN_TYPE', 'error', 'layout.type', 'Forma e kuzhinës është e pavlefshme.');
    return { valid: false, errors, warnings };
  }

  // V-12: Project ownership
  if (
    options?.expectedProjectId &&
    config.projectId &&
    config.projectId !== options.expectedProjectId
  ) {
    push('V-12', 'PROJECT_NOT_OWNED', 'error', 'projectId', 'Ky projectId nuk i përket sesionit aktiv.');
  }

  // V-06: Payload size check
  if (
    options?.payloadBytes !== undefined &&
    options.payloadBytes > RULES_CONFIG.limits.maxPayloadBytes
  ) {
    push('V-06', 'PAYLOAD_TOO_LARGE', 'error', 'payload', 'Madhësia e payload-it kalon kufirin 1 MB.');
  }

  // V-03: Global parameter ranges
  if (!isFiniteInRange(config.plinthHeightCm, RULES_CONFIG.plinth.minHeightCm, RULES_CONFIG.plinth.maxHeightCm)) {
    push('V-03', 'OUT_OF_RANGE', 'error', 'globals.plinthHeight', 'Plinthi duhet të jetë 0–30 cm.');
  }
  if (!isFiniteInRange(config.worktopThicknessCm, 0.5, 15)) {
    push('V-03', 'OUT_OF_RANGE', 'error', 'globals.worktop.thickness', 'Trashësia e banakut duhet të jetë 0.5–15 cm.');
  }
  if (!isFiniteInRange(config.wallLengthCm, 50, 2000)) {
    push('V-03', 'OUT_OF_RANGE', 'error', 'room.wallA', 'Gjatësia e murit duhet të jetë 50–2000 cm.');
  }

  const ceilingHeightCm = config.ceilingHeightCm ?? RULES_CONFIG.ceiling.defaultHeightCm;
  if (!isFiniteInRange(ceilingHeightCm, RULES_CONFIG.ceiling.minHeightCm, RULES_CONFIG.ceiling.maxHeightCm)) {
    push('V-03', 'OUT_OF_RANGE', 'error', 'room.ceilingHeight', 'Lartësia e tavanit duhet të jetë 220–360 cm.');
  }

  // V-02: Strict closed enums (no silent defaults)
  if (!Object.hasOwn(HANDLE_METAS, config.globalHandle)) {
    push('V-02', 'UNKNOWN_TYPE', 'error', 'globals.front.handle', 'Doreza globale është e panjohur.');
  }
  if (config.globalGolaConfig !== undefined && !isValidGolaConfig(config.globalGolaConfig)) {
    push('V-02', 'UNKNOWN_TYPE', 'error', 'globals.front.gola', 'Konfigurimi global i profilit Gola është i pavlefshëm.');
  }
  if (!VALID_DOOR_STYLES.has(config.globalDoorStyle)) {
    push('V-02', 'UNKNOWN_TYPE', 'error', 'globals.front.style', 'Stili i frontit është i panjohur.');
  }
  if (config.plinthVariant !== undefined && !VALID_PLINTH_VARIANTS.has(config.plinthVariant)) {
    push('V-02', 'UNKNOWN_TYPE', 'error', 'globals.plinthVariant', 'Varianti i plinthit është i panjohur.');
  }
  if (config.layoutShape !== 'Straight') {
    const cAB = config.cornerAB ?? 'meeting';
    if (!VALID_CORNER_VARIANTS.has(cAB)) {
      push('V-02', 'UNKNOWN_TYPE', 'error', 'layout.cornerAB', 'Varianti i qoshes AB është i panjohur.');
    }
  }
  if (config.layoutShape === 'UShape') {
    const cAC = config.cornerAC ?? 'meeting';
    if (!VALID_CORNER_VARIANTS.has(cAC)) {
      push('V-02', 'UNKNOWN_TYPE', 'error', 'layout.cornerAC', 'Varianti i qoshes AC është i panjohur.');
    }
  }

  const ids = new Set<string>();
  const runs = [
    config.modulesA,
    ...(config.layoutShape !== 'Straight' ? [config.modulesB] : []),
    ...(config.layoutShape === 'UShape' ? [config.modulesC] : []),
  ];

  // V-06: Max 60 modules total across runs
  const totalModuleCount = runs.reduce((acc, r) => acc + (Array.isArray(r) ? r.length : 0), 0);
  if (totalModuleCount > RULES_CONFIG.limits.maxModules) {
    push('V-06', 'OUT_OF_RANGE', 'error', 'runs', `Maksimumi i lejuar është ${RULES_CONFIG.limits.maxModules} module.`);
  }

  runs.forEach((run, index) => {
    const label = String.fromCharCode(65 + index);
    if (!Array.isArray(run) || run.length < 1 || run.length > 20) {
      push('V-03', 'OUT_OF_RANGE', 'error', `runs.${label}`, `Krahu ${label} kërkon 1–20 module.`);
      return;
    }

    run.forEach((m, i) => {
      const at = `${label}${i + 1}`;
      const pathPrefix = `runs.${label}[${i}]`;

      if (
        !m ||
        !Object.hasOwn(BASE_MODULE_METAS, m.baseType) ||
        !Object.hasOwn(WALL_MODULE_METAS, m.wallType) ||
        !Object.hasOwn(HANDLE_METAS, m.handle)
      ) {
        push('V-02', 'UNKNOWN_TYPE', 'error', pathPrefix, `${at}: lloj moduli, muri ose doreze i panjohur.`);
        return;
      }

      if (m.doorStyle !== undefined && !VALID_DOOR_STYLES.has(m.doorStyle)) {
        push('V-02', 'UNKNOWN_TYPE', 'error', `${pathPrefix}.doorStyle`, `${at}: stil fronti i panjohur.`);
      }
      if (
        m.cooktopVariant !== undefined &&
        m.cooktopVariant !== 'oven_drawer' &&
        m.cooktopVariant !== 'two_drawers'
      ) {
        push('V-02', 'UNKNOWN_TYPE', 'error', `${pathPrefix}.cooktopVariant`, `${at}: variant vatre i panjohur.`);
      }
      if (m.widthMode !== undefined && m.widthMode !== 'Fixed' && m.widthMode !== 'Auto') {
        push('V-02', 'UNKNOWN_TYPE', 'error', `${pathPrefix}.widthMode`, `${at}: regjim gjerësie i panjohur.`);
      }

      if (typeof m.id !== 'string' || !m.id || m.id.length > 128 || /[\r\n\0]/.test(m.id) || ids.has(m.id)) {
        push('V-03', 'OUT_OF_RANGE', 'error', `${pathPrefix}.id`, `${at}: ID moduli bosh ose e përsëritur.`);
      }
      ids.add(m.id);

      const tall = isTallModuleType(m.baseType);
      const filler = m.baseType === 'WallFiller' || m.baseType === 'EndPanel';
      const minW = m.baseType === 'WallFiller' ? 0.5 : m.baseType === 'EndPanel' ? 1.5 : 15;

      if (
        !isFiniteInRange(m.widthCm, minW, 120) ||
        !isFiniteInRange(m.depthCm, 20, 100) ||
        !isFiniteInRange(m.heightCm, 50, tall ? 250 : 120)
      ) {
        push('V-03', 'OUT_OF_RANGE', 'error', pathPrefix, `${at}: përmasa jashtë kufijve.`);
      }

      if (!isFiniteInRange(m.wallHeightCm, 30, 120) || !isFiniteInRange(m.wallDepthCm, 15, 60) || m.wallDepthCm > m.depthCm) {
        push('V-03', 'OUT_OF_RANGE', 'error', `${pathPrefix}.wall`, `${at}: përmasa muri të pavlefshme.`);
      }

      if (m.heightCm - config.plinthHeightCm < 30) {
        push('V-03', 'OUT_OF_RANGE', 'error', `${pathPrefix}.height`, `${at}: karkasa pas plinthit është nën 30 cm.`);
      }

      if (typeof m.hasLedStrip !== 'boolean' || (m.material !== undefined && !Object.hasOwn(CABINET_MATERIALS, m.material))) {
        push('V-02', 'UNKNOWN_TYPE', 'error', `${pathPrefix}.material`, `${at}: material ose LED i pavlefshëm.`);
      }

      // V-04: Width in allowedWidths for appliances & catalog modules
      const meta = BASE_MODULE_METAS[m.baseType];
      if (meta.isAppliance && !meta.allowedWidths.includes(m.widthCm)) {
        push('V-04', 'WIDTH_NOT_ALLOWED', 'error', `${pathPrefix}.width`, `${at}: gjerësi pajisjeje jashtë katalogut (${meta.allowedWidths.join('/')} cm).`);
      }

      // V-11: Cutout minimum module widths
      if (m.baseType === 'SinkUnit' && m.widthCm < CATALOG_CONFIG.fixtures.SINK.minModuleWidthCm) {
        push('V-11', 'WIDTH_NOT_ALLOWED', 'error', `${pathPrefix}.width`, `${at}: prerja e lavamanit kërkon modul të paktën 60 cm.`);
      }
      if (m.baseType === 'SinkUnit' && m.depthCm < 45) {
        push('V-03', 'OUT_OF_RANGE', 'error', `${pathPrefix}.depth`, `${at}: lavamani kërkon thellësi së paku 45 cm.`);
      }
      if (m.baseType === 'CooktopUnit' && m.widthCm < CATALOG_CONFIG.fixtures.HOB.minModuleWidthCm) {
        push('V-11', 'WIDTH_NOT_ALLOWED', 'error', `${pathPrefix}.width`, `${at}: prerja e pjatës së gatimit kërkon modul të paktën 60 cm.`);
      }

      // V-08: Fixture slot validity for tall oven / fridge
      if (m.baseType === 'TallOvenTower') {
        const slots = m.tallSlots ?? ['oven60', 'microwave'];
        if (!slots.length || slots.length > 3) {
          push('V-08', 'FIXTURE_SLOT_INVALID', 'error', `${pathPrefix}.slots`, `${at}: kolona e furrës kërkon 1–3 slote pajisjesh.`);
        }
        if (m.heightCm <= config.plinthHeightCm + 180.5) {
          push('V-08', 'FIXTURE_SLOT_INVALID', 'error', `${pathPrefix}.height`, `${at}: kolona e furrës nuk mban ndarjet standarde.`);
        }
      }

      if (m.baseType === 'TallFridge') {
        const niche = m.fridgeNicheCm ?? 178;
        if (![88, 122, 178].includes(niche)) {
          push('V-08', 'FIXTURE_SLOT_INVALID', 'error', `${pathPrefix}.niche`, `${at}: nika e frigoriferit duhet të jetë 88, 122 ose 178 cm.`);
        }
        if (m.isFreestandingFridge && m.widthCm < 60) {
          push('V-08', 'FIXTURE_SLOT_INVALID', 'error', `${pathPrefix}.width`, `${at}: frigoriferi i lirë në nikë kërkon gjerësi së paku 60 cm.`);
        }
        if (m.heightCm - config.plinthHeightCm < 188) {
          push('V-08', 'FIXTURE_SLOT_INVALID', 'error', `${pathPrefix}.height`, `${at}: kolona e frigoriferit është shumë e ulët.`);
        }
      }

      if (m.golaConfig !== undefined && !isValidGolaConfig(m.golaConfig)) {
        push('V-02', 'UNKNOWN_TYPE', 'error', `${pathPrefix}.golaConfig`, `${at}: konfigurimi i profilit Gola është i pavlefshëm.`);
      }

      if (
        (m.baseType === 'CornerBase' && m.cornerVariant === 'diagonal' && m.handle === 'GolaProfile') ||
        (m.baseType === 'BaseDiagonalCorner' && m.handle === 'GolaProfile')
      ) {
        push(
          'V-08',
          'FIXTURE_SLOT_INVALID',
          'warning',
          `${pathPrefix}.handle`,
          `${at}: qoshe diagonale 45° nuk pranon profil Gola të vazhdueshëm.`
        );
      }

      if (m.baseType === 'BaseBlindCorner') {
        if (!isFiniteInRange(m.widthCm, 90, 120)) {
          push(
            'V-04',
            'WIDTH_NOT_ALLOWED',
            'error',
            `${pathPrefix}.width`,
            `${at}: Qoshe e Verbër (Blind) duhet të ketë gjerësi 90–120 cm.`
          );
        }
        if (m.blindSide !== undefined && m.blindSide !== 'left' && m.blindSide !== 'right') {
          push(
            'V-02',
            'UNKNOWN_TYPE',
            'error',
            `${pathPrefix}.blindSide`,
            `${at}: drejtimi i zonës së verbër duhet të jetë 'left' ose 'right'.`
          );
        }
        const blindW = m.blindWidthCm ?? 60;
        const fillerW = m.fillerWidthCm ?? 4;
        const minBlindW = RULES_CONFIG.baseDepthCm + RULES_CONFIG.doorThicknessCm + 2.0; // 59.8 cm
        if (!isFiniteInRange(blindW, minBlindW, 100)) {
          push(
            'V-03',
            'OUT_OF_RANGE',
            'error',
            `${pathPrefix}.blindWidthCm`,
            `${at}: zona e verbër (${blindW} cm) duhet të jetë midis ${minBlindW.toFixed(1)} dhe 100 cm (thellësia + dera + tolerancë).`
          );
        }
        if (!isFiniteInRange(fillerW, 0, 20)) {
          push(
            'V-03',
            'OUT_OF_RANGE',
            'error',
            `${pathPrefix}.fillerWidthCm`,
            `${at}: fasha distancuese e qoshes (${fillerW} cm) duhet të jetë 0–20 cm.`
          );
        }
        if (Number.isFinite(blindW) && Number.isFinite(fillerW) && m.widthCm - blindW - fillerW < 25) {
          push(
            'V-03',
            'OUT_OF_RANGE',
            'error',
            `${pathPrefix}.width`,
            `${at}: kanati i dukshëm mbetet nën 25 cm; rrisni gjerësinë ose zvogëloni zonën e verbër.`
          );
        }
      }

      const cornerClearance = validateCornerClearance(m, config.globalHandle);
      if (cornerClearance) {
        push(
          'V-08',
          'FIXTURE_SLOT_INVALID',
          'warning',
          `${pathPrefix}.fillerWidthCm`,
          `${at}: ${cornerClearance.message}`
        );
      }

      if (m.baseType === 'BaseDiagonalCorner' && !isFiniteInRange(m.widthCm, 85, 100)) {
        push(
          'V-04',
          'WIDTH_NOT_ALLOWED',
          'error',
          `${pathPrefix}.width`,
          `${at}: Qoshe Diagonale 45° duhet të ketë footprint 85–100 cm.`
        );
      }

      if (m.baseType === 'BaseCornerBiFold' && !isFiniteInRange(m.widthCm, 85, 95)) {
        push(
          'V-04',
          'WIDTH_NOT_ALLOWED',
          'error',
          `${pathPrefix}.width`,
          `${at}: Qoshe L 90° Bi-Fold duhet të ketë footprint 85–95 cm.`
        );
      }

      if (m.baseType === 'BaseSpiceCabinet' && !isFiniteInRange(m.widthCm, 15, 30)) {
        push(
          'V-04',
          'WIDTH_NOT_ALLOWED',
          'error',
          `${pathPrefix}.width`,
          `${at}: Erëzuesi Tërheqës duhet të ketë gjerësi 15–30 cm.`
        );
      }

      if (m.baseType === 'DustbinCabinet' && ![40, 45, 50, 60].includes(m.widthCm)) {
        push(
          'V-04',
          'WIDTH_NOT_ALLOWED',
          'error',
          `${pathPrefix}.width`,
          `${at}: Bazë me Kosh Mbeturinash pranon vetëm gjerësi 40, 45, 50 ose 60 cm.`
        );
      }

      if (m.innerDrawerCount !== undefined && m.innerDrawerCount !== 0) {
        if (!Number.isInteger(m.innerDrawerCount) || m.innerDrawerCount < 0 || m.innerDrawerCount > 3) {
          push('V-03', 'OUT_OF_RANGE', 'error', `${pathPrefix}.innerDrawerCount`, `${at}: numri i sirtarëve të brendshëm duhet të jetë 0–3.`);
        } else if (!supportsInnerDrawers(m.baseType, m.cornerVariant)) {
          push(
            'V-08',
            'FIXTURE_SLOT_INVALID',
            'error',
            `${pathPrefix}.innerDrawerCount`,
            `${at}: moduli ${meta.label}${m.cornerVariant ? ` (${m.cornerVariant})` : ''} nuk mbështet sirtarë të brendshëm.`
          );
        } else {
          if (m.baseType === 'DrawerPack' && m.innerDrawerCount > 1) {
            push(
              'V-03',
              'OUT_OF_RANGE',
              'error',
              `${pathPrefix}.innerDrawerCount`,
              `${at}: Sirtarë Tandembox pranojnë maksimumi 1 sirtar të brendshëm.`
            );
          }
          if (m.widthCm < 30) {
            push(
              'V-03',
              'OUT_OF_RANGE',
              'error',
              `${pathPrefix}.width`,
              `${at}: sirtarët e brendshëm kërkojnë gjerësi moduli së paku 30 cm.`
            );
          }
        }
      }

      // V-09: Cooktop ventilation warning
      if (m.baseType === 'CooktopUnit' && m.depthCm < 54) {
        push('V-09', 'OUT_OF_RANGE', 'warning', `${pathPrefix}.depth`, `${at}: pjata e gatimit ka hapësirë ventilimi të ngushtë pas.`);
      }

      // V-07: Ceiling height check (including TOPBOX)
      const topOfWall = m.heightCm + config.worktopThicknessCm + RULES_CONFIG.wallClearanceCm + m.wallHeightCm;
      if (tall && m.heightCm > ceilingHeightCm) {
        push('V-07', 'EXCEEDS_CEILING', 'error', `${pathPrefix}.height`, `${at}: kolona (${m.heightCm} cm) kalon tavanin (${ceilingHeightCm} cm).`);
      } else if (!tall && !filler && m.wallType !== 'None' && topOfWall > ceilingHeightCm) {
        push('V-07', 'EXCEEDS_CEILING', 'error', `${pathPrefix}.wallHeight`, `${at}: kabineti i murit (${topOfWall.toFixed(1)} cm) kalon tavanin (${ceilingHeightCm} cm).`);
      } else if (!tall && !filler && m.wallType !== 'None' && topOfWall > 350) {
        push('V-07', 'EXCEEDS_CEILING', 'error', `${pathPrefix}.wallHeight`, `${at}: kabineti i murit kalon lartësinë 350 cm.`);
      }

      if (config.topBoxEnabled && !tall && !filler && m.wallType !== 'None') {
        const topBoxH = ceilingHeightCm - topOfWall - RULES_CONFIG.ceiling.topBoxGapCm;
        if (topBoxH < RULES_CONFIG.ceiling.minTopBoxHeightCm) {
          push('V-07', 'EXCEEDS_CEILING', 'warning', 'globals.topBoxEnabled', `${at}: hapësira për TOPBOX është ${topBoxH.toFixed(1)} cm (< 20 cm minimum).`);
        }
      }
    });
  });

  // V-05: Run A vs Wall A check
  if (Array.isArray(config.modulesA) && config.modulesA.length > 0) {
    const runASum = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
    if (runASum > config.wallLengthCm) {
      push('V-05', 'EXCEEDS_WALL', 'warning', 'runs.A', `Shuma e moduleve në Krahun A (${runASum} cm) tejkalon murin (${config.wallLengthCm} cm).`);
    } else if (config.wallLengthCm - runASum >= 2) {
      push('V-05', 'EXCEEDS_WALL', 'warning', 'runs.A', `Mbeten ${config.wallLengthCm - runASum} cm bosh në mur; mund të shtoni fashë muri (Filler).`);
    }
  }

  // U-shape clearance check
  if (config.layoutShape === 'UShape' && runs.every((run) => Array.isArray(run) && run.length)) {
    const sum = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
    if (sum <= Math.max(...config.modulesB.map((m) => m.depthCm)) + Math.max(...config.modulesC.map((m) => m.depthCm))) {
      push('V-03', 'OUT_OF_RANGE', 'error', 'runs.A', 'Krahu A nuk lë hapësirë midis krahëve të U-së.');
    }
  }

  // Islands validation (V-06, V-10, V-11)
  const islands = config.islands ?? [];
  if (islands.length > RULES_CONFIG.limits.maxIslands) {
    push('V-06', 'OUT_OF_RANGE', 'error', 'islands', `Maksimumi i lejuar është ${RULES_CONFIG.limits.maxIslands} ishuj.`);
  }
  islands.forEach((isl, idx) => {
    const p = `islands[${idx}]`;
    if (!isFiniteInRange(isl.lengthCm, RULES_CONFIG.island.minLengthCm, RULES_CONFIG.island.maxLengthCm)) {
      push('V-03', 'OUT_OF_RANGE', 'error', `${p}.lengthCm`, `Ishulli #${idx + 1}: gjatësia duhet të jetë 120–360 cm.`);
    }
    if (!isFiniteInRange(isl.depthCm, RULES_CONFIG.island.minDepthCm, RULES_CONFIG.island.maxDepthCm)) {
      push('V-03', 'OUT_OF_RANGE', 'error', `${p}.depthCm`, `Ishulli #${idx + 1}: thellësia duhet të jetë 60–120 cm.`);
    }
    if (isl.seatingSide === 'back' && !isFiniteInRange(isl.seatingOverhangCm, RULES_CONFIG.worktop.seatingOverhangMinCm, RULES_CONFIG.worktop.seatingOverhangMaxCm)) {
      push('V-03', 'OUT_OF_RANGE', 'warning', `${p}.seatingOverhangCm`, `Ishulli #${idx + 1}: dalja për ulëse rekomandohet 25–35 cm.`);
    }
    // V-10: Walkway clearance
    if (isl.walkwayClearanceCm < RULES_CONFIG.island.walkwayErrorCm) {
      push('V-10', 'OUT_OF_RANGE', 'error', `${p}.walkwayClearanceCm`, `Ishulli #${idx + 1}: kalimi (${isl.walkwayClearanceCm} cm) është nën minimumin 75 cm.`);
    } else if (isl.walkwayClearanceCm < RULES_CONFIG.island.walkwayWarningCm) {
      push('V-10', 'OUT_OF_RANGE', 'warning', `${p}.walkwayClearanceCm`, `Ishulli #${idx + 1}: kalimi (${isl.walkwayClearanceCm} cm) rekomandohet ≥ 90 cm.`);
    }
  });

  // V-14: Ensure canonical v2 mapping completes cleanly with matching schema/catalogVersion
  try {
    const v2 = buildKitchenConfigV2(config);
    if (v2.schema !== '3dpanel.kitchen.v2' || v2.catalogVersion !== CATALOG_CONFIG.catalogVersion) {
      push('V-01', 'SCHEMA_MISMATCH', 'error', 'schema', 'Skema ose catalogVersion nuk përputhet.');
    }
  } catch {
    push('V-14', 'SCHEMA_MISMATCH', 'error', 'schema', 'Hartëzimi në modelin kanonik v2 dështoi.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validates a raw v2 canonical JSON object directly (V-01, V-02, V-06, etc.).
 */
export function validateKitchenV2(raw: unknown): ValidationReport {
  const obj = raw as Partial<KitchenConfigV2> | null;
  if (!obj || obj.schema !== '3dpanel.kitchen.v2' || obj.catalogVersion !== CATALOG_CONFIG.catalogVersion) {
    return {
      valid: false,
      errors: [
        {
          rule: 'V-01',
          code: 'SCHEMA_MISMATCH',
          severity: 'error',
          path: 'schema',
          message: 'Schema ose catalogVersion i panjohur ose i papërputhshëm (pritët 3dpanel.kitchen.v2 / 2026.11.1).',
        },
      ],
      warnings: [],
    };
  }
  const serializedLen = JSON.stringify(raw).length;
  if (serializedLen > RULES_CONFIG.limits.maxPayloadBytes) {
    return {
      valid: false,
      errors: [
        {
          rule: 'V-06',
          code: 'PAYLOAD_TOO_LARGE',
          severity: 'error',
          path: 'payload',
          message: 'Payload kalon kufirin 1 MB.',
        },
      ],
      warnings: [],
    };
  }
  const knownV2Types = new Set(Object.keys(CATALOG_CONFIG.modules));
  const errors: ValidationIssue[] = [];
  const checkRun = (run: Array<Record<string, unknown>> | undefined, name: string) => {
    if (!run) return;
    run.forEach((m, idx) => {
      const typeId = String(m?.typeId ?? '');
      if (!knownV2Types.has(typeId)) {
        errors.push({
          rule: 'V-02',
          code: 'UNKNOWN_TYPE',
          severity: 'error',
          path: `runs.${name}[${idx}].typeId`,
          message: `Tipi i panjohur '${typeId}' (asnjë default i heshtur).`,
        });
      }
    });
  };
  checkRun(obj.runs?.A, 'A');
  checkRun(obj.runs?.B, 'B');
  checkRun(obj.runs?.C, 'C');
  return { valid: errors.length === 0, errors, warnings: [] };
}

/**
 * Backward-compatible string[] validator used across the UI.
 */
export function validateKitchen(config: KitchenBuildConfig): string[] {
  return validateKitchenReport(config).errors.map((e) => e.message);
}

export function validateCornerClearance(
  module: ModularItem,
  globalHandle?: string
): { code: 'DISTANCIER_QOSHE_PAMJAFTUESHEM'; message: string } | null {
  const isCorner =
    module.baseType === 'BaseBlindCorner' ||
    module.baseType === 'CornerBase' ||
    module.baseType === 'BaseCornerBiFold';
  if (!isCorner) return null;
  const effectiveHandle = module.handle ?? globalHandle ?? 'None';
  if (effectiveHandle === 'None' || effectiveHandle === 'GolaProfile') {
    return null;
  }
  const fillerWidthCm = module.fillerWidthCm ?? 4;
  if (fillerWidthCm < 5) {
    return {
      code: 'DISTANCIER_QOSHE_PAMJAFTUESHEM',
      message: `Distancieri i qoshes (${Math.round(fillerWidthCm * 10)}mm) është më i vogël se 50mm për dorezën '${effectiveHandle}' dhe rrezikon përplasjen me modulin fqinj.`,
    };
  }
  return null;
}

export function validateHiddenBacksplashNiche(
  modules: ModularItem[],
  worktopDepthCm: number
): { code: 'NICHE_REQUIRES_DEEP_WORKTOP'; message: string; fixLabel: string; targetWorktopDepthCm: number } | null {
  const hasNiche = modules.some((m) => Boolean(m.hasHiddenBacksplashNiche));
  if (!hasNiche) return null;
  const requiredDepth = RULES_CONFIG.worktop.deepNicheDepthCm ?? 75;
  if (worktopDepthCm < requiredDepth) {
    return {
      code: 'NICHE_REQUIRES_DEEP_WORKTOP',
      message: `Kamaret e Backsplash-it (15 cm) kërkojnë banak të thelluar ≥ ${requiredDepth} cm (aktualisht ${worktopDepthCm} cm).`,
      fixLabel: `Auto-Fix: Thello banakun e krahut në ${requiredDepth} cm`,
      targetWorktopDepthCm: requiredDepth,
    };
  }
  return null;
}

export function equalizeCatalogWidths(modules: ModularItem[], wallLengthCm: number): ModularItem[] | null {
  const flexible = modules
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => {
      const meta = BASE_MODULE_METAS[m.baseType];
      return (
        !meta.isAppliance &&
        meta.category === 'base' &&
        m.baseType !== 'CornerBase' &&
        m.baseType !== 'BaseBlindCorner' &&
        m.baseType !== 'BaseDiagonalCorner' &&
        m.baseType !== 'BaseCornerBiFold' &&
        m.baseType !== 'BaseSpiceCabinet' &&
        m.baseType !== 'DustbinCabinet'
      );
    });
  if (!flexible.length || !Number.isFinite(wallLengthCm)) return null;
  const fixed = modules.reduce((sum, m, i) => sum + (flexible.some((f) => f.i === i) ? 0 : m.widthCm), 0);
  const target = wallLengthCm - fixed;
  if (target <= 0 || !Number.isInteger(target) || target > 2400) return null;
  let states = new Map<number, { cost: number; widths: number[] }>([[0, { cost: 0, widths: [] }]]);
  for (const { m } of flexible) {
    const next = new Map<number, { cost: number; widths: number[] }>();
    for (const [sum, state] of states) {
      for (const width of BASE_MODULE_METAS[m.baseType].allowedWidths) {
        const total = sum + width;
        const cost = state.cost + (width - target / flexible.length) ** 2;
        if (total <= target && (!next.has(total) || next.get(total)!.cost > cost)) {
          next.set(total, { cost, widths: [...state.widths, width] });
        }
      }
    }
    states = next;
  }
  const solution = states.get(target);
  if (!solution) return null;
  return modules.map((m, i) => {
    const pos = flexible.findIndex((f) => f.i === i);
    return pos < 0 ? { ...m } : { ...m, widthCm: solution.widths[pos] };
  });
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  HALLWAY_PRODUCTION_STANDARDS,
  HallwayConfig,
  HallwayModule,
} from '../types/hallway';

export interface HallwayFixableIssue {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  fixLabel?: string;
  applyFix?: (config: HallwayConfig) => HallwayConfig;
}

export interface HallwayValidationReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  issues: HallwayFixableIssue[];
}

function updateHallwayModuleById(
  config: HallwayConfig,
  moduleId: string,
  updater: (m: HallwayModule) => HallwayModule
): HallwayConfig {
  return {
    ...config,
    modulesA: config.modulesA.map((m) => (m.id === moduleId ? updater(m) : m)),
    modulesB: config.modulesB.map((m) => (m.id === moduleId ? updater(m) : m)),
  };
}

export function validateHallway(config: HallwayConfig): HallwayValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const issues: HallwayFixableIssue[] = [];
  const S = HALLWAY_PRODUCTION_STANDARDS;

  const pushIssue = (issue: HallwayFixableIssue) => {
    issues.push(issue);
    if (issue.severity === 'error') errors.push(issue.message);
    else warnings.push(issue.message);
  };

  if (!config.modulesA || config.modulesA.length === 0) {
    pushIssue({
      id: 'empty-arm-a',
      severity: 'error',
      message: 'Krahu kryesor (A) duhet të ketë të paktën 1 modul garderobe.',
    });
  }

  const activeRuns: Array<{ label: string; modules: HallwayModule[] }> = [
    { label: 'Krahu A', modules: config.modulesA ?? [] },
  ];
  if (config.layoutShape === 'LShape') {
    activeRuns.push({ label: 'Krahu B', modules: config.modulesB ?? [] });
  }

  const runLengthA = (config.modulesA ?? []).reduce((acc, m) => acc + (m.widthCm || 0), 0);
  if (config.wallLengthCm < runLengthA) {
    pushIssue({
      id: 'wall-too-short',
      severity: 'error',
      message: `Gjatësia e murit (${config.wallLengthCm} cm) është më e shkurtër se shuma e moduleve në Krahun A (${runLengthA} cm).`,
      fixLabel: `Rregullo murin (${runLengthA} cm)`,
      applyFix: (cfg) => ({ ...cfg, wallLengthCm: runLengthA }),
    });
  }

  const seenIds = new Set<string>();
  let hasAntiTipNotice = false;
  let hasShallowHangerNotice = false;

  for (const run of activeRuns) {
    for (let idx = 0; idx < run.modules.length; idx += 1) {
      const mod = run.modules[idx];
      const prefix = `${run.label} #${idx + 1}`;

      if (!mod.id || !mod.id.trim()) {
        pushIssue({
          id: `missing-id-${run.label}-${idx}`,
          severity: 'error',
          message: `${prefix}: Moduli ka ID bosh.`,
        });
      } else if (seenIds.has(mod.id)) {
        pushIssue({
          id: `dup-id-${mod.id}-${idx}`,
          severity: 'error',
          message: `${prefix}: ID e përsëritur '${mod.id}'.`,
        });
      } else {
        seenIds.add(mod.id);
      }

      if (mod.widthCm < S.minWidthCm || mod.widthCm > S.maxWidthCm) {
        const clampedW = Math.max(S.minWidthCm, Math.min(S.maxWidthCm, mod.widthCm));
        pushIssue({
          id: `width-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Gjerësia e modulit (${mod.widthCm} cm) duhet të jetë midis ${S.minWidthCm} dhe ${S.maxWidthCm} cm.`,
          fixLabel: `Vendos ${clampedW} cm`,
          applyFix: (cfg) => updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, widthCm: clampedW })),
        });
      }

      if (mod.depthCm < S.minDepthCm || mod.depthCm > S.maxDepthCm) {
        const clampedD = Math.max(S.minDepthCm, Math.min(S.maxDepthCm, mod.depthCm));
        pushIssue({
          id: `depth-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Thellësia e korridorit (${mod.depthCm} cm) duhet të jetë midis ${S.minDepthCm} dhe ${S.maxDepthCm} cm.`,
          fixLabel: `Vendos ${clampedD} cm`,
          applyFix: (cfg) => updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, depthCm: clampedD })),
        });
      }

      if (mod.heightCm < S.minHeightCm || mod.heightCm > S.maxHeightCm) {
        const clampedH = Math.max(S.minHeightCm, Math.min(S.maxHeightCm, mod.heightCm));
        pushIssue({
          id: `height-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Lartësia totale (${mod.heightCm} cm) duhet të jetë midis ${S.minHeightCm} dhe ${S.maxHeightCm} cm.`,
          fixLabel: `Vendos ${clampedH} cm`,
          applyFix: (cfg) => updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, heightCm: clampedH })),
        });
      }

      if (mod.heightCm > config.roomHeightCm) {
        pushIssue({
          id: `room-height-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Lartësia e modulit (${mod.heightCm} cm) tejkalon lartësinë e dhomës (${config.roomHeightCm} cm).`,
          fixLabel: `Ul në ${config.roomHeightCm} cm`,
          applyFix: (cfg) =>
            updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, heightCm: cfg.roomHeightCm })),
        });
      }

      if (mod.plinthCm < S.minPlinthCm || mod.plinthCm > S.maxPlinthCm) {
        const clampedP = Math.max(S.minPlinthCm, Math.min(S.maxPlinthCm, mod.plinthCm));
        pushIssue({
          id: `plinth-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Plinthi (${mod.plinthCm} cm) duhet të jetë midis ${S.minPlinthCm} dhe ${S.maxPlinthCm} cm.`,
          fixLabel: `Vendos ${clampedP} cm`,
          applyFix: (cfg) => updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, plinthCm: clampedP })),
        });
      }

      if (mod.topBoxCm !== 0 && (mod.topBoxCm < S.minTopBoxCm || mod.topBoxCm > S.maxTopBoxCm)) {
        const fixedTb = Math.max(S.minTopBoxCm, Math.min(S.maxTopBoxCm, mod.topBoxCm));
        pushIssue({
          id: `topbox-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Kutia e sipërme TopBox (${mod.topBoxCm} cm) duhet të jetë 0 ose midis ${S.minTopBoxCm} dhe ${S.maxTopBoxCm} cm.`,
          fixLabel: `Vendos ${fixedTb} cm`,
          applyFix: (cfg) => updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, topBoxCm: fixedTb })),
        });
      }

      if (
        mod.presetKind === 'BenchWithCoatRack' &&
        (mod.benchHeightCm < S.minBenchHeightCm || mod.benchHeightCm > S.maxBenchHeightCm)
      ) {
        pushIssue({
          id: `bench-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Lartësia e stolit (${mod.benchHeightCm} cm) duhet të jetë midis ${S.minBenchHeightCm} dhe ${S.maxBenchHeightCm} cm.`,
          fixLabel: 'Vendos 45 cm',
          applyFix: (cfg) => updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, benchHeightCm: 45 })),
        });
      }

      if (mod.doorCount < 0 || mod.doorCount > 4) {
        pushIssue({
          id: `doorcount-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Numri i kanatave duhet të jetë 0–4.`,
          fixLabel: 'Vendos 2 kanata',
          applyFix: (cfg) => updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, doorCount: 2 })),
        });
      } else if (mod.doorCount > 0 && mod.widthCm / mod.doorCount > S.maxHingedDoorWidthCm) {
        const neededDoors = Math.min(4, Math.ceil(mod.widthCm / S.maxHingedDoorWidthCm));
        pushIssue({
          id: `doorwidth-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Gjerësia e kanatës (${Math.round((mod.widthCm / mod.doorCount) * 10) / 10} cm) kalon kufirin ${S.maxHingedDoorWidthCm} cm.`,
          fixLabel: `Vendos ${neededDoors} kanata`,
          applyFix: (cfg) =>
            updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, doorCount: neededDoors })),
        });
      }

      if (mod.verticalDividers < 0 || mod.verticalDividers > 3) {
        pushIssue({
          id: `vdiv-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Numri i ndarësve vertikalë duhet të jetë 0–3.`,
          fixLabel: 'Vendos 1 ndarës',
          applyFix: (cfg) => updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, verticalDividers: 1 })),
        });
      }

      const bays = Math.max(1, (mod.verticalDividers ?? 0) + 1);
      const freeSpanCm = mod.widthCm / bays;
      if ((mod.shelfCount > 0 || mod.shoeShelfCount > 0) && freeSpanCm > S.maxUnbracedShelfCm) {
        const neededDivs = Math.min(3, Math.ceil(mod.widthCm / S.maxUnbracedShelfCm) - 1);
        pushIssue({
          id: `span-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Shtoni ndarës vertikal: rafti (${Math.round(freeSpanCm)} cm) kalon ${S.maxUnbracedShelfCm} cm.`,
          fixLabel: `Shto ${neededDivs} ndarës`,
          applyFix: (cfg) =>
            updateHallwayModuleById(cfg, mod.id, (m) => ({ ...m, verticalDividers: neededDivs })),
        });
      }

      // Ergonomic rod height check for tall coat closets (max 190 cm unless lowered / topbox added)
      if (mod.hasHangingRod) {
        const bodyTopCm = mod.heightCm - mod.topBoxCm;
        const rodHeightCm = Math.round(bodyTopCm - 18);
        if (rodHeightCm > 190) {
          const excessCm = rodHeightCm - 190;
          const targetTopBox = Math.min(S.maxTopBoxCm, Math.max(S.minTopBoxCm, mod.topBoxCm + excessCm));
          pushIssue({
            id: `ergo-rod-${mod.id}`,
            severity: 'warning',
            message: `${prefix}: Shufra e varëses (${rodHeightCm} cm) kalon lartësinë ergonomike 190 cm nga dyshemeja.`,
            fixLabel: `Rregullo ≤190 cm (TopBox ${targetTopBox} cm)`,
            applyFix: (cfg) =>
              updateHallwayModuleById(cfg, mod.id, (m) => ({
                ...m,
                topBoxCm: targetTopBox,
              })),
          });
        }
      }

      if (
        mod.hasHangingRod &&
        mod.depthCm < S.pullOutHangerDepthThresholdCm &&
        !hasShallowHangerNotice
      ) {
        hasShallowHangerNotice = true;
        pushIssue({
          id: `shallow-hanger-${mod.id}`,
          severity: 'warning',
          message: `Thellësia < ${S.pullOutHangerDepthThresholdCm} cm: përdoret shufër varëse tërthore e nxjerrshme (pull-out) në vend të shufrës gjatësore.`,
          fixLabel: `Rregullo thellësinë (${S.pullOutHangerDepthThresholdCm} cm)`,
          applyFix: (cfg) => ({
            ...cfg,
            modulesA: cfg.modulesA.map((m) =>
              m.hasHangingRod && m.depthCm < S.pullOutHangerDepthThresholdCm
                ? { ...m, depthCm: S.pullOutHangerDepthThresholdCm }
                : m
            ),
            modulesB: cfg.modulesB.map((m) =>
              m.hasHangingRod && m.depthCm < S.pullOutHangerDepthThresholdCm
                ? { ...m, depthCm: S.pullOutHangerDepthThresholdCm }
                : m
            ),
          }),
        });
      }

      if (mod.heightCm > S.antiTipHeightThresholdCm && !hasAntiTipNotice) {
        hasAntiTipNotice = true;
        pushIssue({
          id: `antitip-${mod.id}`,
          severity: 'warning',
          message: `Lartësia mbi ${S.antiTipHeightThresholdCm} cm: shtohen automatikisht ${S.antiTipBracketsPerModule} kllapa anti-përmbysje në mur për modul në BOM.`,
        });
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    issues,
  };
}

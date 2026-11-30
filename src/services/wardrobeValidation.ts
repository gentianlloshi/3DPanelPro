/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeConfig,
  WardrobeModule,
  fitBayWidthsToModule,
  fitZonesToInternalHeight,
  getBayZonesTotalHeightCm,
  getDrawerRunnerLengthCm,
  getEffectiveModuleBays,
  getModuleTopBoxTotalCm,
  getSlidingRequiredDepthCm,
  getWardrobeInternalHeightCm,
  isWardrobeCompositeKind,
} from '../types/wardrobe';

export interface WardrobeFixableIssue {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  fixLabel?: string;
  applyFix?: (config: WardrobeConfig) => WardrobeConfig;
}

export interface WardrobeValidationReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  issues: WardrobeFixableIssue[];
}

function updateWardrobeModuleById(
  config: WardrobeConfig,
  moduleId: string,
  updater: (m: WardrobeModule) => WardrobeModule
): WardrobeConfig {
  return {
    ...config,
    modulesA: config.modulesA.map((m) => (m.id === moduleId ? updater(m) : m)),
    modulesB: config.modulesB.map((m) => (m.id === moduleId ? updater(m) : m)),
    modulesC: config.modulesC.map((m) => (m.id === moduleId ? updater(m) : m)),
  };
}

function refitModuleZonesAndBays(mod: WardrobeModule): WardrobeModule {
  const topBoxTotal = getModuleTopBoxTotalCm(mod);
  const targetInternalH = getWardrobeInternalHeightCm(mod.heightCm, mod.plinthCm, topBoxTotal);
  const currentBays = getEffectiveModuleBays(mod);
  const fittedBays = fitBayWidthsToModule(currentBays, mod.widthCm).map((b) => ({
    ...b,
    zones: fitZonesToInternalHeight(b.zones, targetInternalH),
  }));
  return {
    ...mod,
    topBoxCm: topBoxTotal,
    bays: fittedBays,
    interior: fittedBays[0]?.zones ?? fitZonesToInternalHeight(mod.interior, targetInternalH),
    verticalDividers: Math.max(0, fittedBays.length - 1),
  };
}

export function validateWardrobe(config: WardrobeConfig): WardrobeValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const issues: WardrobeFixableIssue[] = [];
  const S = WARDROBE_PRODUCTION_STANDARDS;

  const pushIssue = (issue: WardrobeFixableIssue) => {
    issues.push(issue);
    if (issue.severity === 'error') errors.push(issue.message);
    else warnings.push(issue.message);
  };

  if (!config.modulesA || config.modulesA.length === 0) {
    pushIssue({
      id: 'empty-arm-a',
      severity: 'error',
      message: 'Krahu kryesor (A) duhet të ketë të paktën 1 modul dollapi.',
    });
  }

  const activeRuns: Array<{ label: string; modules: WardrobeModule[] }> = [
    { label: 'Krahu A', modules: config.modulesA ?? [] },
  ];
  if (config.layoutShape === 'LShape' || config.layoutShape === 'UShape') {
    activeRuns.push({ label: 'Krahu B', modules: config.modulesB ?? [] });
  }
  if (config.layoutShape === 'UShape') {
    activeRuns.push({ label: 'Krahu C', modules: config.modulesC ?? [] });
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
  let hasOpenTowerOrBridgeNotice = false;

  for (const run of activeRuns) {
    for (let idx = 0; idx < run.modules.length; idx += 1) {
      const mod = run.modules[idx];
      const prefix = `${run.label} #${idx + 1}`;
      const isComposite = isWardrobeCompositeKind(mod.presetKind);
      const isScribe = mod.presetKind === 'ScribeFiller';
      const isOpenTower = mod.presetKind === 'OpenTower';
      const bays = getEffectiveModuleBays(mod);
      const hasHangingZone = bays.some((b) =>
        b.zones.some((z) => z.kind === 'HangLong' || z.kind === 'HangShort' || z.kind === 'HangDouble')
      );
      const hasShelfOrShoeZone = bays.some((b) =>
        b.zones.some((z) => z.kind === 'Shelves' || z.kind === 'ShoeRack')
      );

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

      // Width rules by module category
      const minW = isScribe
        ? 5
        : isOpenTower || mod.presetKind === 'Nightstand'
          ? 35
          : mod.presetKind === 'BedBridge'
            ? 140
            : S.standardMinWidthCm;
      const maxW = mod.presetKind === 'BedBridge' ? 220 : isComposite ? 160 : isScribe ? 20 : S.standardMaxWidthCm;
      if (mod.widthCm < minW || mod.widthCm > maxW) {
        const clampedW = Math.max(minW, Math.min(maxW, mod.widthCm));
        pushIssue({
          id: `width-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Gjerësia e modulit (${mod.widthCm} cm) duhet të jetë midis ${minW} dhe ${maxW} cm.`,
          fixLabel: `Vendos ${clampedW} cm`,
          applyFix: (cfg) =>
            updateWardrobeModuleById(cfg, mod.id, (m) =>
              refitModuleZonesAndBays({ ...m, widthCm: clampedW })
            ),
        });
      }

      // W-V03 (N-08): Dynamic Sliding Door minimum depth
      if (mod.doorSystem === 'Sliding') {
        const requiredSlidingD = getSlidingRequiredDepthCm(mod.doorCount, hasHangingZone);
        if (mod.depthCm < requiredSlidingD) {
          pushIssue({
            id: `sliding-depth-${mod.id}`,
            severity: 'error',
            message: hasHangingZone
              ? `${prefix}: Dyert rrëshqitëse me ${mod.doorCount} shina dhe varëse kërkojnë thellësi së paku ${requiredSlidingD} cm (50 cm brenda + shinat).`
              : `${prefix}: Dyert rrëshqitëse kërkojnë thellësi së paku ${requiredSlidingD} cm.`,
            fixLabel: `Vendos ${requiredSlidingD} cm`,
            applyFix: (cfg) =>
              updateWardrobeModuleById(cfg, mod.id, (m) => ({ ...m, depthCm: requiredSlidingD })),
          });
        }
      } else {
        const minD = isScribe || isOpenTower || isComposite ? S.minDepthCm : S.closedMinDepthCm;
        if (mod.depthCm < minD || mod.depthCm > S.maxDepthCm) {
          const clampedD = Math.max(minD, Math.min(S.maxDepthCm, mod.depthCm));
          pushIssue({
            id: `depth-${mod.id}`,
            severity: 'error',
            message: `${prefix}: Thellësia (${mod.depthCm} cm) duhet të jetë midis ${minD} dhe ${S.maxDepthCm} cm.`,
            fixLabel: `Vendos ${clampedD} cm`,
            applyFix: (cfg) => updateWardrobeModuleById(cfg, mod.id, (m) => ({ ...m, depthCm: clampedD })),
          });
        }
      }

      // Height limits
      const minH = mod.presetKind === 'Nightstand' ? S.minHeightCm : S.fullModuleMinHeightCm;
      if (mod.heightCm < minH || mod.heightCm > S.maxHeightCm) {
        const clampedH = Math.max(minH, Math.min(S.maxHeightCm, mod.heightCm));
        pushIssue({
          id: `height-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Lartësia totale (${mod.heightCm} cm) duhet të jetë midis ${minH} dhe ${S.maxHeightCm} cm.`,
          fixLabel: `Vendos ${clampedH} cm`,
          applyFix: (cfg) =>
            updateWardrobeModuleById(cfg, mod.id, (m) =>
              refitModuleZonesAndBays({ ...m, heightCm: clampedH })
            ),
        });
      }

      if (mod.heightCm > config.roomHeightCm) {
        pushIssue({
          id: `room-height-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Lartësia e modulit (${mod.heightCm} cm) tejkalon lartësinë e dhomës (${config.roomHeightCm} cm).`,
          fixLabel: `Ul në ${config.roomHeightCm} cm`,
          applyFix: (cfg) =>
            updateWardrobeModuleById(cfg, mod.id, (m) =>
              refitModuleZonesAndBays({ ...m, heightCm: cfg.roomHeightCm })
            ),
        });
      }

      if (mod.plinthCm < S.minPlinthCm || mod.plinthCm > S.maxPlinthCm) {
        const clampedP = Math.max(S.minPlinthCm, Math.min(S.maxPlinthCm, mod.plinthCm));
        pushIssue({
          id: `plinth-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Plinthi (${mod.plinthCm} cm) duhet të jetë midis ${S.minPlinthCm} dhe ${S.maxPlinthCm} cm.`,
          fixLabel: `Vendos ${clampedP} cm`,
          applyFix: (cfg) =>
            updateWardrobeModuleById(cfg, mod.id, (m) =>
              refitModuleZonesAndBays({ ...m, plinthCm: clampedP })
            ),
        });
      }

      // N-03: TopRows & TopBox validation
      const topBoxTotal = getModuleTopBoxTotalCm(mod);
      if (mod.topRows && mod.topRows.length > 0) {
        if (mod.topRows.length > 2) {
          pushIssue({
            id: `toprows-count-${mod.id}`,
            severity: 'error',
            message: `${prefix}: Rreshti i sipërm TopBox mund të ketë maksimumi 2 shtresa.`,
            fixLabel: 'Mbaj 2 shtresa',
            applyFix: (cfg) =>
              updateWardrobeModuleById(cfg, mod.id, (m) =>
                refitModuleZonesAndBays({ ...m, topRows: (m.topRows ?? []).slice(0, 2) })
              ),
          });
        }
        mod.topRows.forEach((tr, tri) => {
          if (tr.heightCm < S.minTopBoxCm || tr.heightCm > S.maxTopBoxCm) {
            const fixedH = Math.max(S.minTopBoxCm, Math.min(S.maxTopBoxCm, tr.heightCm));
            pushIssue({
              id: `toprow-h-${mod.id}-${tri}`,
              severity: 'error',
              message: `${prefix}: Shtresa TopBox #${tri + 1} (${tr.heightCm} cm) duhet të jetë 20–60 cm.`,
              fixLabel: `Vendos ${fixedH} cm`,
              applyFix: (cfg) =>
                updateWardrobeModuleById(cfg, mod.id, (m) =>
                  refitModuleZonesAndBays({
                    ...m,
                    topRows: (m.topRows ?? []).map((r) => (r.id === tr.id ? { ...r, heightCm: fixedH } : r)),
                  })
                ),
            });
          }
        });
      } else if (topBoxTotal !== 0 && (topBoxTotal < S.minTopBoxCm || topBoxTotal > S.maxTopBoxCm)) {
        const clampedTb = Math.max(S.minTopBoxCm, Math.min(S.maxTopBoxCm, topBoxTotal));
        pushIssue({
          id: `topbox-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Kutia e sipërme TopBox (${topBoxTotal} cm) duhet të jetë 0 ose midis ${S.minTopBoxCm} dhe ${S.maxTopBoxCm} cm.`,
          fixLabel: `Vendos ${clampedTb} cm`,
          applyFix: (cfg) =>
            updateWardrobeModuleById(cfg, mod.id, (m) =>
              refitModuleZonesAndBays({ ...m, topBoxCm: clampedTb })
            ),
        });
      }

      // W-V02 (N-11): Hinged/Sliding door rules
      if (!isComposite && !isScribe) {
        if (mod.doorSystem === 'Hinged') {
          if (mod.doorCount < 1 || mod.doorCount > 4) {
            pushIssue({
              id: `hinged-cnt-${mod.id}`,
              severity: 'error',
              message: `${prefix}: Dyert me menteshë duhet të kenë 1–4 kanata.`,
              fixLabel: 'Vendos 2 kanata',
              applyFix: (cfg) => updateWardrobeModuleById(cfg, mod.id, (m) => ({ ...m, doorCount: 2 })),
            });
          } else if (mod.widthCm / mod.doorCount > S.maxHingedDoorWidthCm) {
            const needed = Math.min(4, Math.ceil(mod.widthCm / S.maxHingedDoorWidthCm));
            pushIssue({
              id: `hinged-w-${mod.id}`,
              severity: 'error',
              message: `${prefix}: Gjerësia e kanatës me menteshë (${Math.round((mod.widthCm / mod.doorCount) * 10) / 10} cm) kalon kufirin ${S.maxHingedDoorWidthCm} cm.`,
              fixLabel: `Vendos ${needed} kanata`,
              applyFix: (cfg) => updateWardrobeModuleById(cfg, mod.id, (m) => ({ ...m, doorCount: needed })),
            });
          }
        } else if (mod.doorSystem === 'Sliding') {
          if (mod.doorCount < 2 || mod.doorCount > 4) {
            pushIssue({
              id: `sliding-cnt-${mod.id}`,
              severity: 'error',
              message: `${prefix}: Dyert rrëshqitëse duhet të kenë 2–4 kanata.`,
              fixLabel: 'Vendos 2 kanata',
              applyFix: (cfg) => updateWardrobeModuleById(cfg, mod.id, (m) => ({ ...m, doorCount: 2 })),
            });
          }
        } else if (mod.doorSystem === 'Open' && mod.doorCount !== 0) {
          pushIssue({
            id: `open-cnt-${mod.id}`,
            severity: 'error',
            message: `${prefix}: Moduli i hapur nuk mund të ketë kanata dyersh.`,
            fixLabel: 'Hiq kanatat',
            applyFix: (cfg) => updateWardrobeModuleById(cfg, mod.id, (m) => ({ ...m, doorCount: 0 })),
          });
        }
      }

      // N-02: Bay widths sum must equal module widthCm
      const baysWidthSum = Math.round(bays.reduce((s, b) => s + b.widthCm, 0) * 10) / 10;
      if (Math.abs(baysWidthSum - mod.widthCm) > 0.2) {
        pushIssue({
          id: `bays-width-${mod.id}`,
          severity: 'error',
          message: `${prefix}: Shuma e gjerësive të hapësirave vertikale (${baysWidthSum} cm) nuk përputhet me gjerësinë e modulit (${mod.widthCm} cm).`,
          fixLabel: 'Barazo gjerësitë e bay-ve',
          applyFix: (cfg) =>
            updateWardrobeModuleById(cfg, mod.id, (m) => ({
              ...m,
              bays: fitBayWidthsToModule(getEffectiveModuleBays(m), m.widthCm),
            })),
        });
      }

      // Span checks per individual bay (N-02)
      const internalHeightCm = getWardrobeInternalHeightCm(mod.heightCm, mod.plinthCm, topBoxTotal);

      bays.forEach((bay, bIdx) => {
        const bayHasShelf = bay.zones.some((z) => z.kind === 'Shelves' || z.kind === 'ShoeRack');
        const bayHasHang = bay.zones.some(
          (z) => z.kind === 'HangLong' || z.kind === 'HangShort' || z.kind === 'HangDouble'
        );

        if (!isComposite && bayHasShelf && bay.widthCm > S.maxUnbracedShelfCm) {
          const neededDivs = Math.min(3, Math.ceil(mod.widthCm / S.maxUnbracedShelfCm) - 1);
          pushIssue({
            id: `shelf-span-${mod.id}-${bay.id}`,
            severity: 'error',
            message: `${prefix} (Bay #${bIdx + 1}): Shtoni ndarës vertikal: rafti kalon ${S.maxUnbracedShelfCm} cm.`,
            fixLabel: `Shto ${neededDivs} ndarës`,
            applyFix: (cfg) =>
              updateWardrobeModuleById(cfg, mod.id, (m) => {
                const count = neededDivs + 1;
                const each = Math.round((m.widthCm / count) * 10) / 10;
                const nextBays = Array.from({ length: count }).map((_, k) => ({
                  id: `bay_${crypto.randomUUID().slice(0, 6)}`,
                  widthCm: k === count - 1 ? Math.round((m.widthCm - each * (count - 1)) * 10) / 10 : each,
                  zones: (getEffectiveModuleBays(m)[k] ?? getEffectiveModuleBays(m)[0]).zones.map((z) => ({
                    ...z,
                    id: `z_${crypto.randomUUID().slice(0, 6)}`,
                  })),
                }));
                return { ...m, verticalDividers: neededDivs, bays: nextBays };
              }),
          });
        }

        if (!isComposite && bayHasHang && bay.widthCm > S.maxUnbracedRodCm) {
          const neededDivs = Math.min(3, Math.ceil(mod.widthCm / S.maxUnbracedRodCm) - 1);
          pushIssue({
            id: `rod-span-${mod.id}-${bay.id}`,
            severity: 'error',
            message: `${prefix} (Bay #${bIdx + 1}): Shtoni ndarës vertikal: shufra e varëses kalon ${S.maxUnbracedRodCm} cm.`,
            fixLabel: `Shto ${neededDivs} ndarës`,
            applyFix: (cfg) =>
              updateWardrobeModuleById(cfg, mod.id, (m) => {
                const count = neededDivs + 1;
                const each = Math.round((m.widthCm / count) * 10) / 10;
                const nextBays = Array.from({ length: count }).map((_, k) => ({
                  id: `bay_${crypto.randomUUID().slice(0, 6)}`,
                  widthCm: k === count - 1 ? Math.round((m.widthCm - each * (count - 1)) * 10) / 10 : each,
                  zones: (getEffectiveModuleBays(m)[k] ?? getEffectiveModuleBays(m)[0]).zones.map((z) => ({
                    ...z,
                    id: `z_${crypto.randomUUID().slice(0, 6)}`,
                  })),
                }));
                return { ...m, verticalDividers: neededDivs, bays: nextBays };
              }),
          });
        }

        // N-09: Exact zone height sum INCLUDING (zones.length - 1) * 1.8 cm divider boards
        const bayTotalWithDividers = getBayZonesTotalHeightCm(bay.zones);
        if (Math.abs(bayTotalWithDividers - internalHeightCm) > 0.25) {
          pushIssue({
            id: `zones-sum-${mod.id}-${bay.id}`,
            severity: 'error',
            message: `${prefix} (Bay #${bIdx + 1}): Shuma e zonave + ndarësit 18mm (${bayTotalWithDividers} cm) ≠ lartësia e brendshme (${internalHeightCm} cm).`,
            fixLabel: 'Përshtat zonat automatikisht',
            applyFix: (cfg) =>
              updateWardrobeModuleById(cfg, mod.id, (m) => refitModuleZonesAndBays(m)),
          });
        }

        // Zone-level rules
        let cumulativeBottomCm = mod.plinthCm + S.carcassThicknessCm;
        bay.zones.forEach((zone, zIdx) => {
          if (zIdx > 0) cumulativeBottomCm += S.carcassThicknessCm;

          if (zone.kind === 'HangShort' && zone.heightCm < S.minShortHangCm) {
            pushIssue({
              id: `hang-short-${mod.id}-${zone.id}`,
              severity: 'error',
              message: `${prefix}: Hapësira nën shufrën e shkurtër (${zone.heightCm} cm) duhet të jetë ≥ ${S.minShortHangCm} cm.`,
            });
          }
          if (zone.kind === 'HangLong' && zone.heightCm < S.minLongHangCm) {
            pushIssue({
              id: `hang-long-${mod.id}-${zone.id}`,
              severity: 'error',
              message: `${prefix}: Hapësira nën shufrën e gjatë (${zone.heightCm} cm) duhet të jetë ≥ ${S.minLongHangCm} cm.`,
            });
          }
          if (zone.kind === 'HangDouble' && zone.heightCm < 185) {
            pushIssue({
              id: `hang-double-${mod.id}-${zone.id}`,
              severity: 'error',
              message: `${prefix}: Varësja e dyfishtë (${zone.heightCm} cm) kërkon të paktën 185 cm lartësi.`,
            });
          }
          if (zone.kind === 'Drawers') {
            if ((zone.drawerCount ?? 1) > 6) {
              pushIssue({
                id: `drawers-cnt-${mod.id}-${zone.id}`,
                severity: 'error',
                message: `${prefix}: Zonat me sirtarë nuk mund të kenë më shumë se 6 sirtarë.`,
                fixLabel: 'Vendos 6 sirtarë',
                applyFix: (cfg) =>
                  updateWardrobeModuleById(cfg, mod.id, (m) => ({
                    ...m,
                    bays: getEffectiveModuleBays(m).map((b) =>
                      b.id === bay.id
                        ? { ...b, zones: b.zones.map((z) => (z.id === zone.id ? { ...z, drawerCount: 6 } : z)) }
                        : b
                    ),
                  })),
              });
            }
            const runnerLen = getDrawerRunnerLengthCm(mod.depthCm);
            if (runnerLen > mod.depthCm - 5) {
              pushIssue({
                id: `drawer-depth-${mod.id}-${zone.id}`,
                severity: 'warning',
                message: `${prefix}: Udhëzuesit e sirtarëve (${runnerLen} cm) kërkojnë thellësi ≥ ${runnerLen + 5} cm.`,
                fixLabel: `Rrit thellësinë (${runnerLen + 5} cm)`,
                applyFix: (cfg) =>
                  updateWardrobeModuleById(cfg, mod.id, (m) => ({ ...m, depthCm: runnerLen + 5 })),
              });
            }
          }

          // Ergonomic hanging rod height <= 190 cm
          const rodHeightFromFloorCm = Math.round(cumulativeBottomCm + zone.heightCm - 5);
          if (
            (zone.kind === 'HangLong' || zone.kind === 'HangShort' || zone.kind === 'HangDouble') &&
            rodHeightFromFloorCm > S.maxRodHeightFromFloorCm
          ) {
            const excessCm = Math.round((cumulativeBottomCm + zone.heightCm - 5 - S.maxRodHeightFromFloorCm) * 10) / 10;
            const minHangH =
              zone.kind === 'HangDouble' ? 185 : zone.kind === 'HangLong' ? S.minLongHangCm : S.minShortHangCm;
            const reducedZoneH = Math.round((zone.heightCm - excessCm) * 10) / 10;

            pushIssue({
              id: `ergo-rod-${mod.id}-${bay.id}-${zone.id}`,
              severity: 'warning',
              message: `${prefix}: Shufra e sipërme (${rodHeightFromFloorCm} cm) kalon lartësinë ergonomike 190 cm nga dyshemeja.`,
              fixLabel: 'Rregullo ≤190 cm',
              applyFix: (cfg) =>
                updateWardrobeModuleById(cfg, mod.id, (m) => {
                  const curInternal = getWardrobeInternalHeightCm(m.heightCm, m.plinthCm, getModuleTopBoxTotalCm(m));
                  const nextBays = getEffectiveModuleBays(m).map((b) => {
                    if (b.id !== bay.id) return b;
                    const targetIdx = b.zones.findIndex((z) => z.id === zone.id);
                    if (targetIdx === -1) return b;
                    const clonedZones = b.zones.map((z) => ({ ...z }));
                    if (reducedZoneH >= minHangH) {
                      clonedZones[targetIdx].heightCm = reducedZoneH;
                      const topShelfIdx = clonedZones.findIndex(
                        (z, zi) => zi > targetIdx && z.kind === 'Shelves'
                      );
                      if (topShelfIdx !== -1) {
                        clonedZones[topShelfIdx].heightCm =
                          Math.round((clonedZones[topShelfIdx].heightCm + excessCm) * 10) / 10;
                      } else {
                        clonedZones.push({
                          id: `z_fix_${crypto.randomUUID().slice(0, 6)}`,
                          kind: 'Shelves',
                          heightCm: Math.max(10, excessCm),
                          shelfCount: 1,
                        });
                      }
                      return { ...b, zones: fitZonesToInternalHeight(clonedZones, curInternal) };
                    }
                    return b;
                  });

                  if (reducedZoneH >= minHangH) {
                    return {
                      ...m,
                      bays: nextBays,
                      interior: nextBays[0]?.zones ?? m.interior,
                    };
                  }
                  const newTopBox = Math.min(
                    S.maxTopBoxCm,
                    Math.max(S.minTopBoxCm, getModuleTopBoxTotalCm(m) + excessCm)
                  );
                  return refitModuleZonesAndBays({
                    ...m,
                    topBoxCm: newTopBox,
                    topRows: m.topRows?.length
                      ? m.topRows.map((tr, ti) => (ti === 0 ? { ...tr, heightCm: newTopBox } : tr))
                      : undefined,
                  });
                }),
            });
          }

          cumulativeBottomCm += zone.heightCm;
        });
      });

      // Fallback safety check if no shelf or hang zone noticed
      void hasShelfOrShoeZone;

      // W-V09 (N-18): Extended Anti-Tipping rule for tall units, OpenTowers, BedBridges & series coupling
      if ((isOpenTower || mod.presetKind === 'BedBridge' || mod.presetKind === 'TvTower') && !hasOpenTowerOrBridgeNotice) {
        hasOpenTowerOrBridgeNotice = true;
        pushIssue({
          id: `wv09-anchor-${mod.id}`,
          severity: 'warning',
          message:
            mod.presetKind === 'BedBridge'
              ? `${prefix}: Ura mbi shtrat (W-V09) kërkon fiksim të dyfishtë në mur + vidhosje anësore me kolonat fqinjë.`
              : `${prefix}: Kulla e hapur / TV (W-V09) duhet të fiksohet në mur dhe të lidhet me modulet në seri.`,
        });
      } else if (mod.heightCm > S.antiTipHeightThresholdCm && !hasAntiTipNotice) {
        hasAntiTipNotice = true;
        pushIssue({
          id: `antitip-${mod.id}`,
          severity: 'warning',
          message: `Lartësia mbi ${S.antiTipHeightThresholdCm} cm (W-V09): shtohen automatikisht ${S.antiTipBracketsPerModule} kllapa anti-përmbysje për modul + vidhosje në seri në BOM.`,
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

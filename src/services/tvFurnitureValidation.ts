/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  TV_FURNITURE_PRODUCTION_STANDARDS,
  TV_SCREEN_DIMENSIONS_CM,
  TvFurnitureConfig,
  computeTvScreenBounds,
} from '../types/tvFurniture';

export interface TvFurnitureFixableIssue {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  fixLabel?: string;
  applyFix?: (config: TvFurnitureConfig) => TvFurnitureConfig;
}

export interface TvFurnitureValidationReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  issues: TvFurnitureFixableIssue[];
}

function rescaleBayWidths<T extends { widthCm: number }>(bays: T[], targetTotalCm: number): T[] {
  if (bays.length === 0) return bays;
  const currentSum = bays.reduce((s, b) => s + (Number.isFinite(b.widthCm) ? b.widthCm : 0), 0);
  if (currentSum <= 0) {
    const each = Math.floor(targetTotalCm / bays.length);
    return bays.map((b, idx) => ({
      ...b,
      widthCm: idx === bays.length - 1 ? targetTotalCm - each * (bays.length - 1) : each,
    }));
  }
  const scaled = bays.map((b) => Math.max(30, Math.round((b.widthCm / currentSum) * targetTotalCm)));
  const diff = Math.round(targetTotalCm - scaled.reduce((a, c) => a + c, 0));
  scaled[scaled.length - 1] = Math.max(30, scaled[scaled.length - 1] + diff);
  return bays.map((b, idx) => ({ ...b, widthCm: scaled[idx] }));
}

export function validateTvFurniture(config: TvFurnitureConfig): TvFurnitureValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const issues: TvFurnitureFixableIssue[] = [];
  const S = TV_FURNITURE_PRODUCTION_STANDARDS;

  const pushIssue = (issue: TvFurnitureFixableIssue) => {
    issues.push(issue);
    if (issue.severity === 'error') errors.push(issue.message);
    else warnings.push(issue.message);
  };

  if (!Number.isFinite(config.widthCm) || config.widthCm < S.minWidthCm || config.widthCm > S.maxWidthCm) {
    const clampedW = Math.max(S.minWidthCm, Math.min(S.maxWidthCm, Number.isFinite(config.widthCm) ? config.widthCm : S.defaultWidthCm));
    pushIssue({
      id: 'tv-width-range',
      severity: 'error',
      message: `Gjerësia totale (${config.widthCm} cm) duhet të jetë midis ${S.minWidthCm} dhe ${S.maxWidthCm} cm.`,
      fixLabel: `Vendos ${clampedW} cm`,
      applyFix: (cfg) => ({
        ...cfg,
        widthCm: clampedW,
        acousticZoneWidthCm: Math.min(cfg.acousticZoneWidthCm, clampedW),
        lowboardBays: rescaleBayWidths(cfg.lowboardBays, clampedW),
        upperBays: rescaleBayWidths(cfg.upperBays, clampedW),
      }),
    });
  }

  if (!Number.isFinite(config.heightCm) || config.heightCm < S.minHeightCm || config.heightCm > S.maxHeightCm) {
    const clampedH = Math.max(S.minHeightCm, Math.min(S.maxHeightCm, Number.isFinite(config.heightCm) ? config.heightCm : S.defaultHeightCm));
    pushIssue({
      id: 'tv-height-range',
      severity: 'error',
      message: `Lartësia e murit/dhomës (${config.heightCm} cm) duhet të jetë midis ${S.minHeightCm} dhe ${S.maxHeightCm} cm.`,
      fixLabel: `Vendos ${clampedH} cm`,
      applyFix: (cfg) => ({ ...cfg, heightCm: clampedH }),
    });
  }

  if (!Number.isFinite(config.depthCm) || config.depthCm < S.minLowboardDepthCm || config.depthCm > S.maxLowboardDepthCm) {
    const clampedD = Math.max(S.minLowboardDepthCm, Math.min(S.maxLowboardDepthCm, Number.isFinite(config.depthCm) ? config.depthCm : S.defaultLowboardDepthCm));
    pushIssue({
      id: 'tv-depth-range',
      severity: 'error',
      message: `Thellësia e lowboard-it (${config.depthCm} cm) duhet të jetë midis ${S.minLowboardDepthCm} dhe ${S.maxLowboardDepthCm} cm.`,
      fixLabel: `Vendos ${clampedD} cm`,
      applyFix: (cfg) => ({ ...cfg, depthCm: clampedD }),
    });
  }

  if (
    !Number.isFinite(config.lowboardHeightCm) ||
    config.lowboardHeightCm < S.minLowboardHeightCm ||
    config.lowboardHeightCm > S.maxLowboardHeightCm
  ) {
    const clampedLh = Math.max(
      S.minLowboardHeightCm,
      Math.min(S.maxLowboardHeightCm, Number.isFinite(config.lowboardHeightCm) ? config.lowboardHeightCm : S.defaultLowboardHeightCm)
    );
    pushIssue({
      id: 'tv-lowboard-height-range',
      severity: 'error',
      message: `Lartësia e lowboard-it (${config.lowboardHeightCm} cm) duhet të jetë midis ${S.minLowboardHeightCm} dhe ${S.maxLowboardHeightCm} cm.`,
      fixLabel: `Vendos ${clampedLh} cm`,
      applyFix: (cfg) => ({ ...cfg, lowboardHeightCm: clampedLh }),
    });
  }

  if (
    !Number.isFinite(config.plinthHeightCm) ||
    config.plinthHeightCm < S.minPlinthCm ||
    config.plinthHeightCm > S.maxPlinthCm
  ) {
    const clampedP = Math.max(S.minPlinthCm, Math.min(S.maxPlinthCm, Number.isFinite(config.plinthHeightCm) ? config.plinthHeightCm : S.defaultPlinthCm));
    pushIssue({
      id: 'tv-plinth-range',
      severity: 'error',
      message: `Plinthi (${config.plinthHeightCm} cm) duhet të jetë midis ${S.minPlinthCm} dhe ${S.maxPlinthCm} cm.`,
      fixLabel: `Vendos ${clampedP} cm`,
      applyFix: (cfg) => ({ ...cfg, plinthHeightCm: clampedP }),
    });
  }

  if (config.hasUpperCabinets) {
    if (
      !Number.isFinite(config.upperCabinetDepthCm) ||
      config.upperCabinetDepthCm < S.minUpperDepthCm ||
      config.upperCabinetDepthCm > S.maxUpperDepthCm
    ) {
      const clampedUd = Math.max(S.minUpperDepthCm, Math.min(S.maxUpperDepthCm, Number.isFinite(config.upperCabinetDepthCm) ? config.upperCabinetDepthCm : S.defaultUpperDepthCm));
      pushIssue({
        id: 'tv-upper-depth-range',
        severity: 'error',
        message: `Thellësia e dollapëve të sipërm (${config.upperCabinetDepthCm} cm) duhet të jetë midis ${S.minUpperDepthCm} dhe ${S.maxUpperDepthCm} cm.`,
        fixLabel: `Vendos ${clampedUd} cm`,
        applyFix: (cfg) => ({ ...cfg, upperCabinetDepthCm: clampedUd }),
      });
    }

    if (
      !Number.isFinite(config.upperCabinetHeightCm) ||
      config.upperCabinetHeightCm < S.minUpperHeightCm ||
      config.upperCabinetHeightCm > S.maxUpperHeightCm
    ) {
      const clampedUh = Math.max(S.minUpperHeightCm, Math.min(S.maxUpperHeightCm, Number.isFinite(config.upperCabinetHeightCm) ? config.upperCabinetHeightCm : S.defaultUpperHeightCm));
      pushIssue({
        id: 'tv-upper-height-range',
        severity: 'error',
        message: `Lartësia e dollapëve të sipërm (${config.upperCabinetHeightCm} cm) duhet të jetë midis ${S.minUpperHeightCm} dhe ${S.maxUpperHeightCm} cm.`,
        fixLabel: `Vendos ${clampedUh} cm`,
        applyFix: (cfg) => ({ ...cfg, upperCabinetHeightCm: clampedUh }),
      });
    }

    if (config.upperCabinetDepthCm > config.depthCm) {
      pushIssue({
        id: 'tv-upper-overhang',
        severity: 'warning',
        message: `Dollapët e sipërm (${config.upperCabinetDepthCm} cm) nuk rekomandohet të jenë më të thellë se lowboard-i (${config.depthCm} cm).`,
        fixLabel: `Ul në ${Math.min(S.defaultUpperDepthCm, config.depthCm)} cm`,
        applyFix: (cfg) => ({
          ...cfg,
          upperCabinetDepthCm: Math.min(S.defaultUpperDepthCm, cfg.depthCm),
        }),
      });
    }
  }

  // TV Screen lateral fit check against wall width & acoustic slats zone
  const screen = TV_SCREEN_DIMENSIONS_CM[config.tvScreenSizeInch] ?? TV_SCREEN_DIMENSIONS_CM[65];
  const minRequiredZoneWidthCm = screen.widthCm + 2 * S.tvSideToleranceCm;

  if (config.widthCm < minRequiredZoneWidthCm) {
    pushIssue({
      id: 'tv-width-fit',
      severity: 'error',
      message: `Ekrani ${screen.inch}" (${screen.widthCm} cm + ${2 * S.tvSideToleranceCm} cm tolerancë anësore = ${minRequiredZoneWidthCm} cm) nuk futet në murin ${config.widthCm} cm.`,
      fixLabel: `Zgjero murin në ${minRequiredZoneWidthCm} cm`,
      applyFix: (cfg) => ({
        ...cfg,
        widthCm: minRequiredZoneWidthCm,
        acousticZoneWidthCm: Math.max(cfg.acousticZoneWidthCm, minRequiredZoneWidthCm),
        lowboardBays: rescaleBayWidths(cfg.lowboardBays, minRequiredZoneWidthCm),
        upperBays: rescaleBayWidths(cfg.upperBays, minRequiredZoneWidthCm),
      }),
    });
  } else if (config.hasAcousticSlats) {
    if (config.acousticZoneWidthCm > config.widthCm) {
      pushIssue({
        id: 'tv-acoustic-exceeds-wall',
        severity: 'error',
        message: `Zona e listelave akustike (${config.acousticZoneWidthCm} cm) tejkalon gjerësinë e mobiljes (${config.widthCm} cm).`,
        fixLabel: `Përshtat në ${config.widthCm} cm`,
        applyFix: (cfg) => ({ ...cfg, acousticZoneWidthCm: cfg.widthCm }),
      });
    } else if (config.acousticZoneWidthCm < minRequiredZoneWidthCm) {
      pushIssue({
        id: 'tv-acoustic-zone-too-narrow',
        severity: 'error',
        message: `Zona e listelave akustike (${config.acousticZoneWidthCm} cm) është më e ngushtë se ekrani ${screen.inch}" me tolerancë (${minRequiredZoneWidthCm} cm).`,
        fixLabel: `Zgjero listelat në ${Math.min(config.widthCm, minRequiredZoneWidthCm)} cm`,
        applyFix: (cfg) => ({
          ...cfg,
          acousticZoneWidthCm: Math.min(cfg.widthCm, minRequiredZoneWidthCm),
        }),
      });
    }
  }

  // TV Vertical collision checks (against Lowboard and Upper Cabinets)
  const bounds = computeTvScreenBounds(config);
  const bottomGapCm = Math.round((bounds.tvBottomCm - bounds.lowboardTopCm) * 10) / 10;
  if (bottomGapCm < S.tvMinBottomGapCm) {
    const safeCenterY = Math.round(config.lowboardHeightCm + S.tvRecommendedBottomGapCm + screen.heightCm / 2);
    pushIssue({
      id: 'tv-lowboard-collision',
      severity: 'error',
      message: `Ekrani TV (${bounds.tvBottomCm} cm) përplaset ose është shumë afër lowboard-it (${config.lowboardHeightCm} cm, hapësira ${bottomGapCm} cm < ${S.tvMinBottomGapCm} cm).`,
      fixLabel: `Ngjit qendrën e TV në ${safeCenterY} cm`,
      applyFix: (cfg) => ({
        ...cfg,
        tvMountCenterYCm: Math.round(cfg.lowboardHeightCm + S.tvRecommendedBottomGapCm + screen.heightCm / 2),
      }),
    });
  } else if (bottomGapCm < S.tvRecommendedBottomGapCm) {
    const safeCenterY = Math.round(config.lowboardHeightCm + S.tvRecommendedBottomGapCm + screen.heightCm / 2);
    pushIssue({
      id: 'tv-lowboard-tight',
      severity: 'warning',
      message: `Hapësira mes lowboard-it dhe ekranit TV (${bottomGapCm} cm) është nën rekomandimin ${S.tvRecommendedBottomGapCm} cm për montim kabllosh/soundbar.`,
      fixLabel: `Vendos hapësirë ${S.tvRecommendedBottomGapCm} cm`,
      applyFix: (cfg) => ({
        ...cfg,
        tvMountCenterYCm: safeCenterY,
      }),
    });
  }

  if (config.hasUpperCabinets && bounds.upperBottomCm !== null) {
    const topGapCm = Math.round((bounds.upperBottomCm - bounds.tvTopCm) * 10) / 10;
    if (topGapCm < S.tvMinTopGapCm) {
      const maxAllowedUpperHeight = Math.max(
        S.minUpperHeightCm,
        Math.floor(config.heightCm - (bounds.tvTopCm + S.tvMinTopGapCm))
      );
      pushIssue({
        id: 'tv-upper-collision',
        severity: 'error',
        message: `Ekrani TV (maja ${bounds.tvTopCm} cm) përplaset ose është shumë afër dollapëve të sipërm (baza ${bounds.upperBottomCm} cm, hapësira ${topGapCm} cm < ${S.tvMinTopGapCm} cm).`,
        fixLabel:
          maxAllowedUpperHeight >= S.minUpperHeightCm
            ? `Ul dollapët sipër në ${maxAllowedUpperHeight} cm`
            : 'Çaktivizo dollapët e sipërm',
        applyFix: (cfg) => {
          const targetH = Math.floor(cfg.heightCm - (bounds.tvTopCm + S.tvMinTopGapCm));
          if (targetH >= S.minUpperHeightCm) {
            return {
              ...cfg,
              upperCabinetHeightCm: Math.min(S.maxUpperHeightCm, targetH),
              upperBays: cfg.upperBays.map((u) => ({ ...u, heightCm: Math.min(S.maxUpperHeightCm, targetH) })),
            };
          }
          return { ...cfg, hasUpperCabinets: false };
        },
      });
    }
  }

  // Ergonomic TV Center Height warning
  if (config.tvMountCenterYCm < 90 || config.tvMountCenterYCm > 125) {
    pushIssue({
      id: 'tv-ergonomic-center',
      severity: 'warning',
      message: `Qendra e ekranit TV (${config.tvMountCenterYCm} cm) rekomandohet ergonomikisht midis 90 dhe 125 cm (~105 cm në nivelin e syrit).`,
      fixLabel: 'Vendos 105 cm',
      applyFix: (cfg) => ({ ...cfg, tvMountCenterYCm: 105 }),
    });
  }

  // Bay width sum parity checks
  if (!config.lowboardBays || config.lowboardBays.length === 0) {
    pushIssue({
      id: 'tv-empty-lowboard',
      severity: 'error',
      message: 'Lowboard-i duhet të ketë të paktën 1 ndarje (bay).',
    });
  } else {
    const baySum = config.lowboardBays.reduce((s, b) => s + (b.widthCm || 0), 0);
    if (Math.abs(baySum - config.widthCm) > 0.5) {
      pushIssue({
        id: 'tv-lowboard-sum',
        severity: 'error',
        message: `Shuma e ndarjeve të lowboard-it (${baySum} cm) nuk përputhet me gjerësinë totale (${config.widthCm} cm).`,
        fixLabel: `Përshtat ndarjet në ${config.widthCm} cm`,
        applyFix: (cfg) => ({
          ...cfg,
          lowboardBays: rescaleBayWidths(cfg.lowboardBays, cfg.widthCm),
        }),
      });
    }
  }

  if (config.hasUpperCabinets && config.upperBays.length > 0) {
    const upSum = config.upperBays.reduce((s, b) => s + (b.widthCm || 0), 0);
    if (Math.abs(upSum - config.widthCm) > 0.5) {
      pushIssue({
        id: 'tv-upper-sum',
        severity: 'error',
        message: `Shuma e dollapëve të sipërm (${upSum} cm) nuk përputhet me gjerësinë totale (${config.widthCm} cm).`,
        fixLabel: `Përshtat sipër në ${config.widthCm} cm`,
        applyFix: (cfg) => ({
          ...cfg,
          upperBays: rescaleBayWidths(cfg.upperBays, cfg.widthCm),
        }),
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    issues,
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { UnifiedFooterBar, type UnifiedFooterStat } from './shared/UnifiedFooterBar';

interface BottomActionToolbarProps {
  totalRunLengthCm: number;
  baseModulesCount: number;
  wallModulesCount: number;
  edgeBanding2mmM: number;
  worktopAreaM2: number;
  onBuildIn3dsMax: () => void;
  onOpenBom: () => void;
  onExport2dPdf?: () => void;
  isExporting2dPdf?: boolean;
  isBuilding: boolean;
  /** First validation error; when set the build/BOM buttons explain why they will not run. */
  blockedReason?: string | null;
}

export const BottomActionToolbar: React.FC<BottomActionToolbarProps> = ({
  totalRunLengthCm,
  baseModulesCount,
  wallModulesCount,
  edgeBanding2mmM,
  worktopAreaM2,
  onBuildIn3dsMax,
  onOpenBom,
  onExport2dPdf,
  isExporting2dPdf = false,
  isBuilding,
  blockedReason,
}) => {
  const stats: UnifiedFooterStat[] = [
    {
      label: 'Gjerësia Totale',
      value: `${Number(totalRunLengthCm.toFixed(1))} cm`,
      colorClass: 'text-blue-400 font-bold',
    },
    {
      label: 'Modulet',
      value: `${baseModulesCount} + ${wallModulesCount}`,
      colorClass: 'text-zinc-100',
      hideOnClass: 'hidden sm:inline',
    },
    {
      label: 'Banak',
      value: `${Number(worktopAreaM2.toFixed(2))} m²`,
      colorClass: 'text-amber-400',
      hideOnClass: 'hidden xl:inline',
    },
    {
      label: 'Kantim',
      value: `~${Number(edgeBanding2mmM.toFixed(2))} m`,
      colorClass: 'text-emerald-400',
      hideOnClass: 'hidden lg:inline',
    },
  ];

  return (
    <UnifiedFooterBar
      stats={stats}
      onExport2dPdf={onExport2dPdf}
      isExporting2dPdf={isExporting2dPdf}
      onOpenBom={onOpenBom}
      onBuildIn3dsMax={onBuildIn3dsMax}
      isBuilding={isBuilding}
      blockedReason={blockedReason}
      enableCtrlEnterShortcut
    />
  );
};

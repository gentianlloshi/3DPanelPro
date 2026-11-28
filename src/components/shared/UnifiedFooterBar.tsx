/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { CornerDownLeft, FileDown, FileSpreadsheet, Hammer, Loader2 } from 'lucide-react';
import { AppTooltip } from '../ui/AppTooltip';

export interface UnifiedFooterStat {
  label: string;
  value: string;
  colorClass?: string;
  hideOnClass?: string;
}

export interface UnifiedFooterBarProps {
  stats: UnifiedFooterStat[];
  onExport2dPdf?: () => void;
  isExporting2dPdf?: boolean;
  onOpenBom: () => void;
  onBuildIn3dsMax: () => void;
  isBuilding?: boolean;
  disableBuild?: boolean;
  blockedReason?: string | null;
  buildButtonLabel?: string;
  enableCtrlEnterShortcut?: boolean;
}

const Divider: React.FC = () => <span aria-hidden="true" className="h-3.5 w-px bg-zinc-700" />;

export const UnifiedFooterBar: React.FC<UnifiedFooterBarProps> = ({
  stats,
  onExport2dPdf,
  isExporting2dPdf = false,
  onOpenBom,
  onBuildIn3dsMax,
  isBuilding = false,
  disableBuild = false,
  blockedReason,
  buildButtonLabel = 'Ndërto në 3ds Max',
  enableCtrlEnterShortcut = false,
}) => {
  useEffect(() => {
    if (!enableCtrlEnterShortcut) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.repeat || e.defaultPrevented) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      e.preventDefault();
      onBuildIn3dsMax();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableCtrlEnterShortcut, onBuildIn3dsMax]);

  return (
    <footer className="bg-zinc-950/95 border-t border-zinc-800/90 px-2.5 sm:px-4 py-2 flex items-center justify-between gap-2 sm:gap-4 backdrop-blur-md select-none shrink-0 z-20 flex-wrap sm:flex-nowrap">
      {/* Majtas: Përmbledhja teknike */}
      <div className="flex items-center gap-x-2.5 sm:gap-x-3 gap-y-1 text-[11px] sm:text-xs text-zinc-300 font-mono tabular-nums flex-wrap min-w-0">
        {stats.map((stat, idx) => (
          <React.Fragment key={stat.label}>
            {idx > 0 && (
              <span className={`${stat.hideOnClass ?? 'hidden sm:inline-flex'} items-center`}>
                <Divider />
              </span>
            )}
            <span className={`${stat.hideOnClass ?? ''} whitespace-nowrap`}>
              {stat.label}:{' '}
              <strong className={stat.colorClass ?? 'text-zinc-100 font-semibold'}>
                {stat.value}
              </strong>
            </span>
          </React.Fragment>
        ))}
      </div>

      {/* Djathtas: 3 butonat e unifikuar */}
      <div id="tour-footer-actions" data-tour="step-6" className="flex items-center gap-2 shrink-0 ml-auto">
        {onExport2dPdf && (
          <AppTooltip content="Gjenero skicën teknike 2D në PDF vektorial (White Mode)" side="top">
            <button
              type="button"
              onClick={onExport2dPdf}
              disabled={isExporting2dPdf}
              aria-busy={isExporting2dPdf}
              title="Gjenero PDF skematik 2D në modalitetin White Mode (vektor SVG)"
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-wait text-zinc-200 text-xs font-medium rounded-lg border border-zinc-700 hover:border-zinc-600 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExporting2dPdf ? (
                <Loader2 className="w-4 h-4 text-sky-400 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <FileDown className="w-4 h-4 text-sky-400" aria-hidden="true" />
              )}
              <span>{isExporting2dPdf ? 'Duke eksportuar PDF…' : 'Pamja 2D PDF'}</span>
            </button>
          </AppTooltip>
        )}

        <AppTooltip content="Hap listën e prerjeve, nesting-un dhe preventivin BOM" side="top">
          <button
            type="button"
            onClick={onOpenBom}
            title={blockedReason ?? 'Hap listën e prerjes dhe BOM-in'}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-medium rounded-lg border border-zinc-700 hover:border-zinc-600 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Eksporto BOM</span>
          </button>
        </AppTooltip>

        <AppTooltip content="Ndërto modelin e plotë 3D në 3ds Max" hotkey="Ctrl + Enter" side="top">
          <button
            type="button"
            onClick={onBuildIn3dsMax}
            disabled={isBuilding || disableBuild}
            aria-busy={isBuilding}
            title={blockedReason ?? 'Ndërto në 3ds Max (Ctrl+Enter)'}
            className={`group relative flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-1.5 sm:py-2 text-xs font-medium rounded-lg shadow-lg transition-all whitespace-nowrap shrink-0 ${
              disableBuild && !isBuilding
                ? 'bg-zinc-800 text-zinc-500 border border-zinc-700 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white shadow-blue-600/30 cursor-pointer disabled:opacity-60 disabled:cursor-wait'
            }`}
          >
            {isBuilding ? (
              <Loader2 className="w-4 h-4 text-white animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <Hammer className="w-4 h-4 text-white group-hover:rotate-12 transition-transform motion-reduce:transform-none" aria-hidden="true" />
            )}
            <span aria-live="polite">{isBuilding ? 'Duke pritur 3ds Max…' : buildButtonLabel}</span>
            {!isBuilding && !disableBuild && (
              <span
                aria-hidden="true"
                className="hidden md:flex items-center gap-0.5 text-[11px] font-mono bg-blue-700/80 px-1.5 py-0.5 rounded border border-blue-400/30 text-blue-100 ml-1"
              >
                <span>Ctrl</span>
                <CornerDownLeft className="w-2.5 h-2.5" />
              </span>
            )}
          </button>
        </AppTooltip>
      </div>
    </footer>
  );
};

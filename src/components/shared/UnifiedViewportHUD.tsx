/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Camera,
  Check,
  Copy,
  DoorOpen,
  Eye,
  EyeOff,
  Grid,
  ImageDown,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { AppTooltip } from '../ui/AppTooltip';
import { useViewportKeyboardShortcuts } from '../../hooks/useViewportKeyboardShortcuts';
import {
  computeLensMmFromFov,
  MAX_VIEWPORT_FOV_DEG,
  MIN_VIEWPORT_FOV_DEG,
} from '../../hooks/useViewportFullscreen';

export type ViewportCameraPreset = 'isometric' | 'front' | 'top' | 'side';

export interface UnifiedViewportHUDProps {
  doorsHidden: boolean;
  onToggleDoorsHidden: () => void;
  doorsOpen: boolean;
  onToggleDoorsOpen: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  exportTransparent: boolean;
  onToggleExportTransparent: () => void;
  activeCamPreset?: ViewportCameraPreset;
  onSetCameraPreset: (preset: ViewportCameraPreset) => void;
  onResetCamera?: () => void;
  cameraFov?: number;
  minFov?: number;
  maxFov?: number;
  onChangeCameraFov?: (fov: number) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onOpenAiModal: () => void;
  onExportPng: () => void;
  onCopyPng: () => void;
  isExportingImage?: boolean;
  copiedImage?: boolean;
  disabledExport?: boolean;
  selectedId?: string | null;
  onDeselect?: () => void;
  deselectAriaLabel?: string;
}

const Divider: React.FC = () => (
  <span aria-hidden="true" className="h-4 w-px bg-zinc-700 shrink-0" />
);

export const UnifiedViewportHUD: React.FC<UnifiedViewportHUDProps> = ({
  doorsHidden,
  onToggleDoorsHidden,
  doorsOpen,
  onToggleDoorsOpen,
  showGrid,
  onToggleGrid,
  exportTransparent,
  onToggleExportTransparent,
  activeCamPreset = 'isometric',
  onSetCameraPreset,
  onResetCamera,
  cameraFov,
  minFov = MIN_VIEWPORT_FOV_DEG,
  maxFov = MAX_VIEWPORT_FOV_DEG,
  onChangeCameraFov,
  isFullscreen = false,
  onToggleFullscreen,
  onOpenAiModal,
  onExportPng,
  onCopyPng,
  isExportingImage = false,
  copiedImage = false,
  disabledExport = false,
  selectedId,
  onDeselect,
  deselectAriaLabel = 'Çzgjidh modulin',
}) => {
  const exportDisabled = isExportingImage || disabledExport;

  useViewportKeyboardShortcuts({
    onToggleHideDoors: onToggleDoorsHidden,
    onToggleOpenDoors: onToggleDoorsOpen,
  });

  return (
    <div
      id="tour-viewport-hud"
      data-tour="step-3"
      data-testid="unified-viewport-hud"
      className="absolute top-3 right-3 flex items-center gap-1.5 z-20 backdrop-blur-md bg-zinc-900/80 p-1.5 rounded-xl border border-zinc-700/60 shadow-xl flex-wrap justify-end max-w-[calc(100%-1.5rem)] pointer-events-auto select-none"
    >
      {/* 1. Gjendja e dyerve */}
      <AppTooltip
        content={doorsHidden ? 'Shfaq Dyert në skenën 3D' : 'Fshih Dyert për të parë strukturën e brendshme'}
        hotkey="H"
        side="bottom"
      >
        <button
          type="button"
          onClick={onToggleDoorsHidden}
          aria-pressed={doorsHidden}
          title={doorsHidden ? 'Shfaq Dyert' : 'Fshih Dyert'}
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
            doorsHidden
              ? 'bg-amber-600 border-amber-500 text-white shadow-sm'
              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white'
          }`}
        >
          {doorsHidden ? (
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{doorsHidden ? 'Shfaq Dyert' : 'Fshih Dyert'}</span>
        </button>
      </AppTooltip>

      <AppTooltip
        content={doorsOpen ? 'Mbyll dyert dhe sirtarët' : 'Hap dyert dhe sirtarët për inspektimin e brendshëm'}
        hotkey="Space"
        side="bottom"
      >
        <button
          type="button"
          onClick={onToggleDoorsOpen}
          aria-pressed={doorsOpen}
          disabled={doorsHidden}
          title={doorsOpen ? 'Mbyll Dyert' : 'Hap Dyert (Brendësia)'}
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer ${
            doorsOpen
              ? 'bg-cyan-600 border-cyan-500 text-white shadow-sm'
              : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white'
          }`}
        >
          <DoorOpen className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{doorsOpen ? 'Mbyll Dyert' : 'Hap Dyert (Brendësia)'}</span>
        </button>
      </AppTooltip>

      <Divider />

      {/* 2. Mjedisi 3D */}
      <AppTooltip content="Shfaq ose fshih rrjetën e dyshemesë" side="bottom">
        <button
          type="button"
          onClick={onToggleGrid}
          aria-pressed={showGrid}
          title="Shfaq ose fshih rrjetën e dyshemesë"
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
            showGrid
              ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white'
              : 'bg-sky-600/20 border-sky-500/50 text-sky-300'
          }`}
        >
          <Grid className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{showGrid ? 'Rrjeta' : 'Pa Rrjetë'}</span>
        </button>
      </AppTooltip>

      <AppTooltip
        content={exportTransparent ? 'Sfond Transparent për AI (pa sfond)' : 'Sfond Studioje (Gri)'}
        side="bottom"
      >
        <button
          type="button"
          onClick={onToggleExportTransparent}
          aria-pressed={exportTransparent}
          aria-label="Sfondi i eksportit"
          title={
            exportTransparent
              ? 'Sfondi i eksportit: Transparent (pa sfond, gati për AI).'
              : 'Sfondi i eksportit: Studio (Gri).'
          }
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
            exportTransparent
              ? 'bg-purple-950/70 border-purple-500/70 text-purple-200 hover:bg-purple-900/60'
              : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-purple-400" aria-hidden="true" />
          <span>{exportTransparent ? 'Sfond Transparent' : 'Sfond Studio'}</span>
        </button>
      </AppTooltip>

      {onDeselect && (
        <button
          type="button"
          onClick={onDeselect}
          disabled={!selectedId}
          aria-label={deselectAriaLabel}
          title={selectedId ? 'Hiq zgjedhjen (Deselect)' : 'Asnjë element nuk është i zgjedhur'}
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
            selectedId
              ? 'bg-amber-600/20 border-amber-500/60 text-amber-200 hover:bg-amber-600/30 cursor-pointer'
              : 'bg-zinc-950 border-zinc-800 text-zinc-500 opacity-50 cursor-not-allowed'
          }`}
        >
          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Çzgjidh</span>
        </button>
      )}

      <Divider />

      {/* 3. Kamera & Orientimi */}
      <div className="flex items-center gap-0.5 bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
        <button
          type="button"
          onClick={() => onSetCameraPreset('isometric')}
          className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            activeCamPreset === 'isometric' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Izometrike
        </button>
        <button
          type="button"
          onClick={() => onSetCameraPreset('front')}
          className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            activeCamPreset === 'front' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Ballore (Front)
        </button>
        <button
          type="button"
          onClick={() => onSetCameraPreset('top')}
          className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            activeCamPreset === 'top' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          nga Lart (Top)
        </button>
        <button
          type="button"
          onClick={() => onSetCameraPreset('side')}
          className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            activeCamPreset === 'side' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Anësore (Side)
        </button>
        <button
          type="button"
          onClick={onResetCamera ?? (() => onSetCameraPreset('isometric'))}
          aria-label="Rivendos Kamerën"
          title="Rivendos Kamerën"
          className="inline-flex items-center gap-1 px-1.5 py-1 text-xs text-zinc-300 hover:text-white rounded hover:bg-zinc-800 ml-0.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden 2xl:inline">Rivendos Kamerën</span>
        </button>

        {typeof cameraFov === 'number' && onChangeCameraFov && (
          <div
            className="flex items-center gap-1.5 ml-1 pl-1.5 border-l border-zinc-700/80"
            title="Ndrysho këndin e kamerës (FOV / Gjatesia Fokale)"
          >
            <Camera className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">FOV</span>
            <input
              type="range"
              min={minFov}
              max={maxFov}
              step={1}
              value={cameraFov}
              onChange={(e) => onChangeCameraFov(Number(e.target.value))}
              aria-label="Këndi i Kamerës (FOV)"
              className="w-16 sm:w-20 accent-sky-500 cursor-pointer h-1.5"
            />
            <span className="text-[11px] font-mono text-zinc-200 tabular-nums whitespace-nowrap">
              {cameraFov}° · ~{computeLensMmFromFov(cameraFov)}mm
            </span>
          </div>
        )}
      </div>

      <Divider />

      {/* 4. Eksportet e Shpejta */}
      <div className="flex items-center gap-1">
        <AppTooltip
          content="Gjeneron prompt fotorealist me stil luksoz dhe kënd të kyçur të kamerës"
          side="bottom"
        >
          <button
            type="button"
            onClick={onOpenAiModal}
            disabled={exportDisabled}
            aria-label="Eksporto për AI (Prompt & PNG)"
            title="Gjenero prompt arkitekturor deterministik dhe shkarko PNG transparente për AI"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-gradient-to-r from-indigo-600 to-rose-600 hover:from-indigo-500 hover:to-rose-500 disabled:opacity-45 disabled:cursor-not-allowed text-white shadow-sm transition-all whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Eksporto për AI ✨</span>
          </button>
        </AppTooltip>

        <AppTooltip content="Shkarko imazhin 3D PNG me rezolucion HD" side="bottom">
          <button
            type="button"
            onClick={onExportPng}
            disabled={exportDisabled}
            aria-label="Eksporto Pamjen 3D si Imazh (PNG)"
            title={
              exportTransparent
                ? 'Shkarko pamjen 3D si imazh PNG me sfond transparent'
                : 'Shkarko pamjen 3D si imazh PNG me sfond studioje'
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed text-white shadow-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <ImageDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isExportingImage
                ? 'Duke eksportuar...'
                : exportTransparent
                  ? 'Eksporto PNG (Transparent)'
                  : 'Eksporto PNG'}
            </span>
          </button>
        </AppTooltip>

        <AppTooltip content="Kopjo imazhin PNG në clipboard" side="bottom">
          <button
            type="button"
            onClick={onCopyPng}
            disabled={exportDisabled}
            aria-label="Kopjo imazhin 3D për AI"
            title="Kopjo imazhin 3D PNG në clipboard (Ctrl+V)"
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-45 disabled:cursor-not-allowed text-zinc-100 border border-zinc-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedImage ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            )}
            <span>{copiedImage ? 'U kopjua ✓' : 'Kopjo'}</span>
          </button>
        </AppTooltip>

        {onToggleFullscreen && (
          <AppTooltip
            content={
              isFullscreen
                ? 'Dil nga modaliteti Ekran i Plotë (Esc)'
                : 'Hap pamjen 3D në Ekran të Plotë për screenshot me rezolucion 4K'
            }
            side="bottom"
          >
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Dil nga Ekrani i Plotë' : 'Ekran i Plotë'}
              aria-pressed={isFullscreen}
              title={isFullscreen ? 'Dil nga Ekrani i Plotë (Esc)' : 'Ekran i Plotë (Rezolucion i Lartë)'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                isFullscreen
                  ? 'bg-amber-600 hover:bg-amber-500 text-white border-amber-500'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border-zinc-700'
              }`}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              )}
              <span>{isFullscreen ? 'Dil' : 'Ekran i Plotë'}</span>
            </button>
          </AppTooltip>
        )}
      </div>
    </div>
  );
};

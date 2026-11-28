/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { NumberField } from '../NumberField';
import {
  CABINET_MATERIALS,
  CabinetMaterial,
} from '../../types/kitchen';
import {
  WARDROBE_DOOR_STYLE_LABELS,
  WARDROBE_DOOR_SYSTEM_LABELS,
  WARDROBE_HANDLE_METAS,
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeDoorStyle,
  WardrobeDoorSystem,
  WardrobeHandleType,
  WardrobeLayoutShape,
} from '../../types/wardrobe';
import { WARDROBE_PRESETS, type WardrobePresetMeta } from '../../config/wardrobePresets';
import type { CustomWardrobePreset } from '../../services/wardrobeStorage';
import {
  Home,
  Undo2,
  Redo2,
  BookOpen,
  ChevronDown,
  Ruler,
  Maximize,
  Check,
  BookmarkPlus,
  Trash2,
  HelpCircle,
} from 'lucide-react';
import { AppTooltip } from '../ui/AppTooltip';

interface WardrobeHeaderProps {
  onBackToHome: () => void;
  totalRunLengthCm: number;
  wallLengthCm: number;
  onUpdateWallLength: (val: number) => void;
  roomHeightCm: number;
  onUpdateRoomHeight: (val: number) => void;
  layoutShape: WardrobeLayoutShape;
  onUpdateLayoutShape: (shape: WardrobeLayoutShape) => void;
  globalDoorSystem: WardrobeDoorSystem;
  onUpdateGlobalDoorSystem: (sys: WardrobeDoorSystem) => void;
  globalDoorStyle: WardrobeDoorStyle;
  onUpdateGlobalDoorStyle: (style: WardrobeDoorStyle) => void;
  globalHandle: WardrobeHandleType;
  onUpdateGlobalHandle: (handle: WardrobeHandleType) => void;
  globalMaterial: CabinetMaterial;
  onUpdateGlobalMaterial: (mat: CabinetMaterial) => void;
  onFitWall: () => void;
  onFitWallPreviewChange?: (previewActive: boolean) => void;
  activePresetId?: string | null;
  customPresets?: CustomWardrobePreset[];
  onLoadPreset: (preset: WardrobePresetMeta) => void;
  onLoadCustomPreset?: (preset: CustomWardrobePreset) => void;
  onSaveCustomPreset?: (title: string) => void;
  onDeleteCustomPreset?: (id: string) => void;
  onSaveProject: () => void;
  onOpenProject: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  isWebView2Available: boolean;
  onOpenBridgeConsole: () => void;
  onOpenUserGuide?: () => void;
}

export const WardrobeHeader: React.FC<WardrobeHeaderProps> = ({
  onBackToHome,
  totalRunLengthCm,
  wallLengthCm,
  onUpdateWallLength,
  roomHeightCm,
  onUpdateRoomHeight,
  layoutShape,
  onUpdateLayoutShape,
  globalDoorSystem,
  onUpdateGlobalDoorSystem,
  globalDoorStyle,
  onUpdateGlobalDoorStyle,
  globalHandle,
  onUpdateGlobalHandle,
  globalMaterial,
  onUpdateGlobalMaterial,
  onFitWall,
  onFitWallPreviewChange,
  activePresetId = null,
  customPresets = [],
  onLoadPreset,
  onLoadCustomPreset,
  onSaveCustomPreset,
  onDeleteCustomPreset,
  onSaveProject,
  onOpenProject,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  isWebView2Available,
  onOpenBridgeConsole,
  onOpenUserGuide,
}) => {
  const [showPresets, setShowPresets] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const presetsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showPresets) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPresets(false);
    };
    const onDown = (e: MouseEvent) => {
      if (presetsRef.current && !presetsRef.current.contains(e.target as Node)) {
        setShowPresets(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [showPresets]);

  return (
    <header className="bg-zinc-950 border-b border-zinc-800 px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-1.5 sm:gap-2 select-none shrink-0 z-30 flex-wrap xl:flex-nowrap">
      {/* Brand & Project Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
        <button
          type="button"
          onClick={onBackToHome}
          aria-label="Kthehu në Home"
          title="Kthehu te zgjedhja e moduleve (Home)"
          className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1 text-xs font-medium text-zinc-200 bg-zinc-900 border border-zinc-700 rounded hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Home className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
          <span className="hidden sm:inline">Home</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center font-black text-white text-xs shadow-md shadow-blue-500/20 tracking-tighter shrink-0">
            3D
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-bold tracking-tight text-zinc-100 whitespace-nowrap">
              3DPanel
            </span>
            <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 whitespace-nowrap">
              Dollap v2
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Projekti i Dollapit">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Anulo (Ctrl+Z)"
            title="Anulo (Ctrl+Z)"
            className="p-1.5 text-zinc-300 border border-zinc-700 rounded hover:bg-zinc-800 disabled:opacity-40 shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Ribëj (Ctrl+Y)"
            title="Ribëj (Ctrl+Y)"
            className="p-1.5 text-zinc-300 border border-zinc-700 rounded hover:bg-zinc-800 disabled:opacity-40 shrink-0"
          >
            <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onSaveProject}
            title="Ruaj projektin e dollapit si JSON (3dpanel.wardrobe.v1)"
            className="text-xs text-zinc-300 border border-zinc-700 rounded px-2 py-1 hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <span className="hidden md:inline">Ruaj JSON</span>
            <span className="md:hidden">Ruaj</span>
          </button>
          <button
            type="button"
            onClick={onOpenProject}
            title="Hap një projekt dollapi nga skedari JSON"
            className="text-xs text-zinc-300 border border-zinc-700 rounded px-2 py-1 hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <span className="hidden md:inline">Hap JSON</span>
            <span className="md:hidden">Hap</span>
          </button>
        </div>

        {/* Presets dropdown */}
        <div className="relative" ref={presetsRef}>
          <button
            type="button"
            onClick={() => setShowPresets((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-amber-300 rounded-lg border border-amber-500/30 transition-colors"
            title="Ngarko preset-e të gatshme ose ruaj preset custom"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Preset-et</span>
            {activePresetId && (
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400" aria-hidden="true" />
            )}
            <ChevronDown className="w-3 h-3" />
          </button>
          {showPresets && (
            <div className="absolute left-0 mt-2 w-[min(24rem,calc(100vw-1.5rem))] max-h-[75vh] overflow-y-auto bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl p-2.5 z-50 space-y-2">
              {onSaveCustomPreset && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customTitle.trim()) return;
                    onSaveCustomPreset(customTitle.trim());
                    setCustomTitle('');
                  }}
                  className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Ruaj modelin aktual si Preset Custom</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label="Emri i presetit custom të dollapit"
                      placeholder="p.sh. Dollapi im 240cm..."
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      className="flex-1 px-2 py-1 text-xs bg-zinc-900 border border-zinc-700 rounded text-zinc-100 placeholder:text-zinc-500"
                    />
                    <button
                      type="submit"
                      disabled={!customTitle.trim()}
                      className="px-2.5 py-1 text-xs font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
                    >
                      Ruaj
                    </button>
                  </div>
                </form>
              )}

              {customPresets.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2 py-1 text-[11px] font-semibold text-zinc-400 border-b border-zinc-800">
                    Preset-et e Mia (Custom)
                  </div>
                  {customPresets.map((cp) => {
                    const isActive = activePresetId === cp.id;
                    return (
                      <div
                        key={cp.id}
                        className={`flex items-center gap-1 rounded-lg border transition-colors ${
                          isActive
                            ? 'bg-blue-600/15 border-blue-500/60'
                            : 'border-transparent hover:bg-zinc-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onLoadCustomPreset?.(cp);
                            setShowPresets(false);
                          }}
                          aria-pressed={isActive}
                          className="flex-1 text-left p-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-zinc-100">{cp.title}</span>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-300 bg-blue-500/20 px-1.5 py-0.5 rounded">
                                <Check className="w-3 h-3" />
                                Zgjedhur
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-0.5">{cp.description}</div>
                        </button>
                        {onDeleteCustomPreset && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomPreset(cp.id)}
                            aria-label={`Fshi presetin ${cp.title}`}
                            title="Fshi presetin custom"
                            className="p-1.5 mr-1 text-zinc-400 hover:text-red-400 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1">
                <div className="px-2 py-1 text-[11px] font-semibold text-zinc-400 border-b border-zinc-800">
                  Preset-et Bazë &amp; Skenarët Referencë (WS01–WS10)
                </div>
                {WARDROBE_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onLoadPreset(preset);
                        setShowPresets(false);
                      }}
                      aria-pressed={isActive}
                      className={`w-full text-left p-2 rounded-lg border transition-colors ${
                        isActive
                          ? 'bg-blue-600/15 border-blue-500/60'
                          : 'border-transparent hover:bg-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-100">{preset.title}</span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-300 bg-blue-500/20 px-1.5 py-0.5 rounded shrink-0">
                            <Check className="w-3 h-3" />
                            Zgjedhur
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">{preset.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenBridgeConsole}
          className={`hidden xl:flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded-full border transition-colors ${
            isWebView2Available
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
          }`}
        >
          <span>{isWebView2Available ? '3ds Max v2' : 'DEMO (pa host)'}</span>
        </button>
      </div>

      {/* Center / Right Global Wardrobe Controls */}
      <div className="flex items-center gap-1.5 flex-wrap xl:flex-nowrap overflow-x-auto no-scrollbar max-w-full">
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
          <Ruler className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
          <span className="font-mono text-xs font-bold text-blue-400 tabular-nums">{totalRunLengthCm} cm</span>
        </div>

        {/* Wall Length & Fit */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
          <label htmlFor="wardrobe-wall-length" className="text-xs text-zinc-400">Muri:</label>
          <NumberField
            id="wardrobe-wall-length"
            ariaLabel="Gjatësia e murit në cm"
            min={60}
            max={1000}
            step={5}
            value={wallLengthCm}
            onCommit={onUpdateWallLength}
            className="w-12 sm:w-14 px-1 py-0.5 bg-zinc-950 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
          />
          <span className="text-[11px] text-zinc-400 hidden sm:inline">cm</span>
          <button
            type="button"
            onClick={onFitWall}
            onMouseEnter={() => onFitWallPreviewChange?.(true)}
            onMouseLeave={() => onFitWallPreviewChange?.(false)}
            onFocus={() => onFitWallPreviewChange?.(true)}
            onBlur={() => onFitWallPreviewChange?.(false)}
            className="flex items-center gap-1 px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium rounded border border-zinc-700 whitespace-nowrap"
            title="Puthit modulet me gjatësinë e murit"
          >
            <Maximize className="w-3 h-3 text-amber-400" aria-hidden="true" />
            <span>Puthit me Murin</span>
          </button>
        </div>

        {/* Room Height */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
          <label htmlFor="wardrobe-room-height" className="text-xs text-zinc-400">Dhoma:</label>
          <NumberField
            id="wardrobe-room-height"
            ariaLabel="Lartësia e dhomës në cm"
            min={WARDROBE_PRODUCTION_STANDARDS.minHeightCm}
            max={340}
            step={5}
            value={roomHeightCm}
            onCommit={onUpdateRoomHeight}
            className="w-12 px-1 py-0.5 bg-zinc-950 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
          />
          <span className="text-[11px] text-zinc-400">cm</span>
        </div>

        {/* Shape */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
          <label htmlFor="wardrobe-shape-select" className="text-xs text-zinc-400">Forma:</label>
          <select
            id="wardrobe-shape-select"
            aria-label="Forma e dollapit"
            value={layoutShape}
            onChange={(e) => onUpdateLayoutShape(e.target.value as WardrobeLayoutShape)}
            className="bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-0.5 px-1.5 rounded"
          >
            <option value="Straight">E Drejtë</option>
            <option value="LShape">Formë L</option>
            <option value="UShape">Formë U</option>
          </select>
        </div>

        {/* Door System */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
          <label htmlFor="wardrobe-door-system" className="text-xs text-zinc-400">Dyer:</label>
          <select
            id="wardrobe-door-system"
            aria-label="Sistemi global i dyerve"
            value={globalDoorSystem}
            onChange={(e) => onUpdateGlobalDoorSystem(e.target.value as WardrobeDoorSystem)}
            className="bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-0.5 px-1.5 rounded"
          >
            {(Object.keys(WARDROBE_DOOR_SYSTEM_LABELS) as WardrobeDoorSystem[]).map((k) => (
              <option key={k} value={k}>
                {WARDROBE_DOOR_SYSTEM_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        {/* Door Style */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
          <label htmlFor="wardrobe-door-style" className="text-xs text-zinc-400">Stili:</label>
          <select
            id="wardrobe-door-style"
            aria-label="Stili global i kanatave"
            value={globalDoorStyle}
            onChange={(e) => onUpdateGlobalDoorStyle(e.target.value as WardrobeDoorStyle)}
            className="bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-0.5 px-1.5 rounded"
          >
            {(Object.keys(WARDROBE_DOOR_STYLE_LABELS) as WardrobeDoorStyle[]).map((k) => (
              <option key={k} value={k}>
                {WARDROBE_DOOR_STYLE_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        {/* Global Handle */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
          <label htmlFor="wardrobe-handle-select" className="text-xs text-zinc-400">Dorezat:</label>
          <select
            id="wardrobe-handle-select"
            aria-label="Dorezat globale"
            value={globalHandle}
            onChange={(e) => onUpdateGlobalHandle(e.target.value as WardrobeHandleType)}
            className="bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-0.5 px-1.5 rounded"
          >
            {(Object.keys(WARDROBE_HANDLE_METAS) as WardrobeHandleType[]).map((hk) => (
              <option key={hk} value={hk}>
                {WARDROBE_HANDLE_METAS[hk].label}
              </option>
            ))}
          </select>
        </div>

        {/* Global Material */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg shrink-0 whitespace-nowrap">
          <label htmlFor="wardrobe-material-select" className="text-xs text-zinc-400">Materiali:</label>
          <select
            id="wardrobe-material-select"
            aria-label="Materiali global"
            value={globalMaterial}
            onChange={(e) => onUpdateGlobalMaterial(e.target.value as CabinetMaterial)}
            className="bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-0.5 px-1.5 rounded"
          >
            {(Object.keys(CABINET_MATERIALS) as CabinetMaterial[]).map((mk) => (
              <option key={mk} value={mk}>
                {CABINET_MATERIALS[mk].name}
              </option>
            ))}
          </select>
        </div>

        {onOpenUserGuide && (
          <AppTooltip content="Manuali Teknik & Ndihmë" hotkey="F1 / ?" side="bottom">
            <button
              type="button"
              onClick={onOpenUserGuide}
              aria-label="Ndihmë dhe Manuali Teknik"
              className="p-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              <HelpCircle className="w-4 h-4 text-blue-400" aria-hidden="true" />
            </button>
          </AppTooltip>
        )}
      </div>
    </header>
  );
};

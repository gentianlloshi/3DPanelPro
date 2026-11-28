/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { NumberField } from './NumberField';
import {
  DoorStyle,
  HandleType,
  KitchenLayoutShape,
  CornerVariant,
  PlinthVariant,
  WorktopMaterial,
  BacksplashMaterial,
  GolaConfig,
  GolaVariant,
  GolaFinish,
  GolaRunMode,
  DEFAULT_GOLA_CONFIG,
  GOLA_VARIANT_METAS,
  GOLA_FINISH_METAS,
  HANDLE_METAS,
  CATALOG_CONFIG,
  RULES_CONFIG,
} from '../types/kitchen';
import { REFERENCE_SCENARIOS, type ReferenceScenarioMeta } from '../config/referenceScenarios';
import type { CustomKitchenPreset } from '../services/projectStorage';
import {
  Ruler,
  Maximize,
  MoveHorizontal,
  Equal,
  Undo2,
  Redo2,
  SlidersHorizontal,
  ChevronDown,
  BookOpen,
  Home,
  Check,
  BookmarkPlus,
  Trash2,
  HelpCircle,
} from 'lucide-react';
import { AppTooltip } from './ui/AppTooltip';

interface HeaderProps {
  layoutShape: KitchenLayoutShape;
  onUpdateLayoutShape: (shape: KitchenLayoutShape) => void;
  cornerAB: CornerVariant;
  onUpdateCornerAB: (variant: CornerVariant) => void;
  cornerAC: CornerVariant;
  onUpdateCornerAC: (variant: CornerVariant) => void;
  totalRunLengthCm: number;
  wallLengthCm: number;
  onUpdateWallLength: (val: number) => void;
  onFitWallFillers: () => void;
  onOpenStretchModal?: () => void;
  onEqualizeWidths: () => void;
  globalHandle: HandleType;
  onUpdateGlobalHandle: (handle: HandleType) => void;
  globalGolaConfig?: GolaConfig;
  onUpdateGlobalGolaConfig?: (cfg: GolaConfig) => void;
  globalDoorStyle: DoorStyle;
  onUpdateGlobalDoorStyle: (style: DoorStyle) => void;
  plinthHeightCm: number;
  onUpdatePlinthHeight: (val: number) => void;
  plinthVariant: PlinthVariant;
  onUpdatePlinthVariant: (variant: PlinthVariant) => void;
  worktopThicknessCm: number;
  onUpdateWorktopThickness: (val: number) => void;
  worktopMaterial: WorktopMaterial;
  onUpdateWorktopMaterial: (mat: WorktopMaterial) => void;
  backsplashMode: 'to_wall' | 'to_ceiling';
  onUpdateBacksplashMode: (mode: 'to_wall' | 'to_ceiling') => void;
  ceilingHeightCm: number;
  onUpdateCeilingHeight: (val: number) => void;
  tallDepthCm: 56 | 58;
  onUpdateTallDepth: (val: 56 | 58) => void;
  topBoxEnabled: boolean;
  onToggleTopBox: (enabled: boolean) => void;
  corniceEnabled: boolean;
  onToggleCornice: (enabled: boolean) => void;
  isWebView2Available: boolean;
  onOpenBridgeConsole: () => void;
  onSaveProject: () => void;
  onOpenProject: () => void;
  activePresetId?: string | null;
  customPresets?: CustomKitchenPreset[];
  onLoadScenario: (scenario: ReferenceScenarioMeta) => void;
  onLoadCustomPreset?: (preset: CustomKitchenPreset) => void;
  onSaveCustomPreset?: (title: string) => void;
  onDeleteCustomPreset?: (id: string) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onBackToHome?: () => void;
  onOpenHelp?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  layoutShape,
  onUpdateLayoutShape,
  cornerAB,
  onUpdateCornerAB,
  cornerAC,
  onUpdateCornerAC,
  totalRunLengthCm,
  wallLengthCm,
  onUpdateWallLength,
  onFitWallFillers,
  onOpenStretchModal,
  onEqualizeWidths,
  globalHandle,
  onUpdateGlobalHandle,
  globalGolaConfig = DEFAULT_GOLA_CONFIG,
  onUpdateGlobalGolaConfig,
  globalDoorStyle,
  onUpdateGlobalDoorStyle,
  plinthHeightCm,
  onUpdatePlinthHeight,
  plinthVariant,
  onUpdatePlinthVariant,
  worktopThicknessCm,
  onUpdateWorktopThickness,
  worktopMaterial,
  onUpdateWorktopMaterial,
  backsplashMode,
  onUpdateBacksplashMode,
  ceilingHeightCm,
  onUpdateCeilingHeight,
  tallDepthCm,
  onUpdateTallDepth,
  topBoxEnabled,
  onToggleTopBox,
  corniceEnabled,
  onToggleCornice,
  isWebView2Available,
  onOpenBridgeConsole,
  onSaveProject,
  onOpenProject,
  activePresetId = null,
  customPresets = [],
  onLoadScenario,
  onLoadCustomPreset,
  onSaveCustomPreset,
  onDeleteCustomPreset,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onBackToHome,
  onOpenHelp,
}) => {
  const [showSettingsDropdown, setShowSettingsDropdown] = useState(false);
  const [showScenariosDropdown, setShowScenariosDropdown] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const settingsRef = useRef<HTMLDivElement>(null);
  const scenariosRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showSettingsDropdown && !showScenariosDropdown) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSettingsDropdown(false);
        setShowScenariosDropdown(false);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setShowSettingsDropdown(false);
      }
      if (scenariosRef.current && !scenariosRef.current.contains(e.target as Node)) {
        setShowScenariosDropdown(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [showSettingsDropdown, showScenariosDropdown]);

  return (
    <header className="bg-zinc-950 border-b border-zinc-800 px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-x-2 gap-y-1.5 select-none shrink-0 z-30 flex-wrap xl:flex-nowrap">
      {/* Brand & Project Zone */}
      <div id="tour-module-selector" data-tour="step-1" className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
        {onBackToHome && (
          <button
            type="button"
            onClick={onBackToHome}
            aria-label="Kthehu në Home"
            title="Kthehu te zgjedhja e moduleve (Home)"
            className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-zinc-200 bg-zinc-900 border border-zinc-700 rounded hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Home className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            <span className="hidden sm:inline">Home</span>
          </button>
        )}
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 sm:w-7 sm:h-7 rounded bg-blue-600 flex items-center justify-center font-black text-white text-[11px] sm:text-xs shadow-md shadow-blue-500/20 tracking-tighter shrink-0">
            3D
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-bold tracking-tight text-zinc-100 whitespace-nowrap">
              3DPanel
            </span>
            <span className="hidden sm:inline text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
              v2
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Projekti">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Anulo (Ctrl+Z)"
            title="Anulo (Ctrl+Z)"
            className="p-1.5 text-zinc-300 border border-zinc-700 rounded hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Ribëj (Ctrl+Y)"
            title="Ribëj (Ctrl+Y)"
            className="p-1.5 text-zinc-300 border border-zinc-700 rounded hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent shrink-0"
          >
            <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            onClick={onSaveProject}
            title="Ruaj projektin si skedar JSON (schema 3dpanel.kitchen.v2)"
            className="text-xs text-zinc-300 border border-zinc-700 rounded px-2 py-1 hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <span className="hidden md:inline">Ruaj JSON</span>
            <span className="md:hidden">Ruaj</span>
          </button>
          <button
            onClick={onOpenProject}
            title="Hap një projekt nga skedari JSON"
            className="text-xs text-zinc-300 border border-zinc-700 rounded px-2 py-1 hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <span className="hidden md:inline">Hap JSON</span>
            <span className="md:hidden">Hap</span>
          </button>
        </div>

        {/* K01-K08 & Custom Kitchen Presets Dropdown */}
        <div className="relative" ref={scenariosRef}>
          <button
            type="button"
            onClick={() => setShowScenariosDropdown((v) => !v)}
            className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-amber-300 rounded-lg border border-amber-500/30 transition-colors whitespace-nowrap shrink-0"
            title="Ngarko preset-e të gatshme K01–K08 ose ruaj preset custom"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden 2xl:inline">Preset-et · K01–K08</span>
            <span className="2xl:hidden">Preset-et</span>
            {activePresetId && (
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400" aria-hidden="true" />
            )}
            <ChevronDown className="w-3 h-3" />
          </button>
          {showScenariosDropdown && (
            <div className="absolute left-0 mt-2 w-[min(24rem,calc(100vw-1.5rem))] bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl p-2.5 z-50 space-y-2 max-h-[75vh] overflow-y-auto">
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
                      aria-label="Emri i presetit custom të kuzhinës"
                      placeholder="p.sh. Kuzhina ime 320cm..."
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
                            setShowScenariosDropdown(false);
                          }}
                          aria-pressed={isActive}
                          className="flex-1 text-left p-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-zinc-100">{cp.title}</span>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-300 bg-blue-500/20 px-1.5 py-0.5 rounded shrink-0">
                                <Check className="w-3 h-3" />
                                Zgjedhur
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-400 leading-snug mt-0.5">{cp.description}</div>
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
                  Preset-et Referencë (§1.2 · K01–K08)
                </div>
                {REFERENCE_SCENARIOS.map((sc) => {
                  const isActive = activePresetId === sc.id;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        onLoadScenario(sc);
                        setShowScenariosDropdown(false);
                      }}
                      aria-pressed={isActive}
                      className={`w-full text-left p-2 rounded-lg border transition-colors ${
                        isActive
                          ? 'bg-blue-600/15 border-blue-500/60'
                          : 'border-transparent hover:bg-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-100">{sc.title}</span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-300 bg-blue-500/20 px-1.5 py-0.5 rounded shrink-0">
                            <Check className="w-3 h-3" />
                            Zgjedhur
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 leading-snug mt-0.5">{sc.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bridge connection pill (visible DEMO state outside host per §5.1) */}
        <button
          onClick={onOpenBridgeConsole}
          className={`hidden 2xl:flex items-center gap-1.5 text-[11px] font-mono px-2 py-0.5 rounded-full border transition-colors whitespace-nowrap shrink-0 ${
            isWebView2Available
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
          }`}
          title="Kliko për të hapur Bridge Monitor (3dpanel.msg.v2)"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isWebView2Available ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          <span>{isWebView2Available ? '3ds Max v2' : 'DEMO (pa host)'}</span>
        </button>
      </div>

      {/* Center Global Indicators & Actions */}
      <div className="flex items-center gap-1.5 flex-wrap xl:flex-nowrap justify-start sm:justify-center min-w-0 max-w-full overflow-x-auto no-scrollbar py-0.5">
        {/* Total Run Length Display */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg whitespace-nowrap shrink-0">
          <Ruler className="w-3.5 h-3.5 text-blue-400" />
          <span className="hidden 2xl:inline text-xs text-zinc-400">Gjatësia:</span>
          <span className="font-mono text-xs font-bold text-blue-400 tabular-nums">
            {totalRunLengthCm} cm
          </span>
        </div>

        {/* Wall Length Input & Fit Button */}
        <div id="tour-wall-dimensions" data-tour="step-2" className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg">
          <label htmlFor="wall-length-input" className="text-xs text-zinc-400">Muri:</label>
          <div className="flex items-center font-mono">
            <NumberField
              id="wall-length-input"
              ariaLabel="Gjatësia e murit në cm"
              min={100}
              max={1000}
              step={5}
              value={wallLengthCm}
              onCommit={onUpdateWallLength}
              className="w-14 px-1 py-0.5 bg-zinc-950 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100 focus:border-blue-500 focus:outline-none"
            />
            <span className="text-zinc-400 text-xs ml-1">cm</span>
          </div>

          <button
            onClick={onFitWallFillers}
            className="flex items-center gap-1 px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium rounded border border-zinc-700 transition-colors"
            title="Llogarit diferencën me murin dhe shton fasha muri (fillers)"
          >
            <Maximize className="w-3 h-3 text-amber-400" />
            <span className="whitespace-nowrap">Puthit</span>
          </button>

          {onOpenStretchModal && (
            <AppTooltip
              content="Përshtat automatikisht gjerësinë e moduleve me dimensionin e murit"
              side="bottom"
            >
              <button
                type="button"
                onClick={onOpenStretchModal}
                title="Puthit gjerësitë e moduleve me gjatësinë e murit (Stretch)"
                className="flex items-center gap-1 px-2 py-0.5 bg-cyan-600/15 hover:bg-cyan-600/25 text-cyan-200 text-xs font-medium rounded border border-cyan-500/40 transition-colors whitespace-nowrap cursor-pointer"
              >
                <MoveHorizontal className="w-3 h-3" aria-hidden="true" />
                <span>Puthit me Murin (Stretch)</span>
              </button>
            </AppTooltip>
          )}
        </div>

        {/* Equalize Widths Button */}
        <button
          onClick={onEqualizeWidths}
          className="flex items-center gap-1 px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-medium rounded-lg border border-zinc-800 hover:border-zinc-700 transition-colors"
          title="Barazo gjerësinë e moduleve jo-elektroshtëpiake"
        >
          <Equal className="w-3.5 h-3.5 text-blue-400" />
          <span className="hidden lg:inline whitespace-nowrap">Barazo</span>
        </button>

        {/* Kitchen Layout Shape + Corner AB/AC Selector */}
        <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg">
          <label htmlFor="layout-shape-select" className="text-xs text-zinc-400">Forma:</label>
          <select
            id="layout-shape-select"
            aria-label="Forma e kuzhinës"
            value={layoutShape}
            onChange={(e) => onUpdateLayoutShape(e.target.value as KitchenLayoutShape)}
            className="bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-0.5 px-1.5 rounded focus:outline-none focus:border-blue-500 font-medium"
          >
            <option value="Straight">I Drejtë</option>
            <option value="LShape">Formë L</option>
            <option value="UShape">Formë U</option>
          </select>

          {layoutShape !== 'Straight' && (
            <select
              aria-label="Varianti i qoshes AB"
              title="Varianti i qoshes A-B"
              value={cornerAB}
              onChange={(e) => onUpdateCornerAB(e.target.value as CornerVariant)}
              className="bg-zinc-950 border border-zinc-700 text-[11px] text-amber-300 py-0.5 px-1 rounded focus:outline-none focus:border-blue-500"
            >
              <option value="meeting">AB: Meeting</option>
              <option value="blind">AB: Blind</option>
              <option value="diagonal">AB: Diagonal 45°</option>
              <option value="leMans">AB: LeMans</option>
            </select>
          )}
          {layoutShape === 'UShape' && (
            <select
              aria-label="Varianti i qoshes AC"
              title="Varianti i qoshes A-C"
              value={cornerAC}
              onChange={(e) => onUpdateCornerAC(e.target.value as CornerVariant)}
              className="bg-zinc-950 border border-zinc-700 text-[11px] text-amber-300 py-0.5 px-1 rounded focus:outline-none focus:border-blue-500"
            >
              <option value="meeting">AC: Meeting</option>
              <option value="blind">AC: Blind</option>
              <option value="diagonal">AC: Diagonal 45°</option>
              <option value="leMans">AC: LeMans</option>
            </select>
          )}
        </div>

        {/* Global Handle Selector (F2 Closed Taxonomy) */}
        <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg">
          <label htmlFor="global-handle-select" className="text-xs text-zinc-400">Dorezat:</label>
          <select
            id="global-handle-select"
            aria-label="Zgjedhja e stilit të dorezave"
            value={globalHandle}
            onChange={(e) => onUpdateGlobalHandle(e.target.value as HandleType)}
            className="bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-0.5 px-1.5 rounded focus:outline-none focus:border-blue-500"
          >
            {(Object.keys(HANDLE_METAS) as HandleType[]).map((hk) => (
              <option key={hk} value={hk}>
                {HANDLE_METAS[hk].label}
              </option>
            ))}
          </select>
          {globalHandle === 'GolaProfile' && onUpdateGlobalGolaConfig && (
            <select
              aria-label="Finitura globale e profilit Gola"
              value={globalGolaConfig.finish}
              onChange={(e) =>
                onUpdateGlobalGolaConfig({
                  ...globalGolaConfig,
                  finish: e.target.value as GolaFinish,
                })
              }
              className="bg-zinc-950 border border-blue-500/40 text-[11px] text-blue-300 py-0.5 px-1.5 rounded focus:outline-none focus:border-blue-500"
            >
              {(Object.keys(GOLA_FINISH_METAS) as GolaFinish[]).map((fk) => (
                <option key={fk} value={fk}>
                  {GOLA_FINISH_METAS[fk].label}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Global Door/Front Style Selector (F1) */}
        <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded-lg">
          <label htmlFor="global-door-style-select" className="text-xs text-zinc-400">Kanatat:</label>
          <select
            id="global-door-style-select"
            aria-label="Stili i kanatave"
            value={globalDoorStyle}
            onChange={(e) => onUpdateGlobalDoorStyle(e.target.value as DoorStyle)}
            className="bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-0.5 px-1.5 rounded focus:outline-none focus:border-blue-500"
          >
            {Object.entries(CATALOG_CONFIG.frontStyles).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right Controls: Technical CAD parameters dropdown */}
      <div className="relative shrink-0" ref={settingsRef}>
        <button
          onClick={() => setShowSettingsDropdown(!showSettingsDropdown)}
          aria-expanded={showSettingsDropdown}
          aria-haspopup="true"
          aria-label="Parametrat CAD"
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg border border-zinc-800 transition-colors whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
          <span className="hidden sm:inline">Parametrat CAD</span>
          <ChevronDown className="w-3 h-3 text-zinc-400" />
        </button>

        {showSettingsDropdown && (
          <div className="absolute right-0 mt-2 w-[min(21rem,calc(100vw-1.5rem))] bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl p-3.5 z-50 space-y-3 max-h-[80vh] overflow-y-auto">
            <div className="text-xs font-semibold text-zinc-200 border-b border-zinc-800 pb-1.5">
              Parametrat Kanonikë CAD (v2 · rules.json)
            </div>

            {/* Room Ceiling Height (D-11) & TOPBOX (W5) & Cornice (F3) */}
            <div className="space-y-2 pb-2 border-b border-zinc-800">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="cad-ceiling-height" className="text-zinc-400">Lartësia e Tavanit (D-11):</label>
                <div className="flex items-center gap-1 font-mono">
                  <NumberField
                    id="cad-ceiling-height"
                    ariaLabel="Lartësia e tavanit në cm"
                    min={RULES_CONFIG.ceiling.minHeightCm}
                    max={RULES_CONFIG.ceiling.maxHeightCm}
                    step={5}
                    value={ceilingHeightCm}
                    onCommit={onUpdateCeilingHeight}
                    className="w-14 px-1.5 py-0.5 bg-zinc-950 border border-zinc-700 rounded text-right text-xs text-zinc-100"
                  />
                  <span className="text-zinc-400">cm</span>
                </div>
              </div>

              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span className="text-zinc-300">Të sipërme në 2 nivele (TOPBOX W5)</span>
                <input
                  type="checkbox"
                  checked={topBoxEnabled}
                  onChange={(e) => onToggleTopBox(e.target.checked)}
                  className="accent-blue-500"
                />
              </label>

              <label className="flex items-center justify-between text-xs cursor-pointer">
                <span className="text-zinc-300">Kornishë klasike sipër (F3)</span>
                <input
                  type="checkbox"
                  checked={corniceEnabled}
                  onChange={(e) => onToggleCornice(e.target.checked)}
                  className="accent-blue-500"
                />
              </label>
            </div>

            {/* Plinth Height & Variant (F4) */}
            <div className="space-y-1.5 pb-2 border-b border-zinc-800">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Plinthi (H & Variant F4):</span>
                <span className="font-mono text-blue-400 font-bold">{plinthHeightCm} cm</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[10, 15].map((h) => (
                  <button
                    key={h}
                    aria-pressed={plinthHeightCm === h}
                    onClick={() => onUpdatePlinthHeight(h)}
                    className={`px-2 py-1 text-xs rounded border text-center font-mono ${
                      plinthHeightCm === h
                        ? 'bg-blue-600 border-blue-500 text-white font-bold'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {h} cm
                  </button>
                ))}
              </div>
              <select
                aria-label="Varianti i plinthit"
                value={plinthVariant}
                onChange={(e) => onUpdatePlinthVariant(e.target.value as PlinthVariant)}
                className="w-full bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-1 px-2 rounded"
              >
                <option value="recessed">Recessed (i tërhequr 5cm)</option>
                <option value="flush">Flush (në rresht me bazën)</option>
                <option value="black">Black (plint i zi mat)</option>
                <option value="inset_grille">Inset Grille (me grilë ventilimi)</option>
              </select>
            </div>

            {/* Tall Depth D-04 */}
            <div className="space-y-1 pb-2 border-b border-zinc-800">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Thellësia e Kolonave (D-04):</span>
                <span className="font-mono text-blue-400 font-bold">{tallDepthCm} cm</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {([56, 58] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => onUpdateTallDepth(d)}
                    className={`px-2 py-1 text-xs rounded border font-mono ${
                      tallDepthCm === d
                        ? 'bg-blue-600 border-blue-500 text-white font-bold'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {d} cm {d === 56 ? '(flush)' : '(std)'}
                  </button>
                ))}
              </div>
            </div>

            {/* Worktop Thickness & Material (X1) */}
            <div className="space-y-1.5 pb-2 border-b border-zinc-800">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Banaku (X1 · thellësia 59.8cm):</span>
                <span className="font-mono text-blue-400 font-bold">{worktopThicknessCm} cm</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {RULES_CONFIG.worktop.thicknessesCm.map((t) => (
                  <button
                    key={t}
                    aria-pressed={worktopThicknessCm === t}
                    onClick={() => onUpdateWorktopThickness(t)}
                    className={`px-1 py-1 text-[11px] rounded border text-center font-mono ${
                      worktopThicknessCm === t
                        ? 'bg-blue-600 border-blue-500 text-white font-bold'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <select
                aria-label="Materiali i banakut"
                value={worktopMaterial}
                onChange={(e) => onUpdateWorktopMaterial(e.target.value as WorktopMaterial)}
                className="w-full bg-zinc-950 border border-zinc-700 text-xs text-zinc-200 py-1 px-2 rounded"
              >
                <option value="stone">Gur / Kuarc (Stone)</option>
                <option value="laminate">Laminat HPL</option>
                <option value="wood">Dru Masiv (Wood)</option>
              </select>
            </div>

            {/* Gola Global Settings (M4.6) */}
            {onUpdateGlobalGolaConfig && (
              <div className="space-y-1.5 pb-2 border-b border-zinc-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Profili Gola (M4.6):</span>
                  <span className="font-mono text-[11px] text-blue-400">
                    {globalGolaConfig.runMode === 'through' ? 'Through CNC' : 'Stop Inside'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    aria-label="Varianti global Gola"
                    value={globalGolaConfig.variant}
                    onChange={(e) =>
                      onUpdateGlobalGolaConfig({
                        ...globalGolaConfig,
                        variant: e.target.value as GolaVariant,
                      })
                    }
                    className="bg-zinc-950 border border-zinc-700 text-[11px] text-zinc-200 py-1 px-1.5 rounded"
                  >
                    {(Object.keys(GOLA_VARIANT_METAS) as GolaVariant[]).map((vk) => (
                      <option key={vk} value={vk}>
                        {GOLA_VARIANT_METAS[vk].label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Finitura Gola"
                    value={globalGolaConfig.finish}
                    onChange={(e) =>
                      onUpdateGlobalGolaConfig({
                        ...globalGolaConfig,
                        finish: e.target.value as GolaFinish,
                      })
                    }
                    className="bg-zinc-950 border border-zinc-700 text-[11px] text-zinc-200 py-1 px-1.5 rounded"
                  >
                    {(Object.keys(GOLA_FINISH_METAS) as GolaFinish[]).map((fk) => (
                      <option key={fk} value={fk}>
                        {GOLA_FINISH_METAS[fk].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['through', 'stop_inside'] as GolaRunMode[]).map((rm) => (
                    <button
                      key={rm}
                      type="button"
                      onClick={() => onUpdateGlobalGolaConfig({ ...globalGolaConfig, runMode: rm })}
                      className={`px-2 py-1 text-[11px] rounded border ${
                        globalGolaConfig.runMode === rm
                          ? 'bg-blue-600 border-blue-500 text-white font-semibold'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {rm === 'through' ? 'Through (CNC)' : 'Stop Inside (-36mm)'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Backsplash (X3) */}
            <div className="space-y-1">
              <div className="text-xs text-zinc-400">Backsplash (X3):</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onUpdateBacksplashMode('to_wall')}
                  className={`px-2 py-1 text-xs rounded border ${
                    backsplashMode === 'to_wall'
                      ? 'bg-blue-600 border-blue-500 text-white font-semibold'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  60 cm (Standard)
                </button>
                <button
                  onClick={() => onUpdateBacksplashMode('to_ceiling')}
                  className={`px-2 py-1 text-xs rounded border ${
                    backsplashMode === 'to_ceiling'
                      ? 'bg-blue-600 border-blue-500 text-white font-semibold'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  Deri në Tavan
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      {onOpenHelp && (
        <AppTooltip content="Manuali i Përdoruesit & Ndihma" hotkey="F1 / ?" side="bottom">
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="Ndihmë (F1)"
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded-lg border border-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            <span className="hidden sm:inline">Ndihmë</span>
          </button>
        </AppTooltip>
      )}
    </header>
  );
};

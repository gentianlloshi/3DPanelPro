/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import {
  ModularItem,
  IslandItem,
  BaseModuleType,
  KitchenLayoutShape,
  CABINET_MATERIALS,
  BASE_MODULE_METAS,
  WALL_MODULE_METAS,
  getDefaultWidthMode,
  getEffectiveWidthMode,
  type CabinetMaterial,
  type CarcassMaterial,
  type DoorStyle,
  type GolaConfig,
  type HandleType,
} from '../types/kitchen';
import { autoFillKitchenRun, stretchKitchenRun } from '../services/kitchenAutoFill';
import {
  Droplets,
  Flame,
  Archive,
  UtensilsCrossed,
  Refrigerator,
  LayoutGrid,
  Columns3,
  DoorClosed,
  Layers,
  CornerDownRight,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Lightbulb,
  Split,
  Sparkles,
  PanelLeft,
  XCircle,
  Triangle,
  Package,
  MoveHorizontal,
  Wand2,
  AlertTriangle,
  CheckCircle2,
  X,
} from 'lucide-react';

interface ModuleTimelineProps {
  layoutShape?: KitchenLayoutShape;
  activeRun?: 'A' | 'B' | 'C';
  onSelectRun?: (run: 'A' | 'B' | 'C') => void;
  modules: ModularItem[];
  islands?: IslandItem[];
  selectedId: string | null;
  onSelectModule: (id: string | null) => void;
  onDuplicateModule: (id: string) => void;
  onDeleteModule: (id: string) => void;
  onMoveModule: (id: string, direction: 'left' | 'right') => void;
  onInsertModule: (atIndex: number, type?: BaseModuleType) => void;
  onAddIsland?: () => void;
  onDeleteIsland?: (id: string) => void;
  wallLengthCm?: number;
  globalHandle?: HandleType;
  globalGolaConfig?: GolaConfig;
  globalDoorStyle?: DoorStyle;
  globalMaterial?: CabinetMaterial;
  globalCarcassMaterial?: CarcassMaterial;
  tallDepthCm?: 56 | 58;
  plinthHeightCm?: number;
  onApplyStretchRun?: (nextModules: ModularItem[], targetWallLengthCm?: number) => void;
  onApplyAutoFillRun?: (nextModules: ModularItem[], targetWallLengthCm?: number) => void;
  stretchModalTrigger?: number;
}

export function getModuleIcon(type: BaseModuleType, className = 'w-4 h-4') {
  switch (type) {
    case 'SinkUnit':
      return <Droplets className={`${className} text-sky-400`} />;
    case 'CooktopUnit':
      return <Flame className={`${className} text-orange-400`} />;
    case 'DrawerPack':
      return <Archive className={`${className} text-indigo-400`} />;
    case 'DishwasherPanel':
      return <UtensilsCrossed className={`${className} text-teal-400`} />;
    case 'TallFridge':
      return <Refrigerator className={`${className} text-cyan-400`} />;
    case 'TallOvenTower':
      return <Layers className={`${className} text-amber-400`} />;
    case 'TallPantry':
      return <Layers className={`${className} text-emerald-400`} />;
    case 'TallDisplay':
      return <Sparkles className={`${className} text-sky-300`} />;
    case 'OpenShelfBase':
      return <LayoutGrid className={`${className} text-emerald-400`} />;
    case 'CornerBase':
      return <CornerDownRight className={`${className} text-purple-400`} />;
    case 'BaseBlindCorner':
      return <CornerDownRight className={`${className} text-violet-400`} />;
    case 'BaseDiagonalCorner':
      return <Triangle className={`${className} text-fuchsia-400`} />;
    case 'BaseCornerBiFold':
      return <Columns3 className={`${className} text-pink-400`} />;
    case 'BaseSpiceCabinet':
      return <Package className={`${className} text-lime-400`} />;
    case 'DustbinCabinet':
      return <Trash2 className={`${className} text-emerald-400`} />;
    case 'EndPanel':
      return <PanelLeft className={`${className} text-amber-300`} />;
    case 'WallFiller':
      return <Columns3 className={`${className} text-zinc-400`} />;
    case 'StandardDoors':
    default:
      return <DoorClosed className={`${className} text-blue-400`} />;
  }
}

export const ModuleTimeline: React.FC<ModuleTimelineProps> = ({
  layoutShape = 'Straight',
  activeRun = 'A',
  onSelectRun,
  modules,
  islands = [],
  selectedId,
  onSelectModule,
  onDuplicateModule,
  onDeleteModule,
  onMoveModule,
  onInsertModule,
  onAddIsland,
  onDeleteIsland,
  wallLengthCm = 280,
  globalHandle = 'ProfileIncaso',
  globalGolaConfig,
  globalDoorStyle = 'Flat',
  globalMaterial = 'MatteAnthracite',
  globalCarcassMaterial = 'White',
  tallDepthCm = 58,
  plinthHeightCm = 10,
  onApplyStretchRun,
  onApplyAutoFillRun,
  stretchModalTrigger = 0,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const [stretchModalOpen, setStretchModalOpen] = useState(false);
  const [stretchTargetCm, setStretchTargetCm] = useState<number>(wallLengthCm);
  const [stretchPromoteFlexible, setStretchPromoteFlexible] = useState(false);

  const [autoFillModalOpen, setAutoFillModalOpen] = useState(false);
  const [autoFillWallCm, setAutoFillWallCm] = useState<number>(wallLengthCm);
  const [autoIncludeSink, setAutoIncludeSink] = useState(true);
  const [autoIncludeCooktop, setAutoIncludeCooktop] = useState(true);
  const [autoIncludeFridge, setAutoIncludeFridge] = useState(false);

  const currentRunTotalCm = useMemo(
    () => Math.round(modules.reduce((s, m) => s + m.widthCm, 0) * 10) / 10,
    [modules]
  );

  const openStretchModal = () => {
    setStretchTargetCm(activeRun === 'A' ? wallLengthCm : Math.max(120, currentRunTotalCm));
    setStretchPromoteFlexible(false);
    setStretchModalOpen(true);
  };

  const openAutoFillModal = () => {
    setAutoFillWallCm(activeRun === 'A' ? wallLengthCm : Math.max(180, currentRunTotalCm));
    setAutoFillModalOpen(true);
  };

  React.useEffect(() => {
    if (stretchModalTrigger > 0 && onApplyStretchRun) {
      openStretchModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stretchModalTrigger]);

  const stretchPreview = useMemo(() => {
    if (!stretchModalOpen) return null;
    const sourceModules = stretchPromoteFlexible
      ? modules.map((m) => ({
          ...m,
          widthMode: m.widthMode ?? getDefaultWidthMode(m.baseType),
        }))
      : modules;
    return stretchKitchenRun({
      modules: sourceModules,
      targetWallLengthCm: stretchTargetCm,
      armId: activeRun,
    });
  }, [stretchModalOpen, stretchPromoteFlexible, modules, stretchTargetCm, activeRun]);

  const autoFillPreview = useMemo(() => {
    if (!autoFillModalOpen) return null;
    return autoFillKitchenRun({
      wallLengthCm: autoFillWallCm,
      includeSink: autoIncludeSink,
      includeCooktop: autoIncludeCooktop,
      includeFridge: autoIncludeFridge,
      globalHandle,
      globalGolaConfig,
      globalDoorStyle,
      globalMaterial,
      globalCarcassMaterial,
      tallDepthCm,
      plinthHeightCm,
    });
  }, [
    autoFillModalOpen,
    autoFillWallCm,
    autoIncludeSink,
    autoIncludeCooktop,
    autoIncludeFridge,
    globalHandle,
    globalGolaConfig,
    globalDoorStyle,
    globalMaterial,
    globalCarcassMaterial,
    tallDepthCm,
    plinthHeightCm,
  ]);

  return (
    <div id="tour-sequence-rail" data-tour="step-4" className="bg-zinc-900 border border-zinc-800 rounded-xl p-2 sm:p-2.5 shadow-lg">
      {/* Run Selection Tabs & Islands Bar */}
      {!isCollapsed && (layoutShape !== 'Straight' || islands.length > 0 || onAddIsland) && (
        <div className="flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-zinc-800 flex-wrap">
          {layoutShape !== 'Straight' && onSelectRun ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400 mr-1 font-medium">
                <Split className="w-3.5 h-3.5 text-blue-400" />
                <span>Krahët:</span>
              </div>
              <button
                onClick={() => onSelectRun('A')}
                aria-pressed={activeRun === 'A'}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                  activeRun === 'A'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                <span>Krahu A</span>
                <span className="text-[11px] opacity-80">({layoutShape === 'UShape' ? 'Qendër' : 'Kryesor'})</span>
              </button>
              <button
                onClick={() => onSelectRun('B')}
                aria-pressed={activeRun === 'B'}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                  activeRun === 'B'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                <span>Krahu B</span>
                <span className="text-[11px] opacity-80">({layoutShape === 'UShape' ? 'Majtas' : 'Anësor'})</span>
              </button>
              {layoutShape === 'UShape' && (
                <button
                  onClick={() => onSelectRun('C')}
                  aria-pressed={activeRun === 'C'}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                    activeRun === 'C'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  <span>Krahu C</span>
                  <span className="text-[11px] opacity-80">(Djathtas)</span>
                </button>
              )}
            </div>
          ) : (
            <div className="text-xs text-zinc-400 font-medium">Krahu A (Kryesor)</div>
          )}

          {/* Islands Quick Chips */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {islands.map((isl, idx) => {
              const isSelected = isl.id === selectedId;
              return (
                <div
                  key={isl.id}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                  onClick={() => onSelectModule(isl.id)}
                >
                  <span>
                    {isl.typeId === 'PENINSULA' ? 'Gadishull' : 'Ishull'} #{idx + 1} ({isl.lengthCm}×{isl.depthCm})
                  </span>
                  {onDeleteIsland && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteIsland(isl.id);
                      }}
                      aria-label={`Fshi ishullin ${idx + 1}`}
                      className="text-zinc-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            {onAddIsland && (
              <button
                onClick={onAddIsland}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-950 hover:bg-zinc-800 text-amber-300 border border-amber-500/30 transition-colors"
                title="Shto një ishull ose gadishull (I1–I3)"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Shto Ishull</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className={`flex items-center justify-between gap-2 px-1 ${isCollapsed ? '' : 'mb-1.5'}`}>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold tracking-wide text-zinc-200 truncate">
            {layoutShape !== 'Straight' ? `SEKUENCË MODULESH — KRAHU ${activeRun}` : 'SEKUENCË E MODULEVE'}
          </span>
          <span className="text-xs font-mono text-zinc-400 shrink-0">{modules.length} copë</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
          {selectedId && (
            <button
              type="button"
              onClick={() => onSelectModule(null)}
              aria-label="Çzgjidh modulin"
              title="Hiq zgjedhjen e modulit (Deselect)"
              className="flex items-center gap-1 px-2 py-1 bg-amber-600/15 hover:bg-amber-600/25 text-amber-200 border border-amber-500/40 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Çzgjidh</span>
            </button>
          )}
          {onApplyAutoFillRun && (
            <button
              type="button"
              onClick={openAutoFillModal}
              title={`Gjenero automatikisht Krahun ${activeRun} sipas gjatësisë së murit`}
              className="flex items-center gap-1 px-2 py-1 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-200 border border-emerald-500/40 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Plotëso Automatikisht</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onInsertModule(modules.length)}
            className="flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium rounded-lg shadow-sm transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Shto Modul në Fund</span>
            <span className="sm:hidden">Shto</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCollapsed((v) => !v)}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? 'Zgjero shiritin e moduleve' : 'Palos shiritin e moduleve'}
            title={isCollapsed ? 'Zgjero shiritin e moduleve' : 'Palos shiritin e moduleve'}
            className="flex items-center gap-1 px-2 py-1 bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
          >
            {isCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isCollapsed ? 'Zgjero' : 'Palos'}</span>
          </button>
        </div>
      </div>

      {isCollapsed ? (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1.5 px-1">
          {modules.map((mod, idx) => {
            const isSelected = mod.id === selectedId;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs font-mono shrink-0 transition-colors ${
                  isSelected
                    ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <span className="text-zinc-400">#{idx + 1}</span>
                <span>{mod.widthCm}cm</span>
              </button>
            );
          })}
        </div>
      ) : (
      /* Horizontal Scrollable Track */
      <div
        ref={scrollRef}
        className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-1 px-1 snap-x scrollbar-thin scrollbar-thumb-zinc-700"
      >
        {modules.map((mod, index) => {
          const isSelected = mod.id === selectedId;
          const meta = BASE_MODULE_METAS[mod.baseType];
          const wallMeta = WALL_MODULE_METAS[mod.wallType];
          const isFirst = index === 0;
          const isLast = index === modules.length - 1;

          return (
            <React.Fragment key={mod.id}>
              <button
                onClick={() => onInsertModule(index)}
                className="opacity-25 hover:opacity-100 transition-opacity p-1 text-zinc-400 hover:text-blue-400 hover:bg-zinc-800 rounded-full shrink-0"
                title={`Fut modul para #${index + 1}`}
                aria-label={`Fut modul para #${index + 1}`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>

              <div
                onClick={() => onSelectModule(mod.id)}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                aria-label={`Moduli ${index + 1}: ${meta.label}, ${mod.widthCm} cm`}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectModule(mod.id);
                  } else if (e.altKey && e.key === 'ArrowLeft' && !isFirst) {
                    e.preventDefault();
                    onMoveModule(mod.id, 'left');
                  } else if (e.altKey && e.key === 'ArrowRight' && !isLast) {
                    e.preventDefault();
                    onMoveModule(mod.id, 'right');
                  } else if (e.key === 'Delete') {
                    e.preventDefault();
                    onDeleteModule(mod.id);
                  }
                }}
                className={`group relative flex flex-col justify-between w-40 sm:w-44 xl:w-48 h-[104px] sm:h-[112px] p-2 sm:p-2.5 rounded-lg border transition-all cursor-pointer shrink-0 select-none ${
                  isSelected
                    ? 'bg-zinc-800/90 border-blue-500 shadow-lg shadow-blue-500/10 ring-2 ring-blue-500/40'
                    : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11px] font-bold text-zinc-400 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                      #{index + 1}
                    </span>
                    <div className="p-1 rounded bg-zinc-900 border border-zinc-800/80">
                      {getModuleIcon(mod.baseType, 'w-3.5 h-3.5')}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0 shadow-sm"
                      style={{ backgroundColor: CABINET_MATERIALS[mod.material || 'MatteAnthracite'].colorHex }}
                      title={`Materiali: ${CABINET_MATERIALS[mod.material || 'MatteAnthracite'].name}`}
                    />
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-zinc-900 text-blue-400 border border-blue-500/30">
                      {mod.widthCm} cm
                    </span>
                  </div>
                </div>

                <div className="my-1">
                  <div className="flex items-center justify-between gap-1">
                    <div className="text-xs font-medium text-zinc-100 truncate">{meta.label}</div>
                    {getEffectiveWidthMode(mod) === 'Auto' && (
                      <span
                        className="px-1 py-0 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[9px] font-semibold shrink-0"
                        title="Regjimi i Gjerësisë: Automatik (Auto)"
                      >
                        Auto
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-zinc-400 truncate">
                    {mod.wallType !== 'None' ? (
                      <>
                        <span className="text-zinc-400">Muri:</span>
                        <span className="text-sky-300 truncate">{wallMeta.label}</span>
                      </>
                    ) : (
                      <span className="text-zinc-400 italic truncate">Pa kabinet muri</span>
                    )}
                    {mod.hasLedStrip && (
                      <span
                        className="inline-flex items-center gap-0.5 px-1 py-0 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-medium shrink-0"
                        title="Cabinet Lighting: Aktiv"
                      >
                        <Lightbulb className="w-2.5 h-2.5 text-amber-400 inline shrink-0" />
                        LED
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-zinc-800/70 mt-1">
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveModule(mod.id, 'left');
                      }}
                      disabled={isFirst}
                      className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/60 disabled:opacity-20 disabled:hover:bg-transparent rounded"
                      title="Lëviz majtas"
                      aria-label="Lëviz majtas"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveModule(mod.id, 'right');
                      }}
                      disabled={isLast}
                      className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-700/60 disabled:opacity-20 disabled:hover:bg-transparent rounded"
                      title="Lëviz djathtas"
                      aria-label="Lëviz djathtas"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateModule(mod.id);
                      }}
                      className="p-1 text-zinc-400 hover:text-blue-300 hover:bg-zinc-700/60 rounded"
                      title="Dupliko modulin"
                      aria-label="Dupliko modulin"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteModule(mod.id);
                      }}
                      disabled={modules.length <= 1}
                      className="p-1 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-20 disabled:hover:bg-transparent rounded"
                      title="Fshi modulin"
                      aria-label="Fshi modulin"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}

        <button
          onClick={() => onInsertModule(modules.length)}
          className="flex flex-col items-center justify-center w-20 sm:w-24 h-[104px] sm:h-[112px] border border-dashed border-zinc-700 hover:border-blue-500 bg-zinc-950/40 hover:bg-zinc-900/60 rounded-lg text-zinc-400 hover:text-blue-400 transition-all shrink-0 gap-1.5"
          title="Shto modul të ri"
          aria-label="Shto modul të ri"
        >
          <Plus className="w-5 h-5" />
          <span className="text-[11px] font-medium">+ Modul</span>
        </button>
      </div>
      )}

      {/* Stretch Preview Modal */}
      {stretchModalOpen && stretchPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Përshtat me Murin — Krahu ${activeRun}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-4 max-w-lg w-full shadow-2xl space-y-3 text-xs text-zinc-200">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <MoveHorizontal className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-bold text-zinc-100">
                  Përshtat me Murin (Stretch) — Krahu {activeRun}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStretchModalOpen(false)}
                aria-label="Mbyll"
                className="p-1 text-zinc-400 hover:text-zinc-200 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 bg-zinc-950/70 p-2.5 rounded-lg border border-zinc-800">
              <div>
                <label htmlFor="stretch-wall-length" className="text-[11px] text-zinc-400 block">
                  Gjatësia e synuar e murit (cm)
                </label>
                <span className="text-[11px] text-zinc-400 font-mono">
                  Aktualisht: {currentRunTotalCm} cm
                </span>
              </div>
              <input
                id="stretch-wall-length"
                type="number"
                min={50}
                max={2000}
                step={1}
                value={stretchTargetCm}
                onChange={(e) => setStretchTargetCm(Number(e.target.value) || 0)}
                className="w-24 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {!modules.some((m) => getEffectiveWidthMode(m) === 'Auto') && (
              <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-zinc-950/80 border border-zinc-800 text-[11px]">
                <span className="text-zinc-400">
                  Modulet aktuale janë në regjimin Fiks.
                </span>
                <button
                  type="button"
                  onClick={() => setStretchPromoteFlexible((v) => !v)}
                  className={`px-2 py-1 rounded border font-medium transition-colors ${
                    stretchPromoteFlexible
                      ? 'bg-cyan-600/25 border-cyan-500 text-cyan-200'
                      : 'bg-zinc-900 border-zinc-700 text-cyan-300 hover:border-cyan-500/50'
                  }`}
                >
                  {stretchPromoteFlexible ? 'Auto aktivizuar në preview' : 'Aktivizo Auto për fleksibël'}
                </button>
              </div>
            )}

            {!stretchPreview.ok && stretchPreview.error && (
              <div
                role="alert"
                className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/40 text-red-200 text-[11px]"
              >
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{stretchPreview.error}</span>
              </div>
            )}

            {stretchPreview.ok && (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 px-1">
                  <span>Parapamja e rreshtit ({stretchPreview.modules.length} module)</span>
                  <span className="font-mono text-cyan-300 font-semibold">
                    Total: {stretchPreview.resultingLengthCm} / {stretchTargetCm} cm
                  </span>
                </div>
                <div className="divide-y divide-zinc-800/70 border border-zinc-800 rounded-lg bg-zinc-950/50">
                  {stretchPreview.modules.map((m, idx) => {
                    const prev = modules.find((o) => o.id === m.id);
                    const changed = !prev || Math.abs(prev.widthCm - m.widthCm) >= 0.05;
                    const mode = getEffectiveWidthMode(m);
                    return (
                      <div key={m.id} className="flex items-center justify-between px-2.5 py-1.5 text-[11px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-zinc-500">#{idx + 1}</span>
                          <span className="text-zinc-200 truncate">{BASE_MODULE_METAS[m.baseType].label}</span>
                          <span
                            className={`px-1 rounded text-[9px] border ${
                              mode === 'Auto'
                                ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                            }`}
                          >
                            {mode === 'Auto' ? 'Auto' : 'Fiks'}
                          </span>
                        </div>
                        <div className="font-mono shrink-0">
                          {!prev ? (
                            <span className="text-emerald-300 font-semibold">+ {m.widthCm} cm</span>
                          ) : changed ? (
                            <span className="text-cyan-300 font-semibold">
                              {prev.widthCm} → {m.widthCm} cm
                            </span>
                          ) : (
                            <span className="text-zinc-400">{m.widthCm} cm</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {stretchPreview.suggestions.map((msg, i) => (
                  <div
                    key={i}
                    className="p-2 rounded border border-amber-500/30 bg-amber-500/10 text-amber-200 text-[11px]"
                  >
                    {msg}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setStretchModalOpen(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
              >
                Anulo
              </button>
              <button
                type="button"
                disabled={!stretchPreview.ok}
                onClick={() => {
                  if (!stretchPreview.ok || !onApplyStretchRun) return;
                  onApplyStretchRun(stretchPreview.modules, stretchTargetCm);
                  setStretchModalOpen(false);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white"
              >
                Apliko Stretch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Fill Preview Modal */}
      {autoFillModalOpen && autoFillPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Plotëso Automatikisht — Krahu ${activeRun}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-4 max-w-lg w-full shadow-2xl space-y-3 text-xs text-zinc-200">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-bold text-zinc-100">
                  Plotëso Murin Automatikisht — Krahu {activeRun}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAutoFillModalOpen(false)}
                aria-label="Mbyll"
                className="p-1 text-zinc-400 hover:text-zinc-200 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-zinc-950/70 p-2.5 rounded-lg border border-zinc-800 flex items-center justify-between gap-2">
                <label htmlFor="autofill-wall-length" className="text-[11px] text-zinc-300">
                  Gjatësia e murit (cm)
                </label>
                <input
                  id="autofill-wall-length"
                  type="number"
                  min={50}
                  max={2000}
                  step={1}
                  value={autoFillWallCm}
                  onChange={(e) => setAutoFillWallCm(Number(e.target.value) || 0)}
                  className="w-20 px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="bg-zinc-950/70 p-2.5 rounded-lg border border-zinc-800 space-y-1">
                <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={autoIncludeSink}
                    onChange={(e) => setAutoIncludeSink(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Përfshi Lavaman (SinkUnit)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={autoIncludeCooktop}
                    onChange={(e) => setAutoIncludeCooktop(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Përfshi Vatër + Furrë (CooktopUnit)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={autoIncludeFridge}
                    onChange={(e) => setAutoIncludeFridge(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Përfshi Frigorifer (TallFridge)</span>
                </label>
              </div>
            </div>

            {!autoFillPreview.ok && autoFillPreview.error && (
              <div
                role="alert"
                className="flex items-start gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/40 text-red-200 text-[11px]"
              >
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{autoFillPreview.error}</span>
              </div>
            )}

            {autoFillPreview.ok && (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 px-1">
                  <span>Modulet e gjeneruara ({autoFillPreview.modules.length})</span>
                  <span className="font-mono text-emerald-300 font-semibold">
                    Total: {autoFillPreview.resultingLengthCm} cm
                  </span>
                </div>
                <div className="divide-y divide-zinc-800/70 border border-zinc-800 rounded-lg bg-zinc-950/50">
                  {autoFillPreview.modules.map((m, idx) => (
                    <div key={m.id} className="flex items-center justify-between px-2.5 py-1.5 text-[11px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-zinc-500">#{idx + 1}</span>
                        <span className="text-zinc-200 truncate">{BASE_MODULE_METAS[m.baseType].label}</span>
                        <span
                          className={`px-1 rounded text-[9px] border ${
                            getEffectiveWidthMode(m) === 'Auto'
                              ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                          }`}
                        >
                          {getEffectiveWidthMode(m) === 'Auto' ? 'Auto' : 'Fiks'}
                        </span>
                      </div>
                      <span className="font-mono text-zinc-200 font-semibold">{m.widthCm} cm</span>
                    </div>
                  ))}
                </div>
                {autoFillPreview.ergonomicsDistanceCm !== null && (
                  <div className="flex items-center gap-2 p-2 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Distanca ergonomike lavaman–vatër: <strong>{autoFillPreview.ergonomicsDistanceCm} cm</strong> (≥ 60 cm)
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setAutoFillModalOpen(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
              >
                Anulo
              </button>
              <button
                type="button"
                disabled={!autoFillPreview.ok}
                onClick={() => {
                  if (!autoFillPreview.ok || !onApplyAutoFillRun) return;
                  onApplyAutoFillRun(autoFillPreview.modules, autoFillWallCm);
                  setAutoFillModalOpen(false);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white"
              >
                Apliko Plotësimin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

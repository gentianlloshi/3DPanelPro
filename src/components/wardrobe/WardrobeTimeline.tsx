/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { CABINET_MATERIALS } from '../../types/kitchen';
import {
  WARDROBE_MODULE_METAS,
  WardrobeLayoutShape,
  WardrobeModule,
  WardrobeModulePresetKind,
  getEffectiveModuleBays,
  getModuleTopBoxTotalCm,
  isWardrobeCompositeKind,
} from '../../types/wardrobe';
import {
  Plus,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Shirt,
  Layers,
  Columns,
  Lightbulb,
  CornerDownRight,
  BedDouble,
  Monitor,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface WardrobeTimelineProps {
  layoutShape: WardrobeLayoutShape;
  activeRun: 'A' | 'B' | 'C';
  onSelectRun: (run: 'A' | 'B' | 'C') => void;
  modules: WardrobeModule[];
  selectedId: string | null;
  onSelectModule: (id: string | null) => void;
  onDuplicateModule: (id: string) => void;
  onDeleteModule: (id: string) => void;
  onMoveModule: (id: string, direction: 'left' | 'right') => void;
  onInsertModule: (preset: WardrobeModulePresetKind) => void;
}

function getWardrobeModuleIcon(preset?: WardrobeModulePresetKind) {
  switch (preset) {
    case 'Corner':
    case 'WalkInCorner':
      return <CornerDownRight className="w-3.5 h-3.5 text-amber-400" />;
    case 'Shelves':
    case 'ShoeRack':
    case 'OpenTower':
      return <Layers className="w-3.5 h-3.5 text-sky-400" />;
    case 'Drawers':
    case 'Mixed':
    case 'ScribeFiller':
      return <Columns className="w-3.5 h-3.5 text-emerald-400" />;
    case 'GlassVitrine':
      return <Sparkles className="w-3.5 h-3.5 text-cyan-300" />;
    case 'BedBridge':
    case 'Nightstand':
      return <BedDouble className="w-3.5 h-3.5 text-violet-400" />;
    case 'IntegratedDesk':
    case 'VanityTable':
    case 'TvTower':
      return <Monitor className="w-3.5 h-3.5 text-fuchsia-400" />;
    default:
      return <Shirt className="w-3.5 h-3.5 text-blue-400" />;
  }
}

export const WardrobeTimeline: React.FC<WardrobeTimelineProps> = ({
  layoutShape,
  activeRun,
  onSelectRun,
  modules,
  selectedId,
  onSelectModule,
  onDuplicateModule,
  onDeleteModule,
  onMoveModule,
  onInsertModule,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const allKinds = Object.keys(WARDROBE_MODULE_METAS) as WardrobeModulePresetKind[];
  const coreKinds = allKinds.filter((k) => WARDROBE_MODULE_METAS[k].category === 'wardrobe');
  const specialtyKinds = allKinds.filter((k) => WARDROBE_MODULE_METAS[k].category === 'specialty');
  const compositeKinds = allKinds.filter((k) => WARDROBE_MODULE_METAS[k].category === 'composite');

  const renderInsertButton = (preset: WardrobeModulePresetKind) => {
    if ((preset === 'Corner' || preset === 'WalkInCorner') && layoutShape === 'Straight') return null;
    const meta = WARDROBE_MODULE_METAS[preset];
    return (
      <button
        key={preset}
        type="button"
        onClick={() => onInsertModule(preset)}
        title={meta.description}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 hover:border-zinc-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Plus className="w-3 h-3 text-blue-400" aria-hidden="true" />
        <span>{meta.label}</span>
      </button>
    );
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2 sm:p-2.5 flex flex-col gap-1.5 sm:gap-2 shadow-xl">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-xs font-semibold text-zinc-200 truncate">
            SEKUENCA E MODULIT TË DOLLAPIT
          </span>

          {layoutShape !== 'Straight' && (
            <div className="flex items-center gap-1 bg-zinc-950 p-0.5 rounded-lg border border-zinc-800">
              {(layoutShape === 'UShape' ? (['A', 'B', 'C'] as const) : (['A', 'B'] as const)).map((arm) => (
                <button
                  key={arm}
                  type="button"
                  onClick={() => onSelectRun(arm)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                    activeRun === arm
                      ? 'bg-blue-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Krahu {arm}
                </button>
              ))}
            </div>
          )}

          <span className="text-[11px] text-zinc-400 hidden xl:inline">
            (Alt+←/→ për rirenditje)
          </span>

          {selectedId && (
            <button
              type="button"
              onClick={() => onSelectModule(null)}
              aria-label="Çzgjidh modulin"
              title="Hiq zgjedhjen e modulit (Deselect)"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-500/40 bg-amber-600/15 hover:bg-amber-600/25 text-xs text-amber-200 transition-colors whitespace-nowrap"
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Çzgjidh</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed((v) => !v)}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? 'Zgjero shiritin e dollapit' : 'Palos shiritin e dollapit'}
            title={isCollapsed ? 'Zgjero shiritin e dollapit' : 'Palos shiritin e dollapit'}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-xs text-zinc-300 transition-colors whitespace-nowrap"
          >
            {isCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isCollapsed ? 'Zgjero' : 'Palos'}</span>
          </button>
        </div>

        {/* Grouped Quick Insert Toolbar */}
        {!isCollapsed && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full pb-0.5">
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Dollap:</span>
              {coreKinds.map(renderInsertButton)}
            </div>
            <div className="flex items-center gap-1 shrink-0 border-l border-zinc-800 pl-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-400/90">Special:</span>
              {specialtyKinds.map(renderInsertButton)}
            </div>
            <div className="flex items-center gap-1 shrink-0 border-l border-zinc-800 pl-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-violet-400/90">Kompozitë:</span>
              {compositeKinds.map(renderInsertButton)}
            </div>
          </div>
        )}
      </div>

      {isCollapsed ? (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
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
      /* Horizontal Module Cards */
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {modules.map((mod, index) => {
          const isSelected = mod.id === selectedId;
          const isFirst = index === 0;
          const isLast = index === modules.length - 1;
          const meta = WARDROBE_MODULE_METAS[mod.presetKind ?? 'HangLong'];
          const mat = CABINET_MATERIALS[mod.material ?? 'OakWood'];
          const bays = getEffectiveModuleBays(mod);
          const topBoxTotal = getModuleTopBoxTotalCm(mod);
          const isComp = isWardrobeCompositeKind(mod.presetKind);

          return (
            <div
              key={mod.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectModule(mod.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectModule(mod.id);
                } else if (e.altKey && e.key === 'ArrowLeft' && !isFirst) {
                  e.preventDefault();
                  onMoveModule(mod.id, 'left');
                } else if (e.altKey && e.key === 'ArrowRight' && !isLast) {
                  e.preventDefault();
                  onMoveModule(mod.id, 'right');
                } else if (e.key === 'Delete' && modules.length > 1) {
                  e.preventDefault();
                  onDeleteModule(mod.id);
                }
              }}
              className={`group flex flex-col justify-between w-44 sm:w-48 xl:w-52 h-[98px] sm:h-[106px] p-2 rounded-lg border transition-all cursor-pointer shrink-0 select-none ${
                isSelected
                  ? 'bg-zinc-800/90 border-blue-500 shadow-lg shadow-blue-500/10 ring-2 ring-blue-500/40'
                  : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/40'
              }`}
            >
              <div className="flex items-start justify-between gap-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-zinc-400 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                    #{index + 1}
                  </span>
                  <div className="p-1 rounded bg-zinc-900 border border-zinc-800">
                    {getWardrobeModuleIcon(mod.presetKind)}
                  </div>
                  {isComp && (
                    <span className="text-[9px] font-semibold px-1 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
                      C
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: mat.colorHex }}
                    title={`Materiali: ${mat.name}`}
                  />
                  <span className="font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-zinc-900 text-blue-400 border border-blue-500/30">
                    {mod.widthCm} cm
                  </span>
                </div>
              </div>

              <div className="my-0.5">
                <div className="text-xs font-medium text-zinc-100 truncate">{meta.label}</div>
                <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 truncate mt-0.5">
                  <span>
                    {mod.doorSystem === 'Open'
                      ? 'I hapur'
                      : `${mod.doorCount} ${mod.doorSystem === 'Sliding' ? 'rrëshq.' : 'kan.'}`}
                  </span>
                  {bays.length > 1 && (
                    <span className="text-emerald-300">{bays.length} bay</span>
                  )}
                  {topBoxTotal > 0 && (
                    <span className="text-sky-300">TB {topBoxTotal}cm</span>
                  )}
                  {mod.hasLedStrip && (
                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                      <Lightbulb className="w-2.5 h-2.5 text-amber-400" />
                      {mod.ledZones?.length ? `${mod.ledZones.length}Z` : 'LED'}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-zinc-800/70">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveModule(mod.id, 'left');
                    }}
                    disabled={isFirst}
                    aria-label="Lëviz majtas"
                    className="p-0.5 text-zinc-400 hover:text-zinc-200 disabled:opacity-20 rounded"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onMoveModule(mod.id, 'right');
                    }}
                    disabled={isLast}
                    aria-label="Lëviz djathtas"
                    className="p-0.5 text-zinc-400 hover:text-zinc-200 disabled:opacity-20 rounded"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateModule(mod.id);
                    }}
                    aria-label="Dupliko modulin"
                    className="p-0.5 text-zinc-400 hover:text-blue-300 rounded"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteModule(mod.id);
                    }}
                    disabled={modules.length <= 1}
                    aria-label="Fshi modulin"
                    className="p-0.5 text-zinc-400 hover:text-red-400 disabled:opacity-20 rounded"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
};

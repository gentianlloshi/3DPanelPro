/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  TV_LOWBOARD_BAY_LABELS,
  TV_UPPER_BAY_LABELS,
  TvBayItem,
  TvLowboardBayKind,
  TvUpperBayItem,
  TvUpperBayKind,
} from '../../types/tvFurniture';
import {
  Archive,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  DoorClosed,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';

interface TvFurnitureTimelineProps {
  lowboardBays: TvBayItem[];
  upperBays: TvUpperBayItem[];
  hasUpperCabinets: boolean;
  selectedBayId: string | null;
  onSelectBay: (id: string | null) => void;
  onInsertLowboardBay: (kind: TvLowboardBayKind) => void;
  onDuplicateLowboardBay: (id: string) => void;
  onDeleteLowboardBay: (id: string) => void;
  onMoveLowboardBay: (id: string, dir: 'left' | 'right') => void;
  onInsertUpperBay: (kind: TvUpperBayKind) => void;
  onDeleteUpperBay: (id: string) => void;
}

function getBayIcon(kind: TvLowboardBayKind) {
  switch (kind) {
    case 'Drawers':
      return <Archive className="w-3.5 h-3.5 text-amber-400" />;
    case 'DropDownDoor':
      return <Layers className="w-3.5 h-3.5 text-sky-400" />;
    case 'OpenMediaShelf':
      return <Sparkles className="w-3.5 h-3.5 text-emerald-400" />;
    default:
      return <DoorClosed className="w-3.5 h-3.5 text-blue-400" />;
  }
}

export const TvFurnitureTimeline: React.FC<TvFurnitureTimelineProps> = ({
  lowboardBays,
  upperBays,
  hasUpperCabinets,
  selectedBayId,
  onSelectBay,
  onInsertLowboardBay,
  onDuplicateLowboardBay,
  onDeleteLowboardBay,
  onMoveLowboardBay,
  onInsertUpperBay,
  onDeleteUpperBay,
}) => {
  const [activeZone, setActiveZone] = useState<'lowboard' | 'upper'>('lowboard');
  const [isCollapsed, setIsCollapsed] = useState(false);

  const effectiveZone = hasUpperCabinets ? activeZone : 'lowboard';

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2 sm:p-2.5 flex flex-col gap-1.5 sm:gap-2 shadow-xl">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-xs font-semibold text-zinc-200 truncate">
            NDARJET E MOBILJES TV
          </span>

          {hasUpperCabinets && (
            <div className="flex items-center gap-1 bg-zinc-950 p-0.5 rounded-lg border border-zinc-800">
              <button
                type="button"
                onClick={() => setActiveZone('lowboard')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  effectiveZone === 'lowboard'
                    ? 'bg-blue-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Lowboard ({lowboardBays.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveZone('upper')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                  effectiveZone === 'upper'
                    ? 'bg-blue-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Dollapët Sipër ({upperBays.length})
              </button>
            </div>
          )}

          {selectedBayId && (
            <button
              type="button"
              onClick={() => onSelectBay(null)}
              aria-label="Çzgjidh ndarjen"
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
            aria-label={isCollapsed ? 'Zgjero shiritin e ndarjeve' : 'Palos shiritin e ndarjeve'}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-xs text-zinc-300 transition-colors whitespace-nowrap"
          >
            {isCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isCollapsed ? 'Zgjero' : 'Palos'}</span>
          </button>
        </div>

        {!isCollapsed && effectiveZone === 'lowboard' && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full pb-0.5">
            <span className="text-[11px] text-zinc-400 mr-1 shrink-0">Shto në Lowboard:</span>
            {(Object.keys(TV_LOWBOARD_BAY_LABELS) as TvLowboardBayKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => onInsertLowboardBay(kind)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 hover:border-zinc-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                <span>{TV_LOWBOARD_BAY_LABELS[kind]}</span>
              </button>
            ))}
          </div>
        )}

        {!isCollapsed && effectiveZone === 'upper' && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full pb-0.5">
            <span className="text-[11px] text-zinc-400 mr-1 shrink-0">Shto Sipër:</span>
            {(Object.keys(TV_UPPER_BAY_LABELS) as TvUpperBayKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => onInsertUpperBay(kind)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 hover:border-zinc-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                <span>{TV_UPPER_BAY_LABELS[kind]}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {!isCollapsed && effectiveZone === 'lowboard' && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {lowboardBays.map((bay, index) => {
            const isSelected = bay.id === selectedBayId;
            const isFirst = index === 0;
            const isLast = index === lowboardBays.length - 1;
            return (
              <div
                key={bay.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectBay(bay.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectBay(bay.id);
                  }
                }}
                className={`group flex flex-col justify-between w-44 sm:w-48 h-[92px] p-2 rounded-lg border transition-all cursor-pointer shrink-0 select-none ${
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
                    <div className="p-1 rounded bg-zinc-900 border border-zinc-800">{getBayIcon(bay.kind)}</div>
                  </div>
                  <span className="font-mono text-xs font-semibold px-1.5 py-0.5 rounded bg-zinc-900 text-blue-400 border border-blue-500/30">
                    {bay.widthCm} cm
                  </span>
                </div>

                <div className="my-0.5">
                  <div className="text-xs font-medium text-zinc-100 truncate">{bay.label}</div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {TV_LOWBOARD_BAY_LABELS[bay.kind]}
                    {bay.hasCableGrommet ? ' · Kabllo' : ''}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-zinc-800/70">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveLowboardBay(bay.id, 'left');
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
                        onMoveLowboardBay(bay.id, 'right');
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
                        onDuplicateLowboardBay(bay.id);
                      }}
                      aria-label="Dupliko ndarjen"
                      className="p-0.5 text-zinc-400 hover:text-blue-300 rounded"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteLowboardBay(bay.id);
                      }}
                      disabled={lowboardBays.length <= 1}
                      aria-label="Fshi ndarjen"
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

      {!isCollapsed && effectiveZone === 'upper' && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {upperBays.map((ub, index) => {
            const isSelected = ub.id === selectedBayId;
            return (
              <div
                key={ub.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectBay(ub.id)}
                className={`flex flex-col justify-between w-44 sm:w-48 h-[84px] p-2 rounded-lg border transition-all cursor-pointer shrink-0 select-none ${
                  isSelected
                    ? 'bg-zinc-800/90 border-blue-500 ring-2 ring-blue-500/40'
                    : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[11px] font-bold text-zinc-400">Sipër #{index + 1}</span>
                  <span className="font-mono text-xs font-semibold text-blue-400">{ub.widthCm} cm</span>
                </div>
                <div className="text-xs font-medium text-zinc-100 truncate">{ub.label}</div>
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span>{TV_UPPER_BAY_LABELS[ub.kind]}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteUpperBay(ub.id);
                    }}
                    disabled={upperBays.length <= 1}
                    aria-label="Fshi dollapin e sipërm"
                    className="p-0.5 text-zinc-400 hover:text-red-400 disabled:opacity-20"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

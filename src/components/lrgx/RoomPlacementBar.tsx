/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-5 (Detyra 5.1): Komponenti i përbashkët `<RoomPlacementBar />`
 * për zgjedhjen e Katit, Ambientit/Dhomës, Murit W#, Offset-it nga qosheja
 * dhe mënyrës së shfaqjes së mureve 3D (`Solid / Transparent / Fsheh Muret`)
 * në të 5 modulet e mobiljeve.
 */

import React, { useMemo } from 'react';
import { Building2, Eye, EyeOff, Layers } from 'lucide-react';
import { useLrgxBuilding } from '../../context/LrgxBuildingContext';
import { extractLrgxWallSnapZones } from '../../services/lrgxWallSnap';
import type { LrgxFurnitureModuleType, LrgxWallDisplayMode } from '../../types/lrgx';

export interface RoomPlacementBarProps {
  moduleType: LrgxFurnitureModuleType;
  className?: string;
}

const WALL_MODE_OPTIONS: Array<{ value: LrgxWallDisplayMode; label: string }> = [
  { value: 'solid', label: 'Solid' },
  { value: 'transparent', label: 'Transparent' },
  { value: 'hidden', label: 'Fsheh Muret' },
];

export const RoomPlacementBar: React.FC<RoomPlacementBarProps> = ({ moduleType, className = '' }) => {
  const {
    settings,
    enabled,
    setEnabled,
    wallDisplayMode,
    setWallDisplayMode,
    placements,
    assignModulePlacement,
  } = useLrgxBuilding();

  const placement = placements[moduleType] ?? {
    moduleType,
    level: 1,
    roomId: null,
    wallIndex: null,
    offsetCm: 0,
  };

  const roomsForLevel = useMemo(
    () => (settings.rooms ?? []).filter((r) => r.level === placement.level),
    [settings.rooms, placement.level]
  );

  const wallZones = useMemo(
    () => extractLrgxWallSnapZones(settings, Math.max(0, placement.level - 1)),
    [settings, placement.level]
  );

  const updatePlacement = (patch: Partial<typeof placement>) => {
    assignModulePlacement({
      ...placement,
      ...patch,
      moduleType,
    });
    if (!enabled) setEnabled(true);
  };

  return (
    <div
      data-testid={`room-placement-bar-${moduleType}`}
      className={`flex flex-wrap items-center gap-2 px-3 py-1.5 bg-slate-900/95 border-b border-slate-800 text-xs text-slate-200 shrink-0 z-20 ${className}`}
    >
      <button
        type="button"
        onClick={() => setEnabled(!enabled)}
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] font-medium transition-colors ${
          enabled
            ? 'bg-sky-600/20 border-sky-500/60 text-sky-300'
            : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
        }`}
        title="Aktivizo ose çaktivizo kontekstin 3D të ndërtesës LRGX"
      >
        <Building2 className="w-3.5 h-3.5" />
        <span>LRGX {enabled ? 'Aktiv' : 'Joaktiv'}</span>
      </button>

      <label className="inline-flex items-center gap-1 text-slate-400">
        <span>Kati:</span>
        <select
          aria-label="Kati LRGX"
          value={placement.level}
          onChange={(e) =>
            updatePlacement({
              level: Number(e.target.value) || 1,
              roomId: null,
            })
          }
          className="bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-slate-100 text-[11px]"
        >
          {Array.from({ length: Math.max(1, settings.stories) }, (_, idx) => idx + 1).map((lvl) => (
            <option key={lvl} value={lvl}>
              Kati {lvl}
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex items-center gap-1 text-slate-400">
        <span>Dhoma:</span>
        <select
          aria-label="Ambienti ose Dhoma LRGX"
          value={placement.roomId ?? ''}
          onChange={(e) =>
            updatePlacement({
              roomId: e.target.value ? e.target.value : null,
            })
          }
          className="bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-slate-100 text-[11px] min-w-[110px]"
        >
          <option value="">Të gjitha (Konturi)</option>
          {roomsForLevel.map((room) => (
            <option key={room.id} value={room.id}>
              {room.name}
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex items-center gap-1 text-slate-400">
        <span>Muri:</span>
        <select
          aria-label="Muri LRGX"
          value={placement.wallIndex === null ? '' : String(placement.wallIndex)}
          onChange={(e) =>
            updatePlacement({
              wallIndex: e.target.value === '' ? null : Number(e.target.value),
            })
          }
          className="bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-slate-100 text-[11px] min-w-[115px]"
        >
          <option value="">Pa ngjitje (0,0)</option>
          {wallZones.map((z) => (
            <option key={z.wallIndex} value={String(z.wallIndex)}>
              W{z.wallIndex} ({Math.round(z.lengthCm)} cm)
            </option>
          ))}
        </select>
      </label>

      <label className="inline-flex items-center gap-1 text-slate-400">
        <span>Offset:</span>
        <input
          aria-label="Offset nga qosheja në cm"
          type="number"
          min={0}
          max={2000}
          step={10}
          value={placement.offsetCm}
          onChange={(e) => updatePlacement({ offsetCm: Math.max(0, Number(e.target.value) || 0) })}
          className="w-16 bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-slate-100 text-[11px] text-right"
        />
        <span className="text-[10px] text-slate-500">cm</span>
      </label>

      <div className="ml-auto flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded p-0.5">
        <span className="px-1 text-[10px] text-slate-400 inline-flex items-center gap-1">
          <Layers className="w-3 h-3" />
          Muret:
        </span>
        {WALL_MODE_OPTIONS.map((opt) => {
          const active = wallDisplayMode === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setWallDisplayMode(opt.value)}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] transition-colors ${
                active
                  ? 'bg-sky-600 text-white font-medium'
                  : 'text-slate-300 hover:bg-slate-700/70'
              }`}
            >
              {opt.value === 'hidden' ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-3 — Detyra 3.1: Paneli i Gjeneratorit të Ndërtesës LRGX 0.6
 * me 6 seksionet e `LRGX_Main`, Presetet e gatshme dhe Editorin 2D.
 */

import React, { useMemo, useRef, useState } from 'react';
import { Building2, ChevronDown, ChevronRight, Plus, Trash2, X, Layers, AlertTriangle, CheckCircle2, Undo2, Redo2 } from 'lucide-react';
import {
  createDefaultLrgxSettings,
  createLShapeOutline,
  createRectangleOutline,
  createUShapeOutline,
  type LrgxOpening,
  type LrgxOpeningType,
  type LrgxRoofType,
  type LrgxSettings,
} from '../../types/lrgx';
import { lrgxValidate } from '../../engine/lrgx/lrgxValidation';
import { extractLrgxWallSnapZones } from '../../services/lrgxWallSnap';
import { PlanEditor2D } from './PlanEditor2D';

export interface BuildingGeneratorPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: LrgxSettings;
  enabled: boolean;
  onToggleEnabled: (next: boolean) => void;
  onChangeSettings: (next: LrgxSettings) => void;
  kitchenWallIndex?: number | null;
  onChangeKitchenWallIndex?: (wallIdx: number | null) => void;
  embedded?: boolean;
}

type SectionKey = 'plan' | 'walls' | 'openings' | 'roof' | 'trim' | 'stairs';

export const BuildingGeneratorPanel: React.FC<BuildingGeneratorPanelProps> = ({
  isOpen,
  onClose,
  settings,
  enabled,
  onToggleEnabled,
  onChangeSettings,
  kitchenWallIndex = null,
  onChangeKitchenWallIndex,
  embedded = false,
}) => {
  const [openSection, setOpenSection] = useState<SectionKey>('plan');
  const [selectedWall, setSelectedWall] = useState<number>(0);
  const [newRoomName, setNewRoomName] = useState<string>('Kuzhina');
  const [newRoomLevel, setNewRoomLevel] = useState<number>(1);
  const pastRef = useRef<LrgxSettings[]>([]);
  const futureRef = useRef<LrgxSettings[]>([]);

  const validation = useMemo(() => lrgxValidate(settings), [settings]);
  const snapZones = useMemo(() => extractLrgxWallSnapZones(settings, 0), [settings]);

  if (!isOpen) return null;

  const commitSettings = (next: LrgxSettings) => {
    pastRef.current.push(settings);
    if (pastRef.current.length > 40) pastRef.current.shift();
    futureRef.current = [];
    onChangeSettings(next);
  };

  const handleUndoLrgx = () => {
    const prev = pastRef.current.pop();
    if (!prev) return;
    futureRef.current.push(settings);
    onChangeSettings(prev);
  };

  const handleRedoLrgx = () => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push(settings);
    onChangeSettings(next);
  };

  const patch = (partial: Partial<LrgxSettings>) => {
    commitSettings({ ...settings, ...partial });
    if (!enabled) onToggleEnabled(true);
  };

  const applyPreset = (preset: 'rect' | 'lshape' | 'ushape' | 'villa2') => {
    if (preset === 'rect') {
      onChangeSettings(createDefaultLrgxSettings({ outline: createRectangleOutline(600, 450) }));
    } else if (preset === 'lshape') {
      onChangeSettings(createDefaultLrgxSettings({ outline: createLShapeOutline(700, 600, 350, 300), roof: 2 }));
    } else if (preset === 'ushape') {
      onChangeSettings(createDefaultLrgxSettings({ outline: createUShapeOutline(800, 600, 220, 260), roof: 2 }));
    } else {
      onChangeSettings(
        createDefaultLrgxSettings({
          outline: createRectangleOutline(800, 700),
          stories: 2,
          roof: 4,
          pitch: 30,
          overhang: 30,
          addChimney: true,
          skirting: true,
          crown: true,
          stairs: true,
          stairWall: 0,
          stairWidth: 100,
          stairRun: 300,
          stairSteps: 16,
          stairOffset: 100,
          openings: [
            {
              id: 'villa_door',
              wallIndex: 1,
              level: 1,
              type: 'Door',
              centerPercent: 50,
              width: 100,
              height: 210,
              sillHeight: 0,
              doorOpenPercent: 25,
              hinge: 1,
            },
            {
              id: 'villa_win1',
              wallIndex: 2,
              level: 0,
              type: 'Window',
              centerPercent: 50,
              width: 140,
              height: 120,
              sillHeight: 90,
              doorOpenPercent: 0,
            },
            {
              id: 'villa_win2',
              wallIndex: 3,
              level: 0,
              type: 'Window',
              centerPercent: 50,
              width: 140,
              height: 120,
              sillHeight: 90,
              doorOpenPercent: 0,
            },
          ],
        })
      );
    }
    onToggleEnabled(true);
  };

  const addOpening = (type: LrgxOpeningType) => {
    const id = `${type.toLowerCase()}_${Date.now().toString(36)}`;
    const nextOp: LrgxOpening = {
      id,
      wallIndex: Math.min(selectedWall, settings.outline.length - 1),
      level: 0,
      type,
      centerPercent: 50,
      width: type === 'Window' ? 120 : 95,
      height: type === 'Window' ? 115 : 210,
      sillHeight: type === 'Window' ? 90 : 0,
      doorOpenPercent: type === 'Door' ? 25 : 0,
      hinge: 1,
    };
    patch({ openings: [...settings.openings, nextOp] });
  };

  const updateOpening = (id: string, opPatch: Partial<LrgxOpening>) => {
    patch({
      openings: settings.openings.map((o) => (o.id === id ? { ...o, ...opPatch } : o)),
    });
  };

  const removeOpening = (id: string) => {
    patch({ openings: settings.openings.filter((o) => o.id !== id) });
  };

  const renderSectionHeader = (key: SectionKey, title: string) => (
    <button
      type="button"
      onClick={() => setOpenSection(key)}
      className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold uppercase tracking-wider bg-slate-800/80 hover:bg-slate-800 text-slate-200 border-b border-slate-700"
    >
      <span>{title}</span>
      {openSection === key ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
    </button>
  );

  return (
    <div
      data-testid="lrgx-building-panel"
      className={
        embedded
          ? 'w-96 h-full border-l border-slate-700 bg-slate-900 text-slate-100 flex flex-col overflow-hidden shrink-0'
          : 'fixed right-3 top-14 bottom-14 w-96 z-40 rounded-xl border border-slate-700 bg-slate-900/95 text-slate-100 shadow-2xl flex flex-col overflow-hidden backdrop-blur'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-700 bg-slate-950/70">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-sky-400" />
          <span className="text-sm font-semibold">Ndërtesa LRGX 0.6</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndoLrgx}
            disabled={pastRef.current.length === 0}
            title="Anulo (Undo LRGX)"
            className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedoLrgx}
            disabled={futureRef.current.length === 0}
            title="Ribëj (Redo LRGX)"
            className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <label className="flex items-center gap-1.5 text-xs cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => onToggleEnabled(e.target.checked)}
              className="accent-sky-500"
            />
            <span>Aktiv</span>
          </label>
          <button
            type="button"
            onClick={onClose}
            aria-label="Mbyll panelin LRGX"
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Presetet & Statusi i Validimit */}
      <div className="px-3 py-2 border-b border-slate-800 space-y-2 bg-slate-950/40">
        <div className="grid grid-cols-4 gap-1.5 text-[11px]">
          <button type="button" onClick={() => applyPreset('rect')} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">
            Drejtkëndësh
          </button>
          <button type="button" onClick={() => applyPreset('lshape')} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">
            L-Shape
          </button>
          <button type="button" onClick={() => applyPreset('ushape')} className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700">
            U-Shape
          </button>
          <button type="button" onClick={() => applyPreset('villa2')} className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 font-medium">
            Vilë 2K
          </button>
        </div>
        <div
          className={`flex items-start gap-1.5 text-[11px] rounded px-2 py-1.5 ${
            validation.valid ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/50' : 'bg-rose-950/60 text-rose-300 border border-rose-800/60'
          }`}
        >
          {validation.valid ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>Gjeometria LRGX e vlefshme ({snapZones.length} mure magnetike për Wall Snap).</span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{validation.errors[0]}</span>
            </>
          )}
        </div>
      </div>

      {/* 6 Seksionet LRGX */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-800">
        {/* 1. BASE PLAN */}
        <div>
          {renderSectionHeader('plan', '1. Plani Bazë (Base Plan)')}
          {openSection === 'plan' && (
            <div className="p-3 space-y-2">
              <PlanEditor2D
                settings={settings}
                onChangeOutline={(outline) => patch({ outline })}
                selectedWallIndex={selectedWall}
                onSelectWall={setSelectedWall}
              />
              {/* Muret ndarëse & Dhomat */}
              <div className="rounded border border-slate-800 bg-slate-950/50 p-2 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-300">
                    Mure ndarëse ({(settings.interiorWalls ?? []).length}) & Dhoma ({(settings.rooms ?? []).length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const xs = settings.outline.map((p) => p.x);
                      const ys = settings.outline.map((p) => p.y);
                      const minX = Math.min(...xs);
                      const maxX = Math.max(...xs);
                      const midY = (Math.min(...ys) + Math.max(...ys)) * 0.5;
                      const id = `iw_${Date.now().toString(36)}`;
                      patch({
                        interiorWalls: [
                          ...(settings.interiorWalls ?? []),
                          {
                            id,
                            level: newRoomLevel,
                            start: { x: minX + settings.wallThickness * 0.5, y: midY },
                            end: { x: maxX - settings.wallThickness * 0.5, y: midY },
                            thickness: 12,
                          },
                        ],
                      });
                    }}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300"
                  >
                    + Mur ndarës
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="Emri i dhomës..."
                    className="flex-1 rounded bg-slate-800 border border-slate-700 px-2 py-1"
                  />
                  <input
                    type="number"
                    min={1}
                    max={settings.stories}
                    value={newRoomLevel}
                    onChange={(e) => setNewRoomLevel(Math.max(1, Math.min(settings.stories, Number(e.target.value) || 1)))}
                    className="w-12 rounded bg-slate-800 border border-slate-700 px-1.5 py-1 text-center"
                    title="Kati"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const name = newRoomName.trim() || `Dhoma ${(settings.rooms ?? []).length + 1}`;
                      const id = `room_${Date.now().toString(36)}`;
                      patch({
                        rooms: [
                          ...(settings.rooms ?? []),
                          {
                            id,
                            name,
                            level: newRoomLevel,
                            polygon: settings.outline.map((p) => ({ x: p.x * 0.85, y: p.y * 0.85 })),
                          },
                        ],
                      });
                    }}
                    className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white"
                  >
                    + Dhomë
                  </button>
                </div>
                {(settings.rooms ?? []).length > 0 && (
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {(settings.rooms ?? []).map((r) => (
                      <div key={r.id} className="flex items-center justify-between px-2 py-1 rounded bg-slate-900">
                        <span className="text-sky-300">
                          {r.name} <span className="text-slate-500">(Kati {r.level})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => patch({ rooms: (settings.rooms ?? []).filter((x) => x.id !== r.id) })}
                          className="text-rose-400 hover:text-rose-300"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {onChangeKitchenWallIndex && (
                <label className="block space-y-1 text-xs pt-1">
                  <span className="text-slate-400">Ngjit Kuzhinën 3DPanel (Wall Snap)</span>
                  <select
                    value={kitchenWallIndex === null ? '' : String(kitchenWallIndex)}
                    onChange={(e) => onChangeKitchenWallIndex(e.target.value === '' ? null : Number(e.target.value))}
                    className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                  >
                    <option value="">Origjina (0, 0)</option>
                    {snapZones.map((z) => {
                      const maxUsable = z.usableIntervals.reduce((m, iv) => Math.max(m, iv.lengthCm), 0);
                      return (
                        <option key={z.wallIndex} value={z.wallIndex}>
                          Muri W{z.wallIndex} ({Math.round(z.lengthCm)} cm, lirë max {Math.round(maxUsable)} cm)
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>

        {/* 2. WALLS & LEVELS */}
        <div>
          {renderSectionHeader('walls', '2. Muret & Katet (Walls & Levels)')}
          {openSection === 'walls' && (
            <div className="p-3 grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">Lartësia murit (cm)</span>
                <input
                  type="number"
                  value={settings.wallHeight}
                  onChange={(e) => patch({ wallHeight: Number(e.target.value) || 270 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Trashësia murit (cm)</span>
                <input
                  type="number"
                  value={settings.wallThickness}
                  onChange={(e) => patch({ wallThickness: Number(e.target.value) || 20 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Katet (1..20)</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={settings.stories}
                  onChange={(e) => patch({ stories: Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 1))) })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Trashësia soletës (cm)</span>
                <input
                  type="number"
                  value={settings.floorThickness}
                  onChange={(e) => patch({ floorThickness: Number(e.target.value) || 15 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="flex items-center gap-2 col-span-1 pt-1">
                <input type="checkbox" checked={settings.floors} onChange={(e) => patch({ floors: e.target.checked })} />
                <span>Soleta dyshemeje</span>
              </label>
              <label className="flex items-center gap-2 col-span-1 pt-1">
                <input type="checkbox" checked={settings.addCeilings} onChange={(e) => patch({ addCeilings: e.target.checked })} />
                <span>Tavan i varur</span>
              </label>
            </div>
          )}
        </div>

        {/* 3. DOORS & WINDOWS */}
        <div>
          {renderSectionHeader('openings', `3. Dyert & Dritaret (${settings.openings.length})`)}
          {openSection === 'openings' && (
            <div className="p-3 space-y-2.5 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">Muri: W{selectedWall}</span>
                <button
                  type="button"
                  onClick={() => addOpening('Door')}
                  className="ml-auto flex items-center gap-1 px-2 py-1 rounded bg-amber-700 hover:bg-amber-600"
                >
                  <Plus className="w-3 h-3" /> Derë
                </button>
                <button
                  type="button"
                  onClick={() => addOpening('Window')}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-sky-700 hover:bg-sky-600"
                >
                  <Plus className="w-3 h-3" /> Dritare
                </button>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {settings.openings.map((op) => (
                  <div key={op.id} className="rounded border border-slate-700 bg-slate-800/50 p-2 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sky-300">
                        {op.type} (W{op.wallIndex}, K{op.level ?? 0})
                      </span>
                      <button type="button" onClick={() => removeOpening(op.id)} className="text-rose-400 hover:text-rose-300">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-400">Poz %</span>
                        <input
                          type="number"
                          value={op.centerPercent}
                          onChange={(e) => updateOpening(op.id, { centerPercent: Number(e.target.value) })}
                          className="w-full rounded bg-slate-900 px-1.5 py-0.5"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-400">Gjer (cm)</span>
                        <input
                          type="number"
                          value={op.width}
                          onChange={(e) => updateOpening(op.id, { width: Number(e.target.value) })}
                          className="w-full rounded bg-slate-900 px-1.5 py-0.5"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="text-[10px] text-slate-400">Prag (cm)</span>
                        <input
                          type="number"
                          value={op.sillHeight}
                          disabled={op.type !== 'Window'}
                          onChange={(e) => updateOpening(op.id, { sillHeight: Number(e.target.value) })}
                          className="w-full rounded bg-slate-900 px-1.5 py-0.5 disabled:opacity-50"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 4. ROOF & CHIMNEY */}
        <div>
          {renderSectionHeader('roof', '4. Çatia & Oxhaku (Roof & Chimney)')}
          {openSection === 'roof' && (
            <div className="p-3 grid grid-cols-2 gap-2 text-xs">
              <label className="col-span-2 space-y-1">
                <span className="text-slate-400">Tipi i çatisë</span>
                <select
                  value={settings.roof}
                  onChange={(e) => patch({ roof: Number(e.target.value) as LrgxRoofType })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                >
                  <option value={1}>1 - Pa çati</option>
                  <option value={2}>2 - Flat (E sheshtë)</option>
                  <option value={3}>3 - Shed (1 ujë)</option>
                  <option value={4}>4 - Gable (2 ujë)</option>
                  <option value={5}>5 - Hip (4 ujëra)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Pjerrësia (°)</span>
                <input
                  type="number"
                  value={settings.pitch}
                  onChange={(e) => patch({ pitch: Number(e.target.value) || 30 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Streha (cm)</span>
                <input
                  type="number"
                  value={settings.overhang}
                  onChange={(e) => patch({ overhang: Number(e.target.value) || 0 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={settings.ridge90} onChange={(e) => patch({ ridge90: e.target.checked })} />
                <span>Rrotullo 90°</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={settings.addChimney} onChange={(e) => patch({ addChimney: e.target.checked })} />
                <span>Oxhak</span>
              </label>
            </div>
          )}
        </div>

        {/* 5. INTERIOR TRIM */}
        <div>
          {renderSectionHeader('trim', '5. Plintat & Kornizat (Interior Trim)')}
          {openSection === 'trim' && (
            <div className="p-3 grid grid-cols-2 gap-2 text-xs">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={settings.skirting} onChange={(e) => patch({ skirting: e.target.checked })} />
                <span>Plintë dyshemeje</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={settings.crown} onChange={(e) => patch({ crown: e.target.checked })} />
                <span>Kornizë tavani</span>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Lartësi plinte (cm)</span>
                <input
                  type="number"
                  value={settings.skirtingHeight}
                  onChange={(e) => patch({ skirtingHeight: Number(e.target.value) || 10 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Lartësi kornize (cm)</span>
                <input
                  type="number"
                  value={settings.crownHeight}
                  onChange={(e) => patch({ crownHeight: Number(e.target.value) || 12 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
            </div>
          )}
        </div>

        {/* 6. STRAIGHT STAIRS */}
        <div>
          {renderSectionHeader('stairs', '6. Shkallët (Straight Stairs)')}
          {openSection === 'stairs' && (
            <div className="p-3 grid grid-cols-2 gap-2 text-xs">
              <label className="flex items-center gap-2 col-span-1">
                <input type="checkbox" checked={settings.stairs} onChange={(e) => patch({ stairs: e.target.checked })} />
                <span>Aktivo shkallët</span>
              </label>
              <label className="flex items-center gap-2 col-span-1">
                <input type="checkbox" checked={settings.rails} onChange={(e) => patch({ rails: e.target.checked })} />
                <span>Parmakë</span>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Muri (0..n-1)</span>
                <input
                  type="number"
                  value={settings.stairWall}
                  onChange={(e) => patch({ stairWall: Number(e.target.value) || 0 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Offset (cm)</span>
                <input
                  type="number"
                  value={settings.stairOffset}
                  onChange={(e) => patch({ stairOffset: Number(e.target.value) || 100 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Gjerësia (cm)</span>
                <input
                  type="number"
                  value={settings.stairWidth}
                  onChange={(e) => patch({ stairWidth: Number(e.target.value) || 100 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">Gjatësia run (cm)</span>
                <input
                  type="number"
                  value={settings.stairRun}
                  onChange={(e) => patch({ stairRun: Number(e.target.value) || 300 })}
                  className="w-full rounded bg-slate-800 border border-slate-700 px-2 py-1"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Footer info */}
      <div className="px-3 py-2 border-t border-slate-800 bg-slate-950/70 flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1">
          <Layers className="w-3.5 h-3.5 text-sky-400" />
          Schema v{settings.schema} · {settings.units}
        </span>
        <span>{settings.stories} kat(e)</span>
      </div>
    </div>
  );
};

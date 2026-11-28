/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { NumberField } from '../NumberField';
import {
  CABINET_MATERIALS,
  CabinetMaterial,
  HANDLE_METAS,
  HandleType,
} from '../../types/kitchen';
import {
  HALLWAY_CUSHION_COLORS,
  HALLWAY_DOOR_STYLE_LABELS,
  HALLWAY_MODULE_METAS,
  HALLWAY_PRODUCTION_STANDARDS,
  HallwayCushionColor,
  HallwayDoorStyle,
  HallwayModule,
  HallwayModulePresetKind,
  createHallwayModule,
  getDefaultHallwayDoorCount,
} from '../../types/hallway';
import {
  Sliders,
  Copy,
  Trash2,
  Lightbulb,
  Palette,
  Check,
  Armchair,
  Layers,
  XCircle,
} from 'lucide-react';

interface HallwayInspectorProps {
  module: HallwayModule | null;
  moduleIndex: number;
  totalModules: number;
  onUpdateModule: (updates: Partial<HallwayModule>) => void;
  onDuplicateModule: (id: string) => void;
  onDeleteModule: (id: string) => void;
  onDeselect?: () => void;
  onApplyMaterialToAll?: (material: CabinetMaterial) => void;
}

export const HallwayInspector: React.FC<HallwayInspectorProps> = ({
  module,
  moduleIndex,
  totalModules,
  onUpdateModule,
  onDuplicateModule,
  onDeleteModule,
  onDeselect,
  onApplyMaterialToAll,
}) => {
  const [materialCategory, setMaterialCategory] = useState<'all' | 'wood' | 'matte' | 'gloss'>('all');
  const [widthRangeError, setWidthRangeError] = useState<string | null>(null);
  const [heightRangeError, setHeightRangeError] = useState<string | null>(null);
  const [depthRangeError, setDepthRangeError] = useState<string | null>(null);

  if (!module) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-zinc-900 border border-zinc-800 rounded-xl">
        <Sliders className="w-10 h-10 text-zinc-500 mb-3" />
        <div className="text-sm font-semibold text-zinc-300">Nuk ka modul të zgjedhur</div>
        <p className="text-xs text-zinc-400 mt-1 max-w-xs">
          Zgjidhni një modul garderobe nga sekuenca, pamja 2D ose pamja 3D për të konfiguruar dimensionet, stolin, grepat dhe dyert.
        </p>
      </div>
    );
  }

  const S = HALLWAY_PRODUCTION_STANDARDS;
  const meta = HALLWAY_MODULE_METAS[module.presetKind];

  const filteredMaterials = (Object.keys(CABINET_MATERIALS) as CabinetMaterial[]).filter(
    (k) => materialCategory === 'all' || CABINET_MATERIALS[k].category === materialCategory
  );

  const handlePresetSwitch = (newPreset: HallwayModulePresetKind) => {
    const template = createHallwayModule(newPreset, {
      id: module.id,
      widthCm: Math.max(HALLWAY_MODULE_METAS[newPreset].minWidthCm, Math.min(HALLWAY_MODULE_METAS[newPreset].maxWidthCm, module.widthCm)),
      heightCm: module.heightCm,
      depthCm: module.depthCm,
      plinthCm: module.plinthCm,
      material: module.material,
      doorStyle: module.doorStyle,
      handle: module.handle,
      hasLedStrip: module.hasLedStrip,
      ledSensor: module.ledSensor,
    });
    onUpdateModule(template);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 h-full flex flex-col gap-4 overflow-y-auto shadow-xl select-none">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-zinc-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-xs font-bold border border-emerald-500/30">
              Moduli #{moduleIndex + 1}
            </span>
            <h2 className="text-sm font-semibold text-zinc-100">{meta.label}</h2>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">{meta.description}</p>
        </div>
        <div className="flex items-center gap-1">
          {onDeselect && (
            <button
              type="button"
              onClick={onDeselect}
              aria-label="Çzgjidh modulin"
              title="Hiq zgjedhjen e modulit (Deselect / Esc)"
              className="p-1.5 text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 rounded border border-zinc-800"
            >
              <XCircle className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDuplicateModule(module.id)}
            aria-label="Dupliko modulin"
            title="Dupliko modulin"
            className="p-1.5 text-zinc-400 hover:text-blue-300 hover:bg-zinc-800 rounded border border-zinc-800"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteModule(module.id)}
            disabled={totalModules <= 1}
            aria-label="Fshi modulin"
            title="Fshi modulin"
            className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-zinc-800 rounded border border-zinc-800 disabled:opacity-30"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Preset Kind Switcher */}
      <div className="space-y-1.5">
        <label htmlFor="hallway-preset-select" className="block text-xs font-medium text-zinc-300">
          Lloji i Modulit të Korridorit
        </label>
        <select
          id="hallway-preset-select"
          value={module.presetKind}
          onChange={(e) => handlePresetSwitch(e.target.value as HallwayModulePresetKind)}
          className="w-full bg-zinc-950 border border-zinc-700 text-xs text-zinc-100 rounded-lg px-2.5 py-2"
        >
          {(Object.keys(HALLWAY_MODULE_METAS) as HallwayModulePresetKind[]).map((pk) => (
            <option key={pk} value={pk}>
              {HALLWAY_MODULE_METAS[pk].label}
            </option>
          ))}
        </select>
      </div>

      {/* Dimensions */}
      <div className="space-y-2.5 p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
        <div className="text-xs font-semibold text-zinc-200">Dimensionet (cm)</div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label htmlFor="hrw-width" className="block text-[11px] text-zinc-400 mb-1">Gjerësia</label>
            <NumberField
              id="hrw-width"
              ariaLabel="Gjerësia e modulit në cm"
              min={S.minWidthCm}
              max={S.maxWidthCm}
              step={5}
              value={module.widthCm}
              onValidationError={setWidthRangeError}
              onCommit={(val) => {
                const autoDivs = val > 80 && module.verticalDividers === 0 ? 1 : module.verticalDividers;
                const autoDoors =
                  module.doorCount > 0 ? Math.max(module.doorCount, Math.ceil(val / 60)) : 0;
                onUpdateModule({ widthCm: val, verticalDividers: autoDivs, doorCount: autoDoors });
              }}
              className="w-full px-2 py-1.5 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="hrw-height" className="block text-[11px] text-zinc-400 mb-1">Lartësia</label>
            <NumberField
              id="hrw-height"
              ariaLabel="Lartësia totale në cm"
              min={S.minHeightCm}
              max={S.maxHeightCm}
              step={5}
              value={module.heightCm}
              onValidationError={setHeightRangeError}
              onCommit={(val) => onUpdateModule({ heightCm: val })}
              className="w-full px-2 py-1.5 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="hrw-depth" className="block text-[11px] text-zinc-400 mb-1">Thellësia</label>
            <NumberField
              id="hrw-depth"
              ariaLabel="Thellësia e korridorit në cm"
              min={S.minDepthCm}
              max={S.maxDepthCm}
              step={1}
              value={module.depthCm}
              onValidationError={setDepthRangeError}
              onCommit={(val) => onUpdateModule({ depthCm: val })}
              className="w-full px-2 py-1.5 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
        </div>

        {(widthRangeError || heightRangeError || depthRangeError) && (
          <div role="alert" className="text-[11px] text-red-400 font-medium">
            {widthRangeError || heightRangeError || depthRangeError}
          </div>
        )}

        <div className="flex flex-wrap gap-1 pt-1">
          {meta.allowedWidthsCm.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                const autoDivs = w > 80 && module.verticalDividers === 0 ? 1 : module.verticalDividers;
                const autoDoors =
                  module.doorCount > 0 ? Math.max(module.doorCount, Math.ceil(w / 60)) : 0;
                onUpdateModule({ widthCm: w, verticalDividers: autoDivs, doorCount: autoDoors });
              }}
              className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
                module.widthCm === w
                  ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {w}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div>
            <label htmlFor="hrw-plinth" className="block text-[11px] text-zinc-400 mb-1">Plinthi (cm)</label>
            <NumberField
              id="hrw-plinth"
              ariaLabel="Plinthi në cm"
              min={S.minPlinthCm}
              max={S.maxPlinthCm}
              step={1}
              value={module.plinthCm}
              onCommit={(val) => onUpdateModule({ plinthCm: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="hrw-topbox" className="block text-[11px] text-zinc-400 mb-1">TopBox (cm)</label>
            <select
              id="hrw-topbox"
              value={module.topBoxCm}
              onChange={(e) => onUpdateModule({ topBoxCm: Number(e.target.value) })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            >
              <option value={0}>Pa TopBox (0)</option>
              <option value={30}>30 cm</option>
              <option value={35}>35 cm</option>
              <option value={40}>40 cm</option>
              <option value={50}>50 cm</option>
            </select>
          </div>
          <div>
            <label htmlFor="hrw-vdiv" className="block text-[11px] text-zinc-400 mb-1">Ndarës Vert.</label>
            <select
              id="hrw-vdiv"
              value={module.verticalDividers}
              onChange={(e) => onUpdateModule({ verticalDividers: Number(e.target.value) })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            >
              <option value={0}>0</option>
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </div>
        </div>
      </div>

      {/* Hallway Functional Elements (Bench, Hooks, Mirror, Slats, Shoe shelves) */}
      <div className="space-y-3 p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
          <Armchair className="w-3.5 h-3.5 text-amber-400" />
          <span>Elementet e Korridorit</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="hrw-hooks" className="block text-[11px] text-zinc-400 mb-1">Grepa Palltosh</label>
            <NumberField
              id="hrw-hooks"
              ariaLabel="Numri i grepave të palltove"
              min={0}
              max={8}
              step={1}
              value={module.hookCount}
              onCommit={(val) => onUpdateModule({ hookCount: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="hrw-shoe-shelves" className="block text-[11px] text-zinc-400 mb-1">Rafte Këpucësh</label>
            <NumberField
              id="hrw-shoe-shelves"
              ariaLabel="Numri i rafteve të këpucëve"
              min={0}
              max={8}
              step={1}
              value={module.shoeShelfCount}
              onCommit={(val) => onUpdateModule({ shoeShelfCount: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="hrw-drawers" className="block text-[11px] text-zinc-400 mb-1">Sirtarë Çelësash</label>
            <NumberField
              id="hrw-drawers"
              ariaLabel="Numri i sirtarëve"
              min={0}
              max={4}
              step={1}
              value={module.drawerCount}
              onCommit={(val) => onUpdateModule({ drawerCount: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="hrw-shelves" className="block text-[11px] text-zinc-400 mb-1">Rafte të Brendshme</label>
            <NumberField
              id="hrw-shelves"
              ariaLabel="Numri i rafteve të brendshme"
              min={0}
              max={8}
              step={1}
              value={module.shelfCount}
              onCommit={(val) => onUpdateModule({ shelfCount: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
        </div>

        {module.presetKind === 'BenchWithCoatRack' && (
          <div>
            <label htmlFor="hrw-bench-height" className="block text-[11px] text-zinc-400 mb-1">
              Lartësia e Stolit (ergonomike 42–48 cm)
            </label>
            <NumberField
              id="hrw-bench-height"
              ariaLabel="Lartësia e stolit në cm"
              min={S.minBenchHeightCm}
              max={S.maxBenchHeightCm}
              step={1}
              value={module.benchHeightCm}
              onCommit={(val) => onUpdateModule({ benchHeightCm: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
          <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={module.hasSlattedBack}
              onChange={(e) => onUpdateModule({ hasSlattedBack: e.target.checked })}
              className="rounded border-zinc-700 bg-zinc-900 text-blue-500"
            />
            <span>Panel me Brinjë</span>
          </label>
          <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={module.hasMirror}
              onChange={(e) => onUpdateModule({ hasMirror: e.target.checked })}
              className="rounded border-zinc-700 bg-zinc-900 text-blue-500"
            />
            <span>Pasqyrë e Plotë</span>
          </label>
          <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={module.hasHangingRod}
              onChange={(e) => onUpdateModule({ hasHangingRod: e.target.checked })}
              className="rounded border-zinc-700 bg-zinc-900 text-blue-500"
            />
            <span>Shufër Varëse</span>
          </label>
          <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={module.hasBenchCushion}
              onChange={(e) => onUpdateModule({ hasBenchCushion: e.target.checked })}
              className="rounded border-zinc-700 bg-zinc-900 text-blue-500"
            />
            <span>Jastëk Stoli</span>
          </label>
        </div>

        {module.hasBenchCushion && (
          <div>
            <div className="text-[11px] text-zinc-400 mb-1.5">Ngjyra e Jastëkut:</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(HALLWAY_CUSHION_COLORS) as HallwayCushionColor[]).map((ck) => {
                const c = HALLWAY_CUSHION_COLORS[ck];
                const active = module.cushionColor === ck;
                return (
                  <button
                    key={ck}
                    type="button"
                    onClick={() => onUpdateModule({ cushionColor: ck })}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] text-left ${
                      active
                        ? 'bg-blue-600/15 border-blue-500 text-zinc-100'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/20 shrink-0"
                      style={{ backgroundColor: c.colorHex }}
                    />
                    <span className="truncate">{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Doors & Handles */}
      <div className="space-y-2.5 p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
          <Layers className="w-3.5 h-3.5 text-sky-400" />
          <span>Kanatat &amp; Dorezat</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="hrw-door-count" className="block text-[11px] text-zinc-400 mb-1">Nr. i Kanatave</label>
            <select
              id="hrw-door-count"
              value={module.doorCount}
              onChange={(e) => onUpdateModule({ doorCount: Number(e.target.value) })}
              className="w-full px-2 py-1.5 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-100"
            >
              <option value={0}>0 (E Hapur)</option>
              <option value={1}>1 kanatë</option>
              <option value={2}>2 kanata</option>
              <option value={3}>3 kanata</option>
              <option value={4}>4 kanata</option>
            </select>
          </div>
          <div>
            <label htmlFor="hrw-door-style" className="block text-[11px] text-zinc-400 mb-1">Stili i Kanatave</label>
            <select
              id="hrw-door-style"
              value={module.doorStyle}
              onChange={(e) => onUpdateModule({ doorStyle: e.target.value as HallwayDoorStyle })}
              className="w-full px-2 py-1.5 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-100"
            >
              {(Object.keys(HALLWAY_DOOR_STYLE_LABELS) as HallwayDoorStyle[]).map((sk) => (
                <option key={sk} value={sk}>
                  {HALLWAY_DOOR_STYLE_LABELS[sk]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="hrw-handle" className="block text-[11px] text-zinc-400 mb-1">Doreza</label>
          <select
            id="hrw-handle"
            value={module.handle}
            onChange={(e) => onUpdateModule({ handle: e.target.value as HandleType })}
            className="w-full px-2 py-1.5 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-100"
          >
            {(Object.keys(HANDLE_METAS) as HandleType[]).map((hk) => (
              <option key={hk} value={hk}>
                {HANDLE_METAS[hk].label}
              </option>
            ))}
          </select>
        </div>

        {module.doorCount === 0 && module.presetKind !== 'MirrorPanel' && module.presetKind !== 'SlattedCoatPanel' && (
          <button
            type="button"
            onClick={() =>
              onUpdateModule({
                doorCount: getDefaultHallwayDoorCount(module.presetKind, module.widthCm) || 1,
              })
            }
            className="text-[11px] text-blue-400 hover:underline"
          >
            Shto dyer automatikisht sipas gjerësisë
          </button>
        )}
      </div>

      {/* Material Selector */}
      <div className="space-y-2 p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
            <Palette className="w-3.5 h-3.5 text-amber-400" />
            <span>Materiali i Modulit</span>
          </div>
          {onApplyMaterialToAll && module.material && (
            <button
              type="button"
              onClick={() => onApplyMaterialToAll(module.material!)}
              className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-blue-400 border border-zinc-800"
            >
              Apliko në të gjitha
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {([
            ['all', 'Të gjitha'],
            ['wood', 'Dru'],
            ['matte', 'Mat'],
            ['gloss', 'Shkëlqim'],
          ] as const).map(([cat, label]) => (
            <button
              key={cat}
              type="button"
              onClick={() => setMaterialCategory(cat)}
              className={`flex-1 py-1 text-[10px] rounded border ${
                materialCategory === cat
                  ? 'bg-zinc-800 border-zinc-600 text-zinc-100 font-semibold'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {filteredMaterials.map((mk) => {
            const mat = CABINET_MATERIALS[mk];
            const isSelected = (module.material ?? 'OakWood') === mk;
            return (
              <button
                key={mk}
                type="button"
                onClick={() => onUpdateModule({ material: mk })}
                className={`flex items-center gap-2 p-1.5 rounded border text-left transition-colors ${
                  isSelected
                    ? 'bg-blue-600/15 border-blue-500 text-zinc-100'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <span
                  className="w-4 h-4 rounded border border-white/20 shrink-0"
                  style={{ backgroundColor: mat.colorHex }}
                />
                <span className="text-[11px] truncate flex-1">{mat.name}</span>
                {isSelected && <Check className="w-3 h-3 text-blue-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cabinet Lighting */}
      <div className="space-y-2 p-3 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
            <Lightbulb className={`w-3.5 h-3.5 ${module.hasLedStrip ? 'text-amber-400' : 'text-zinc-500'}`} />
            <span>Ndriçimi i Garderobës</span>
          </div>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
              module.hasLedStrip
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'bg-zinc-900 text-zinc-500 border border-zinc-800'
            }`}
          >
            {module.hasLedStrip ? 'Aktiv' : 'Joaktiv'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <label className="flex items-center gap-2 text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={module.hasLedStrip}
              onChange={(e) => onUpdateModule({ hasLedStrip: e.target.checked })}
              className="rounded border-zinc-700 bg-zinc-900 text-amber-500"
            />
            <span>Shirit LED 24V (3000K)</span>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={module.ledSensor}
              disabled={!module.hasLedStrip}
              onChange={(e) => onUpdateModule({ ledSensor: e.target.checked })}
              className="rounded border-zinc-700 bg-zinc-900 text-amber-500"
            />
            <span>Sensor PIR</span>
          </label>
        </div>
      </div>
    </div>
  );
};

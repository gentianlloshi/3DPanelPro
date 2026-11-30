/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { NumberField } from '../NumberField';
import {
  CABINET_MATERIALS,
  CabinetMaterial,
} from '../../types/kitchen';
import {
  WARDROBE_DOOR_STYLE_LABELS,
  WARDROBE_FINISH_LABELS,
  WARDROBE_HANDLE_METAS,
  WARDROBE_INTERIOR_LABELS,
  WARDROBE_LED_ZONE_LABELS,
  WARDROBE_MODULE_METAS,
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeBay,
  WardrobeCompositeSpec,
  WardrobeDoorStyle,
  WardrobeDoorSystem,
  WardrobeFinishType,
  WardrobeHandleType,
  WardrobeInteriorKind,
  WardrobeInteriorZone,
  WardrobeLedZoneKind,
  WardrobeModule,
  WardrobeModulePresetKind,
  WardrobeTopRow,
  convertModulePresetKind,
  fitBayWidthsToModule,
  fitZonesToInternalHeight,
  getBayZonesTotalHeightCm,
  getDefaultDoorCount,
  getEffectiveModuleBays,
  getModuleTopBoxTotalCm,
  getWardrobeInternalHeightCm,
  isWardrobeCompositeKind,
} from '../../types/wardrobe';
import {
  Sliders,
  Copy,
  Trash2,
  Plus,
  Lightbulb,
  Palette,
  Layers,
  Grid,
  Check,
  Sparkles,
  XCircle,
} from 'lucide-react';

interface WardrobeInspectorProps {
  module: WardrobeModule | null;
  moduleIndex: number;
  totalModules: number;
  onUpdateModule: (updates: Partial<WardrobeModule>) => void;
  onDuplicateModule: (id: string) => void;
  onDeleteModule: (id: string) => void;
  onDeselect?: () => void;
  onApplyMaterialToAll?: (material: CabinetMaterial) => void;
}

export const WardrobeInspector: React.FC<WardrobeInspectorProps> = ({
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
  const [snap32mm, setSnap32mm] = useState(true);
  const [selectedBayIdx, setSelectedBayIdx] = useState(0);
  const [widthRangeError, setWidthRangeError] = useState<string | null>(null);
  const [heightRangeError, setHeightRangeError] = useState<string | null>(null);
  const [depthRangeError, setDepthRangeError] = useState<string | null>(null);

  if (!module) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center bg-zinc-900 border border-zinc-800 rounded-xl">
        <Sliders className="w-10 h-10 text-zinc-500 mb-3" />
        <div className="text-sm font-semibold text-zinc-300">Nuk ka modul të zgjedhur</div>
        <p className="text-xs text-zinc-400 mt-1 max-w-xs">
          Zgjidhni një modul dollapi nga sekuenca, pamja 2D ose pamja 3D për të konfiguruar dimensionet, dyert dhe brendësinë.
        </p>
      </div>
    );
  }

  const S = WARDROBE_PRODUCTION_STANDARDS;
  const meta = WARDROBE_MODULE_METAS[module.presetKind ?? 'HangLong'];
  const isComposite = isWardrobeCompositeKind(module.presetKind);
  const isScribe = module.presetKind === 'ScribeFiller';
  const isOpenTower = module.presetKind === 'OpenTower';

  const minWidthBound = isScribe
    ? 5
    : isOpenTower || module.presetKind === 'Nightstand'
      ? 35
      : module.presetKind === 'BedBridge'
        ? 140
        : S.standardMinWidthCm;
  const maxWidthBound =
    module.presetKind === 'BedBridge'
      ? 220
      : isComposite
        ? 160
        : isScribe
          ? 20
          : S.standardMaxWidthCm;
  const minHeightBound = module.presetKind === 'Nightstand' ? S.minHeightCm : S.fullModuleMinHeightCm;
  const minDepthBound = isScribe || isOpenTower || isComposite ? S.minDepthCm : S.closedMinDepthCm;

  const topBoxTotal = getModuleTopBoxTotalCm(module);
  const internalHeightCm = getWardrobeInternalHeightCm(
    module.heightCm,
    module.plinthCm,
    topBoxTotal
  );

  const bays = getEffectiveModuleBays(module);
  const safeBayIdx = Math.min(selectedBayIdx, Math.max(0, bays.length - 1));
  const activeBay = bays[safeBayIdx] ?? { id: `${module.id}_b0`, widthCm: module.widthCm, zones: module.interior };
  const zonesSumCm = getBayZonesTotalHeightCm(activeBay.zones);
  const heightDeltaCm = Math.round((internalHeightCm - zonesSumCm) * 10) / 10;

  const filteredMaterials = (Object.keys(CABINET_MATERIALS) as CabinetMaterial[]).filter(
    (k) => materialCategory === 'all' || CABINET_MATERIALS[k].category === materialCategory
  );

  const snapValue = (cm: number) => {
    if (!snap32mm) return Math.round(cm * 10) / 10;
    const step = S.system32StepCm;
    return Math.round((Math.round(cm / step) * step) * 10) / 10;
  };

  const commitBays = (nextBays: WardrobeBay[]) => {
    onUpdateModule({
      bays: nextBays,
      verticalDividers: Math.max(0, nextBays.length - 1),
      interior: nextBays[0]?.zones ?? module.interior,
    });
  };

  const handleDividerCountChange = (vd: number) => {
    const targetCount = Math.max(1, vd + 1);
    const current = getEffectiveModuleBays(module);
    let nextBays: WardrobeBay[];
    if (targetCount > current.length) {
      const clonedExtras = Array.from({ length: targetCount - current.length }).map((_, i) => ({
        id: `bay_${crypto.randomUUID().slice(0, 6)}`,
        widthCm: 50,
        zones: current[current.length - 1].zones.map((z, zi) => ({
          ...z,
          id: `z_${crypto.randomUUID().slice(0, 6)}_${i}_${zi}`,
        })),
      }));
      nextBays = fitBayWidthsToModule([...current, ...clonedExtras], module.widthCm);
    } else {
      nextBays = fitBayWidthsToModule(current.slice(0, targetCount), module.widthCm);
    }
    setSelectedBayIdx(Math.min(safeBayIdx, nextBays.length - 1));
    commitBays(nextBays);
  };

  const handleUpdateZone = (zoneId: string, patch: Partial<WardrobeInteriorZone>) => {
    const nextBays = bays.map((b, bi) => {
      if (bi !== safeBayIdx) return b;
      return {
        ...b,
        zones: b.zones.map((z) => {
          if (z.id !== zoneId) return z;
          const updated = { ...z, ...patch };
          if (patch.kind === 'Shelves' && !updated.shelfCount) updated.shelfCount = 4;
          if (patch.kind === 'ShoeRack' && !updated.shelfCount) updated.shelfCount = 4;
          if (patch.kind === 'Drawers') {
            if (!updated.drawerCount) updated.drawerCount = 4;
            if (!updated.frontType) updated.frontType = 'internal';
          }
          return updated;
        }),
      };
    });
    commitBays(nextBays);
  };

  const handleAddZone = () => {
    const remaining = Math.max(20, Math.round((internalHeightCm - zonesSumCm - 1.8) * 10) / 10);
    const newZone: WardrobeInteriorZone = {
      id: `z_${crypto.randomUUID().slice(0, 8)}`,
      kind: 'Shelves',
      heightCm: remaining,
      shelfCount: 2,
    };
    const nextBays = bays.map((b, bi) =>
      bi === safeBayIdx ? { ...b, zones: [...b.zones, newZone] } : b
    );
    commitBays(nextBays);
  };

  const handleDeleteZone = (zoneId: string) => {
    if (activeBay.zones.length <= 1) return;
    const nextBays = bays.map((b, bi) =>
      bi === safeBayIdx ? { ...b, zones: b.zones.filter((z) => z.id !== zoneId) } : b
    );
    commitBays(nextBays);
  };

  const handleAutoFitZones = () => {
    const nextBays = bays.map((b, bi) =>
      bi === safeBayIdx ? { ...b, zones: fitZonesToInternalHeight(b.zones, internalHeightCm) } : b
    );
    commitBays(nextBays);
  };

  const handleSetTopRowCount = (count: 0 | 1 | 2) => {
    let nextRows: WardrobeTopRow[] | undefined;
    if (count === 0) {
      nextRows = undefined;
    } else if (count === 1) {
      nextRows = [
        module.topRows?.[0] ?? {
          id: `tr_${crypto.randomUUID().slice(0, 6)}`,
          heightCm: 40,
          doorCount: Math.max(1, module.doorCount),
        },
      ];
    } else {
      const r0 = module.topRows?.[0] ?? {
        id: `tr_${crypto.randomUUID().slice(0, 6)}`,
        heightCm: 35,
        doorCount: Math.max(1, module.doorCount),
      };
      const r1 = module.topRows?.[1] ?? {
        id: `tr_${crypto.randomUUID().slice(0, 6)}`,
        heightCm: 30,
        doorCount: Math.max(1, module.doorCount),
      };
      nextRows = [r0, r1];
    }
    const nextTb = nextRows ? Math.round(nextRows.reduce((s, r) => s + r.heightCm, 0) * 10) / 10 : 0;
    const nextInternal = getWardrobeInternalHeightCm(module.heightCm, module.plinthCm, nextTb);
    const nextBays = bays.map((b) => ({
      ...b,
      zones: fitZonesToInternalHeight(b.zones, nextInternal),
    }));
    onUpdateModule({
      topRows: nextRows,
      topBoxCm: nextTb,
      bays: nextBays,
      interior: nextBays[0]?.zones ?? module.interior,
    });
  };

  const updateComposite = (patch: Partial<WardrobeCompositeSpec>) => {
    onUpdateModule({
      composite: {
        ...(module.composite ?? {}),
        ...patch,
      },
    });
  };

  const toggleLedZone = (zoneKey: WardrobeLedZoneKind) => {
    const current = module.ledZones ?? ['inside_hanging'];
    const exists = current.includes(zoneKey);
    const next = exists ? current.filter((z) => z !== zoneKey) : [...current, zoneKey];
    onUpdateModule({ ledZones: next });
  };

  const currentTopRowCount = module.topRows?.length
    ? Math.min(2, module.topRows.length)
    : module.topBoxCm > 0
      ? 1
      : 0;

  return (
    <div className="h-full flex flex-col bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="px-4 py-3 bg-zinc-950/90 border-b border-zinc-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-xs font-bold bg-blue-600/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded">
            #{moduleIndex + 1}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-zinc-100 truncate">Inspektori i Dollapit</div>
            <div className="text-[11px] text-zinc-400 truncate">{meta.label}</div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onDeselect && (
            <button
              type="button"
              onClick={onDeselect}
              title="Hiq zgjedhjen e modulit (Deselect / Esc)"
              aria-label="Çzgjidh modulin"
              className="p-1.5 text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 rounded-md"
            >
              <XCircle className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDuplicateModule(module.id)}
            title="Dupliko modulin"
            aria-label="Dupliko modulin"
            className="p-1.5 text-zinc-400 hover:text-blue-300 hover:bg-zinc-800 rounded-md"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteModule(module.id)}
            disabled={totalModules <= 1}
            title="Fshi modulin"
            aria-label="Fshi modulin"
            className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-md disabled:opacity-20"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-zinc-200 text-xs">
        {/* Preset Kind */}
        <div>
          <span className="font-semibold text-zinc-300 block mb-2">KATEGORIA E MODULIT</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(WARDROBE_MODULE_METAS) as WardrobeModulePresetKind[]).map((k) => {
              const m = WARDROBE_MODULE_METAS[k];
              const active = module.presetKind === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    if (module.presetKind === k) return;
                    setSelectedBayIdx(0);
                    onUpdateModule(convertModulePresetKind(module, k));
                  }}
                  className={`p-1.5 rounded-lg border text-left transition-colors ${
                    active
                      ? 'bg-blue-600/20 border-blue-500 text-white font-semibold'
                      : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="text-[11px] truncate">{m.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dimensions */}
        <div className="pt-2 border-t border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-zinc-300">PËRMASAT (CM)</span>
            <span className="font-mono text-blue-400 font-bold">
              {module.widthCm} × {module.depthCm} × {module.heightCm}
            </span>
          </div>

          <div className="bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="wardrobe-width-input" className="text-zinc-400">
                Gjerësia ({minWidthBound}–{maxWidthBound}):
              </label>
              <div className="flex items-center gap-1 font-mono">
                <NumberField
                  id="wardrobe-width-input"
                  ariaLabel="Gjerësia e dollapit në cm"
                  min={minWidthBound}
                  max={maxWidthBound}
                  step={5}
                  value={module.widthCm}
                  onCommit={(v) => {
                    const nextBays = fitBayWidthsToModule(bays, v);
                    onUpdateModule({
                      widthCm: v,
                      bays: nextBays,
                      verticalDividers: Math.max(0, nextBays.length - 1),
                      doorCount: getDefaultDoorCount(v, module.doorSystem),
                    });
                  }}
                  onValidationError={setWidthRangeError}
                  className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                />
                <span className="text-zinc-400">cm</span>
              </div>
            </div>
            {widthRangeError && (
              <div role="alert" className="text-[11px] text-red-400">
                {widthRangeError}
              </div>
            )}

            <div className="flex items-center gap-1 flex-wrap">
              {meta.allowedWidthsCm.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    const nextBays = fitBayWidthsToModule(bays, w);
                    onUpdateModule({
                      widthCm: w,
                      bays: nextBays,
                      verticalDividers: Math.max(0, nextBays.length - 1),
                      doorCount: getDefaultDoorCount(w, module.doorSystem),
                    });
                  }}
                  className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
                    module.widthCm === w
                      ? 'bg-blue-600 border-blue-500 text-white font-bold'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label htmlFor="wardrobe-height-input" className="text-[11px] text-zinc-400 block mb-0.5">
                  Lartësia ({minHeightBound}–{S.maxHeightCm}):
                </label>
                <div className="flex items-center gap-1 font-mono">
                  <NumberField
                    id="wardrobe-height-input"
                    ariaLabel="Lartësia e dollapit në cm"
                    min={minHeightBound}
                    max={S.maxHeightCm}
                    step={5}
                    value={module.heightCm}
                    onCommit={(v) => {
                      const nextInternal = getWardrobeInternalHeightCm(v, module.plinthCm, topBoxTotal);
                      const nextBays = bays.map((b) => ({
                        ...b,
                        zones: fitZonesToInternalHeight(b.zones, nextInternal),
                      }));
                      onUpdateModule({
                        heightCm: v,
                        bays: nextBays,
                        interior: nextBays[0]?.zones ?? module.interior,
                      });
                    }}
                    onValidationError={setHeightRangeError}
                    className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                  />
                  <span className="text-zinc-400 text-[11px]">cm</span>
                </div>
                {heightRangeError && <div role="alert" className="text-[10px] text-red-400 mt-0.5">{heightRangeError}</div>}
              </div>

              <div>
                <label htmlFor="wardrobe-depth-input" className="text-[11px] text-zinc-400 block mb-0.5">
                  Thellësia ({minDepthBound}–{S.maxDepthCm}):
                </label>
                <div className="flex items-center gap-1 font-mono">
                  <NumberField
                    id="wardrobe-depth-input"
                    ariaLabel="Thellësia e dollapit në cm"
                    min={minDepthBound}
                    max={S.maxDepthCm}
                    step={1}
                    value={module.depthCm}
                    onCommit={(v) => onUpdateModule({ depthCm: v })}
                    onValidationError={setDepthRangeError}
                    className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                  />
                  <span className="text-zinc-400 text-[11px]">cm</span>
                </div>
                {depthRangeError && <div role="alert" className="text-[10px] text-red-400 mt-0.5">{depthRangeError}</div>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label htmlFor="wardrobe-plinth-input" className="text-[11px] text-zinc-400 block mb-0.5">
                  Plinthi (0–15):
                </label>
                <div className="flex items-center gap-1 font-mono">
                  <NumberField
                    id="wardrobe-plinth-input"
                    ariaLabel="Lartësia e plinthit në cm"
                    min={S.minPlinthCm}
                    max={S.maxPlinthCm}
                    step={1}
                    value={module.plinthCm}
                    onCommit={(v) => {
                      const nextInternal = getWardrobeInternalHeightCm(module.heightCm, v, topBoxTotal);
                      const nextBays = bays.map((b) => ({
                        ...b,
                        zones: fitZonesToInternalHeight(b.zones, nextInternal),
                      }));
                      onUpdateModule({
                        plinthCm: v,
                        bays: nextBays,
                        interior: nextBays[0]?.zones ?? module.interior,
                      });
                    }}
                    className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                  />
                  <span className="text-zinc-400 text-[11px]">cm</span>
                </div>
              </div>

              <div>
                <label htmlFor="wardrobe-plinth-mode" className="text-[11px] text-zinc-400 block mb-0.5">
                  Baza (N-07):
                </label>
                <select
                  id="wardrobe-plinth-mode"
                  value={module.plinthSideMode ?? 'onPlinth'}
                  onChange={(e) =>
                    onUpdateModule({ plinthSideMode: e.target.value as 'onPlinth' | 'sidesToFloor' })
                  }
                  className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-[11px] text-zinc-100"
                >
                  <option value="onPlinth">Plinth (-3cm)</option>
                  <option value="sidesToFloor">Anët në dysheme</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* TopRows Independent Editor (N-03) */}
        <div className="pt-2 border-t border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-zinc-300">RRESHTI I SIPËRM (TOPROWS)</span>
            <div className="flex items-center gap-1">
              {([0, 1, 2] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => handleSetTopRowCount(cnt)}
                  className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
                    currentTopRowCount === cnt
                      ? 'bg-sky-600 border-sky-500 text-white font-bold'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                  }`}
                >
                  {cnt === 0 ? 'Pa TopBox' : `${cnt} sh`}
                </button>
              ))}
            </div>
          </div>

          {currentTopRowCount > 0 && (
            <div className="space-y-1.5 bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800">
              {(module.topRows && module.topRows.length > 0
                ? module.topRows
                : [{ id: 'legacy_tr', heightCm: module.topBoxCm, doorCount: Math.max(1, module.doorCount) }]
              ).map((tr, tri) => (
                <div key={tr.id} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-sky-300 font-mono">Shtresa #{tri + 1}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-zinc-400">H:</span>
                    <NumberField
                      ariaLabel={`Lartësia e shtresës TopRow #${tri + 1}`}
                      min={20}
                      max={60}
                      step={5}
                      value={tr.heightCm}
                      onCommit={(v) => {
                        const rows = (
                          module.topRows?.length
                            ? module.topRows
                            : [{ id: tr.id, heightCm: module.topBoxCm, doorCount: Math.max(1, module.doorCount) }]
                        ).map((r, ri) => (ri === tri ? { ...r, heightCm: v } : r));
                        const nextTb = Math.round(rows.reduce((s, r) => s + r.heightCm, 0) * 10) / 10;
                        const nextInternal = getWardrobeInternalHeightCm(module.heightCm, module.plinthCm, nextTb);
                        const nextBays = bays.map((b) => ({
                          ...b,
                          zones: fitZonesToInternalHeight(b.zones, nextInternal),
                        }));
                        onUpdateModule({
                          topRows: rows,
                          topBoxCm: nextTb,
                          bays: nextBays,
                          interior: nextBays[0]?.zones ?? module.interior,
                        });
                      }}
                      className="w-12 px-1 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                    />
                    <span className="text-zinc-400">cm</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-zinc-400">Kanata:</span>
                    <NumberField
                      ariaLabel={`Kanatat e shtresës TopRow #${tri + 1}`}
                      min={1}
                      max={4}
                      step={1}
                      value={tr.doorCount}
                      onCommit={(v) => {
                        const rows = (
                          module.topRows?.length
                            ? module.topRows
                            : [{ id: tr.id, heightCm: module.topBoxCm, doorCount: Math.max(1, module.doorCount) }]
                        ).map((r, ri) => (ri === tri ? { ...r, doorCount: Math.round(v) } : r));
                        onUpdateModule({ topRows: rows });
                      }}
                      className="w-10 px-1 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Door System, Extended Styles, Handles & FinishType */}
        <div className="pt-2 border-t border-zinc-800 space-y-2.5">
          <span className="font-semibold text-zinc-300 block">SISTEMI I DYERVE &amp; FINITURA</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(['Hinged', 'Sliding', 'Open'] as WardrobeDoorSystem[]).map((sys) => (
              <button
                key={sys}
                type="button"
                onClick={() =>
                  onUpdateModule({
                    doorSystem: sys,
                    doorCount: getDefaultDoorCount(module.widthCm, sys),
                  })
                }
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                  module.doorSystem === sys
                    ? 'bg-blue-600 border-blue-500 text-white font-semibold'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {sys === 'Hinged' ? 'Mentesha' : sys === 'Sliding' ? 'Rrëshqitëse' : 'I Hapur'}
              </button>
            ))}
          </div>

          <div className="bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800 space-y-2">
            {module.doorSystem !== 'Open' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-zinc-400">Numri i kanatave:</span>
                  <div className="flex items-center gap-1">
                    {(module.doorSystem === 'Sliding' ? [2, 3, 4] : [1, 2, 3, 4]).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => onUpdateModule({ doorCount: cnt })}
                        className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
                          module.doorCount === cnt
                            ? 'bg-blue-600 border-blue-500 text-white font-bold'
                            : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="wardrobe-mod-doorstyle" className="text-[11px] text-zinc-400 block mb-1">
                      Stili i kanatave
                    </label>
                    <select
                      id="wardrobe-mod-doorstyle"
                      value={module.doorStyle}
                      onChange={(e) => onUpdateModule({ doorStyle: e.target.value as WardrobeDoorStyle })}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-[11px] text-zinc-100"
                    >
                      {(Object.keys(WARDROBE_DOOR_STYLE_LABELS) as WardrobeDoorStyle[]).map((st) => (
                        <option key={st} value={st}>
                          {WARDROBE_DOOR_STYLE_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wardrobe-mod-handle" className="text-[11px] text-zinc-400 block mb-1">
                      Doreza
                    </label>
                    <select
                      id="wardrobe-mod-handle"
                      value={module.handle}
                      onChange={(e) => onUpdateModule({ handle: e.target.value as WardrobeHandleType })}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-[11px] text-zinc-100"
                    >
                      {(Object.keys(WARDROBE_HANDLE_METAS) as WardrobeHandleType[]).map((hk) => (
                        <option key={hk} value={hk}>
                          {WARDROBE_HANDLE_METAS[hk].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <label htmlFor="wardrobe-mod-finish" className="text-[11px] text-zinc-400 block mb-1">
                  Finiatura (BOM)
                </label>
                <select
                  id="wardrobe-mod-finish"
                  value={module.finishType ?? 'melamine'}
                  onChange={(e) => onUpdateModule({ finishType: e.target.value as WardrobeFinishType })}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-[11px] text-zinc-100"
                >
                  {(Object.keys(WARDROBE_FINISH_LABELS) as WardrobeFinishType[]).map((ft) => (
                    <option key={ft} value={ft}>
                      {WARDROBE_FINISH_LABELS[ft]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wardrobe-mod-secondary-mat" className="text-[11px] text-zinc-400 block mb-1">
                  Ngjyrë Dytësore
                </label>
                <select
                  id="wardrobe-mod-secondary-mat"
                  value={module.secondaryMaterial ?? module.material ?? 'OakWood'}
                  onChange={(e) => onUpdateModule({ secondaryMaterial: e.target.value as CabinetMaterial })}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-[11px] text-zinc-100"
                >
                  {(Object.keys(CABINET_MATERIALS) as CabinetMaterial[]).map((mk) => (
                    <option key={mk} value={mk}>
                      {CABINET_MATERIALS[mk].name.split(' (')[0]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between pt-1 text-[11px] cursor-pointer">
              <span className="text-zinc-300">Skaj / buzë e rrumbullakosur (CurvedEnd)</span>
              <input
                type="checkbox"
                checked={!!module.hasCurvedEnd}
                onChange={(e) => onUpdateModule({ hasCurvedEnd: e.target.checked })}
                className="accent-blue-500"
              />
            </label>
          </div>
        </div>

        {/* Composite Controls (C1-C5) */}
        {(isComposite || module.composite?.hasCornice) && (
          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              <span className="font-semibold text-zinc-300">DETAJET E PËRBËRJES (COMPOSITE)</span>
            </div>
            <div className="bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800 space-y-2 text-[11px]">
              {module.presetKind === 'BedBridge' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Hapësira nën urë (cm):</span>
                    <NumberField
                      ariaLabel="Hapësira nën urë mbi shtrat"
                      min={110}
                      max={180}
                      step={5}
                      value={module.composite?.bridgeClearanceCm ?? 150}
                      onCommit={(v) => updateComposite({ bridgeClearanceCm: v })}
                      className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                    />
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-zinc-300">Panel i tapicuar pas shtratit (S5)</span>
                    <input
                      type="checkbox"
                      checked={module.composite?.hasUpholsteredPanel !== false}
                      onChange={(e) => updateComposite({ hasUpholsteredPanel: e.target.checked })}
                      className="accent-violet-500"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-zinc-300">Sirtarë të shtratit poshtë</span>
                    <input
                      type="checkbox"
                      checked={module.composite?.hasBedDrawers !== false}
                      onChange={(e) => updateComposite({ hasBedDrawers: e.target.checked })}
                      className="accent-violet-500"
                    />
                  </label>
                </>
              )}

              {module.presetKind === 'VanityTable' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400">Forma e pasqyrës LED:</span>
                    <select
                      value={module.composite?.mirrorShape ?? 'round'}
                      onChange={(e) => updateComposite({ mirrorShape: e.target.value as 'round' | 'rect' })}
                      className="bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-100"
                    >
                      <option value="round">E Rrumbullakët (S4)</option>
                      <option value="rect">Drejtkëndëshe</option>
                    </select>
                  </div>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-zinc-300">Stol tualeti i përfshirë</span>
                    <input
                      type="checkbox"
                      checked={module.composite?.hasStool !== false}
                      onChange={(e) => updateComposite({ hasStool: e.target.checked })}
                      className="accent-violet-500"
                    />
                  </label>
                </>
              )}

              {module.presetKind === 'IntegratedDesk' && (
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-zinc-300">Rafte lundruese mbi tavolinë</span>
                  <input
                    type="checkbox"
                    checked={module.composite?.hasFloatingShelves !== false}
                    onChange={(e) => updateComposite({ hasFloatingShelves: e.target.checked })}
                    className="accent-violet-500"
                  />
                </label>
              )}

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-zinc-300">Kornishë klasike sipër (CrownCornice)</span>
                <input
                  type="checkbox"
                  checked={!!module.composite?.hasCornice}
                  onChange={(e) => updateComposite({ hasCornice: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>
            </div>
          </div>
        )}

        {/* Material Selector */}
        <div className="pt-2 border-t border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-blue-400" />
              <span className="font-semibold text-zinc-300">MATERIALI</span>
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'Të gjitha' },
                  { id: 'wood', label: 'Dru' },
                  { id: 'matte', label: 'Mat' },
                  { id: 'gloss', label: 'Shkëlqim' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setMaterialCategory(c.id)}
                  className={`px-1.5 py-0.5 rounded text-[10px] border ${
                    materialCategory === c.id
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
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
                  className={`flex items-center gap-2 p-2 rounded-lg border text-left ${
                    isSelected
                      ? 'bg-zinc-800 border-blue-500 text-white'
                      : 'bg-zinc-950/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: mat.colorHex }}
                  >
                    {isSelected && <Check className="w-2.5 h-2.5 text-white" />}
                  </span>
                  <span className="text-[11px] truncate">{mat.name.split(' (')[0]}</span>
                </button>
              );
            })}
          </div>

          {onApplyMaterialToAll && (
            <button
              type="button"
              onClick={() => onApplyMaterialToAll(module.material ?? 'OakWood')}
              className="w-full py-1 rounded bg-zinc-950 hover:bg-blue-600/20 text-blue-400 border border-zinc-800 text-[11px]"
            >
              Zbato materialin në të gjithë dollapin
            </button>
          )}
        </div>

        {/* Independent Bays[] & Interior Editor (N-02 + N-09) */}
        <div className="pt-2 border-t border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-semibold text-zinc-300">HAPËSIRAT (BAYS) &amp; BRENDËSIA</span>
            </div>
            <button
              type="button"
              onClick={() => setSnap32mm((v) => !v)}
              aria-pressed={snap32mm}
              title="Ngjit lartësitë në rrjetin 32 mm (Sistem 32)"
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono ${
                snap32mm
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              <Grid className="w-3 h-3" />
              <span>32mm {snap32mm ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Vertical Dividers */}
          <div className="flex items-center justify-between bg-zinc-950/60 p-2 rounded-lg border border-zinc-800">
            <span className="text-[11px] text-zinc-300">Ndarës vertikalë (0–3):</span>
            <div className="flex items-center gap-1">
              {[0, 1, 2, 3].map((vd) => (
                <button
                  key={vd}
                  type="button"
                  onClick={() => handleDividerCountChange(vd)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono border ${
                    bays.length - 1 === vd
                      ? 'bg-blue-600 border-blue-500 text-white font-bold'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                  }`}
                >
                  {vd}
                </button>
              ))}
            </div>
          </div>

          {/* Bay Tabs & Active Bay Width */}
          {bays.length > 1 && (
            <div className="bg-zinc-950/60 p-2 rounded-lg border border-zinc-800 space-y-2">
              <div className="flex items-center gap-1 flex-wrap">
                {bays.map((b, bi) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBayIdx(bi)}
                    className={`px-2 py-1 rounded text-[11px] font-mono border ${
                      safeBayIdx === bi
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200 font-bold'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                    }`}
                  >
                    Bay #{bi + 1} ({b.widthCm}cm)
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-400">Gjerësia e Bay #{safeBayIdx + 1}:</span>
                <div className="flex items-center gap-1.5">
                  <NumberField
                    ariaLabel={`Gjerësia e Bay #${safeBayIdx + 1}`}
                    min={20}
                    max={module.widthCm}
                    step={5}
                    value={activeBay.widthCm}
                    onCommit={(v) => {
                      const nextBays = bays.map((b, bi) => (bi === safeBayIdx ? { ...b, widthCm: v } : b));
                      commitBays(nextBays);
                    }}
                    className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={() => commitBays(fitBayWidthsToModule(bays, module.widthCm))}
                    className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
                  >
                    Barazo
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Inline Interior Stack Preview */}
          <div className="flex gap-2.5 items-stretch bg-zinc-950/80 p-2.5 rounded-lg border border-zinc-800">
            <svg viewBox="0 0 80 120" className="w-16 h-24 shrink-0 bg-zinc-900 rounded border border-zinc-800" aria-label="Parapamje e zonave të brendshme">
              {(() => {
                const total = Math.max(1, zonesSumCm);
                let yCursor = 114;
                return [...activeBay.zones].map((zone) => {
                  const hPx = (zone.heightCm / total) * 108;
                  const yTop = yCursor - hPx;
                  yCursor = yTop;
                  const fill =
                    zone.kind === 'Drawers'
                      ? zone.frontType === 'external'
                        ? '#1d4ed8'
                        : '#1e3a8a'
                      : zone.kind === 'Shelves' || zone.kind === 'ShoeRack'
                        ? '#0f172a'
                        : '#18181b';
                  return (
                    <g key={zone.id}>
                      <rect x="4" y={yTop} width="72" height={Math.max(2, hPx - 1)} fill={fill} stroke="#38bdf8" strokeWidth="0.8" />
                      {(zone.kind === 'HangLong' || zone.kind === 'HangShort' || zone.kind === 'HangDouble') && (
                        <line x1="8" y1={yTop + 4} x2="72" y2={yTop + 4} stroke="#f59e0b" strokeWidth="1.4" />
                      )}
                      {zone.kind === 'Drawers' &&
                        Array.from({ length: Math.min(6, zone.drawerCount ?? 3) }).map((_, di, arr) => {
                          const dy = yTop + ((di + 1) * hPx) / arr.length;
                          return <line key={di} x1="6" y1={dy} x2="74" y2={dy} stroke="#60a5fa" strokeWidth="0.7" />;
                        })}
                    </g>
                  );
                });
              })()}
            </svg>

            <div className="flex-1 flex flex-col justify-between text-[11px]">
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Lartësi e brendshme:</span>
                  <span className="font-mono text-zinc-100">{internalHeightCm} cm</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Shuma + ndarës 18mm:</span>
                  <span
                    className={`font-mono font-bold ${
                      Math.abs(heightDeltaCm) <= 0.25 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {zonesSumCm} cm
                  </span>
                </div>
                {Math.abs(heightDeltaCm) > 0.25 && (
                  <div className="text-[10px] text-amber-300">
                    Diferencë: {heightDeltaCm > 0 ? `+${heightDeltaCm}` : heightDeltaCm} cm
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 pt-2">
                <button
                  type="button"
                  onClick={handleAddZone}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-medium"
                >
                  <Plus className="w-3 h-3" />
                  <span>Shto Zonë</span>
                </button>
                {Math.abs(heightDeltaCm) > 0.25 && (
                  <button
                    type="button"
                    onClick={handleAutoFitZones}
                    className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-amber-500/30 text-[11px]"
                  >
                    Përshtat
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Zone List (bottom-to-top) */}
          <div className="space-y-2">
            {activeBay.zones.map((zone, zIdx) => (
              <div
                key={zone.id}
                className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-zinc-400">Zona #{zIdx + 1}</span>
                  <select
                    aria-label={`Tipi i zonës #${zIdx + 1}`}
                    value={zone.kind}
                    onChange={(e) =>
                      handleUpdateZone(zone.id, { kind: e.target.value as WardrobeInteriorKind })
                    }
                    className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[11px] text-zinc-100"
                  >
                    {(Object.keys(WARDROBE_INTERIOR_LABELS) as WardrobeInteriorKind[]).map((zk) => (
                      <option key={zk} value={zk}>
                        {WARDROBE_INTERIOR_LABELS[zk]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDeleteZone(zone.id)}
                    disabled={activeBay.zones.length <= 1}
                    aria-label={`Fshi zonën #${zIdx + 1}`}
                    className="p-1 text-zinc-400 hover:text-red-400 disabled:opacity-25"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-zinc-400">H:</span>
                    <NumberField
                      ariaLabel={`Lartësia e zonës #${zIdx + 1} në cm`}
                      min={10}
                      max={260}
                      step={snap32mm ? 3.2 : 1}
                      value={zone.heightCm}
                      onCommit={(v) => handleUpdateZone(zone.id, { heightCm: snapValue(v) })}
                      className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                    />
                    <span className="text-[11px] text-zinc-400">cm</span>
                  </div>

                  {(zone.kind === 'Shelves' || zone.kind === 'ShoeRack') && (
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-zinc-400">Rafte:</span>
                      <NumberField
                        ariaLabel={`Numri i rafteve në zonën #${zIdx + 1}`}
                        min={1}
                        max={12}
                        step={1}
                        value={zone.shelfCount ?? 4}
                        onCommit={(v) => handleUpdateZone(zone.id, { shelfCount: Math.round(v) })}
                        className="w-12 px-1 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                      />
                    </div>
                  )}

                  {zone.kind === 'Drawers' && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-zinc-400">Sirtarë:</span>
                        <NumberField
                          ariaLabel={`Numri i sirtarëve në zonën #${zIdx + 1}`}
                          min={1}
                          max={6}
                          step={1}
                          value={zone.drawerCount ?? 4}
                          onCommit={(v) => handleUpdateZone(zone.id, { drawerCount: Math.round(v) })}
                          className="w-12 px-1 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs text-zinc-100"
                        />
                      </div>
                      <select
                        aria-label={`Fronti i sirtarëve në zonën #${zIdx + 1}`}
                        value={zone.frontType ?? 'internal'}
                        onChange={(e) =>
                          handleUpdateZone(zone.id, {
                            frontType: e.target.value as 'internal' | 'external',
                          })
                        }
                        className="bg-zinc-900 border border-zinc-700 rounded px-1.5 py-0.5 text-[10px] text-sky-300"
                      >
                        <option value="internal">I Brendshëm</option>
                        <option value="external">I Jashtëm (N-10)</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Multi-Zone LED Lighting (L1-L4) & Sensor */}
        <div className="pt-2 border-t border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Lightbulb className={`w-3.5 h-3.5 ${module.hasLedStrip ? 'text-amber-400' : 'text-zinc-400'}`} />
              <span className="font-semibold text-zinc-300">NDRIÇIMI LED (L1–L4) &amp; SENSORI</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={module.hasLedStrip}
              aria-label="Ndriçimi LED i dollapit"
              onClick={() => onUpdateModule({ hasLedStrip: !module.hasLedStrip })}
              className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors ${
                module.hasLedStrip ? 'bg-amber-500 border-amber-400' : 'bg-zinc-800 border-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  module.hasLedStrip ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {module.hasLedStrip && (
            <div className="space-y-1.5 bg-zinc-950/60 p-2 rounded-lg border border-zinc-800 text-[11px]">
              {(Object.keys(WARDROBE_LED_ZONE_LABELS) as WardrobeLedZoneKind[]).map((zk) => {
                const checked = (module.ledZones ?? ['inside_hanging']).includes(zk);
                return (
                  <label key={zk} className="flex items-center justify-between cursor-pointer">
                    <span className="text-zinc-300">{WARDROBE_LED_ZONE_LABELS[zk]}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleLedZone(zk)}
                      className="accent-amber-500"
                    />
                  </label>
                );
              })}
              <label className="flex items-center justify-between pt-1 border-t border-zinc-800 cursor-pointer">
                <span className="text-zinc-300">Sensor dere automatik</span>
                <input
                  type="checkbox"
                  checked={module.ledSensor}
                  onChange={(e) => onUpdateModule({ ledSensor: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

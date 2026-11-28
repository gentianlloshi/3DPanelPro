/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { NumberField } from '../NumberField';
import { CABINET_MATERIALS, CabinetMaterial } from '../../types/kitchen';
import {
  TV_FURNITURE_PRODUCTION_STANDARDS,
  TV_LOWBOARD_BAY_LABELS,
  TV_UPPER_BAY_LABELS,
  TvBayItem,
  TvFurnitureConfig,
  TvLowboardBayKind,
  TvUpperBayItem,
  TvUpperBayKind,
  computeTvScreenBounds,
} from '../../types/tvFurniture';
import { Lightbulb, Sliders, Tv, XCircle } from 'lucide-react';

interface TvFurnitureInspectorProps {
  config: TvFurnitureConfig;
  selectedLowboardBay: TvBayItem | null;
  selectedUpperBay: TvUpperBayItem | null;
  onUpdateConfig: (updates: Partial<TvFurnitureConfig>) => void;
  onUpdateLowboardBay: (id: string, updates: Partial<TvBayItem>) => void;
  onUpdateUpperBay: (id: string, updates: Partial<TvUpperBayItem>) => void;
  onDeselect: () => void;
}

export const TvFurnitureInspector: React.FC<TvFurnitureInspectorProps> = ({
  config,
  selectedLowboardBay,
  selectedUpperBay,
  onUpdateConfig,
  onUpdateLowboardBay,
  onUpdateUpperBay,
  onDeselect,
}) => {
  const S = TV_FURNITURE_PRODUCTION_STANDARDS;
  const bounds = computeTvScreenBounds(config);

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 h-full flex flex-col gap-4 overflow-y-auto shadow-xl select-none">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-zinc-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-xs font-bold border border-sky-500/30">
              <Sliders className="w-3 h-3 inline mr-1" />
              Inspektori
            </span>
            <h2 className="text-sm font-semibold text-zinc-100">
              {selectedLowboardBay
                ? selectedLowboardBay.label
                : selectedUpperBay
                  ? selectedUpperBay.label
                  : 'Parametrat e Murit TV'}
            </h2>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">
            TV {config.tvScreenSizeInch}" · Qendra {config.tvMountCenterYCm} cm (Baza {bounds.tvBottomCm} cm · Maja {bounds.tvTopCm} cm)
          </p>
        </div>
        {(selectedLowboardBay || selectedUpperBay) && (
          <button
            type="button"
            onClick={onDeselect}
            aria-label="Çzgjidh ndarjen"
            className="p-1.5 text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 rounded border border-zinc-800"
          >
            <XCircle className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Selected Lowboard Bay Editor */}
      {selectedLowboardBay && (
        <div className="p-3 rounded-lg bg-zinc-950 border border-blue-500/30 space-y-3">
          <div className="text-xs font-semibold text-blue-300">Ndarja e Lowboard-it</div>
          <div className="space-y-1">
            <label htmlFor="tv-bay-kind" className="block text-[11px] text-zinc-400">
              Lloji i Ndarjes
            </label>
            <select
              id="tv-bay-kind"
              value={selectedLowboardBay.kind}
              onChange={(e) =>
                onUpdateLowboardBay(selectedLowboardBay.id, {
                  kind: e.target.value as TvLowboardBayKind,
                  label: TV_LOWBOARD_BAY_LABELS[e.target.value as TvLowboardBayKind],
                })
              }
              className="w-full bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 rounded px-2 py-1.5"
            >
              {(Object.keys(TV_LOWBOARD_BAY_LABELS) as TvLowboardBayKind[]).map((k) => (
                <option key={k} value={k}>
                  {TV_LOWBOARD_BAY_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="tv-bay-width" className="block text-[11px] text-zinc-400 mb-1">
                Gjerësia (cm)
              </label>
              <NumberField
                id="tv-bay-width"
                ariaLabel="Gjerësia e ndarjes në cm"
                min={30}
                max={200}
                step={5}
                value={selectedLowboardBay.widthCm}
                onCommit={(val) => onUpdateLowboardBay(selectedLowboardBay.id, { widthCm: val })}
                className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
              />
            </div>

            {selectedLowboardBay.kind === 'Drawers' ? (
              <div>
                <label htmlFor="tv-bay-drawers" className="block text-[11px] text-zinc-400 mb-1">
                  Sirtarë
                </label>
                <NumberField
                  id="tv-bay-drawers"
                  ariaLabel="Numri i sirtarëve"
                  min={1}
                  max={3}
                  step={1}
                  value={selectedLowboardBay.drawerCount}
                  onCommit={(val) => onUpdateLowboardBay(selectedLowboardBay.id, { drawerCount: Math.round(val) })}
                  className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
                />
              </div>
            ) : (
              <div>
                <label htmlFor="tv-bay-shelves" className="block text-[11px] text-zinc-400 mb-1">
                  Rafte të brendshme
                </label>
                <NumberField
                  id="tv-bay-shelves"
                  ariaLabel="Numri i rafteve"
                  min={0}
                  max={3}
                  step={1}
                  value={selectedLowboardBay.shelfCount}
                  onCommit={(val) => onUpdateLowboardBay(selectedLowboardBay.id, { shelfCount: Math.round(val) })}
                  className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
                />
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedLowboardBay.hasCableGrommet}
              onChange={(e) => onUpdateLowboardBay(selectedLowboardBay.id, { hasCableGrommet: e.target.checked })}
              className="rounded accent-blue-500"
            />
            <span>Prizë kalimi kabllosh (Cable Grommet Ø60mm)</span>
          </label>
        </div>
      )}

      {/* Selected Upper Bay Editor */}
      {selectedUpperBay && (
        <div className="p-3 rounded-lg bg-zinc-950 border border-sky-500/30 space-y-3">
          <div className="text-xs font-semibold text-sky-300">Dollapi i Sipërm</div>
          <div className="space-y-1">
            <label htmlFor="tv-up-kind" className="block text-[11px] text-zinc-400">
              Stili i Modulit Sipër
            </label>
            <select
              id="tv-up-kind"
              value={selectedUpperBay.kind}
              onChange={(e) =>
                onUpdateUpperBay(selectedUpperBay.id, {
                  kind: e.target.value as TvUpperBayKind,
                  label: TV_UPPER_BAY_LABELS[e.target.value as TvUpperBayKind],
                })
              }
              className="w-full bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 rounded px-2 py-1.5"
            >
              {(Object.keys(TV_UPPER_BAY_LABELS) as TvUpperBayKind[]).map((k) => (
                <option key={k} value={k}>
                  {TV_UPPER_BAY_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="tv-up-width" className="block text-[11px] text-zinc-400 mb-1">
                Gjerësia (cm)
              </label>
              <NumberField
                id="tv-up-width"
                ariaLabel="Gjerësia e dollapit sipër në cm"
                min={30}
                max={200}
                step={5}
                value={selectedUpperBay.widthCm}
                onCommit={(val) => onUpdateUpperBay(selectedUpperBay.id, { widthCm: val })}
                className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
              />
            </div>
            <div>
              <label htmlFor="tv-up-shelves" className="block text-[11px] text-zinc-400 mb-1">
                Rafte
              </label>
              <NumberField
                id="tv-up-shelves"
                ariaLabel="Numri i rafteve sipër"
                min={0}
                max={4}
                step={1}
                value={selectedUpperBay.shelfCount}
                onCommit={(val) => onUpdateUpperBay(selectedUpperBay.id, { shelfCount: Math.round(val) })}
                className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedUpperBay.hasLedStrip}
              onChange={(e) => onUpdateUpperBay(selectedUpperBay.id, { hasLedStrip: e.target.checked })}
              className="rounded accent-amber-500"
            />
            <span>Shirit LED nën dollap</span>
          </label>
        </div>
      )}

      {/* Lowboard & TV Global Dimensions */}
      <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
          <Tv className="w-3.5 h-3.5 text-sky-400" />
          <span>Lowboard &amp; Ergonomia e TV</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="tv-lb-height" className="block text-[11px] text-zinc-400 mb-1">
              Lartësia Lowboard (cm)
            </label>
            <NumberField
              id="tv-lb-height"
              ariaLabel="Lartësia e lowboard-it në cm"
              min={S.minLowboardHeightCm}
              max={S.maxLowboardHeightCm}
              step={2}
              value={config.lowboardHeightCm}
              onCommit={(val) => onUpdateConfig({ lowboardHeightCm: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="tv-lb-depth" className="block text-[11px] text-zinc-400 mb-1">
              Thellësia Lowboard (cm)
            </label>
            <NumberField
              id="tv-lb-depth"
              ariaLabel="Thellësia e lowboard-it në cm"
              min={S.minLowboardDepthCm}
              max={S.maxLowboardDepthCm}
              step={1}
              value={config.depthCm}
              onCommit={(val) => onUpdateConfig({ depthCm: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="tv-plinth-height" className="block text-[11px] text-zinc-400 mb-1">
              Plinthi / Këmbët (cm)
            </label>
            <NumberField
              id="tv-plinth-height"
              ariaLabel="Lartësia e plinthit në cm"
              min={S.minPlinthCm}
              max={S.maxPlinthCm}
              step={1}
              value={config.plinthHeightCm}
              onCommit={(val) => onUpdateConfig({ plinthHeightCm: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
          <div>
            <label htmlFor="tv-center-y" className="block text-[11px] text-zinc-400 mb-1">
              Qendra TV Y (cm)
            </label>
            <NumberField
              id="tv-center-y"
              ariaLabel="Lartësia e qendrës së TV në cm"
              min={60}
              max={170}
              step={2}
              value={config.tvMountCenterYCm}
              onCommit={(val) => onUpdateConfig({ tvMountCenterYCm: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
        </div>
      </div>

      {/* Acoustic Panel, LED & Upper Cabinets */}
      <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
          <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
          <span>Paneli Akustik, LED &amp; Dollapët Sipër</span>
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={config.hasAcousticSlats}
            onChange={(e) => onUpdateConfig({ hasAcousticSlats: e.target.checked })}
            className="rounded accent-blue-500"
          />
          <span>Panel me listela druri (Slatted Acoustic Wall)</span>
        </label>

        {config.hasAcousticSlats && (
          <div>
            <label htmlFor="tv-acoustic-width" className="block text-[11px] text-zinc-400 mb-1">
              Gjerësia e Zonës me Listela (cm)
            </label>
            <NumberField
              id="tv-acoustic-width"
              ariaLabel="Gjerësia e panelit me listela në cm"
              min={120}
              max={config.widthCm}
              step={10}
              value={config.acousticZoneWidthCm}
              onCommit={(val) => onUpdateConfig({ acousticZoneWidthCm: val })}
              className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
            />
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={config.hasLedBacklight}
            onChange={(e) => onUpdateConfig({ hasLedBacklight: e.target.checked })}
            className="rounded accent-amber-500"
          />
          <span>Ndriçim LED Backlight (prapa TV &amp; listelave)</span>
        </label>

        <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={config.hasUpperCabinets}
            onChange={(e) => onUpdateConfig({ hasUpperCabinets: e.target.checked })}
            className="rounded accent-blue-500"
          />
          <span>Aktivo Dollapët e Sipërm / Vitrinë</span>
        </label>

        {config.hasUpperCabinets && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label htmlFor="tv-up-height" className="block text-[11px] text-zinc-400 mb-1">
                Lartësia Sipër (cm)
              </label>
              <NumberField
                id="tv-up-height"
                ariaLabel="Lartësia e dollapëve sipër në cm"
                min={S.minUpperHeightCm}
                max={S.maxUpperHeightCm}
                step={5}
                value={config.upperCabinetHeightCm}
                onCommit={(val) => onUpdateConfig({ upperCabinetHeightCm: val })}
                className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
              />
            </div>
            <div>
              <label htmlFor="tv-up-depth" className="block text-[11px] text-zinc-400 mb-1">
                Thellësia Sipër (cm)
              </label>
              <NumberField
                id="tv-up-depth"
                ariaLabel="Thellësia e dollapëve sipër në cm"
                min={S.minUpperDepthCm}
                max={S.maxUpperDepthCm}
                step={1}
                value={config.upperCabinetDepthCm}
                onCommit={(val) => onUpdateConfig({ upperCabinetDepthCm: val })}
                className="w-full px-2 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs font-mono text-zinc-100"
              />
            </div>
          </div>
        )}
      </div>

      {/* Materials */}
      <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2.5">
        <div className="text-xs font-semibold text-zinc-200">Materialet e Kompozimit</div>
        <div>
          <label htmlFor="tv-carcass-mat" className="block text-[11px] text-zinc-400 mb-1">
            Karkasa
          </label>
          <select
            id="tv-carcass-mat"
            value={config.carcassMaterial}
            onChange={(e) => onUpdateConfig({ carcassMaterial: e.target.value as CabinetMaterial })}
            className="w-full bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 rounded px-2 py-1.5"
          >
            {(Object.keys(CABINET_MATERIALS) as CabinetMaterial[]).map((mk) => (
              <option key={mk} value={mk}>
                {CABINET_MATERIALS[mk].name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="tv-slats-mat" className="block text-[11px] text-zinc-400 mb-1">
            Listelat Akustike
          </label>
          <select
            id="tv-slats-mat"
            value={config.slatsMaterial}
            onChange={(e) => onUpdateConfig({ slatsMaterial: e.target.value as CabinetMaterial })}
            className="w-full bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 rounded px-2 py-1.5"
          >
            {(Object.keys(CABINET_MATERIALS) as CabinetMaterial[]).map((mk) => (
              <option key={mk} value={mk}>
                {CABINET_MATERIALS[mk].name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};

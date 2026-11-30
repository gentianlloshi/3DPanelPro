/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NumberField } from './NumberField';
import React, { useState } from 'react';
import {
  ModularItem,
  IslandItem,
  KitchenLayoutShape,
  BaseModuleType,
  WallModuleType,
  CabinetMaterial,
  CabinetMaterialMeta,
  CarcassMaterial,
  CornerVariant,
  CooktopVariant,
  DoorStyle,
  GlassFinish,
  GlassFrameFinish,
  TallSlotType,
  WaterfallEdge,
  HandleType,
  GolaConfig,
  GolaVariant,
  GolaFinish,
  GolaRunMode,
  DEFAULT_GOLA_CONFIG,
  GOLA_VARIANT_METAS,
  GOLA_FINISH_METAS,
  HANDLE_METAS,
  supportsInnerDrawers,
  CABINET_MATERIALS,
  CARCASS_MATERIALS,
  CURVED_STANDARDS,
  type CurvedPanelMethod,
  type InteriorMechanismType,
  BASE_MODULE_METAS,
  WALL_MODULE_METAS,
  isTallModuleType,
  getDefaultWidthMode,
  getEffectiveWidthMode,
  type ModuleWidthMode,
  KITCHEN_PRODUCTION_STANDARDS,
  RULES_CONFIG,
} from '../types/kitchen';
import { generatePartSpecs } from '../services/partSpecGenerator';
import { getModuleIcon } from './ModuleTimeline';
import {
  Sliders,
  Trash2,
  Copy,
  Lightbulb,
  Cpu,
  Check,
  ChevronRight,
  Palette,
  Layers,
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  DoorOpen,
  XCircle,
} from 'lucide-react';

import {
  checkSinkCooktopErgonomics,
  MIN_SINK_COOKTOP_DISTANCE_CM,
  type ErgonomicsCheckResult,
} from '../services/kitchenModuleHelpers';
export {
  checkSinkCooktopErgonomics,
  MIN_SINK_COOKTOP_DISTANCE_CM,
  type ErgonomicsCheckResult,
};

interface ModuleInspectorProps {
  module: ModularItem | null;
  selectedIsland?: IslandItem | null;
  modulesA?: ModularItem[];
  modulesB?: ModularItem[];
  modulesC?: ModularItem[];
  layoutShape?: KitchenLayoutShape;
  islands?: IslandItem[];
  moduleIndex: number;
  totalModules: number;
  onUpdateModule: (updated: Partial<ModularItem>) => void;
  onUpdateIsland?: (id: string, updated: Partial<IslandItem>) => void;
  onDeleteIsland?: (id: string) => void;
  onDuplicateModule: (id: string) => void;
  onDeleteModule: (id: string) => void;
  onDeselect?: () => void;
  onApplyMaterialToAll?: (material: CabinetMaterial) => void;
  globalCarcassMaterial?: CarcassMaterial;
  onApplyCarcassMaterialToAll?: (carcassMaterial: CarcassMaterial) => void;
  onAutoFixErgonomics?: () => void;
  globalHandle?: HandleType;
  globalGolaConfig?: GolaConfig;
  globalDoorsHidden?: boolean;
  globalDoorsOpen?: boolean;
  onToggleGlobalDoorsHidden?: (next: boolean) => void;
  onToggleGlobalDoorsOpen?: (next: boolean) => void;
  cooktopOvenDrawerSpec?: {
    ovenOpeningHeightCm: number;
    enclosingPanelsThicknessCm: number;
    internalDrawerHeightCm: number;
    drawerFrontHeightCm: number;
  } | null;
}

const AVAILABLE_BASE_TYPES: BaseModuleType[] = [
  'StandardDoors',
  'DrawerPack',
  'SinkUnit',
  'CooktopUnit',
  'DishwasherPanel',
  'TallOvenTower',
  'TallFridge',
  'TallPantry',
  'TallDisplay',
  'OpenShelfBase',
  'CornerBase',
  'BaseBlindCorner',
  'BaseDiagonalCorner',
  'BaseCornerBiFold',
  'BaseSpiceCabinet',
  'DustbinCabinet',
  'EndPanel',
  'WallFiller',
];

function getShortModuleLabel(type: BaseModuleType): string {
  switch (type) {
    case 'StandardDoors':
      return 'Me Dyer';
    case 'DrawerPack':
      return 'Sirtarë';
    case 'SinkUnit':
      return 'Lavaman';
    case 'CooktopUnit':
      return 'Vatër';
    case 'DishwasherPanel':
      return 'Lavastov.';
    case 'TallOvenTower':
      return 'Kol. Furre';
    case 'TallFridge':
      return 'Frigorifer';
    case 'TallPantry':
      return 'Dispense';
    case 'TallDisplay':
      return 'Vitrinë';
    case 'OpenShelfBase':
      return 'Rafte';
    case 'CornerBase':
      return 'Qoshe Std';
    case 'BaseBlindCorner':
      return 'Qoshe Blind';
    case 'BaseDiagonalCorner':
      return 'Qoshe 45°';
    case 'BaseCornerBiFold':
      return 'Bi-Fold L';
    case 'BaseSpiceCabinet':
      return 'Erëzues';
    case 'DustbinCabinet':
      return 'Kosh Mbet.';
    case 'EndPanel':
      return 'Panel Anësor';
    case 'WallFiller':
      return 'Fashë Muri';
    default: {
      const _exhaustive: never = type;
      return String(_exhaustive);
    }
  }
}

const AVAILABLE_WALL_TYPES: WallModuleType[] = [
  'StandardDoor',
  'GlassCabinet',
  'OpenShelfWall',
  'LiftUp',
  'HoodIntegrated',
  'WallCorner',
  'PocketDoors',
];

type MaterialFilterCategory = 'all' | CabinetMaterialMeta['category'];

const MATERIAL_CATEGORY_OPTIONS: Array<{
  id: MaterialFilterCategory;
  label: string;
}> = [
  { id: 'all', label: 'Të gjitha' },
  { id: 'wood', label: 'Dru' },
  { id: 'matte', label: 'Mat' },
  { id: 'gloss', label: 'Shkëlqim' },
];

export const ModuleInspector: React.FC<ModuleInspectorProps> = ({
  module,
  selectedIsland,
  modulesA,
  modulesB,
  modulesC,
  layoutShape,
  islands,
  moduleIndex,
  totalModules,
  onUpdateModule,
  onUpdateIsland,
  onDeleteIsland,
  onDuplicateModule,
  onDeleteModule,
  onDeselect,
  onApplyMaterialToAll,
  globalCarcassMaterial = 'White',
  onApplyCarcassMaterialToAll,
  onAutoFixErgonomics,
  globalHandle = 'LinearBar',
  globalGolaConfig = DEFAULT_GOLA_CONFIG,
  globalDoorsHidden = false,
  globalDoorsOpen = false,
  onToggleGlobalDoorsHidden,
  onToggleGlobalDoorsOpen,
  cooktopOvenDrawerSpec = null,
}) => {
  const [materialCategory, setMaterialCategory] = useState<MaterialFilterCategory>('all');
  const ergonomics = checkSinkCooktopErgonomics({
    modulesA,
    modulesB,
    modulesC,
    layoutShape,
    islands,
  });

  const buildConfig = {
    layoutShape: layoutShape ?? 'Straight',
    modulesA: modulesA ?? (module ? [module] : []),
    modulesB: modulesB ?? [],
    modulesC: modulesC ?? [],
    islands: islands ?? [],
    globalHandle: module?.handle ?? globalHandle,
    globalGolaConfig,
    globalDoorStyle: 'Flat' as const,
    plinthHeightCm: 10,
    worktopThicknessCm: 3.8,
    wallLengthCm: 300,
  };
  const allParts = generatePartSpecs(buildConfig);
  const moduleParts = module ? allParts.filter((p) => p.moduleId === module.id) : [];

  const renderErgonomicsBanner = () => {
    if (!ergonomics.hasBoth || ergonomics.minDistanceCm === null) return null;
    if (ergonomics.isTooClose) {
      return (
        <div
          role="alert"
          className="p-2.5 rounded-lg border border-amber-500/50 bg-amber-500/10 text-amber-200 flex items-start justify-between gap-2 text-[11px]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="font-semibold text-amber-300">
                Paralajmërim Ergonomik (&lt; {MIN_SINK_COOKTOP_DISTANCE_CM} cm)
              </div>
              <p className="mt-0.5 leading-relaxed text-amber-100/90">
                Distanca midis lavamanit dhe pllakës së gatimit është{' '}
                <strong className="font-mono">{ergonomics.minDistanceCm} cm</strong>. Rekomandohet
                hapësirë pune të paktën {MIN_SINK_COOKTOP_DISTANCE_CM} cm midis tyre.
              </p>
            </div>
          </div>
          {onAutoFixErgonomics && (
            <button
              type="button"
              onClick={onAutoFixErgonomics}
              className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold text-[11px] shrink-0 cursor-pointer"
            >
              Fix
            </button>
          )}
        </div>
      );
    }
    return (
      <div
        role="status"
        className="px-2.5 py-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 flex items-center gap-2 text-[11px]"
      >
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
        <span>
          Ergonomia: <strong>{ergonomics.minDistanceCm} cm</strong> midis lavamanit dhe pllakës së gatimit (≥ {MIN_SINK_COOKTOP_DISTANCE_CM} cm)
        </span>
      </div>
    );
  };
  const allMaterialKeys = Object.keys(CABINET_MATERIALS) as CabinetMaterial[];
  const filteredMaterialKeys =
    materialCategory === 'all'
      ? allMaterialKeys
      : allMaterialKeys.filter((key) => CABINET_MATERIALS[key].category === materialCategory);

  const renderMaterialCategoryFilter = () => (
    <div
      role="group"
      aria-label="Filtri i kategorisë së materialit"
      className="grid grid-cols-4 gap-1 mb-2"
    >
      {MATERIAL_CATEGORY_OPTIONS.map((cat) => {
        const count =
          cat.id === 'all'
            ? allMaterialKeys.length
            : allMaterialKeys.filter((k) => CABINET_MATERIALS[k].category === cat.id).length;
        const isActive = materialCategory === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => setMaterialCategory(cat.id)}
            className={`px-1.5 py-1 rounded-md border text-[10px] font-medium transition-colors truncate ${
              isActive
                ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                : 'bg-zinc-950/80 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
            }`}
            title={`${cat.label} (${count})`}
          >
            {cat.label} ({count})
          </button>
        );
      })}
    </div>
  );

  // Island Inspector when an Island/Peninsula is selected
  if (selectedIsland && onUpdateIsland) {
    return (
      <div id="tour-inspector-panel" data-tour="step-5" className="h-full flex flex-col bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-4 py-3 bg-zinc-950/90 border-b border-zinc-800 flex items-center justify-between shrink-0">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-amber-300">
              Inspektori i Ishullit ({selectedIsland.typeId})
            </span>
            <span className="text-[11px] text-zinc-400">
              {selectedIsland.lengthCm} × {selectedIsland.depthCm} × {selectedIsland.heightCm} cm
            </span>
          </div>
          <div className="flex items-center gap-1">
            {onDeselect && (
              <button
                type="button"
                onClick={onDeselect}
                aria-label="Çzgjidh ishullin"
                title="Hiq zgjedhjen (Deselect / Esc)"
                className="p-1.5 text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 rounded-md transition-colors"
              >
                <XCircle className="w-4 h-4" />
              </button>
            )}
            {onDeleteIsland && (
              <button
                onClick={() => onDeleteIsland(selectedIsland.id)}
                className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-md"
                title="Fshi ishullin"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-zinc-200">
          {renderErgonomicsBanner()}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Tipi (I1 / I2)</label>
              <select
                value={selectedIsland.typeId}
                onChange={(e) => onUpdateIsland(selectedIsland.id, { typeId: e.target.value as 'ISLAND' | 'PENINSULA' })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
              >
                <option value="ISLAND">Ishull i Lirë (ISLAND)</option>
                <option value="PENINSULA">Gadishull / Bar (PENINSULA)</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Kalimi (V-10)</label>
              <NumberField
                ariaLabel="Hapësira e kalimit rreth ishullit cm"
                min={50}
                max={250}
                step={5}
                value={selectedIsland.walkwayClearanceCm}
                onCommit={(v) => onUpdateIsland(selectedIsland.id, { walkwayClearanceCm: v })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs font-mono"
              />
              {selectedIsland.walkwayClearanceCm < 75 ? (
                <div role="alert" className="text-[10px] text-red-400 mt-1 flex items-center gap-1 font-medium bg-red-950/40 p-1 rounded border border-red-800/50">
                  <AlertTriangle className="w-3 h-3 shrink-0 text-red-400" />
                  <span>Gabim: Kalimi ({selectedIsland.walkwayClearanceCm}cm) është nën minimumin 75cm!</span>
                </div>
              ) : selectedIsland.walkwayClearanceCm < 90 ? (
                <div role="alert" className="text-[10px] text-amber-400 mt-1 flex items-center gap-1 font-medium bg-amber-950/40 p-1 rounded border border-amber-800/50">
                  <AlertTriangle className="w-3 h-3 shrink-0 text-amber-400" />
                  <span>Kujdes: Kalimi ({selectedIsland.walkwayClearanceCm}cm) është nën 90cm (rekomandohet ≥90cm).</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Gjatësia (120–360cm)</label>
              <NumberField
                ariaLabel="Gjatësia e ishullit cm"
                min={RULES_CONFIG.island.minLengthCm}
                max={RULES_CONFIG.island.maxLengthCm}
                step={10}
                value={selectedIsland.lengthCm}
                onCommit={(v) => onUpdateIsland(selectedIsland.id, { lengthCm: v })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs font-mono"
              />
            </div>
            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">Thellësia (60–120cm)</label>
              <NumberField
                ariaLabel="Thellësia e ishullit cm"
                min={RULES_CONFIG.island.minDepthCm}
                max={RULES_CONFIG.island.maxDepthCm}
                step={5}
                value={selectedIsland.depthCm}
                onCommit={(v) => onUpdateIsland(selectedIsland.id, { depthCm: v })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs font-mono"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <label className="text-[11px] text-zinc-400 block">Skaje Waterfall (X2)</label>
            <select
              value={selectedIsland.waterfall}
              onChange={(e) => onUpdateIsland(selectedIsland.id, { waterfall: e.target.value as WaterfallEdge })}
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
            >
              <option value="none">Asnjë</option>
              <option value="left">Majtas (Left)</option>
              <option value="right">Djathtas (Right)</option>
              <option value="both">Të dyja anët (Both)</option>
            </select>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Ulëse / Bar</label>
                <select
                  value={selectedIsland.seatingSide}
                  onChange={(e) => onUpdateIsland(selectedIsland.id, { seatingSide: e.target.value as 'none' | 'back' })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value="none">Pa ulëse</option>
                  <option value="back">Nga ana e pasme</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Dalja Ulëse (25–35cm)</label>
                <NumberField
                  ariaLabel="Dalja e banakut për ulëse cm"
                  min={25}
                  max={35}
                  disabled={selectedIsland.seatingSide === 'none'}
                  value={selectedIsland.seatingOverhangCm}
                  onCommit={(v) => onUpdateIsland(selectedIsland.id, { seatingOverhangCm: v })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs font-mono disabled:opacity-40"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Pajisje në Ishull (X4)</label>
                <select
                  value={selectedIsland.fixture}
                  onChange={(e) => onUpdateIsland(selectedIsland.id, { fixture: e.target.value as 'none' | 'sink' | 'hob' })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value="none">Asnjë</option>
                  <option value="hob">Pjatë Gatimi (HOB)</option>
                  <option value="sink">Lavaman (SINK)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Aspirator (A7)</label>
                <select
                  value={selectedIsland.hoodType}
                  onChange={(e) => onUpdateIsland(selectedIsland.id, { hoodType: e.target.value as 'none' | 'island_cylinder' })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value="none">Pa Aspirator</option>
                  <option value="island_cylinder">Cilindrik Tavani (Ø40)</option>
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between cursor-pointer pt-1">
              <span>Nika të hapura anësore (I3)</span>
              <input
                type="checkbox"
                checked={selectedIsland.hasSideOpenShelf}
                onChange={(e) => onUpdateIsland(selectedIsland.id, { hasSideOpenShelf: e.target.checked })}
                className="accent-blue-500"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span>Wine Rack / Kube vere (I3)</span>
              <input
                type="checkbox"
                checked={selectedIsland.hasWineRack}
                onChange={(e) => onUpdateIsland(selectedIsland.id, { hasWineRack: e.target.checked })}
                className="accent-blue-500"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <label className="text-[11px] text-zinc-400 block">Stili i Frontit të Ishullit (F1)</label>
            <select
              value={selectedIsland.frontStyle ?? 'Flat'}
              onChange={(e) => onUpdateIsland(selectedIsland.id, { frontStyle: e.target.value as DoorStyle })}
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
            >
              <option value="Flat">Flat (Slab)</option>
              <option value="Fluted">Me Brinjë (Fluted)</option>
              <option value="Shaker">Shaker</option>
              <option value="Slatted">Slatted</option>
              <option value="Classic">Classic</option>
            </select>

            {renderMaterialCategoryFilter()}

            <div className="grid grid-cols-2 gap-1.5">
              {filteredMaterialKeys.map((matKey) => {
                const mat = CABINET_MATERIALS[matKey];
                const isSelected = selectedIsland.material === matKey;
                return (
                  <button
                    key={matKey}
                    onClick={() => onUpdateIsland(selectedIsland.id, { material: matKey })}
                    className={`flex items-center gap-2 p-1.5 rounded border text-left ${
                      isSelected ? 'bg-zinc-800 border-blue-500' : 'bg-zinc-950 border-zinc-800'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-white/20" style={{ backgroundColor: mat.colorHex }} />
                    <span className="text-[11px] truncate">{mat.name.split(' (')[0]}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-zinc-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-zinc-300">MATERIALI I KARKASËS</span>
                <span className="text-[10px] font-mono text-zinc-400">
                  {CARCASS_MATERIALS[selectedIsland.carcassMaterial || globalCarcassMaterial].name}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(CARCASS_MATERIALS) as CarcassMaterial[]).map((carKey) => {
                  const cMat = CARCASS_MATERIALS[carKey];
                  const isSelected = (selectedIsland.carcassMaterial || globalCarcassMaterial) === carKey;
                  const isLightSwatch = carKey === 'White' || carKey === 'LightGrey' || carKey === 'CashmereBeige';
                  return (
                    <button
                      key={carKey}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onUpdateIsland(selectedIsland.id, { carcassMaterial: carKey })}
                      className={`flex items-center gap-2 p-1.5 rounded border text-left ${
                        isSelected ? 'bg-zinc-800 border-blue-500' : 'bg-zinc-950 border-zinc-800'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20 shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: cMat.colorHex }}
                      >
                        {isSelected && (
                          <Check className={`w-2 h-2 ${isLightSwatch ? 'text-zinc-900' : 'text-white'}`} />
                        )}
                      </span>
                      <span className="text-[11px] truncate">{cMat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!module) {
    return (
      <div id="tour-inspector-panel" data-tour="step-5" className="h-full flex flex-col items-center justify-center p-6 text-center bg-zinc-900 border border-zinc-800 rounded-xl">
        <Sliders className="w-10 h-10 text-zinc-500 mb-3" />
        <div className="text-sm font-semibold text-zinc-300">Nuk ka modul të zgjedhur</div>
        <p className="text-xs text-zinc-400 mt-1 max-w-xs">
          Klikoni mbi një modul në skicën teknike 2D, në pamjen 3D ose në shiritin e sekuencës për të modifikuar dimensionet dhe specifikimet.
        </p>
      </div>
    );
  }

  const currentMeta = BASE_MODULE_METAS[module.baseType];
  const isTall = isTallModuleType(module.baseType);
  const isFiller = module.baseType === 'WallFiller' || module.baseType === 'EndPanel';

  return (
    <div id="tour-inspector-panel" data-tour="step-5" className="h-full flex flex-col bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Inspector Header */}
      <div className="px-4 py-3 bg-zinc-950/90 border-b border-zinc-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold bg-blue-600/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded">
            #{moduleIndex + 1}
          </span>
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-zinc-100">Inspektori i Modulit</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-zinc-400">{currentMeta.label}</span>
              {!isFiller && (
                <span
                  data-testid="inspector-led-status"
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                    module.hasLedStrip
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <Lightbulb className={`w-2.5 h-2.5 ${module.hasLedStrip ? 'text-amber-400' : 'text-zinc-500'}`} />
                  {module.hasLedStrip ? 'LED Aktiv' : 'LED Joaktiv'}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {onDeselect && (
            <button
              type="button"
              onClick={onDeselect}
              aria-label="Çzgjidh modulin"
              className="p-1.5 text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 rounded-md transition-colors"
              title="Hiq zgjedhjen e modulit (Deselect / Esc)"
            >
              <XCircle className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => onDuplicateModule(module.id)}
            className="p-1.5 text-zinc-400 hover:text-blue-300 hover:bg-zinc-800 rounded-md transition-colors"
            title="Dupliko modulin"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDeleteModule(module.id)}
            disabled={totalModules <= 1}
            className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded-md disabled:opacity-20 transition-colors"
            title="Fshi modulin"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Content Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-zinc-200 text-xs">
        {renderErgonomicsBanner()}

        {/* SECTION 1: Module Type Grid */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-zinc-300">TIPI I MODULIT ({currentMeta.typeId})</span>
            <span className="text-[11px] text-zinc-400">Zëvendëso me:</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {AVAILABLE_BASE_TYPES.map((type) => {
              const meta = BASE_MODULE_METAS[type];
              const isCurrent = module.baseType === type;
              return (
                <button
                  key={type}
                  onClick={() => onUpdateModule({ baseType: type })}
                  className={`flex flex-col items-center justify-center p-2 rounded-lg border text-center transition-all ${
                    isCurrent
                      ? 'bg-blue-600/20 border-blue-500 text-white font-medium shadow-sm'
                      : 'bg-zinc-950/80 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/60 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title={meta.description}
                >
                  <div className="mb-1">{getModuleIcon(type, 'w-4 h-4')}</div>
                  <span className="text-[11px] leading-tight line-clamp-1">{getShortModuleLabel(type)}</span>
                </button>
              );
            })}
          </div>

          <p className="text-[11px] text-zinc-400 mt-2 bg-zinc-950/60 p-2 rounded border border-zinc-800/80">
            {currentMeta.description}
          </p>
        </div>

        {/* SECTION: Module-specific parameters (DrawerPack, TallOven, TallFridge, Corner, Display) */}
        {module.baseType === 'DrawerPack' && (
          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <span className="font-semibold text-zinc-300 block">PARAMETRAT E SIRTARËVE (B2)</span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Numri i Sirtarëve</label>
                <select
                  value={module.drawerCount ?? 3}
                  onChange={(e) => onUpdateModule({ drawerCount: Number(e.target.value) as 2 | 3 | 4 })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value={2}>2 Sirtarë (36+36 cm)</option>
                  <option value={3}>3 Sirtarë (1+2: 14+29+29 cm)</option>
                  <option value={4}>4 Sirtarë (14+14+22+22 cm)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Sistemi</label>
                <select
                  value={module.drawerSystem ?? 'metal'}
                  onChange={(e) => onUpdateModule({ drawerSystem: e.target.value as 'metal' | 'board' })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value="metal">Anë Metalike (Tandembox)</option>
                  <option value="board">Kuti Druri</option>
                </select>
              </div>
            </div>
            <label className="flex items-center justify-between cursor-pointer pt-1">
              <span className="text-zinc-300">Organizer Takëmesh</span>
              <input
                type="checkbox"
                checked={Boolean(module.hasCutleryOrganizer)}
                onChange={(e) => onUpdateModule({ hasCutleryOrganizer: e.target.checked })}
                className="accent-blue-500"
              />
            </label>
          </div>
        )}

        {module.baseType === 'CooktopUnit' && (
          <div className="pt-2 border-t border-zinc-800 space-y-1.5">
            <span className="font-semibold text-zinc-300 block">KONFIGURIMI I VATRËS (B4)</span>
            <select
              aria-label="Varianti i vatrës së gatimit"
              value={module.cooktopVariant ?? 'two_drawers'}
              onChange={(e) => onUpdateModule({ cooktopVariant: e.target.value as CooktopVariant })}
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
            >
              <option value="oven_drawer">Furrë e Integruar + 1 Sirtar Poshtë</option>
              <option value="two_drawers">2 Sirtarë (Pa Furrë)</option>
            </select>
            {(module.cooktopVariant ?? 'two_drawers') === 'oven_drawer' && cooktopOvenDrawerSpec && (
              <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5 text-[11px] text-zinc-400 space-y-0.5 tabular-nums">
                <div className="flex justify-between">
                  <span>Nisha e furrës:</span>
                  <span className="text-zinc-200 font-medium">{cooktopOvenDrawerSpec.ovenOpeningHeightCm.toFixed(1)} cm</span>
                </div>
                <div className="flex justify-between">
                  <span>Brendësia e sirtarit (pa panele {cooktopOvenDrawerSpec.enclosingPanelsThicknessCm.toFixed(1)} cm):</span>
                  <span className="text-zinc-200 font-medium">{cooktopOvenDrawerSpec.internalDrawerHeightCm.toFixed(1)} cm</span>
                </div>
                <div className="flex justify-between">
                  <span>Ballë sirtari i linjëzuar:</span>
                  <span className="text-emerald-300 font-medium">{cooktopOvenDrawerSpec.drawerFrontHeightCm.toFixed(1)} cm</span>
                </div>
              </div>
            )}
          </div>
        )}

        {module.baseType === 'TallOvenTower' && (
          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <span className="font-semibold text-zinc-300 block">SLOTET E PAJISJEVE (T2 · A1–A2)</span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Sloti 1 (Poshtë)</label>
                <select
                  value={(module.tallSlots ?? ['oven60', 'microwave'])[0]}
                  onChange={(e) => {
                    const s2 = (module.tallSlots ?? ['oven60', 'microwave'])[1] ?? 'microwave';
                    onUpdateModule({ tallSlots: [e.target.value as TallSlotType, s2] });
                  }}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value="oven60">Furrë 60 cm (59.5)</option>
                  <option value="compact45">Kompakt 45 cm</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Sloti 2 (Sipër)</label>
                <select
                  value={(module.tallSlots ?? ['oven60', 'microwave'])[1] ?? 'microwave'}
                  onChange={(e) => {
                    const s1 = (module.tallSlots ?? ['oven60', 'microwave'])[0] ?? 'oven60';
                    onUpdateModule({ tallSlots: [s1, e.target.value as TallSlotType] });
                  }}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value="microwave">Mikrovalë (39 cm)</option>
                  <option value="compact45">Furrë Kompakte (45.5)</option>
                  <option value="coffee">Makinë Kafeje (45.5)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {module.baseType === 'TallFridge' && (
          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <span className="font-semibold text-zinc-300 block">NIKA E FRIGORIFERIT (T1 · A3)</span>
            <select
              value={module.fridgeNicheCm ?? 178}
              onChange={(e) => onUpdateModule({ fridgeNicheCm: Number(e.target.value) as 88 | 122 | 178 })}
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
            >
              <option value={178}>Nikë 178 cm (Standard Incaso)</option>
              <option value={122}>Nikë 122 cm (Mesatar)</option>
              <option value={88}>Nikë 88 cm (I vogël)</option>
            </select>
            <label className="flex items-center justify-between cursor-pointer pt-1">
              <span className="text-zinc-300">Frigorifer i Lirë në Nikë (K08)</span>
              <input
                type="checkbox"
                checked={Boolean(module.isFreestandingFridge)}
                onChange={(e) => onUpdateModule({ isFreestandingFridge: e.target.checked })}
                className="accent-blue-500"
              />
            </label>
          </div>
        )}

        {module.baseType === 'CornerBase' && (
          <div className="pt-2 border-t border-zinc-800 space-y-1.5">
            <span className="font-semibold text-zinc-300 block">VARIANTI I QOSHES (B7)</span>
            <select
              value={module.cornerVariant ?? 'meeting'}
              onChange={(e) => onUpdateModule({ cornerVariant: e.target.value as CornerVariant })}
              className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
            >
              <option value="meeting">Meeting (Takim 90°)</option>
              <option value="blind">Blind (Me panel të verbër)</option>
              <option value="diagonal">Diagonal 45°</option>
              <option value="leMans">LeMans (Mekanizëm këndor)</option>
            </select>
          </div>
        )}

        {module.baseType === 'BaseBlindCorner' && (() => {
          const blindSide = module.blindSide ?? 'left';
          const blindW = module.blindWidthCm ?? 60;
          const fillerW = module.fillerWidthCm ?? 4;
          const activeDoorW = Math.round((module.widthCm - blindW - fillerW - 0.4) * 10) / 10;
          return (
            <div className="pt-2 border-t border-zinc-800 space-y-2">
              <span className="font-semibold text-zinc-300 block">PARAMETRAT E QOSHES SË VERBËR (BLIND)</span>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Ana e Verbër</label>
                  <select
                    value={blindSide}
                    onChange={(e) => onUpdateModule({ blindSide: e.target.value as 'left' | 'right' })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                  >
                    <option value="left">Majtas</option>
                    <option value="right">Djathtas</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Zonë Blind (cm)</label>
                  <NumberField
                    ariaLabel="Zonë Blind (cm)"
                    min={59.8}
                    max={75}
                    step={0.5}
                    value={blindW}
                    onCommit={(val) => onUpdateModule({ blindWidthCm: val })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Filler (cm)</label>
                  <NumberField
                    ariaLabel="Filler (cm)"
                    min={3}
                    max={8}
                    step={0.5}
                    value={fillerW}
                    onCommit={(val) => onUpdateModule({ fillerWidthCm: val })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5 text-[11px] text-zinc-400 space-y-0.5 tabular-nums">
                <div className="flex justify-between">
                  <span>Derë aktive (mentesha 90°–95°):</span>
                  <span className={activeDoorW >= 25 ? 'text-emerald-300 font-medium' : 'text-red-400 font-medium'}>
                    {activeDoorW} cm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Minimumi teknik i panelit blind:</span>
                  <span className="text-zinc-200">59.8 cm (56+1.8+2)</span>
                </div>
              </div>
            </div>
          );
        })()}

        {module.baseType === 'BaseDiagonalCorner' && (
          <div className="pt-2 border-t border-zinc-800 space-y-1">
            <span className="font-semibold text-zinc-300 block">QOSHE DIAGONALE 45° (CNC)</span>
            <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5 text-[11px] text-zinc-400 space-y-0.5 tabular-nums">
              <div className="flex justify-between">
                <span>Këmbëza 5-këndore:</span>
                <span className="text-zinc-200 font-medium">{module.widthCm}×{module.widthCm} cm</span>
              </div>
              <div className="flex justify-between">
                <span>Derë diagonale 45°:</span>
                <span className="text-emerald-300 font-medium">
                  ~{Math.round((Math.SQRT2 * Math.max(10, module.widthCm - module.depthCm) - 3.6) * 10)} mm
                </span>
              </div>
            </div>
          </div>
        )}

        {module.baseType === 'BaseCornerBiFold' && (
          <div className="pt-2 border-t border-zinc-800 space-y-1">
            <span className="font-semibold text-zinc-300 block">QOSHE L 90° ME DYER BI-FOLD</span>
            <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5 text-[11px] text-zinc-400 space-y-0.5 tabular-nums">
              <div className="flex justify-between">
                <span>Këmbëza formë L:</span>
                <span className="text-zinc-200 font-medium">{module.widthCm}×{module.widthCm} cm</span>
              </div>
              <div className="flex justify-between">
                <span>2 kanate Bi-Fold (165° + 135°):</span>
                <span className="text-emerald-300 font-medium">
                  2 × {Math.round(Math.max(200, (module.widthCm - module.depthCm - 2) * 10))} mm
                </span>
              </div>
            </div>
          </div>
        )}

        {module.baseType === 'BaseSpiceCabinet' && (
          <div className="pt-2 border-t border-zinc-800 space-y-1">
            <span className="font-semibold text-zinc-300 block">ERËZUES TËRHEQËS (PULL-OUT)</span>
            <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5 text-[11px] text-zinc-400 space-y-0.5">
              <div className="flex justify-between">
                <span>Mekanizmi:</span>
                <span className="text-lime-300 font-medium">Shportë metalike 3 kate + shina</span>
              </div>
              <div className="flex justify-between">
                <span>Rafti i drurit:</span>
                <span className="text-zinc-300">Pa raft (tërheqëse e plotë)</span>
              </div>
            </div>
          </div>
        )}

        {module.baseType === 'DustbinCabinet' && (
          <div className="pt-2 border-t border-zinc-800 space-y-1">
            <span className="font-semibold text-zinc-300 block">KABINET KOSHI MBETURINASH</span>
            <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5 text-[11px] text-zinc-400 space-y-0.5">
              <div className="flex justify-between">
                <span>Riciklimi:</span>
                <span className="text-emerald-300 font-medium">2 kosha × {module.widthCm >= 50 ? '20L' : '16L'} + shina 40kg</span>
              </div>
              <div className="flex justify-between">
                <span>Rafti i drurit:</span>
                <span className="text-zinc-300">Pa raft (tërheqëse e plotë)</span>
              </div>
            </div>
          </div>
        )}

        {(module.baseType === 'TallDisplay' || module.wallType === 'GlassCabinet') && (
          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <span className="font-semibold text-zinc-300 block">DETAJET E XHAMIT (W2 / T4)</span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Tipi i Xhamit</label>
                <select
                  value={module.glassFinish ?? 'clear'}
                  onChange={(e) => onUpdateModule({ glassFinish: e.target.value as GlassFinish })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value="clear">Clear (I Pastër)</option>
                  <option value="fluted">Fluted (Me Brinjë)</option>
                  <option value="smoked">Smoked (Fumé)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Korniza Alumini</label>
                <select
                  value={module.glassFrame ?? 'alu_black'}
                  onChange={(e) => onUpdateModule({ glassFrame: e.target.value as GlassFrameFinish })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  <option value="alu_black">Alumin i Zi</option>
                  <option value="alu_bronze">Alumin Bronz</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: Door/Drawer Open & Hide Inspection (Module + Global) */}
        {!isFiller && (() => {
          const hasModuleOverride =
            module.doorsHidden !== undefined || module.doorsOpen !== undefined;
          const isModDoorsHidden = module.doorsHidden ?? globalDoorsHidden;
          const isModDoorsOpen = !isModDoorsHidden && (module.doorsOpen ?? globalDoorsOpen);

          return (
            <div className="pt-2 border-t border-zinc-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-300">
                  VIZUALIZIMI I KANATAVE
                </span>
                {hasModuleOverride && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateModule({ doorsHidden: undefined, doorsOpen: undefined })
                    }
                    className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-700 bg-zinc-950 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    Rivendos (Global)
                  </button>
                )}
              </div>

              <div className="p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800 space-y-2">
                <div className="text-[11px] text-zinc-400">
                  Moduli #{moduleIndex + 1} (Ky modul)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    aria-pressed={isModDoorsHidden}
                    onClick={() => onUpdateModule({ doorsHidden: !isModDoorsHidden })}
                    className={`flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                      isModDoorsHidden
                        ? 'bg-amber-600/25 border-amber-500 text-amber-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                    <span>{isModDoorsHidden ? 'Kanata e fshehur' : 'Fshih kanatën'}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={isModDoorsOpen}
                    disabled={isModDoorsHidden}
                    onClick={() =>
                      onUpdateModule({
                        doorsOpen: !(module.doorsOpen ?? globalDoorsOpen),
                      })
                    }
                    className={`flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      isModDoorsOpen
                        ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>{isModDoorsOpen ? 'Kanatat hapur' : 'Hap kanatën'}</span>
                  </button>
                </div>

                {(onToggleGlobalDoorsHidden || onToggleGlobalDoorsOpen) && (
                  <div className="pt-2 border-t border-zinc-800/80 space-y-1.5">
                    <div className="text-[11px] text-zinc-400">
                      Global (Të gjitha modulet)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {onToggleGlobalDoorsHidden && (
                        <button
                          type="button"
                          aria-pressed={globalDoorsHidden}
                          onClick={() => onToggleGlobalDoorsHidden(!globalDoorsHidden)}
                          className={`flex items-center justify-center gap-1.5 px-2 py-1 text-[11px] rounded border transition-colors cursor-pointer ${
                            globalDoorsHidden
                              ? 'bg-amber-600/25 border-amber-500 text-amber-200 font-semibold'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <EyeOff className="w-3 h-3 shrink-0" />
                          <span>
                            {globalDoorsHidden ? 'Shfaq të gjitha' : 'Fshih të gjitha'}
                          </span>
                        </button>
                      )}
                      {onToggleGlobalDoorsOpen && (
                        <button
                          type="button"
                          aria-pressed={globalDoorsOpen}
                          disabled={globalDoorsHidden}
                          onClick={() => onToggleGlobalDoorsOpen(!globalDoorsOpen)}
                          className={`flex items-center justify-center gap-1.5 px-2 py-1 text-[11px] rounded border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            globalDoorsOpen
                              ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200 font-semibold'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <DoorOpen className="w-3 h-3 shrink-0" />
                          <span>
                            {globalDoorsOpen ? 'Mbyll të gjitha' : 'Hap të gjitha'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* SECTION: Handle & Gola Profile (M4.6) */}
        {!isFiller && (() => {
          const gola = module.golaConfig ?? globalGolaConfig;
          const updateGola = (patch: Partial<GolaConfig>) =>
            onUpdateModule({ golaConfig: { ...gola, ...patch } });
          return (
            <div className="pt-2 border-t border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-300">DOREZA & PROFILI GOLA (M4.6)</span>
              </div>
              <div>
                <label htmlFor="inspector-handle-select" className="text-[11px] text-zinc-400 block mb-1">
                  Sistemi i Dorezës
                </label>
                <select
                  id="inspector-handle-select"
                  aria-label="Sistemi i dorezës për modulin"
                  value={module.handle}
                  onChange={(e) => {
                    const nextHandle = e.target.value as HandleType;
                    onUpdateModule({
                      handle: nextHandle,
                      ...(nextHandle === 'GolaProfile' && !module.golaConfig
                        ? { golaConfig: globalGolaConfig }
                        : {}),
                    });
                  }}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs"
                >
                  {(Object.keys(HANDLE_METAS) as HandleType[]).map((hk) => (
                    <option key={hk} value={hk}>
                      {HANDLE_METAS[hk].label}
                    </option>
                  ))}
                </select>
              </div>

              {module.handle === 'GolaProfile' && (
                <div className="p-2.5 rounded-lg bg-zinc-950/70 border border-blue-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-blue-300">Konfigurimi Gola</span>
                    <span className="text-[10px] font-mono text-zinc-400">
                      {GOLA_VARIANT_METAS[gola.variant].shape}-Profil ({GOLA_VARIANT_METAS[gola.variant].heightCm * 10}mm)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="inspector-gola-variant" className="text-[11px] text-zinc-400 block mb-1">
                        Varianti Gola
                      </label>
                      <select
                        id="inspector-gola-variant"
                        aria-label="Varianti i profilit Gola"
                        value={gola.variant}
                        onChange={(e) => updateGola({ variant: e.target.value as GolaVariant })}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-[11px]"
                      >
                        {(Object.keys(GOLA_VARIANT_METAS) as GolaVariant[]).map((vk) => (
                          <option key={vk} value={vk}>
                            {GOLA_VARIANT_METAS[vk].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="inspector-gola-finish" className="text-[11px] text-zinc-400 block mb-1">
                        Finitura Alumini
                      </label>
                      <select
                        id="inspector-gola-finish"
                        aria-label="Finitura e profilit Gola"
                        value={gola.finish}
                        onChange={(e) => updateGola({ finish: e.target.value as GolaFinish })}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-[11px]"
                      >
                        {(Object.keys(GOLA_FINISH_METAS) as GolaFinish[]).map((fk) => (
                          <option key={fk} value={fk}>
                            {GOLA_FINISH_METAS[fk].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] text-zinc-400 block mb-1">Kalimi në Faqe (Run Mode)</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['through', 'stop_inside'] as GolaRunMode[]).map((rm) => (
                        <button
                          key={rm}
                          type="button"
                          aria-pressed={gola.runMode === rm}
                          onClick={() => updateGola({ runMode: rm })}
                          className={`px-2 py-1 text-[11px] rounded border transition-colors ${
                            gola.runMode === rm
                              ? 'bg-blue-600 border-blue-500 text-white font-semibold'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {rm === 'through' ? 'Through (Freze CNC)' : 'Stop Inside (-36mm)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-zinc-800/80">
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-zinc-300">
                      <input
                        type="checkbox"
                        checked={Boolean(gola.hasLeftEndCap)}
                        onChange={(e) => updateGola({ hasLeftEndCap: e.target.checked })}
                        className="accent-blue-500"
                      />
                      <span>Tapë Majtas</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-zinc-300">
                      <input
                        type="checkbox"
                        checked={Boolean(gola.hasRightEndCap)}
                        onChange={(e) => updateGola({ hasRightEndCap: e.target.checked })}
                        className="accent-blue-500"
                      />
                      <span>Tapë Djathtas</span>
                    </label>
                  </div>

                  {module.baseType === 'CornerBase' && module.cornerVariant === 'diagonal' && (
                    <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                      Qoshja diagonale 45° nuk mbështet kalim të vazhdueshëm Gola; përdorni Push-to-Open ose J-Pull.
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* SECTION: Inner Drawers (§4.5) */}
        {!isFiller && (() => {
          const canInner = supportsInnerDrawers(module.baseType, module.cornerVariant);
          const maxInner = module.baseType === 'DrawerPack' ? 1 : 3;
          const allowedCounts: Array<0 | 1 | 2 | 3> = module.baseType === 'DrawerPack' ? [0, 1] : [0, 1, 2, 3];
          const currentCount = (module.innerDrawerCount ?? 0) as 0 | 1 | 2 | 3;
          const innerWMm = Math.round((module.widthCm - 2 * KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm) * 10);
          const clearanceDeduction = module.baseType === 'DrawerPack' ? 60 : 96;
          const netDrawerWMm = Math.max(100, innerWMm - clearanceDeduction);

          return (
            <div className="pt-2 border-t border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-zinc-300">SIRTARË TË BRENDSHËM (INNER DRAWERS)</span>
                {canInner && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-cyan-300">
                    {currentCount} / {maxInner}
                  </span>
                )}
              </div>

              {canInner ? (
                <div className="p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800 space-y-2">
                  <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Numri i sirtarëve të brendshëm">
                    {allowedCounts.map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        aria-pressed={currentCount === cnt}
                        onClick={() => onUpdateModule({ innerDrawerCount: cnt })}
                        className={`px-2 py-1 text-xs font-mono rounded border transition-colors ${
                          currentCount === cnt
                            ? 'bg-cyan-600 border-cyan-500 text-white font-bold'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {cnt === 0 ? '0 (Pa)' : `${cnt}`}
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] text-zinc-400 leading-snug">
                    {module.baseType === 'DrawerPack'
                      ? `Sirtar i brendshëm brenda sirtarit të sipërm (maks. 1). Gjerësia neto e kutisë: ${netDrawerWMm} mm (zbritje -60mm).`
                      : `Kërkon distantier menteshash 25mm (${currentCount * 2} copë). Gjerësia neto: ${netDrawerWMm} mm (innerW - 96mm).`}
                  </div>
                  {module.widthCm < 30 && currentCount > 0 && (
                    <div className="p-1.5 rounded bg-red-500/10 border border-red-500/40 text-[11px] text-red-200">
                      Gjerësia minimale për sirtarë të brendshëm është 30 cm.
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-[11px] text-zinc-500 italic bg-zinc-950/40 p-2 rounded border border-zinc-800/60">
                  Sirtarët e brendshëm nuk janë të disponueshëm për {currentMeta.label} (mbështeten vetëm në Dyer Standarde, Sirtarë Tandembox maks. 1 dhe Kolonë Dispense).
                </div>
              )}
            </div>
          );
        })()}

        {/* SECTION: PBR MATERIAL SELECTOR */}
        <div className="pt-2 border-t border-zinc-800">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-blue-400" />
              <span className="font-semibold text-zinc-300">MATERIALI I FASADËS</span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {CABINET_MATERIALS[module.material || 'MatteAnthracite'].name}
            </span>
          </div>

          {renderMaterialCategoryFilter()}

          <div className="grid grid-cols-2 gap-1.5 mb-2">
            {filteredMaterialKeys.map((matKey) => {
              const mat = CABINET_MATERIALS[matKey];
              const isSelected = (module.material || 'MatteAnthracite') === matKey;
              return (
                <button
                  key={matKey}
                  onClick={() => onUpdateModule({ material: matKey })}
                  className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all relative ${
                    isSelected
                      ? 'bg-zinc-800 border-blue-500 ring-1 ring-blue-500/50 shadow-md'
                      : 'bg-zinc-950/80 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/40 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title={mat.description}
                >
                  <div
                    className="w-4 h-4 rounded-full border border-white/20 shrink-0 shadow-sm relative flex items-center justify-center"
                    style={{ backgroundColor: mat.colorHex }}
                  >
                    {isSelected && <Check className="w-2.5 h-2.5 text-white drop-shadow" />}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] font-medium leading-tight truncate text-zinc-200">
                      {mat.name.split(' (')[0]}
                    </span>
                    <span className="text-[9px] text-zinc-400 capitalize truncate">
                      {mat.category === 'wood' ? 'Dru PBR' : mat.category === 'gloss' ? 'Shkëlqim' : 'Mat'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-2 rounded bg-zinc-950/80 border border-zinc-800 text-[11px] text-zinc-400 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] text-zinc-400">
              {CABINET_MATERIALS[module.material || 'MatteAnthracite'].description}
            </span>
            {onApplyMaterialToAll && (
              <button
                onClick={() => onApplyMaterialToAll(module.material || 'MatteAnthracite')}
                className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-blue-600 hover:text-white text-blue-400 border border-zinc-700 text-[11px] font-medium whitespace-nowrap transition-colors"
              >
                Zbato në të gjithë
              </button>
            )}
          </div>
        </div>

        {/* SECTION: CARCASS MATERIAL SELECTOR */}
        <div className="pt-2 border-t border-zinc-800" data-testid="carcass-material-section">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-semibold text-zinc-300">MATERIALI I KARKASËS</span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {CARCASS_MATERIALS[module.carcassMaterial || globalCarcassMaterial].name}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 mb-2">
            {(Object.keys(CARCASS_MATERIALS) as CarcassMaterial[]).map((carKey) => {
              const cMat = CARCASS_MATERIALS[carKey];
              const isSelected = (module.carcassMaterial || globalCarcassMaterial) === carKey;
              const isLightSwatch = carKey === 'White' || carKey === 'LightGrey' || carKey === 'CashmereBeige';
              return (
                <button
                  key={carKey}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onUpdateModule({ carcassMaterial: carKey })}
                  className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all relative ${
                    isSelected
                      ? 'bg-zinc-800 border-emerald-500 ring-1 ring-emerald-500/50 shadow-md'
                      : 'bg-zinc-950/80 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/40 text-zinc-400 hover:text-zinc-200'
                  }`}
                  title={cMat.description}
                >
                  <div
                    className="w-4 h-4 rounded-full border border-white/25 shrink-0 shadow-sm relative flex items-center justify-center"
                    style={{ backgroundColor: cMat.colorHex }}
                  >
                    {isSelected && (
                      <Check
                        className={`w-2.5 h-2.5 drop-shadow ${isLightSwatch ? 'text-zinc-900' : 'text-white'}`}
                      />
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] font-medium leading-tight truncate text-zinc-200">
                      {cMat.name}
                    </span>
                    <span className="text-[9px] text-zinc-400 capitalize truncate">
                      {cMat.category === 'wood' ? 'Melaminë Dru' : 'Melaminë 18mm'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="p-2 rounded bg-zinc-950/80 border border-zinc-800 text-[11px] text-zinc-400 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] text-zinc-400">
              {CARCASS_MATERIALS[module.carcassMaterial || globalCarcassMaterial].description}
            </span>
            {onApplyCarcassMaterialToAll && (
              <button
                type="button"
                onClick={() => onApplyCarcassMaterialToAll(module.carcassMaterial || globalCarcassMaterial)}
                className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-emerald-600 hover:text-white text-emerald-400 border border-zinc-700 text-[11px] font-medium whitespace-nowrap transition-colors"
              >
                Zbato karkasën në të gjithë
              </button>
            )}
          </div>
        </div>

        {/* v3.0.0: Luxury Reveal, Kurbat, Kamaret & Mekanizmat Gjenerikë */}
        <div className="pt-2 border-t border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-zinc-300">SPECIFIKA v3.0.0 (REVEAL · KAMARE · KURBA)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label htmlFor="inspector-interior-carcass" className="text-[11px] text-zinc-400 block mb-1">
                Karkas i Brendshëm (Luxury Reveal)
              </label>
              <select
                id="inspector-interior-carcass"
                value={module.interiorCarcassMaterial ?? ''}
                onChange={(e) =>
                  onUpdateModule({
                    interiorCarcassMaterial: (e.target.value || undefined) as CarcassMaterial | undefined,
                  })
                }
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-zinc-200"
              >
                <option value="">Njësoj me karkasën</option>
                {(Object.keys(CARCASS_MATERIALS) as CarcassMaterial[]).map((ck) => (
                  <option key={ck} value={ck}>
                    {CARCASS_MATERIALS[ck].name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inspector-interior-mechanism" className="text-[11px] text-zinc-400 block mb-1">
                Mekanizmi i Brendshëm (Hardware)
              </label>
              <select
                id="inspector-interior-mechanism"
                value={module.interiorMechanism ?? 'none'}
                onChange={(e) =>
                  onUpdateModule({
                    interiorMechanism: e.target.value as InteriorMechanismType,
                  })
                }
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-zinc-200"
              >
                <option value="none">Asnjë (Standard)</option>
                <option value="magic_corner">Magic Corner (Qoshe)</option>
                <option value="lazy_susan">Karusel 360° (Lazy Susan)</option>
                <option value="larder_trays_7">Kolonë 7 Tabaka Tërheqëse</option>
                <option value="larder_carousel_360">Kolonë e Ngushtë + Karusel 360°</option>
                <option value="tandem_door_baskets">Sistem Tandem (Kosha në Derë)</option>
                <option value="pull_out_coffee">Tabaka Pajisjesh Heavy-Duty</option>
                <option value="drawer_in_drawer">Drawer-in-Drawer + Ndarës</option>
                <option value="stay_lift">Krah Ngritës Stay-Lift</option>
                <option value="bifold_lift">Bi-Fold Lift (Sipër)</option>
                <option value="elevator_pulldown">Ashensor Zbritës (2–3 Kate)</option>
                <option value="electric_drop">Ashensor Elektrik + LED</option>
                <option value="spice_dropdown">Raft Erëzash Drop-Down</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 p-2 rounded-lg bg-zinc-950/80 border border-zinc-800 text-[11px] text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(module.hasHiddenBacksplashNiche)}
              onChange={(e) => onUpdateModule({ hasHiddenBacksplashNiche: e.target.checked })}
              className="w-3.5 h-3.5 rounded text-blue-600 bg-zinc-800 border-zinc-600"
            />
            <span>Kamare Backsplash 15 cm (kërkon banak 75 cm)</span>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="inspector-curved-method" className="text-[11px] text-zinc-400 block mb-1">
                Metoda e Kurbës
              </label>
              <select
                id="inspector-curved-method"
                value={module.curvedMethod ?? CURVED_STANDARDS.defaultMethod}
                onChange={(e) =>
                  onUpdateModule({ curvedMethod: e.target.value as CurvedPanelMethod })
                }
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] text-zinc-200"
              >
                <option value="kerf_mdf_18">Kerf MDF 18 mm</option>
                <option value="flex_mdf_2x8">MDF Fleksibël 2×8 mm</option>
              </select>
            </div>
            <div>
              <label htmlFor="inspector-curved-radius" className="text-[11px] text-zinc-400 block mb-1">
                Rrezja e Kurbës (cm)
              </label>
              <NumberField
                id="inspector-curved-radius"
                ariaLabel="Rrezja e kurbës në cm"
                min={0}
                max={Math.min(CURVED_STANDARDS.maxRadiusCm, module.depthCm)}
                step={5}
                value={module.curvedRadiusCm ?? 0}
                onCommit={(v) => onUpdateModule({ curvedRadiusCm: v > 0 ? v : undefined })}
                className="w-full bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-[11px] font-mono text-zinc-100"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: Dimensions & Presets */}
        <div className="pt-2 border-t border-zinc-800">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-zinc-300">PËRMASAT E MODULIT (CM)</span>
            <span className="font-mono text-blue-400 font-bold text-sm">
              {module.widthCm} × {module.heightCm} × {module.depthCm}
            </span>
          </div>

          <div className="space-y-1.5 mb-3 bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800">
            <div className="flex items-center justify-between">
              <label htmlFor="inspector-width-input" className="text-zinc-400">Gjerësia (Width):</label>
              <div className="flex items-center gap-1 font-mono">
                <NumberField
                  id="inspector-width-input"
                  ariaLabel="Gjerësia e modulit në cm"
                  min={isFiller ? 1 : 15}
                  max={120}
                  step={1}
                  value={module.widthCm}
                  onCommit={(v) => onUpdateModule({ widthCm: v })}
                  className="w-14 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right text-zinc-100 font-mono text-xs focus:border-blue-500 focus:outline-none"
                />
                <span className="text-zinc-400">cm</span>
              </div>
            </div>

            <input
              type="range"
              min="15"
              max="120"
              step="5"
              value={module.widthCm}
              onChange={(e) => onUpdateModule({ widthCm: Number(e.target.value) })}
              className="w-full accent-blue-500 cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
            />

            <div className="flex items-center justify-between gap-1 pt-1 flex-wrap">
              <span className="text-[11px] text-zinc-400">Presets:</span>
              <div className="flex items-center gap-1 flex-wrap">
                {currentMeta.allowedWidths.map((w) => (
                  <button
                    key={w}
                    onClick={() => onUpdateModule({ widthCm: w })}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors ${
                      module.widthCm === w
                        ? 'bg-blue-600 border-blue-500 text-white font-bold'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200 hover:border-zinc-600'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const effectiveMode = getEffectiveWidthMode(module);
              const recommendedMode = getDefaultWidthMode(module.baseType);
              return (
                <div className="pt-2 mt-1.5 border-t border-zinc-800/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-300 font-medium">
                      Regjimi i Gjerësisë (Stretch)
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      Sugjeruar: {recommendedMode === 'Auto' ? 'Automatik' : 'Fiks'}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Regjimi i Gjerësisë"
                    className="grid grid-cols-2 gap-1.5"
                  >
                    {(['Fixed', 'Auto'] as ModuleWidthMode[]).map((mode) => {
                      const active = effectiveMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onUpdateModule({ widthMode: mode })}
                          className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                            active
                              ? mode === 'Auto'
                                ? 'bg-cyan-600/25 border-cyan-500 text-cyan-200 font-semibold'
                                : 'bg-blue-600/25 border-blue-500 text-blue-200 font-semibold'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                          }`}
                        >
                          {mode === 'Fixed' ? 'Fiks (Fixed)' : 'Automatik (Auto)'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="bg-zinc-950/60 p-2 rounded-lg border border-zinc-800">
              <label htmlFor="inspector-depth-input" className="text-[11px] text-zinc-400 block mb-1">Thellësia (Depth)</label>
              <div className="flex items-center justify-between">
                <NumberField
                  id="inspector-depth-input"
                  ariaLabel="Thellësia e modulit në cm"
                  min={20}
                  max={80}
                  value={module.depthCm}
                  onCommit={(v) => onUpdateModule({ depthCm: v })}
                  className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs focus:border-blue-500 focus:outline-none"
                />
                <span className="text-zinc-400 text-[11px]">cm</span>
              </div>
            </div>

            <div className="bg-zinc-950/60 p-2 rounded-lg border border-zinc-800">
              <label htmlFor="inspector-height-input" className="text-[11px] text-zinc-400 block mb-1">Lartësia (Height)</label>
              <div className="flex items-center justify-between">
                <NumberField
                  id="inspector-height-input"
                  ariaLabel="Lartësia e modulit në cm"
                  min={60}
                  max={250}
                  value={isTall ? KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm : module.heightCm}
                  onCommit={(v) => onUpdateModule({ heightCm: v })}
                  disabled={isTall}
                  className="w-16 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right font-mono text-xs focus:border-blue-500 focus:outline-none disabled:opacity-50"
                />
                <span className="text-zinc-400 text-[11px]">cm</span>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: Paired Wall Cabinet (W1..W8) */}
        {!isTall && !isFiller && (
          <div className="pt-2 border-t border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold text-zinc-300">KABINET I SIPËRM (W1–W8)</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={module.wallType !== 'None'}
                  onChange={(e) => {
                    onUpdateModule({ wallType: e.target.checked ? 'StandardDoor' : 'None' });
                  }}
                  className="sr-only peer"
                />
                <div className="w-8 h-4 bg-zinc-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-blue-600" />
              </label>
            </div>

            {module.wallType !== 'None' ? (
              <div className="space-y-3 bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800">
                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Tipi i kabinetit të murit:</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {AVAILABLE_WALL_TYPES.map((wt) => {
                      const meta = WALL_MODULE_METAS[wt];
                      const isSel = module.wallType === wt;
                      return (
                        <button
                          key={wt}
                          onClick={() => onUpdateModule({ wallType: wt })}
                          className={`flex items-center gap-1.5 p-2 rounded border text-left transition-colors ${
                            isSel
                              ? 'bg-blue-600/20 border-blue-500 text-white font-medium'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                          }`}
                        >
                          <ChevronRight className={`w-3 h-3 shrink-0 ${isSel ? 'text-blue-400' : 'text-zinc-500'}`} />
                          <span className="text-[11px] leading-tight truncate">{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-zinc-800/80">
                  <div>
                    <label htmlFor="inspector-wall-height-input" className="text-[11px] text-zinc-400 block mb-0.5">
                      Lartësia Murit
                    </label>
                    <div className="flex items-center gap-1 font-mono">
                      <NumberField
                        id="inspector-wall-height-input"
                        ariaLabel="Lartësia e kabinetit të murit në cm"
                        min={36}
                        max={120}
                        value={module.wallHeightCm || 72}
                        onCommit={(v) => onUpdateModule({ wallHeightCm: v })}
                        className="w-14 px-1 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right text-xs"
                      />
                      <span className="text-zinc-400 text-[11px]">cm</span>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="inspector-wall-depth-input" className="text-[11px] text-zinc-400 block mb-0.5">
                      Thellësia Murit
                    </label>
                    <div className="flex items-center gap-1 font-mono">
                      <NumberField
                        id="inspector-wall-depth-input"
                        ariaLabel="Thellësia e kabinetit të murit në cm"
                        min={25}
                        max={45}
                        value={module.wallDepthCm || KITCHEN_PRODUCTION_STANDARDS.wallDepthCm}
                        onCommit={(v) => onUpdateModule({ wallDepthCm: v })}
                        className="w-14 px-1 py-0.5 bg-zinc-900 border border-zinc-700 rounded text-right text-xs"
                      />
                      <span className="text-zinc-400 text-[11px]">cm</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-zinc-400 italic bg-zinc-950/40 p-2 rounded border border-zinc-800">
                Ky modul nuk ka kabinet të sipërm. Aktivizoni çelësin më sipër për të shtuar kabinet muri.
              </div>
            )}
          </div>
        )}

        {/* SECTION 3B: Cabinet Lighting (hasLedStrip) */}
        <div className="pt-2 border-t border-zinc-800">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-zinc-300">NDRIÇIMI I KABINETIT</span>
            <span
              className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                module.hasLedStrip && !isFiller
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-300 font-semibold'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              {isFiller ? 'Pa ndriçim' : module.hasLedStrip ? 'Aktiv (On)' : 'Joaktiv (Off)'}
            </span>
          </div>

          <div
            className={`p-2.5 rounded-lg border transition-colors ${
              module.hasLedStrip && !isFiller
                ? 'bg-amber-950/20 border-amber-500/30'
                : 'bg-zinc-950/60 border-zinc-800'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`p-1.5 rounded-md border shrink-0 ${
                    module.hasLedStrip && !isFiller
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div id="inspector-cabinet-lighting-label" className="text-xs font-medium text-zinc-100">
                    Cabinet Lighting
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    Shirit LED nën kabinet / vitrinë
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isFiller ? false : module.hasLedStrip}
                aria-labelledby="inspector-cabinet-lighting-label"
                disabled={isFiller}
                onClick={() => onUpdateModule({ hasLedStrip: !module.hasLedStrip })}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                  module.hasLedStrip && !isFiller
                    ? 'bg-amber-500 border-amber-400'
                    : 'bg-zinc-800 border-zinc-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    module.hasLedStrip && !isFiller ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <p className="mt-2 text-[11px] text-zinc-400 leading-relaxed">
              {isFiller
                ? 'Panelat mbushës nuk mbështesin ndriçim LED.'
                : !module.hasLedStrip
                  ? 'Ndriçimi LED është i fikur për këtë modul.'
                  : module.baseType === 'TallDisplay' || module.baseType === 'OpenShelfBase'
                    ? 'Shirit LED i integruar në rafte / vitrinë (aktiv në 3D & BOM).'
                    : module.wallType !== 'None'
                      ? 'Shirit LED 15×8mm nën kabinetin e murit (aktiv në 2D, 3D & BOM).'
                      : 'LED i aktivizuar — shtoni një kabinet të sipërm (W1–W8) që shiriti të shfaqet nën kabinetin e murit.'}
            </p>
          </div>
        </div>

        {/* SECTION 4: Bottom Plinth Construction */}
        <div className="pt-2 border-t border-zinc-800">
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold text-zinc-300">NDËRTIMI I PLINTHIT (VARIANT B)</span>
            <span className="font-mono text-zinc-400 text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
              Notch 10 × 5 cm
            </span>
          </div>
          <div className="bg-zinc-950/70 p-2.5 rounded-lg border border-zinc-800 text-[11px] text-zinc-400 flex items-start gap-2">
            <Cpu className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <span>
              Karkasa 18mm, shpina 3mm, buza 2mm e dukshme / 0.4mm e brendshme, banaku kanonik 59.8cm (D-03).
            </span>
          </div>
        </div>

        {/* SECTION 5: Real-time Module BOM Component Table */}
        <div className="pt-3 border-t border-zinc-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-zinc-300">LISTA E KOMPONENTEVE (BOM) PËR MODULIN</span>
            <span className="text-[10px] bg-blue-600/20 text-blue-300 border border-blue-500/30 px-1.5 py-0.5 rounded font-mono font-medium">
              {moduleParts.length} pjesë
            </span>
          </div>
          {moduleParts.length === 0 ? (
            <div className="text-[11px] text-zinc-500 italic p-2 bg-zinc-950/40 rounded border border-zinc-800/50">
              Nuk ka pjesë prerjeje të gjeneruara për këtë modul.
            </div>
          ) : (
            <div className="overflow-x-auto border border-zinc-800 rounded-lg max-h-56 overflow-y-auto">
              <table className="w-full text-left text-[11px] border-collapse">
                <thead className="bg-zinc-950 text-zinc-400 sticky top-0 border-b border-zinc-800">
                  <tr>
                    <th className="p-2 font-medium">Pjesa</th>
                    <th className="p-2 font-medium">Dim. (L × G × Th)</th>
                    <th className="p-2 font-medium text-center">Sasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {moduleParts.map((part) => (
                    <tr key={part.id} className="hover:bg-zinc-800/40">
                      <td className="p-2 text-zinc-200 font-medium">
                        <div>{part.partName}</div>
                        {part.notes && <div className="text-[10px] text-zinc-400">{part.notes}</div>}
                      </td>
                      <td className="p-2 font-mono text-zinc-300">
                        {part.lengthMm} × {part.widthMm} × {part.thicknessMm} mm
                      </td>
                      <td className="p-2 text-center font-mono text-blue-400 font-bold">
                        {part.quantity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

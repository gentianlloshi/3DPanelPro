/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ModularItem,
  IslandItem,
  HandleType,
  DoorStyle,
  KitchenLayoutShape,
  CornerVariant,
  PlinthVariant,
  WorktopMaterial,
  GolaConfig,
  DEFAULT_GOLA_CONFIG,
  GOLA_FINISH_METAS,
  getDrawerHeightsCm,
  getDrawerFrontLayouts,
  getEffectiveHandleOrientation,
  KitchenHandleSurface,
  supportsInnerDrawers,
  isTallModuleType,
  KITCHEN_PRODUCTION_STANDARDS,
  RULES_CONFIG,
  CabinetMaterial,
  CarcassMaterial,
} from '../types/kitchen';
import {
  Eye,
  EyeOff,
  DoorOpen,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  Box,
  MoveDiagonal,
  FileDown,
  PanelRightClose,
  PanelRightOpen,
  Sun,
  Grid3x3,
} from 'lucide-react';
import { SideSectionView } from './SideSectionView';
import { ThreePerspectiveView } from './ThreePerspectiveView';
import type { LrgxSettings } from '../types/lrgx';
import { PreviewMode3D } from './PreviewMode3D';
import { ErrorBoundary } from './ErrorBoundary';
import { export2dSvgToPdf } from '../services/pdfExport';
import type { CanonicalScenePart } from '../services/canonicalScene';
import { getKitchenModuleStructureSpec } from '../services/kitchenInteriorSpec';
import {
  computeSchematicElevationHeightCm,
  computeSchematicViewportScale,
  type SchematicElevationHeightParams,
  type SchematicViewportScaleParams,
  type SchematicViewportScaleResult,
} from '../services/schematicViewport';
import {
  CAD_2D_STANDARD,
  getCadHdfThicknessCm,
  type Cad2dLegendItemSpec,
} from '../services/cad2dStandard';
import {
  CadSvgDefs,
  CadDoorSwingPlan,
  CadDrawerBoxPlan,
  CadLegendStrip,
} from './cad/Cad2dPrimitives';

export {
  computeSchematicElevationHeightCm,
  computeSchematicViewportScale,
  type SchematicElevationHeightParams,
  type SchematicViewportScaleParams,
  type SchematicViewportScaleResult,
};

interface SchematicViewProps {
  canonicalParts?: CanonicalScenePart[];
  modules: ModularItem[];
  modulesB?: ModularItem[];
  modulesC?: ModularItem[];
  islands?: IslandItem[];
  layoutShape?: KitchenLayoutShape;
  cornerAB?: CornerVariant;
  cornerAC?: CornerVariant;
  selectedId: string | null;
  onSelectModule: (id: string | null) => void;
  wallLengthCm: number;
  plinthHeightCm: number;
  plinthVariant?: PlinthVariant;
  worktopThicknessCm: number;
  worktopMaterial?: WorktopMaterial;
  backsplashMode?: 'to_wall' | 'to_ceiling';
  ceilingHeightCm?: number;
  topBoxEnabled?: boolean;
  corniceEnabled?: boolean;
  globalHandle: HandleType;
  globalGolaConfig?: GolaConfig;
  globalDoorStyle: DoorStyle;
  globalDoorsHidden?: boolean;
  globalDoorsOpen?: boolean;
  onToggleGlobalDoorsHidden?: (next: boolean) => void;
  onToggleGlobalDoorsOpen?: (next: boolean) => void;
  isInspectorOpen?: boolean;
  onToggleInspector?: () => void;
  globalMaterial?: CabinetMaterial;
  carcassMaterial?: CarcassMaterial;
  export2dPdfRef?: React.MutableRefObject<(() => Promise<void>) | null>;
  lrgxSettings?: LrgxSettings;
  lrgxEnabled?: boolean;
  lrgxKitchenWallIndex?: number | null;
}

const DOOR_PRINT_TINTS: Record<CabinetMaterial, string> = {
  MatteAnthracite: '#cbd5e1',
  OakWood: '#e7cba4',
  GlossWhite: '#ffffff',
  WalnutWood: '#c9aa95',
  CashmereBeige: '#ebe3d5',
  ForestGreen: '#bcd6c5',
  SmokedOak: '#b89f8d',
  RusticOak: '#d7b996',
  DarkAsh: '#a8a29e',
  LatteMatte: '#e5dacb',
  SlateGreyMatte: '#cbd5e1',
  CashmereGreyMatte: '#dcd8d2',
  DustyBlueMatte: '#c5d4e2',
  ForestGreenMatte: '#bcd6c5',
  MarbleCalacatta: '#f7f5f0',
  TerrazzoCream: '#efe8dc',
  HerringboneMarbleTile: '#f2f0ec',
  FlutedIvoryPanel: '#f3ede2',
};

function getDoorPrintTint(material?: CabinetMaterial): string {
  return DOOR_PRINT_TINTS[material ?? 'MatteAnthracite'] ?? '#cbd5e1';
}

export const SchematicView: React.FC<SchematicViewProps> = ({
  canonicalParts,
  modules,
  modulesB = [],
  modulesC = [],
  islands = [],
  layoutShape = 'Straight',
  cornerAB = 'meeting',
  cornerAC = 'meeting',
  selectedId,
  onSelectModule,
  wallLengthCm,
  plinthHeightCm,
  plinthVariant = 'recessed',
  worktopThicknessCm,
  worktopMaterial = 'stone',
  backsplashMode = 'to_wall',
  ceilingHeightCm = RULES_CONFIG.ceiling.defaultHeightCm,
  topBoxEnabled = false,
  corniceEnabled = false,
  globalHandle,
  globalGolaConfig = DEFAULT_GOLA_CONFIG,
  globalDoorStyle,
  globalDoorsHidden,
  globalDoorsOpen,
  onToggleGlobalDoorsHidden,
  onToggleGlobalDoorsOpen,
  isInspectorOpen = true,
  onToggleInspector,
  globalMaterial = 'MatteAnthracite',
  carcassMaterial = 'White',
  export2dPdfRef,
  lrgxSettings,
  lrgxEnabled = false,
  lrgxKitchenWallIndex = null,
}) => {
  const [viewMode, setViewMode] = useState<'front' | 'top' | 'side' | 'preview' | '3d'>('front');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showDimensions, setShowDimensions] = useState<boolean>(true);
  const [localDoorsHidden, setLocalDoorsHidden] = useState<boolean>(false);
  const [localDoorsOpen, setLocalDoorsOpen] = useState<boolean>(false);
  const [ambientIntensity, setAmbientIntensity] = useState<number>(1.05);
  const [edgedFaces, setEdgedFaces] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pendingExternalExport, setPendingExternalExport] = useState<'front' | null>(null);
  const externalExportPromiseRef = useRef<{
    resolve: () => void;
    reject: (err: unknown) => void;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const svgViewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  useEffect(() => {
    if (viewMode !== 'front' && viewMode !== 'top') return;
    const el = svgViewportRef.current;
    if (!el) return;

    const updateSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setViewportSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };

    updateSize();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      updateSize();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [viewMode]);

  const renderSvgMode: 'front' | 'top' | null =
    viewMode === 'front' || viewMode === 'top' ? viewMode : pendingExternalExport;

  const effectiveDoorsHidden = globalDoorsHidden ?? localDoorsHidden;
  const effectiveDoorsOpen = !effectiveDoorsHidden && (globalDoorsOpen ?? localDoorsOpen);

  const toggleDoorsHidden = () => {
    const next = !effectiveDoorsHidden;
    if (onToggleGlobalDoorsHidden) onToggleGlobalDoorsHidden(next);
    else setLocalDoorsHidden(next);
  };

  const toggleDoorsOpen = () => {
    const next = !effectiveDoorsOpen;
    if (onToggleGlobalDoorsOpen) onToggleGlobalDoorsOpen(next);
    else setLocalDoorsOpen(next);
  };

  const totalWidthCm = modules.reduce((sum, m) => sum + m.widthCm, 0);
  const bWidthCm = modulesB.reduce((sum, m) => sum + m.widthCm, 0);
  const cWidthCm = modulesC.reduce((sum, m) => sum + m.widthCm, 0);

  const frontRuns: Array<{ key: 'A' | 'B' | 'C'; label: string; modules: ModularItem[]; wallCm: number }> = [
    {
      key: 'A',
      label: 'KRAHU A (Kryesor)',
      modules,
      wallCm: wallLengthCm,
    },
  ];
  if ((layoutShape === 'LShape' || layoutShape === 'UShape') && modulesB.length > 0) {
    frontRuns.push({
      key: 'B',
      label: layoutShape === 'UShape' ? 'KRAHU B (Majtas)' : 'KRAHU B (Anësor)',
      modules: modulesB,
      wallCm: bWidthCm,
    });
  }
  if (layoutShape === 'UShape' && modulesC.length > 0) {
    frontRuns.push({
      key: 'C',
      label: 'KRAHU C (Djathtas)',
      modules: modulesC,
      wallCm: cWidthCm,
    });
  }

  // SVG Coordinate scaling: 1 cm = 3.2 px baseline for CAD viewBox & PDF export
  const scale = 3.2;
  const paddingX = 110;
  const paddingY = 68;

  // Front View dimensions anchored to ceilingHeightCm (e.g. 270 cm / 2700 mm)
  const allActiveModules = frontRuns.flatMap((r) => r.modules);
  const maxKitchenHeightCm = computeSchematicElevationHeightCm({
    ceilingHeightCm,
    modules: allActiveModules,
    worktopThicknessCm,
    corniceEnabled,
  });
  const ovenBaseTopCm = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm
    + KITCHEN_PRODUCTION_STANDARDS.ovenBaseHeightCm;
  const ovenTopCm = ovenBaseTopCm + KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm;
  const microwaveTopCm = ovenTopCm + KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm;
  const fridgeOpeningTopCm = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm
    + KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
  const freezerTopCm = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm
    + KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm;
  const refrigeratorHeightCm = KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm
    - KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm;
  const topViewRunWidthCm = layoutShape === 'Straight'
    ? (wallLengthCm || totalWidthCm)
    : totalWidthCm + KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;
  const maxFrontRunCm = Math.max(
    wallLengthCm,
    totalWidthCm,
    ...frontRuns.map((r) => Math.max(r.wallCm, r.modules.reduce((s, m) => s + m.widthCm, 0)))
  );
  const maxIslandLengthCm = islands.reduce((mx, i) => Math.max(mx, i.lengthCm), 0);
  const svgWidth = Math.max(
    topViewRunWidthCm * scale + paddingX * 2,
    maxFrontRunCm * scale + paddingX * 2,
    maxIslandLengthCm * scale + paddingX * 2,
    940
  );
  const baseArmDepthCm = layoutShape !== 'Straight'
    ? KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm + Math.max(bWidthCm, cWidthCm)
    : KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;
  const islandsExtraDepthCm = islands.reduce((sum, isl) => sum + isl.walkwayClearanceCm + isl.depthCm + 40, 0);
  const totalDepthCm = baseArmDepthCm + islandsExtraDepthCm;
  const frontBandHeightPx = maxKitchenHeightCm * scale + paddingY * 2;
  const svgHeight = renderSvgMode === 'front'
    ? frontBandHeightPx * frontRuns.length
    : Math.max(totalDepthCm * scale + paddingY * 2 + 135, 500);

  const isVisible2dMode = viewMode === 'front' || viewMode === 'top';
  const viewportScale = computeSchematicViewportScale({
    viewportWidthPx: isVisible2dMode ? viewportSize.width : 0,
    viewportHeightPx: isVisible2dMode ? viewportSize.height : 0,
    svgWidthPx: svgWidth,
    bandHeightPx: renderSvgMode === 'top' ? svgHeight : frontBandHeightPx,
    baselineScale: scale,
  });
  const displayScale = viewportScale.fitRatio * zoomLevel;
  const effectiveScalePxPerCm = viewportScale.effectiveScalePxPerCm * zoomLevel;

  // Calculate cumulative X offsets for Run A (used in Top View)
  let currentX = paddingX;
  const moduleLayouts = modules.map((mod) => {
    const layout = {
      ...mod,
      x: currentX,
      w: mod.widthCm * scale,
    };
    currentX += mod.widthCm * scale;
    return layout;
  });

  const exportSvgForMode = async (targetView: 'front' | 'top') => {
    if (!svgRef.current) {
      throw new Error('Pamja 2D nuk u gjet për eksport.');
    }
    const viewTitle =
      targetView === 'front' ? 'Pamja Ballore (Elevation 2D)' : 'Pamja nga Lart (Planimetri 2D)';
    const extraArmsSubtitle = [
      modulesB.length > 0 ? `Krahu B: ${bWidthCm} cm` : null,
      modulesC.length > 0 ? `Krahu C: ${cWidthCm} cm` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    await export2dSvgToPdf(svgRef.current, {
      viewKind: targetView,
      viewTitle,
      subtitle: `Forma: ${layoutShape} · Mur A: ${wallLengthCm} cm · Krahu A: ${totalWidthCm} cm${extraArmsSubtitle ? ` · ${extraArmsSubtitle}` : ''}`,
      widthPx: svgWidth,
      heightPx: targetView === 'front' ? frontBandHeightPx * frontRuns.length : svgHeight,
    });
  };

  const handleExport2dPdf = async () => {
    if (!svgRef.current || (viewMode !== 'front' && viewMode !== 'top')) return;
    setPdfError(null);
    setIsExportingPdf(true);
    try {
      await exportSvgForMode(viewMode);
    } catch {
      setPdfError('Eksporti i pamjes 2D në PDF dështoi.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const exportSvgForModeRef = useRef(exportSvgForMode);
  exportSvgForModeRef.current = exportSvgForMode;

  useEffect(() => {
    return () => {
      if (externalExportPromiseRef.current) {
        externalExportPromiseRef.current.reject(new Error('Eksporti u ndërpre sepse pamja u mbyll.'));
        externalExportPromiseRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingExternalExport) return;
    let cancelled = false;
    const run = async () => {
      try {
        await new Promise((r) => setTimeout(r, 0));
        if (cancelled) return;
        await exportSvgForModeRef.current(pendingExternalExport);
        externalExportPromiseRef.current?.resolve();
      } catch (err) {
        externalExportPromiseRef.current?.reject(err);
      } finally {
        externalExportPromiseRef.current = null;
        if (!cancelled) {
          setPendingExternalExport(null);
          setIsExportingPdf(false);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [pendingExternalExport]);

  useEffect(() => {
    if (!export2dPdfRef) return;
    export2dPdfRef.current = async () => {
      setPdfError(null);
      setIsExportingPdf(true);
      if ((viewMode === 'front' || viewMode === 'top') && svgRef.current) {
        try {
          await exportSvgForModeRef.current(viewMode);
        } catch (err) {
          setPdfError('Eksporti i pamjes 2D në PDF dështoi.');
          throw err;
        } finally {
          setIsExportingPdf(false);
        }
        return;
      }
      await new Promise<void>((resolve, reject) => {
        externalExportPromiseRef.current = { resolve, reject };
        setPendingExternalExport('front');
      });
    };
    return () => {
      export2dPdfRef.current = null;
    };
  }, [export2dPdfRef, viewMode]);

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl relative select-none">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between px-2.5 sm:px-3 py-1.5 bg-zinc-900/90 border-b border-zinc-800/80 backdrop-blur-sm z-10 flex-wrap gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0 max-w-full">
          <div
            role="group"
            aria-label="Pamja e vizatimit"
            className="flex items-center bg-zinc-950 p-1 rounded-lg border border-zinc-800 gap-0.5 overflow-x-auto no-scrollbar max-w-full"
          >
            <button
              onClick={() => setViewMode('front')}
              aria-pressed={viewMode === 'front'}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'front'
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>
                Pamja Ballore<span className="hidden 2xl:inline"> (Front)</span>
              </span>
            </button>
            <button
              onClick={() => setViewMode('top')}
              aria-pressed={viewMode === 'top'}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'top'
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                Pamja nga Lart<span className="hidden 2xl:inline"> (Top)</span>
              </span>
            </button>
            <button
              onClick={() => setViewMode('side')}
              aria-pressed={viewMode === 'side'}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'side'
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MoveDiagonal className="w-3.5 h-3.5" />
              <span>
                Pamja Anësore<span className="hidden 2xl:inline"> (Side Section)</span>
              </span>
            </button>
            <button
              onClick={() => setViewMode('preview')}
              aria-pressed={viewMode === 'preview'}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                viewMode === 'preview'
                  ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                Preview Mode<span className="hidden 2xl:inline"> (Dorezat 3D)</span>
              </span>
            </button>
            <button
              onClick={() => setViewMode('3d')}
              aria-pressed={viewMode === '3d'}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                viewMode === '3d'
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>
                Pamja 3D<span className="hidden 2xl:inline"> (Perspective)</span>
              </span>
            </button>
          </div>

          <button
            onClick={() => setShowDimensions(!showDimensions)}
            aria-pressed={showDimensions}
            className={`px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              showDimensions
                ? 'bg-zinc-800 border-zinc-700 text-blue-400'
                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-300'
            }`}
          >
            Kuotat {showDimensions ? '✓' : '✗'}
          </button>

          {viewMode === 'front' && (
            <>
              <button
                type="button"
                onClick={toggleDoorsHidden}
                aria-pressed={effectiveDoorsHidden}
                className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  effectiveDoorsHidden
                    ? 'bg-amber-600 border-amber-500 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white'
                }`}
              >
                <EyeOff className="w-3 h-3" />
                <span>{effectiveDoorsHidden ? 'Shfaq Dyert' : 'Fshih Dyert'}</span>
              </button>
              <button
                type="button"
                onClick={toggleDoorsOpen}
                aria-pressed={effectiveDoorsOpen}
                disabled={effectiveDoorsHidden}
                className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 ${
                  effectiveDoorsOpen
                    ? 'bg-cyan-600 border-cyan-500 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white'
                }`}
              >
                <DoorOpen className="w-3 h-3" />
                <span>{effectiveDoorsOpen ? 'Mbyll Kanatat' : 'Kanatat Hapur'}</span>
              </button>
            </>
          )}

          {(viewMode === '3d' || viewMode === 'preview') && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <label
                htmlFor="schematic-ambient-light"
                className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded-md border bg-zinc-950 border-zinc-800 text-zinc-300 whitespace-nowrap shrink-0"
                title="Rregullo intensitetin e dritës së ambientit në skenën 3D"
              >
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Ambient</span>
                <input
                  id="schematic-ambient-light"
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={ambientIntensity}
                  onChange={(e) => setAmbientIntensity(Number(e.target.value))}
                  aria-label="Intensiteti i dritës së ambientit"
                  className="w-20 sm:w-24 accent-amber-400 cursor-pointer"
                />
                <span className="font-mono text-[11px] text-amber-300 w-9 text-right">
                  {Math.round(ambientIntensity * 100)}%
                </span>
              </label>

              <button
                type="button"
                onClick={() => setEdgedFaces((v) => !v)}
                aria-pressed={edgedFaces}
                title="Shfaq ose fshih vijat e poligoneve (Edged Faces)"
                className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  edgedFaces
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white'
                }`}
              >
                <Grid3x3 className="w-3.5 h-3.5" />
                <span>Edged Faces</span>
              </button>
            </div>
          )}
        </div>

        {/* View Controls & Info */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <div className="hidden md:flex items-center gap-1.5 text-xs text-zinc-400 bg-zinc-950/80 px-2 py-1 rounded-md border border-zinc-800 font-mono whitespace-nowrap">
            <span>Mur: <strong className="text-zinc-200">{wallLengthCm}cm</strong></span>
            <span className="text-zinc-500">/</span>
            <span>Kuzhinë: <strong className={totalWidthCm > wallLengthCm ? 'text-red-400' : 'text-emerald-400'}>{totalWidthCm}cm</strong></span>
            {wallLengthCm - totalWidthCm !== 0 && (
              <span className={`hidden xl:inline text-[11px] ${wallLengthCm - totalWidthCm > 0 ? 'text-amber-400' : 'text-red-400'}`}>
                ({wallLengthCm - totalWidthCm > 0 ? `+${wallLengthCm - totalWidthCm} bosh` : `${totalWidthCm - wallLengthCm} tejkalim`})
              </span>
            )}
          </div>

          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg p-0.5 shrink-0">
            <button
              onClick={() => setZoomLevel((z) => Math.max(0.25, z - 0.1))}
              className="p-1 text-zinc-400 hover:text-zinc-200 rounded hover:bg-zinc-800"
              title="Zvogëlo"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono text-zinc-400 px-1.5 min-w-[2.75rem] text-center">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(1.6, z + 0.1))}
              className="p-1 text-zinc-400 hover:text-zinc-200 rounded hover:bg-zinc-800"
              title="Zmadho"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1 text-zinc-400 hover:text-zinc-200 rounded hover:bg-zinc-800"
              title="Rivendos madhësinë"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {(viewMode === 'front' || viewMode === 'top') && (
            <button
              onClick={handleExport2dPdf}
              disabled={isExportingPdf}
              aria-label="Eksporto pamjen 2D në PDF"
              title="Eksporto pamjen aktuale 2D në PDF"
              className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'Duke eksportuar...' : 'Shkarko PDF'}</span>
            </button>
          )}

          {onToggleInspector && (
            <button
              type="button"
              onClick={onToggleInspector}
              aria-pressed={isInspectorOpen}
              aria-label={isInspectorOpen ? 'Fshih Inspektorin' : 'Shfaq Inspektorin'}
              title={isInspectorOpen ? 'Fshih Inspektorin' : 'Shfaq Inspektorin'}
              className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                isInspectorOpen
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700'
                  : 'bg-blue-600/20 border-blue-500/40 text-blue-300 hover:bg-blue-600/30'
              }`}
            >
              {isInspectorOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">{isInspectorOpen ? 'Inspektori' : 'Shfaq Inspektorin'}</span>
            </button>
          )}
        </div>
      </div>

      {pdfError && (
        <div role="alert" className="px-4 py-1.5 bg-red-950/70 border-b border-red-800/70 text-xs text-red-200">
          {pdfError}
        </div>
      )}

      {/* Active Viewport Mode Content */}
      {viewMode === 'side' ? (
        <div className="flex-1 min-h-0 min-w-0 overflow-hidden relative">
          <SideSectionView
            selectedModule={[...modules, ...modulesB, ...modulesC].find((m) => m.id === selectedId) || modules[0] || null}
            modulesA={modules}
            modulesB={modulesB}
            modulesC={modulesC}
            layoutShape={layoutShape}
            selectedId={selectedId}
            onSelectModule={onSelectModule}
            plinthHeightCm={plinthHeightCm}
            worktopThicknessCm={worktopThicknessCm}
            globalHandle={globalHandle}
            globalGolaConfig={globalGolaConfig}
            ceilingHeightCm={ceilingHeightCm}
            topBoxEnabled={topBoxEnabled}
            corniceEnabled={corniceEnabled}
            backsplashMode={backsplashMode}
            plinthVariant={plinthVariant}
            worktopMaterial={worktopMaterial}
          />
        </div>
      ) : viewMode === 'preview' ? (
        <div className="flex-1 min-h-0 min-w-0 overflow-hidden relative">
          <ErrorBoundary resetKey={viewMode} fallbackTitle="Pamja Preview Mode 3D u ndërpre">
            <PreviewMode3D
              layoutShape={layoutShape}
              modulesA={modules}
              modulesB={modulesB}
              modulesC={modulesC}
              islands={islands}
              selectedId={selectedId}
              onSelectModule={onSelectModule}
              plinthHeightCm={plinthHeightCm}
              worktopThicknessCm={worktopThicknessCm}
              worktopMaterial={worktopMaterial}
              globalHandle={globalHandle}
              globalDoorStyle={globalDoorStyle}
              globalDoorsHidden={effectiveDoorsHidden}
              globalDoorsOpen={effectiveDoorsOpen}
              onToggleGlobalDoorsHidden={toggleDoorsHidden}
              onToggleGlobalDoorsOpen={toggleDoorsOpen}
              showDimensions={showDimensions}
              ceilingHeightCm={ceilingHeightCm}
              topBoxEnabled={topBoxEnabled}
              carcassMaterial={carcassMaterial}
              ambientIntensity={ambientIntensity}
              edgedFaces={edgedFaces}
            />
          </ErrorBoundary>
        </div>
      ) : viewMode === '3d' ? (
        <div className="flex-1 min-h-0 min-w-0 overflow-hidden relative">
          <ErrorBoundary resetKey={viewMode} fallbackTitle="Pamja 3D Perspective u ndërpre">
            <ThreePerspectiveView
              canonicalParts={canonicalParts}
              layoutShape={layoutShape}
              cornerAB={cornerAB}
              cornerAC={cornerAC}
              modulesA={modules}
              modulesB={modulesB}
              modulesC={modulesC}
              islands={islands}
              selectedId={selectedId}
              onSelectModule={onSelectModule}
              plinthHeightCm={plinthHeightCm}
              plinthVariant={plinthVariant}
              worktopThicknessCm={worktopThicknessCm}
              worktopMaterial={worktopMaterial}
              backsplashMode={backsplashMode}
              ceilingHeightCm={ceilingHeightCm}
              topBoxEnabled={topBoxEnabled}
              corniceEnabled={corniceEnabled}
              carcassMaterial={carcassMaterial}
              globalHandle={globalHandle}
              globalGolaConfig={globalGolaConfig}
              globalDoorStyle={globalDoorStyle}
              globalDoorsHidden={effectiveDoorsHidden}
              globalDoorsOpen={effectiveDoorsOpen}
              onToggleGlobalDoorsHidden={toggleDoorsHidden}
              onToggleGlobalDoorsOpen={toggleDoorsOpen}
              ambientIntensity={ambientIntensity}
              edgedFaces={edgedFaces}
              lrgxSettings={lrgxSettings}
              lrgxEnabled={lrgxEnabled}
              lrgxKitchenWallIndex={lrgxKitchenWallIndex}
            />
          </ErrorBoundary>
        </div>
      ) : null}

      {renderSvgMode && (
        /* SVG Canvas Container for Front & Top 2D Blueprint (visible or offscreen vector export) */
        <div
          ref={isVisible2dMode ? svgViewportRef : undefined}
          aria-hidden={!isVisible2dMode ? true : undefined}
          className={
            isVisible2dMode
              ? 'flex-1 min-h-0 min-w-0 overflow-auto p-4 relative flex bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px]'
              : 'fixed -left-[10000px] top-0 pointer-events-none opacity-0 overflow-hidden'
          }
        >
            <svg
              ref={svgRef}
              width={svgWidth}
              height={svgHeight}
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              data-ceiling-height-cm={ceilingHeightCm}
              data-effective-scale={effectiveScalePxPerCm.toFixed(3)}
              onClick={(e) => {
                if (e.target === e.currentTarget && selectedId) {
                  onSelectModule(null);
                }
              }}
              className="block overflow-visible m-auto"
              style={{
                width: svgWidth * displayScale,
                height: svgHeight * displayScale,
                flex: 'none',
                transition: 'width 0.15s ease-out, height 0.15s ease-out',
              }}
            >
            <CadSvgDefs worktopWoodMode={worktopMaterial === 'wood'} includeLedGlowFilter />

            {/* Top View Wall Boundary Guideline */}
            {renderSvgMode === 'top' && wallLengthCm > 0 && (
              <g className="wall-boundary">
                <rect
                  x={paddingX}
                  y={paddingY - 15}
                  width={wallLengthCm * scale}
                  height={260}
                  fill="none"
                  stroke="#3f3f46"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                  opacity="0.6"
                />
                <text
                  x={paddingX + (wallLengthCm * scale) / 2}
                  y={paddingY - 24}
                  fill="#a1a1aa"
                  fontSize="11"
                  fontFamily="monospace"
                  textAnchor="middle"
                  fontWeight="600"
                >
                  MURI TOTAL: {wallLengthCm} cm
                </text>
              </g>
            )}

            {/* Front View Rendering (All active arms: A, B, C) */}
            {renderSvgMode === 'front' && frontRuns.map((run, runIdx) => {
              const runTotalWidthCm = run.modules.reduce((sum, m) => sum + m.widthCm, 0);
              const runWallCm = run.wallCm;
              let runCursorX = paddingX;
              const runModuleLayouts = run.modules.map((mod) => {
                const layout = {
                  ...mod,
                  x: runCursorX,
                  w: mod.widthCm * scale,
                };
                runCursorX += mod.widthCm * scale;
                return layout;
              });

              const floorY = paddingY + maxKitchenHeightCm * scale;
              const ceilingY = floorY - ceilingHeightCm * scale;
              const plinthH = plinthHeightCm * scale;
              const baseTopY = floorY - 82 * scale;
              const baseH = (82 - plinthHeightCm) * scale;
              const worktopThk = worktopThicknessCm || 3.8;
              const worktopH = worktopThk * scale;
              const worktopTopY = baseTopY - worktopH;
              const clearanceCm = KITCHEN_PRODUCTION_STANDARDS.wallClearanceCm;
              const clearanceH = clearanceCm * scale;
              const wallBotY = worktopTopY - clearanceH;
              const wallTopStdY = wallBotY - 72 * scale;
              const topBoxGapPx = RULES_CONFIG.ceiling.topBoxGapCm * scale;
              const topBoxBaseCm = 82 + worktopThk + clearanceCm + 72;
              const topBoxHCm = topBoxEnabled ? Math.max(0, ceilingHeightCm - topBoxBaseCm - RULES_CONFIG.ceiling.topBoxGapCm) : 0;
              const hasTopBox = topBoxEnabled && topBoxHCm >= RULES_CONFIG.ceiling.minTopBoxHeightCm;

              // Position for vertical dashed clearance dimension line
              const dimX = paddingX - 30;
              // Center position for in-canvas dashed dimension indicator
              const canvasMidX = paddingX + (runTotalWidthCm * scale) / 2;

              return (
                <g key={run.key} transform={`translate(0, ${runIdx * frontBandHeightPx})`}>
                  {runIdx > 0 && (
                    <line
                      x1={30}
                      y1={8}
                      x2={svgWidth - 30}
                      y2={8}
                      stroke="#334155"
                      strokeWidth="1"
                      strokeDasharray="6 6"
                    />
                  )}

                  {frontRuns.length > 1 && (
                    <g>
                      <rect
                        x={paddingX}
                        y={14}
                        width={260}
                        height={20}
                        rx="4"
                        fill="#0f172a"
                        stroke="#1e40af"
                        strokeWidth="1"
                      />
                      <text
                        x={paddingX + 10}
                        y={28}
                        fill="#60a5fa"
                        fontSize="11"
                        fontFamily="monospace"
                        fontWeight="bold"
                      >
                        {run.label} · {runTotalWidthCm} cm
                      </text>
                    </g>
                  )}

                  {/* Per-Run Wall Boundary Guideline */}
                  {runWallCm > 0 && (
                    <g className="wall-boundary">
                      <rect
                        x={paddingX}
                        y={paddingY - 15}
                        width={runWallCm * scale}
                        height={(maxKitchenHeightCm + 5) * scale}
                        fill="none"
                        stroke="#3f3f46"
                        strokeDasharray="4 4"
                        strokeWidth="1.5"
                        opacity="0.6"
                      />
                      <text
                        x={paddingX + (runWallCm * scale) / 2}
                        y={paddingY - 24}
                        fill="#a1a1aa"
                        fontSize="11"
                        fontFamily="monospace"
                        textAnchor="middle"
                        fontWeight="600"
                      >
                        {frontRuns.length > 1 ? `MURI ${run.key}: ${runWallCm} cm` : `MURI TOTAL: ${runWallCm} cm`}
                      </text>
                    </g>
                  )}

                  {/* Ceiling Line */}
                  <line
                    x1={paddingX - 40}
                    y1={ceilingY}
                    x2={paddingX + Math.max(runTotalWidthCm, runWallCm) * scale + 40}
                    y2={ceilingY}
                    stroke="#10b981"
                    strokeWidth="1.2"
                    strokeDasharray="6 4"
                    opacity="0.7"
                  />
                  <text x={paddingX + 4} y={ceilingY - 5} fill="#34d399" fontSize="9" fontFamily="monospace">
                    Tavani +{ceilingHeightCm} cm
                  </text>

                  {/* Full Floor-to-Ceiling Elevation Dimension Axis (Right Side) */}
                  {showDimensions && (() => {
                    const rightAxisX = paddingX + Math.max(runTotalWidthCm, runWallCm) * scale + 28;
                    const midY = (ceilingY + floorY) / 2;
                    return (
                      <g className="ceiling-elevation-dimension">
                        <line
                          x1={rightAxisX}
                          y1={ceilingY}
                          x2={rightAxisX}
                          y2={floorY}
                          stroke="#10b981"
                          strokeWidth="1.4"
                        />
                        <line x1={rightAxisX - 5} y1={ceilingY} x2={rightAxisX + 5} y2={ceilingY} stroke="#10b981" strokeWidth="1.4" />
                        <line x1={rightAxisX - 5} y1={floorY} x2={rightAxisX + 5} y2={floorY} stroke="#10b981" strokeWidth="1.4" />
                        <g transform={`translate(${rightAxisX + 16}, ${midY}) rotate(-90)`}>
                          <rect x="-72" y="-10" width="144" height="20" rx="3" fill="#09090b" stroke="#059669" strokeWidth="0.9" />
                          <text
                            x="0"
                            y="3.5"
                            fill="#34d399"
                            fontSize="9.5"
                            fontFamily="monospace"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            H = {ceilingHeightCm} cm ({Math.round(ceilingHeightCm * 10)} mm)
                          </text>
                        </g>
                      </g>
                    );
                  })()}

                  {/* Shared top datum guide */}
                  <line
                    x1={paddingX}
                    y1={wallTopStdY}
                    x2={paddingX + runTotalWidthCm * scale}
                    y2={wallTopStdY}
                    stroke="#38bdf8"
                    strokeWidth="0.8"
                    strokeDasharray="5 4"
                    opacity="0.55"
                  />
                  <line
                    x1={paddingX - 95}
                    y1={floorY}
                    x2={paddingX + Math.max(runTotalWidthCm, runWallCm) * scale + 40}
                    y2={floorY}
                    stroke="#52525b"
                    strokeWidth="2"
                  />

                  {/* Continuous Plinth across all modules */}
                  <rect
                    x={paddingX}
                    y={floorY - plinthH}
                    width={runTotalWidthCm * scale}
                    height={plinthH}
                    fill={plinthVariant === 'black' ? '#09090b' : '#18181b'}
                    data-print-fill={plinthVariant === 'black' ? '#cbd5e1' : '#e2e8f0'}
                    stroke="#3f3f46"
                    strokeWidth="1.2"
                  />
                  <text
                    x={paddingX + 8}
                    y={floorY - plinthH / 2 + 3}
                    fill="#71717a"
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    Plinth H={plinthHeightCm}cm ({plinthVariant})
                  </text>

                  {/* Backsplash Visual Area (60cm or to ceiling) */}
                  <rect
                    x={paddingX}
                    y={backsplashMode === 'to_ceiling' ? ceilingY : wallBotY}
                    width={runTotalWidthCm * scale}
                    height={worktopTopY - (backsplashMode === 'to_ceiling' ? ceilingY : wallBotY)}
                    fill="#18181b"
                    fillOpacity="0.45"
                    stroke="#334155"
                    strokeWidth="1"
                    strokeDasharray="6 4"
                  />

                  {/* Horizontal dashed boundary lines across the run */}
                  <line
                    x1={paddingX}
                    y1={wallBotY}
                    x2={paddingX + runTotalWidthCm * scale}
                    y2={wallBotY}
                    stroke="#38bdf8"
                    strokeWidth="1.2"
                    strokeDasharray="6 4"
                    opacity="0.7"
                  />
                  <line
                    x1={paddingX}
                    y1={worktopTopY}
                    x2={paddingX + runTotalWidthCm * scale}
                    y2={worktopTopY}
                    stroke="#38bdf8"
                    strokeWidth="1.2"
                    strokeDasharray="6 4"
                    opacity="0.7"
                  />

                  {/* Vija e Ndërprerë (Dashed Line) për të treguar distancën 60cm midis pllakës dhe kabineteve */}
                  <g className="backsplash-dashed-indicator">
                    <line
                      x1={dimX}
                      y1={wallBotY}
                      x2={dimX}
                      y2={worktopTopY}
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                      strokeDasharray="5 4"
                    />
                    <line
                      x1={paddingX - 6}
                      y1={wallBotY}
                      x2={dimX - 10}
                      y2={wallBotY}
                      stroke="#64748b"
                      strokeWidth="0.8"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={paddingX - 6}
                      y1={worktopTopY}
                      x2={dimX - 10}
                      y2={worktopTopY}
                      stroke="#64748b"
                      strokeWidth="0.8"
                      strokeDasharray="3 3"
                    />
                    <line x1={dimX - 4} y1={wallBotY + 4} x2={dimX + 4} y2={wallBotY - 4} stroke="#38bdf8" strokeWidth="1.5" />
                    <line x1={dimX - 4} y1={worktopTopY + 4} x2={dimX + 4} y2={worktopTopY - 4} stroke="#38bdf8" strokeWidth="1.5" />

                    <g transform={`translate(${dimX - 6}, ${(wallBotY + worktopTopY) / 2}) rotate(-90)`}>
                      <rect x="-35" y="-10" width="70" height="20" rx="3" fill="#09090b" stroke="#0284c7" strokeWidth="1" />
                      <text
                        x="0"
                        y="4"
                        fill="#38bdf8"
                        fontSize="10"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        60 cm
                      </text>
                    </g>

                    <g opacity="0.85">
                      <line
                        x1={canvasMidX}
                        y1={wallBotY}
                        x2={canvasMidX}
                        y2={worktopTopY}
                        stroke="#38bdf8"
                        strokeWidth="1.2"
                        strokeDasharray="4 3"
                      />
                      <path
                        d={`M ${canvasMidX - 4} ${wallBotY + 7} L ${canvasMidX} ${wallBotY + 1} L ${canvasMidX + 4} ${wallBotY + 7}`}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="1.2"
                      />
                      <path
                        d={`M ${canvasMidX - 4} ${worktopTopY - 7} L ${canvasMidX} ${worktopTopY - 1} L ${canvasMidX + 4} ${worktopTopY - 7}`}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="1.2"
                      />
                      <rect
                        x={canvasMidX - 45}
                        y={(wallBotY + worktopTopY) / 2 - 9}
                        width="90"
                        height="18"
                        rx="3"
                        fill="#09090b"
                        stroke="#38bdf8"
                        strokeWidth="1"
                      />
                      <text
                        x={canvasMidX}
                        y={(wallBotY + worktopTopY) / 2 + 3.5}
                        fill="#38bdf8"
                        fontSize="9"
                        fontFamily="monospace"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        HAPËSIRË: 60 cm
                      </text>
                    </g>
                  </g>

                  {/* Architectural Level Datum Markers on the Left Axis */}
                  <g className="elevation-levels" fontFamily="monospace" fontSize="8.5">
                    <line x1={paddingX - 95} y1={wallTopStdY} x2={paddingX - 10} y2={wallTopStdY} stroke="#3f3f46" strokeWidth="0.6" strokeDasharray="2 2" />
                    <text x={paddingX + 5} y={wallTopStdY - 3} fill="#94a3b8" textAnchor="start">+{(82 + worktopThk + clearanceCm + 72).toFixed(1)} cm Top Datum</text>

                    <text x={paddingX - 45} y={wallBotY - 3} fill="#38bdf8" textAnchor="end" fontWeight="bold">▼ +{(82 + worktopThk + clearanceCm).toFixed(1)} cm</text>
                    <text x={paddingX - 45} y={wallBotY + 8} fill="#64748b" fontSize="7" textAnchor="end">Bazë e të sipërmeve</text>

                    <text x={paddingX - 45} y={worktopTopY - 3} fill="#fbbf24" textAnchor="end" fontWeight="bold">▼ +{(82 + worktopThk).toFixed(1)} cm</text>
                    <text x={paddingX - 45} y={worktopTopY + 8} fill="#64748b" fontSize="7" textAnchor="end">Pllakë pune {worktopThk}cm</text>

                    <line x1={paddingX - 95} y1={baseTopY} x2={paddingX - 10} y2={baseTopY} stroke="#3f3f46" strokeWidth="0.6" strokeDasharray="2 2" />
                    <text x={paddingX - 45} y={baseTopY - 3} fill="#71717a" textAnchor="end">▼ +82.0 cm</text>
                    <text x={paddingX - 45} y={baseTopY + 8} fill="#64748b" fontSize="7" textAnchor="end">Baza (0 - 82 cm)</text>

                    <text x={paddingX - 45} y={floorY - plinthH - 3} fill="#71717a" textAnchor="end">▼ +{plinthHeightCm.toFixed(1)} cm</text>

                    <text x={paddingX - 45} y={floorY - 3} fill="#a1a1aa" textAnchor="end" fontWeight="bold">±0.00 cm Dysheme</text>
                  </g>

                  {/* Continuous Worktop */}
                  {runModuleLayouts.map((m) => {
                    const isTall = isTallModuleType(m.baseType);
                    if (isTall || m.baseType === 'WallFiller' || m.baseType === 'EndPanel') return null;

                    return (
                      <g key={`wt_${run.key}_${m.id}`}>
                        <rect
                          x={m.x}
                          y={worktopTopY}
                          width={m.w}
                          height={worktopH}
                          fill={worktopMaterial === 'wood' ? '#785032' : worktopMaterial === 'laminate' ? '#475569' : '#334155'}
                          data-print-fill={worktopMaterial === 'wood' ? '#d9bfa3' : worktopMaterial === 'laminate' ? '#e2e8f0' : '#cbd5e1'}
                          stroke="#64748b"
                          strokeWidth="1"
                        />
                        <line
                          x1={m.x}
                          y1={worktopTopY + 1}
                          x2={m.x + m.w}
                          y2={worktopTopY + 1}
                          stroke="#94a3b8"
                          strokeWidth="0.8"
                        />
                      </g>
                    );
                  })}

                  {/* Render Each Module in Front View */}
                  {runModuleLayouts.map((mod, idx) => {
                    const isSelected = mod.id === selectedId;
                    const isTall = isTallModuleType(mod.baseType);
                    const isFiller = mod.baseType === 'WallFiller' || mod.baseType === 'EndPanel';
                    const modStyle = mod.doorStyle ?? globalDoorStyle;
                    const modHandle = mod.handle ?? globalHandle;
                    const modDoorsHidden = mod.doorsHidden ?? effectiveDoorsHidden;
                    const modDoorsOpen = !modDoorsHidden && (mod.doorsOpen ?? effectiveDoorsOpen);
                    const modSpec = getKitchenModuleStructureSpec(
                      { ...mod, handle: modHandle },
                      {
                        plinthHeightCm,
                        worktopThicknessCm: worktopThk,
                        ceilingHeightCm,
                        topBoxEnabled,
                      }
                    );

                    // Base module geometry
                    // Tall units align with top of wall units at +217.8 cm (or custom tall heightCm if larger)
                    const tallTotalHeightCm = Math.max(
                      KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm,
                      mod.heightCm || 0
                    );
                    const modBaseY = isTall
                      ? floorY - tallTotalHeightCm * scale
                      : baseTopY;
                    const modBaseH = isTall
                      ? (tallTotalHeightCm - plinthHeightCm) * scale
                      : baseH;

                    const doorPrintTint = getDoorPrintTint(mod.material ?? globalMaterial);

                    return (
                      <g
                        key={`${run.key}_${mod.id}`}
                        className="cursor-pointer transition-all"
                        onClick={() => onSelectModule(mod.id)}
                      >
                            {/* Base Unit Box */}
                            <rect
                              x={mod.x}
                              y={modBaseY}
                              width={mod.w}
                              height={modBaseH}
                              fill={isSelected ? '#1e293b' : '#0f172a'}
                              data-print-fill={
                                !isFiller && !modDoorsHidden && mod.baseType !== 'OpenShelfBase' && mod.baseType !== 'TallDisplay'
                                  ? doorPrintTint
                                  : undefined
                              }
                              fillOpacity={modDoorsHidden && !isFiller ? 0.45 : 1}
                              stroke={isSelected ? '#3b82f6' : modDoorsHidden ? '#f59e0b' : '#334155'}
                              strokeWidth={isSelected ? '2.5' : '1.2'}
                              strokeDasharray={modDoorsHidden && !isFiller ? '4 2' : undefined}
                              rx="2"
                            />
                            {!isFiller &&
                              !modDoorsHidden &&
                              mod.baseType !== 'OpenShelfBase' &&
                              mod.baseType !== 'TallDisplay' &&
                              mod.baseType !== 'CooktopUnit' &&
                              renderDoorStyleOverlay(mod.x, modBaseY, mod.w, modBaseH, modStyle)}

                            {/* Module Interior Details based on Type */}
                            {mod.baseType === 'StandardDoors' && (
                              <g>
                                {(modDoorsHidden || modDoorsOpen) && (
                                  <line
                                    x1={mod.x + 3}
                                    y1={modBaseY + modBaseH * 0.52}
                                    x2={mod.x + mod.w - 3}
                                    y2={modBaseY + modBaseH * 0.52}
                                    stroke="#94a3b8"
                                    strokeWidth="1.5"
                                    strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                  />
                                )}
                                {!modDoorsHidden && mod.widthCm >= 80 ? (
                                  <>
                                    {/* Double door divide */}
                                    <line
                                      x1={mod.x + mod.w / 2}
                                      y1={modBaseY}
                                      x2={mod.x + mod.w / 2}
                                      y2={modBaseY + modBaseH}
                                      stroke={isSelected ? '#60a5fa' : '#475569'}
                                      strokeWidth="1"
                                    />
                                    {modDoorsOpen && (
                                      <g stroke="#22d3ee" strokeWidth="1" strokeDasharray="3 2" fill="none">
                                        <polyline points={`${mod.x},${modBaseY} ${mod.x + mod.w / 2},${modBaseY + modBaseH / 2} ${mod.x},${modBaseY + modBaseH}`} />
                                        <polyline points={`${mod.x + mod.w},${modBaseY} ${mod.x + mod.w / 2},${modBaseY + modBaseH / 2} ${mod.x + mod.w},${modBaseY + modBaseH}`} />
                                      </g>
                                    )}
                                    {/* Handles */}
                                    {modHandle !== 'GolaProfile' && (
                                      <>
                                        {renderHandle(
                                          mod.x + mod.w / 2 - 12,
                                          modBaseY + 12,
                                          modHandle,
                                          true,
                                          { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: mod.x + 2, maxX: mod.x + mod.w / 2 - 2, leafW: mod.w / 2 },
                                          'base_door'
                                        )}
                                        {renderHandle(
                                          mod.x + mod.w / 2 + 12,
                                          modBaseY + 12,
                                          modHandle,
                                          false,
                                          { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: mod.x + mod.w / 2 + 2, maxX: mod.x + mod.w - 2, leafW: mod.w / 2 },
                                          'base_door'
                                        )}
                                      </>
                                    )}
                                  </>
                                ) : !modDoorsHidden ? (
                                  <>
                                    {modDoorsOpen && (
                                      <polyline
                                        points={`${mod.x},${modBaseY} ${mod.x + mod.w},${modBaseY + modBaseH / 2} ${mod.x},${modBaseY + modBaseH}`}
                                        fill="none"
                                        stroke="#22d3ee"
                                        strokeWidth="1"
                                        strokeDasharray="3 2"
                                      />
                                    )}
                                    {/* Single door handle */}
                                    {modHandle !== 'GolaProfile' &&
                                      renderHandle(
                                        mod.x + mod.w - 12,
                                        modBaseY + 12,
                                        modHandle,
                                        false,
                                        { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: mod.x + 2, maxX: mod.x + mod.w - 2, leafW: mod.w },
                                        'base_door'
                                      )}
                                  </>
                                ) : null}
                              </g>
                            )}

                            {mod.baseType === 'DrawerPack' && (
                              <g>
                                {(() => {
                                  const carcassCm = 82 - plinthHeightCm;
                                  const drawerSplits = getDrawerFrontLayouts(
                                    plinthHeightCm,
                                    carcassCm,
                                    mod.drawerCount ?? 3,
                                    modHandle
                                  );
                                  const baseBottomY = modBaseY + modBaseH;
                                  return drawerSplits.map((split, dIdx) => {
                                    const rowTopY = baseBottomY - (split.topEdgeCm - plinthHeightCm) * scale;
                                    const dhPx = split.panelHeightCm * scale;
                                    const openShiftPx = modDoorsOpen ? Math.max(4, 10 - dIdx * 2) : 0;
                                    return (
                                      <g key={`drw-${mod.id}-${dIdx}`}>
                                        {modDoorsHidden ? (
                                          <rect
                                            x={mod.x + 5}
                                            y={rowTopY + 3}
                                            width={Math.max(8, mod.w - 10)}
                                            height={Math.max(6, dhPx - 6)}
                                            fill="none"
                                            stroke="#64748b"
                                            strokeWidth="1"
                                            strokeDasharray="3 2"
                                          />
                                        ) : (
                                          <>
                                            {modDoorsOpen && (
                                              <rect
                                                x={mod.x + 3}
                                                y={rowTopY + openShiftPx}
                                                width={Math.max(8, mod.w - 6)}
                                                height={dhPx}
                                                fill="#082f49"
                                                fillOpacity="0.28"
                                                stroke="#22d3ee"
                                                strokeWidth="1"
                                              />
                                            )}
                                            {dIdx > 0 && (
                                              <line
                                                x1={mod.x}
                                                y1={rowTopY}
                                                x2={mod.x + mod.w}
                                                y2={rowTopY}
                                                stroke="#475569"
                                                strokeWidth="1"
                                              />
                                            )}
                                            {modHandle !== 'GolaProfile' &&
                                              renderDrawerHandle(
                                                mod.x + mod.w / 2,
                                                rowTopY + dhPx / 2 + openShiftPx,
                                                mod.w,
                                                modHandle,
                                                rowTopY + openShiftPx
                                              )}
                                          </>
                                        )}
                                      </g>
                                    );
                                  });
                                })()}
                              </g>
                            )}

                            {/* Gola horizontal aluminum channel overlay */}
                            {!isFiller && modHandle === 'GolaProfile' && (() => {
                              const gola = mod.golaConfig ?? globalGolaConfig;
                              const isStopInside = gola.runMode === 'stop_inside';
                              const insetPx = isStopInside ? 1.8 * scale : 0;
                              const barX = mod.x + insetPx;
                              const barW = Math.max(8, mod.w - insetPx * 2);
                              const golaColor = GOLA_FINISH_METAS[gola.finish].colorHex;

                              if (mod.baseType === 'CooktopUnit' && modSpec.cooktop?.variant === 'oven_drawer') {
                                const ct = modSpec.cooktop;
                                const uGolaY = floorY - (ct.golaChannelCenterCm ?? ct.ovenNicheBottomCm - 1.0) * scale - 2.5;
                                return (
                                  <g className="gola-channel-overlay">
                                    <rect
                                      x={barX}
                                      y={uGolaY}
                                      width={barW}
                                      height={5}
                                      fill={golaColor}
                                      stroke="#38bdf8"
                                      strokeWidth="0.7"
                                    />
                                    {gola.hasLeftEndCap && (
                                      <rect x={barX} y={uGolaY} width={3} height={5} fill="#e2e8f0" />
                                    )}
                                    {gola.hasRightEndCap && (
                                      <rect x={barX + barW - 3} y={uGolaY} width={3} height={5} fill="#e2e8f0" />
                                    )}
                                  </g>
                                );
                              }

                              const golaDrawerCount =
                                mod.baseType === 'CooktopUnit' ? 2 : (mod.drawerCount ?? 3);
                              const firstDrawerPx =
                                mod.baseType === 'DrawerPack' || mod.baseType === 'CooktopUnit'
                                  ? getDrawerHeightsCm(82 - plinthHeightCm, golaDrawerCount)[0] * scale
                                  : 0;

                              return (
                                <g className="gola-channel-overlay">
                                  {/* Top L-Gola channel */}
                                  <rect
                                    x={barX}
                                    y={modBaseY}
                                    width={barW}
                                    height={5}
                                    fill={golaColor}
                                    stroke="#38bdf8"
                                    strokeWidth="0.7"
                                  />
                                  {/* Intermediate U-Gola channel on DrawerPack & two-drawer CooktopUnit */}
                                  {((mod.baseType === 'DrawerPack' && (mod.drawerCount ?? 3) >= 2) ||
                                    mod.baseType === 'CooktopUnit') && (
                                    <rect
                                      x={barX}
                                      y={modBaseY + firstDrawerPx - 2.5}
                                      width={barW}
                                      height={5}
                                      fill={golaColor}
                                      stroke="#38bdf8"
                                      strokeWidth="0.7"
                                    />
                                  )}
                                  {gola.hasLeftEndCap && (
                                    <rect x={barX} y={modBaseY} width={3} height={5} fill="#e2e8f0" />
                                  )}
                                  {gola.hasRightEndCap && (
                                    <rect x={barX + barW - 3} y={modBaseY} width={3} height={5} fill="#e2e8f0" />
                                  )}
                                </g>
                              );
                            })()}

                            {/* Inner Drawers dashed projection behind door/drawer */}
                            {(mod.innerDrawerCount ?? 0) > 0 &&
                              supportsInnerDrawers(mod.baseType, mod.cornerVariant) && (() => {
                                const count = mod.innerDrawerCount ?? 0;
                                const zoneTop = isTall
                                  ? modBaseY + modBaseH * 0.45
                                  : mod.baseType === 'DrawerPack'
                                    ? modBaseY + 2 * scale
                                    : modBaseY + modBaseH * 0.25;
                                const zoneH = isTall
                                  ? modBaseH * 0.48
                                  : mod.baseType === 'DrawerPack'
                                    ? 11 * scale
                                    : modBaseH * 0.68;
                                const rowH = zoneH / count;
                                const inset = 7;

                                return (
                                  <g className="inner-drawers-overlay">
                                    {Array.from({ length: count }).map((_, iIdx) => {
                                      const ry = zoneTop + iIdx * rowH + 2;
                                      const rh = Math.max(8, rowH - 5);
                                      return (
                                        <g key={`idrw-${mod.id}-${iIdx}`}>
                                          <rect
                                            x={mod.x + inset}
                                            y={ry}
                                            width={Math.max(10, mod.w - inset * 2)}
                                            height={rh}
                                            fill="#06b6d4"
                                            fillOpacity={modDoorsHidden ? '0.2' : '0.08'}
                                            stroke="#22d3ee"
                                            strokeWidth="1"
                                            strokeDasharray={modDoorsHidden ? undefined : '3 2'}
                                            rx="1"
                                          />
                                          <line
                                            x1={mod.x + inset + 2}
                                            y1={ry + 2.5}
                                            x2={mod.x + mod.w - inset - 2}
                                            y2={ry + 2.5}
                                            stroke="#67e8f9"
                                            strokeWidth="1.2"
                                          />
                                        </g>
                                      );
                                    })}
                                    <text
                                      x={mod.x + mod.w / 2}
                                      y={zoneTop + zoneH - 4}
                                      fill="#67e8f9"
                                      fontSize="8"
                                      fontFamily="monospace"
                                      textAnchor="middle"
                                    >
                                      +{count} Sirt. Br.
                                    </text>
                                  </g>
                                );
                              })()}

                            {mod.baseType === 'SinkUnit' && (
                              <g>
                                {/* Double or single door */}
                                {!modDoorsHidden && mod.widthCm >= 80 && (
                                  <line
                                    x1={mod.x + mod.w / 2}
                                    y1={modBaseY}
                                    x2={mod.x + mod.w / 2}
                                    y2={modBaseY + modBaseH}
                                    stroke="#475569"
                                    strokeWidth="1"
                                  />
                                )}
                                {!modDoorsHidden && modDoorsOpen && (
                                  mod.widthCm >= 80 ? (
                                    <g stroke="#22d3ee" strokeWidth="1" strokeDasharray="3 2" fill="none">
                                      <polyline points={`${mod.x},${modBaseY} ${mod.x + mod.w / 2},${modBaseY + modBaseH / 2} ${mod.x},${modBaseY + modBaseH}`} />
                                      <polyline points={`${mod.x + mod.w},${modBaseY} ${mod.x + mod.w / 2},${modBaseY + modBaseH / 2} ${mod.x + mod.w},${modBaseY + modBaseH}`} />
                                    </g>
                                  ) : (
                                    <polyline
                                      points={`${mod.x},${modBaseY} ${mod.x + mod.w},${modBaseY + modBaseH / 2} ${mod.x},${modBaseY + modBaseH}`}
                                      fill="none"
                                      stroke="#22d3ee"
                                      strokeWidth="1"
                                      strokeDasharray="3 2"
                                    />
                                  )
                                )}
                                {/* Sink top traversa rails, aluminum bottom liner & 20cm plumbing back (when hidden or open) */}
                                {(modDoorsHidden || modDoorsOpen) && (
                                  <g>
                                    <rect
                                      x={mod.x + 2}
                                      y={modBaseY + 1}
                                      width={Math.max(6, mod.w - 4)}
                                      height={2.5}
                                      fill="#94a3b8"
                                      fillOpacity="0.6"
                                    />
                                    <rect
                                      x={mod.x + 2}
                                      y={modBaseY + modBaseH - 20 * scale}
                                      width={Math.max(6, mod.w - 4)}
                                      height={20 * scale}
                                      fill="#1e293b"
                                      fillOpacity="0.35"
                                      stroke="#64748b"
                                      strokeDasharray="3 2"
                                      strokeWidth="0.8"
                                    />
                                    <rect
                                      x={mod.x + 2}
                                      y={modBaseY + modBaseH - 4}
                                      width={Math.max(6, mod.w - 4)}
                                      height={3}
                                      fill="#cbd5e1"
                                      stroke="#94a3b8"
                                      strokeWidth="0.6"
                                    />
                                  </g>
                                )}
                                {/* Water / Plumbing Blueprint Icon inside */}
                                <rect
                                  x={mod.x + 8}
                                  y={modBaseY + 10}
                                  width={mod.w - 16}
                                  height={26 * scale}
                                  rx="3"
                                  fill="#0369a1"
                                  fillOpacity="0.15"
                                  stroke="#0284c7"
                                  strokeWidth="1"
                                  strokeDasharray="2 2"
                                />
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={modBaseY + 16 * scale}
                                  fill="#38bdf8"
                                  fontSize="10"
                                  fontFamily="sans-serif"
                                  textAnchor="middle"
                                >
                                  LAVAMAN ({mod.widthCm}cm)
                                </text>
                                {!modDoorsHidden && modHandle !== 'GolaProfile' &&
                                  (mod.widthCm >= 80 ? (
                                    <>
                                      {renderHandle(
                                        mod.x + mod.w / 2 - 10,
                                        modBaseY + 12,
                                        modHandle,
                                        true,
                                        { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: mod.x + 2, maxX: mod.x + mod.w / 2 - 2, leafW: mod.w / 2 },
                                        'base_door'
                                      )}
                                      {renderHandle(
                                        mod.x + mod.w / 2 + 10,
                                        modBaseY + 12,
                                        modHandle,
                                        false,
                                        { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: mod.x + mod.w / 2 + 2, maxX: mod.x + mod.w - 2, leafW: mod.w / 2 },
                                        'base_door'
                                      )}
                                    </>
                                  ) : (
                                    renderHandle(
                                      mod.x + mod.w - 12,
                                      modBaseY + 12,
                                      modHandle,
                                      false,
                                      { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: mod.x + 2, maxX: mod.x + mod.w - 2, leafW: mod.w },
                                      'base_door'
                                    )
                                  ))}
                              </g>
                            )}

                            {mod.baseType === 'CooktopUnit' && (
                              modSpec.cooktop?.variant === 'oven_drawer' ? (
                                (() => {
                                  const ct = modSpec.cooktop;
                                  const ovenTopY = floorY - (ct.ovenNicheBottomCm + ct.ovenNicheHeightCm) * scale;
                                  const ovenH = ct.ovenNicheHeightCm * scale;
                                  const shelfBottomY = floorY - ct.ovenShelfBottomCm * scale;
                                  const drawerTopY = floorY - (ct.drawerFrontBottomCm + ct.drawerFrontHeightCm) * scale;
                                  const drawerH = ct.drawerFrontHeightCm * scale;
                                  const openShiftPx = modDoorsOpen ? 8 : 0;
                                  const controlH = Math.min(20, Math.max(12, 10 * scale));
                                  const ovenInnerX = mod.x + 3;
                                  const ovenInnerW = Math.max(12, mod.w - 6);
                                  const glassTopY = ovenTopY + controlH + 3;
                                  const glassH = Math.max(20, ovenH - controlH - 6);

                                  return (
                                    <g>
                                      {/* Built-in oven outer stainless bezel (true 59.5 cm scale) */}
                                      <rect
                                        x={ovenInnerX}
                                        y={ovenTopY + 1}
                                        width={ovenInnerW}
                                        height={Math.max(24, ovenH - 2)}
                                        fill="#1e293b"
                                        stroke="#94a3b8"
                                        strokeWidth="1.2"
                                        rx="2"
                                      />
                                      {/* Upper control panel + 2 knobs + display */}
                                      <rect
                                        x={ovenInnerX + 2}
                                        y={ovenTopY + 2.5}
                                        width={Math.max(8, ovenInnerW - 4)}
                                        height={controlH - 2}
                                        fill="#334155"
                                        rx="1"
                                      />
                                      <rect
                                        x={mod.x + mod.w / 2 - Math.min(18, mod.w * 0.16)}
                                        y={ovenTopY + 5}
                                        width={Math.min(36, mod.w * 0.32)}
                                        height={Math.max(5, controlH - 7)}
                                        fill="#020617"
                                        stroke="#38bdf8"
                                        strokeWidth="0.6"
                                        rx="1"
                                      />
                                      <circle cx={mod.x + mod.w * 0.22} cy={ovenTopY + 1.5 + controlH / 2} r="3" fill="#cbd5e1" />
                                      <circle cx={mod.x + mod.w * 0.78} cy={ovenTopY + 1.5 + controlH / 2} r="3" fill="#cbd5e1" />

                                      {/* Black tempered glass oven door */}
                                      <rect
                                        x={ovenInnerX + 3}
                                        y={glassTopY}
                                        width={Math.max(8, ovenInnerW - 6)}
                                        height={glassH}
                                        fill="#090d16"
                                        data-print-fill="#cbd5e1"
                                        stroke="#f59e0b"
                                        strokeWidth="0.9"
                                        rx="1.5"
                                      />
                                      {/* Horizontal oven bar handle */}
                                      <line
                                        x1={ovenInnerX + 7}
                                        y1={glassTopY + 5}
                                        x2={ovenInnerX + ovenInnerW - 7}
                                        y2={glassTopY + 5}
                                        stroke="#e2e8f0"
                                        strokeWidth="2.4"
                                        strokeLinecap="round"
                                      />
                                      <text
                                        x={mod.x + mod.w / 2}
                                        y={glassTopY + glassH / 2 + 4}
                                        fill="#fbbf24"
                                        fontSize="9"
                                        fontFamily="monospace"
                                        textAnchor="middle"
                                      >
                                        FURRË {ct.ovenNicheHeightCm} cm
                                      </text>

                                      {/* Oven support shelf line */}
                                      <line
                                        x1={mod.x + 2}
                                        y1={shelfBottomY}
                                        x2={mod.x + mod.w - 2}
                                        y2={shelfBottomY}
                                        stroke="#64748b"
                                        strokeWidth="1.4"
                                      />

                                      {/* Single shallow lower drawer */}
                                      <g key={`cooktop-ovendrw-${mod.id}`}>
                                        {modDoorsHidden ? (
                                          <>
                                            <rect
                                              x={mod.x + 5}
                                              y={drawerTopY + 2}
                                              width={Math.max(8, mod.w - 10)}
                                              height={Math.max(6, drawerH - 4)}
                                              fill="none"
                                              stroke="#f97316"
                                              strokeWidth="1"
                                              strokeDasharray="3 2"
                                            />
                                            <text
                                              x={mod.x + mod.w / 2}
                                              y={drawerTopY + drawerH / 2 + 3}
                                              fill="#fdba74"
                                              fontSize="7"
                                              fontFamily="monospace"
                                              textAnchor="middle"
                                            >
                                              SIRTAR ({ct.drawerFrontHeightCm} cm)
                                            </text>
                                          </>
                                        ) : (
                                          <>
                                            {modDoorsOpen && (
                                              <rect
                                                x={mod.x + 3}
                                                y={drawerTopY + openShiftPx}
                                                width={Math.max(8, mod.w - 6)}
                                                height={drawerH}
                                                fill="#082f49"
                                                fillOpacity="0.28"
                                                stroke="#22d3ee"
                                                strokeWidth="1"
                                              />
                                            )}
                                            <line
                                              x1={mod.x}
                                              y1={drawerTopY}
                                              x2={mod.x + mod.w}
                                              y2={drawerTopY}
                                              stroke="#475569"
                                              strokeWidth="1"
                                            />
                                            {modHandle !== 'GolaProfile' ? (
                                              renderDrawerHandle(
                                                mod.x + mod.w / 2,
                                                drawerTopY + drawerH / 2 + openShiftPx,
                                                mod.w,
                                                modHandle,
                                                drawerTopY + openShiftPx
                                              )
                                            ) : (
                                              <text
                                                x={mod.x + mod.w / 2}
                                                y={drawerTopY + drawerH / 2 + openShiftPx + 3}
                                                fill="#fdba74"
                                                fontSize="7"
                                                fontFamily="monospace"
                                                textAnchor="middle"
                                              >
                                                SIRTAR
                                              </text>
                                            )}
                                          </>
                                        )}
                                      </g>
                                    </g>
                                  );
                                })()
                              ) : (
                                <g>
                                  {(() => {
                                    const carcassCm = 82 - plinthHeightCm;
                                    const drawerSplits = getDrawerFrontLayouts(
                                      plinthHeightCm,
                                      carcassCm,
                                      2,
                                      modHandle
                                    );
                                    const baseBottomY = modBaseY + modBaseH;
                                    return drawerSplits.map((split, dIdx) => {
                                      const rowTopY = baseBottomY - (split.topEdgeCm - plinthHeightCm) * scale;
                                      const dhPx = split.panelHeightCm * scale;
                                      const openShiftPx = modDoorsOpen ? Math.max(4, 10 - dIdx * 2) : 0;
                                      return (
                                        <g key={`cooktop-drw-${mod.id}-${dIdx}`}>
                                          {modDoorsHidden ? (
                                            <rect
                                              x={mod.x + 5}
                                              y={rowTopY + 3}
                                              width={Math.max(8, mod.w - 10)}
                                              height={Math.max(6, dhPx - 6)}
                                              fill="none"
                                              stroke="#f97316"
                                              strokeWidth="1"
                                              strokeDasharray="3 2"
                                            />
                                          ) : (
                                            <>
                                              {modDoorsOpen && (
                                                <rect
                                                  x={mod.x + 3}
                                                  y={rowTopY + openShiftPx}
                                                  width={Math.max(8, mod.w - 6)}
                                                  height={dhPx}
                                                  fill="#082f49"
                                                  fillOpacity="0.28"
                                                  stroke="#22d3ee"
                                                  strokeWidth="1"
                                                />
                                              )}
                                              {dIdx > 0 && (
                                                <line
                                                  x1={mod.x}
                                                  y1={rowTopY}
                                                  x2={mod.x + mod.w}
                                                  y2={rowTopY}
                                                  stroke="#475569"
                                                  strokeWidth="1"
                                                />
                                              )}
                                              {modHandle !== 'GolaProfile' &&
                                                renderDrawerHandle(
                                                  mod.x + mod.w / 2,
                                                  rowTopY + dhPx / 2 + openShiftPx,
                                                  mod.w,
                                                  modHandle,
                                                  rowTopY + openShiftPx
                                                )}
                                            </>
                                          )}
                                        </g>
                                      );
                                    });
                                  })()}
                                  <text
                                    x={mod.x + mod.w / 2}
                                    y={modBaseY + 13}
                                    fill="#fdba74"
                                    fontSize="8"
                                    fontFamily="monospace"
                                    textAnchor="middle"
                                  >
                                    VATËR (2 SIRTARË)
                                  </text>
                                </g>
                              )
                            )}

                            {mod.baseType === 'DishwasherPanel' && (
                              <g>
                                <rect
                                  x={mod.x + 6}
                                  y={modBaseY + 6}
                                  width={mod.w - 12}
                                  height={modBaseH - 12}
                                  fill="#1e293b"
                                  data-print-fill={!modDoorsHidden ? doorPrintTint : undefined}
                                  fillOpacity={modDoorsHidden ? 0.25 : 1}
                                  stroke="#64748b"
                                  strokeWidth="1"
                                  strokeDasharray="4 2"
                                />
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={modBaseY + modBaseH / 2}
                                  fill="#94a3b8"
                                  fontSize="10"
                                  textAnchor="middle"
                                  fontFamily="monospace"
                                >
                                  LAVASTOVILJE
                                </text>
                                {!modDoorsHidden && modHandle !== 'GolaProfile' &&
                                  renderDrawerHandle(mod.x + mod.w / 2, modBaseY + 14, mod.w, modHandle, modBaseY + 3)}
                              </g>
                            )}

                            {mod.baseType === 'TallOvenTower' && (
                              <g>
                                {/* Lower storage: +10 to +82 cm */}
                                <line
                                  x1={mod.x}
                                  y1={floorY - ovenBaseTopCm * scale}
                                  x2={mod.x + mod.w}
                                  y2={floorY - ovenBaseTopCm * scale}
                                  stroke="#475569"
                                  strokeWidth="1"
                                />
                                {/* 59.5 cm oven opening: +82 to +141.5 cm */}
                                <rect
                                  x={mod.x + 8}
                                  y={floorY - ovenTopCm * scale}
                                  width={mod.w - 16}
                                  height={KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm * scale}
                                  fill="#18181b"
                                  stroke="#f59e0b"
                                  strokeWidth="1"
                                  rx="2"
                                />
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={floorY - (ovenBaseTopCm + KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm / 2) * scale}
                                  fill="#fbbf24"
                                  fontSize="10"
                                  textAnchor="middle"
                                  fontFamily="monospace"
                                >
                                  FURRË {KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm} cm
                                </text>
                                {/* 39 cm microwave opening: +141.5 to +180.5 cm */}
                                <rect
                                  x={mod.x + 8}
                                  y={floorY - microwaveTopCm * scale}
                                  width={mod.w - 16}
                                  height={KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm * scale}
                                  fill="#18181b"
                                  stroke="#71717a"
                                  strokeWidth="1"
                                  rx="2"
                                />
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={floorY - (ovenTopCm + KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm / 2) * scale}
                                  fill="#a1a1aa"
                                  fontSize="9"
                                  textAnchor="middle"
                                  fontFamily="monospace"
                                >
                                  MIKROVALË {KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm} cm
                                </text>
                                {/* Upper cabinet is 37.3 cm, ending at the shared top datum */}
                                <line
                                  x1={mod.x}
                                  y1={floorY - microwaveTopCm * scale}
                                  x2={mod.x + mod.w}
                                  y2={floorY - microwaveTopCm * scale}
                                  stroke="#475569"
                                  strokeWidth="1"
                                />
                              </g>
                            )}

                            {mod.baseType === 'TallFridge' && (() => {
                              const modNicheCm = mod.fridgeNicheCm ?? KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
                              const modFridgeTopCm = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm + modNicheCm;
                              const modFridgeBodyH = Math.max(20, modNicheCm - KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm);
                              return (
                                <g>
                                  {mod.isFreestandingFridge && (
                                    <rect
                                      x={mod.x + 2}
                                      y={floorY - modFridgeTopCm * scale}
                                      width={mod.w - 4}
                                      height={modNicheCm * scale}
                                      fill="#09090b"
                                      stroke="#38bdf8"
                                      strokeDasharray="4 2"
                                      strokeWidth="1"
                                    />
                                  )}
                                  <rect
                                    x={mod.x + 8}
                                    y={floorY - modFridgeTopCm * scale}
                                    width={mod.w - 16}
                                    height={modNicheCm * scale}
                                    fill={mod.isFreestandingFridge ? '#334155' : '#111827'}
                                    stroke="#60a5fa"
                                    strokeWidth="1"
                                    rx="2"
                                  />
                                  {/* Appliance door-split line inside unit (not a carcass shelf) */}
                                  <line
                                    x1={mod.x + 10}
                                    y1={floorY - freezerTopCm * scale}
                                    x2={mod.x + mod.w - 10}
                                    y2={floorY - freezerTopCm * scale}
                                    stroke="#60a5fa"
                                    strokeDasharray="3 3"
                                    strokeWidth="1"
                                    opacity="0.5"
                                  />
                                  <text
                                    x={mod.x + mod.w / 2}
                                    y={floorY - (freezerTopCm + modFridgeBodyH / 2) * scale}
                                    fill="#93c5fd"
                                    fontSize="9"
                                    textAnchor="middle"
                                    fontFamily="monospace"
                                  >
                                    {mod.isFreestandingFridge ? 'NIKË FRIG. LIRË' : `FRIGORIFER ${modFridgeBodyH} cm`}
                                  </text>
                                  <text
                                    x={mod.x + mod.w / 2}
                                    y={floorY - (KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm + KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm / 2) * scale}
                                    fill="#93c5fd"
                                    fontSize="9"
                                    textAnchor="middle"
                                    fontFamily="monospace"
                                  >
                                    NGRIRES (FREEZER)
                                  </text>
                                  {/* Structural shelf separating fridge niche from upper cabinet */}
                                  <line
                                    x1={mod.x}
                                    y1={floorY - modFridgeTopCm * scale}
                                    x2={mod.x + mod.w}
                                    y2={floorY - modFridgeTopCm * scale}
                                    stroke="#64748b"
                                    strokeWidth="1.4"
                                  />
                                </g>
                              );
                            })()}

                            {mod.baseType === 'TallPantry' && (
                              <g>
                                {!modDoorsHidden && (
                                  <line
                                    x1={mod.x}
                                    y1={modBaseY + modBaseH / 2}
                                    x2={mod.x + mod.w}
                                    y2={modBaseY + modBaseH / 2}
                                    stroke="#475569"
                                    strokeWidth="1"
                                  />
                                )}
                                {[1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6].map((fraction) => (
                                  <line
                                    key={`pantry-shelf-${fraction}`}
                                    x1={mod.x + 5}
                                    y1={modBaseY + modBaseH * fraction}
                                    x2={mod.x + mod.w - 5}
                                    y2={modBaseY + modBaseH * fraction}
                                    stroke="#64748b"
                                    strokeDasharray="3 2"
                                  />
                                ))}
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={modBaseY + modBaseH / 2 - 4}
                                  fill="#a7f3d0"
                                  fontSize="9"
                                  textAnchor="middle"
                                >
                                  DISPENSE
                                </text>
                              </g>
                            )}

                            {mod.baseType === 'TallDisplay' && (
                              <g>
                                <rect
                                  x={mod.x + 6}
                                  y={modBaseY + 6}
                                  width={mod.w - 12}
                                  height={modBaseH - 12}
                                  fill="#0284c7"
                                  fillOpacity="0.12"
                                  stroke={mod.glassFrame === 'alu_bronze' ? '#b45309' : '#38bdf8'}
                                  strokeWidth="1.5"
                                />
                                <rect
                                  x={mod.x + 6}
                                  y={modBaseY + 6}
                                  width={mod.w - 12}
                                  height={modBaseH - 12}
                                  fill="url(#glassHatch)"
                                />
                                {[0.25, 0.5, 0.75].map((f) => (
                                  <line
                                    key={`disp-shelf-${f}`}
                                    x1={mod.x + 8}
                                    y1={modBaseY + modBaseH * f}
                                    x2={mod.x + mod.w - 8}
                                    y2={modBaseY + modBaseH * f}
                                    stroke="#38bdf8"
                                    strokeWidth="1"
                                  />
                                ))}
                                <text x={mod.x + mod.w / 2} y={modBaseY + 24} fill="#7dd3fc" fontSize="8" textAnchor="middle">
                                  VITRINË
                                </text>
                              </g>
                            )}

                            {mod.baseType === 'OpenShelfBase' && (
                              <g>
                                {/* 2 Shelves */}
                                <line
                                  x1={mod.x + 4}
                                  y1={modBaseY + modBaseH * 0.33}
                                  x2={mod.x + mod.w - 4}
                                  y2={modBaseY + modBaseH * 0.33}
                                  stroke="#a1a1aa"
                                  strokeWidth="2"
                                />
                                <line
                                  x1={mod.x + 4}
                                  y1={modBaseY + modBaseH * 0.66}
                                  x2={mod.x + mod.w - 4}
                                  y2={modBaseY + modBaseH * 0.66}
                                  stroke="#a1a1aa"
                                  strokeWidth="2"
                                />
                                <rect
                                  x={mod.x + 2}
                                  y={modBaseY + 2}
                                  width={mod.w - 4}
                                  height={modBaseH - 4}
                                  fill="url(#cadHatch)"
                                />
                              </g>
                            )}

                            {(mod.baseType === 'WallFiller' || mod.baseType === 'EndPanel') && (
                              <g>
                                <rect
                                  x={mod.x}
                                  y={modBaseY}
                                  width={mod.w}
                                  height={modBaseH}
                                  fill="url(#cadHatch)"
                                  stroke={mod.baseType === 'EndPanel' ? '#f59e0b' : '#71717a'}
                                  strokeWidth="1"
                                />
                              </g>
                            )}

                            {mod.baseType === 'CornerBase' && (
                              <g>
                                <rect
                                  x={mod.x + 4}
                                  y={modBaseY + 4}
                                  width={mod.w - 8}
                                  height={modBaseH - 8}
                                  fill="#0f172a"
                                  data-print-fill={!modDoorsHidden ? doorPrintTint : undefined}
                                  stroke="#a855f7"
                                  strokeDasharray="3 2"
                                  strokeWidth="1"
                                />
                                <line
                                  x1={mod.x + mod.w * 0.45}
                                  y1={modBaseY}
                                  x2={mod.x + mod.w * 0.45}
                                  y2={modBaseY + modBaseH}
                                  stroke="#475569"
                                  strokeWidth="1"
                                />
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={modBaseY + modBaseH / 2 + 3}
                                  fill="#d8b4fe"
                                  fontSize="9"
                                  fontFamily="monospace"
                                  textAnchor="middle"
                                >
                                  QOSHE ({mod.cornerVariant || 'corner'})
                                </text>
                              </g>
                            )}

                            {mod.baseType === 'BaseBlindCorner' && (() => {
                              const blindSide = mod.blindSide ?? 'left';
                              const blindFrac = Math.min(0.75, Math.max(0.45, (mod.blindWidthCm ?? 60) / mod.widthCm));
                              const fillerFrac = Math.min(0.12, Math.max(0.02, (mod.fillerWidthCm ?? 4) / mod.widthCm));
                              const blindW = mod.w * blindFrac;
                              const fillerW = mod.w * fillerFrac;
                              const doorW = Math.max(8, mod.w - blindW - fillerW);
                              const blindX = blindSide === 'left' ? mod.x : mod.x + doorW + fillerW;
                              const fillerX = blindSide === 'left' ? mod.x + blindW : mod.x + doorW;
                              const doorX = blindSide === 'left' ? mod.x + blindW + fillerW : mod.x;
                              return (
                                <g>
                                  {(modDoorsHidden || modDoorsOpen) && (
                                    <line
                                      x1={mod.x + 3}
                                      y1={modBaseY + modBaseH * 0.52}
                                      x2={mod.x + mod.w - 3}
                                      y2={modBaseY + modBaseH * 0.52}
                                      stroke="#94a3b8"
                                      strokeWidth="1.5"
                                      strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                    />
                                  )}
                                  <rect
                                    x={blindX + 1}
                                    y={modBaseY + 2}
                                    width={Math.max(4, blindW - 2)}
                                    height={modBaseH - 4}
                                    fill="url(#cadHatch)"
                                    stroke="#8b5cf6"
                                    strokeWidth="1"
                                    strokeDasharray="3 2"
                                  />
                                  <rect
                                    x={fillerX}
                                    y={modBaseY + 1}
                                    width={Math.max(2, fillerW)}
                                    height={modBaseH - 2}
                                    fill="#334155"
                                    stroke="#64748b"
                                    strokeWidth="0.8"
                                  />
                                  {!modDoorsHidden && (
                                    <>
                                      <rect
                                        x={doorX + 1}
                                        y={modBaseY + 1}
                                        width={Math.max(6, doorW - 2)}
                                        height={modBaseH - 2}
                                        fill="none"
                                        stroke="#a78bfa"
                                        strokeWidth="1"
                                      />
                                      {modDoorsOpen && (
                                        <polyline
                                          points={
                                            blindSide === 'left'
                                              ? `${doorX},${modBaseY} ${doorX + doorW},${modBaseY + modBaseH / 2} ${doorX},${modBaseY + modBaseH}`
                                              : `${doorX + doorW},${modBaseY} ${doorX},${modBaseY + modBaseH / 2} ${doorX + doorW},${modBaseY + modBaseH}`
                                          }
                                          fill="none"
                                          stroke="#22d3ee"
                                          strokeWidth="1"
                                          strokeDasharray="3 2"
                                        />
                                      )}
                                      {modHandle !== 'GolaProfile' &&
                                        renderHandle(
                                          blindSide === 'left' ? doorX + doorW - 8 : doorX + 8,
                                          modBaseY + 12,
                                          modHandle,
                                          blindSide !== 'left',
                                          { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: doorX + 2, maxX: doorX + doorW - 2, leafW: doorW },
                                          'base_door'
                                        )}
                                    </>
                                  )}
                                  <text
                                    x={blindX + blindW / 2}
                                    y={modBaseY + modBaseH / 2 + 3}
                                    fill="#c4b5fd"
                                    fontSize="8"
                                    fontFamily="monospace"
                                    textAnchor="middle"
                                  >
                                    BLIND {mod.blindWidthCm ?? 60}cm
                                  </text>
                                </g>
                              );
                            })()}

                            {mod.baseType === 'BaseDiagonalCorner' && (() => {
                              const cheekW = Math.max(8, mod.w * 0.16);
                              const doorX = mod.x + cheekW;
                              const doorW = Math.max(12, mod.w - cheekW * 2);
                              return (
                                <g>
                                  {(modDoorsHidden || modDoorsOpen) && (
                                    <line
                                      x1={mod.x + 4}
                                      y1={modBaseY + modBaseH * 0.52}
                                      x2={mod.x + mod.w - 4}
                                      y2={modBaseY + modBaseH * 0.52}
                                      stroke="#94a3b8"
                                      strokeWidth="1.5"
                                      strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                    />
                                  )}
                                  <rect x={mod.x + 1} y={modBaseY + 1} width={cheekW - 2} height={modBaseH - 2} fill="url(#cadHatch)" stroke="#64748b" strokeWidth="0.8" />
                                  <rect x={mod.x + mod.w - cheekW + 1} y={modBaseY + 1} width={cheekW - 2} height={modBaseH - 2} fill="url(#cadHatch)" stroke="#64748b" strokeWidth="0.8" />
                                  {!modDoorsHidden && (
                                    <>
                                      <rect
                                        x={doorX}
                                        y={modBaseY + 2}
                                        width={doorW}
                                        height={modBaseH - 4}
                                        fill="none"
                                        stroke="#e879f9"
                                        strokeWidth="1.2"
                                      />
                                      {modDoorsOpen && (
                                        <polyline
                                          points={`${doorX},${modBaseY + 2} ${doorX + doorW},${modBaseY + modBaseH / 2} ${doorX},${modBaseY + modBaseH - 2}`}
                                          fill="none"
                                          stroke="#22d3ee"
                                          strokeWidth="1"
                                          strokeDasharray="3 2"
                                        />
                                      )}
                                      {modHandle !== 'GolaProfile' &&
                                        renderHandle(
                                          doorX + doorW - 10,
                                          modBaseY + 12,
                                          modHandle,
                                          false,
                                          { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: doorX + 2, maxX: doorX + doorW - 2, leafW: doorW },
                                          'base_door'
                                        )}
                                    </>
                                  )}
                                  <text x={mod.x + mod.w / 2} y={modBaseY + modBaseH / 2 + 3} fill="#f0abfc" fontSize="8" fontFamily="monospace" textAnchor="middle">
                                    45° DIAG
                                  </text>
                                </g>
                              );
                            })()}

                            {mod.baseType === 'BaseCornerBiFold' && (
                              <g>
                                {(modDoorsHidden || modDoorsOpen) && (
                                  <line
                                    x1={mod.x + 4}
                                    y1={modBaseY + modBaseH * 0.52}
                                    x2={mod.x + mod.w - 4}
                                    y2={modBaseY + modBaseH * 0.52}
                                    stroke="#94a3b8"
                                    strokeWidth="1.5"
                                    strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                  />
                                )}
                                {!modDoorsHidden && (
                                  <>
                                    <line
                                      x1={mod.x + mod.w / 2}
                                      y1={modBaseY}
                                      x2={mod.x + mod.w / 2}
                                      y2={modBaseY + modBaseH}
                                      stroke="#f472b6"
                                      strokeWidth="1.2"
                                      strokeDasharray="3 2"
                                    />
                                    {modDoorsOpen && (
                                      <polyline
                                        points={`${mod.x + 2},${modBaseY + 2} ${mod.x + mod.w * 0.25},${modBaseY + modBaseH / 2} ${mod.x + 2},${modBaseY + modBaseH - 2}`}
                                        fill="none"
                                        stroke="#22d3ee"
                                        strokeWidth="1"
                                        strokeDasharray="3 2"
                                      />
                                    )}
                                    {modHandle !== 'GolaProfile' &&
                                      renderHandle(
                                        mod.x + mod.w / 2 + 10,
                                        modBaseY + 12,
                                        modHandle,
                                        false,
                                        { minY: modBaseY + 4, maxY: modBaseY + modBaseH - 4, minX: mod.x + mod.w / 2 + 2, maxX: mod.x + mod.w - 2, leafW: mod.w / 2 },
                                        'base_door'
                                      )}
                                  </>
                                )}
                                <text x={mod.x + mod.w / 2} y={modBaseY + modBaseH / 2 + 3} fill="#f9a8d4" fontSize="8" fontFamily="monospace" textAnchor="middle">
                                  BI-FOLD L
                                </text>
                              </g>
                            )}

                            {mod.baseType === 'BaseSpiceCabinet' && (
                              <g>
                                {(modDoorsHidden || modDoorsOpen) ? (
                                  <g>
                                    {[0.24, 0.52, 0.8].map((f, bIdx) => {
                                      const barY = modBaseY + modBaseH * f;
                                      return (
                                        <g key={`sp-tier-${bIdx}`}>
                                          <line x1={mod.x + 3} y1={barY} x2={mod.x + mod.w - 3} y2={barY} stroke="#cbd5e1" strokeWidth="1.5" />
                                          <rect x={mod.x + mod.w * 0.22} y={barY - 8} width={Math.max(3, mod.w * 0.22)} height={7} fill="#84cc16" fillOpacity="0.6" rx="1" />
                                          <rect x={mod.x + mod.w * 0.56} y={barY - 9} width={Math.max(3, mod.w * 0.22)} height={8} fill="#a3e635" fillOpacity="0.55" rx="1" />
                                        </g>
                                      );
                                    })}
                                  </g>
                                ) : (
                                  <>
                                    {modHandle !== 'GolaProfile' &&
                                      renderDrawerHandle(mod.x + mod.w / 2, modBaseY + 12, mod.w, modHandle, modBaseY + 3)}
                                  </>
                                )}
                                <text x={mod.x + mod.w / 2} y={modBaseY + modBaseH - 8} fill="#bef264" fontSize="7" fontFamily="monospace" textAnchor="middle">
                                  ERËZ
                                </text>
                              </g>
                            )}

                            {mod.baseType === 'DustbinCabinet' && (
                              <g>
                                {(modDoorsHidden || modDoorsOpen) ? (
                                  <g>
                                    <rect
                                      x={mod.x + 4}
                                      y={modBaseY + modBaseH * 0.34}
                                      width={Math.max(6, (mod.w - 12) / 2)}
                                      height={modBaseH * 0.56}
                                      fill="#475569"
                                      fillOpacity="0.55"
                                      stroke="#94a3b8"
                                      strokeWidth="1"
                                      rx="1.5"
                                    />
                                    <rect
                                      x={mod.x + mod.w / 2 + 2}
                                      y={modBaseY + modBaseH * 0.34}
                                      width={Math.max(6, (mod.w - 12) / 2)}
                                      height={modBaseH * 0.56}
                                      fill="#0369a1"
                                      fillOpacity="0.55"
                                      stroke="#38bdf8"
                                      strokeWidth="1"
                                      rx="1.5"
                                    />
                                  </g>
                                ) : (
                                  modHandle !== 'GolaProfile' &&
                                  renderDrawerHandle(mod.x + mod.w / 2, modBaseY + 12, mod.w, modHandle, modBaseY + 3)
                                )}
                                <text x={mod.x + mod.w / 2} y={modBaseY + 18} fill="#6ee7b7" fontSize="8" fontFamily="monospace" textAnchor="middle">
                                  KOSHA ({mod.widthCm >= 50 ? '20L' : '16L'})
                                </text>
                              </g>
                            )}

                            {/* TOPBOX W5 above tall units if enabled */}
                            {isTall && hasTopBox && modBaseY > ceilingY + topBoxGapPx + 4 && (
                              <g>
                                <rect
                                  x={mod.x}
                                  y={ceilingY + topBoxGapPx}
                                  width={mod.w}
                                  height={Math.max(4, modBaseY - (ceilingY + topBoxGapPx))}
                                  fill="#0f172a"
                                  data-print-fill={!modDoorsHidden ? doorPrintTint : undefined}
                                  stroke="#10b981"
                                  strokeWidth="1.2"
                                />
                                {(modDoorsHidden || modDoorsOpen) && (
                                  <>
                                    {mod.widthCm >= 80 && (
                                      <line
                                        x1={mod.x + mod.w / 2}
                                        y1={ceilingY + topBoxGapPx}
                                        x2={mod.x + mod.w / 2}
                                        y2={modBaseY}
                                        stroke="#10b981"
                                        strokeWidth="1"
                                        strokeDasharray="2 2"
                                      />
                                    )}
                                    {(modBaseY - (ceilingY + topBoxGapPx)) >= 45 * scale && (
                                      <line
                                        x1={mod.x + 3}
                                        y1={(ceilingY + topBoxGapPx + modBaseY) / 2}
                                        x2={mod.x + mod.w - 3}
                                        y2={(ceilingY + topBoxGapPx + modBaseY) / 2}
                                        stroke="#10b981"
                                        strokeWidth="1"
                                        strokeDasharray="3 2"
                                      />
                                    )}
                                  </>
                                )}
                                <text x={mod.x + mod.w / 2} y={(ceilingY + modBaseY) / 2 + 3} fill="#34d399" fontSize="8" fontFamily="monospace" textAnchor="middle">
                                  TOPBOX
                                </text>
                              </g>
                            )}

                            {/* CORNICE F3 above tall units */}
                            {isTall && corniceEnabled && (
                              <rect
                                x={mod.x - 1}
                                y={(hasTopBox && modBaseY > ceilingY + topBoxGapPx + 4 ? ceilingY + topBoxGapPx : modBaseY) - 8 * scale}
                                width={mod.w + 2}
                                height={8 * scale}
                                fill="#334155"
                                data-print-fill={doorPrintTint}
                                stroke="#f59e0b"
                                strokeWidth="1"
                              />
                            )}

                            {/* PAIRED WALL CABINET ABOVE (if not tall and has wall module) */}
                            {!isTall && !isFiller && mod.wallType !== 'None' && (
                              <g>
                                {(() => {
                                  const wallH = (mod.wallHeightCm || 72) * scale;
                                  const wallTopY = wallBotY - wallH; // Kuota +217.8 cm për tavanin, +145.8 cm për bazën

                                  return (
                                    <>
                                      {/* LED Glow under cabinet */}
                                      {mod.hasLedStrip && (
                                        <g data-testid={`led-strip-front-${mod.id}`}>
                                          {/* Trapezoid light spread downwards through the 60cm clearance */}
                                          <polygon
                                            points={`
                                              ${mod.x},${wallBotY} 
                                              ${mod.x + mod.w},${wallBotY} 
                                              ${mod.x + mod.w + 14},${worktopTopY} 
                                              ${mod.x - 14},${worktopTopY}
                                            `}
                                            fill="url(#ledGradient)"
                                            opacity="0.65"
                                            filter="url(#ledGlow)"
                                          />
                                          {/* LED Profile bar mounted underneath the wall cabinet */}
                                          <rect
                                            x={mod.x + 2}
                                            y={wallBotY - 2}
                                            width={mod.w - 4}
                                            height={3}
                                            fill="#713f12"
                                            stroke="#fef08a"
                                            strokeWidth={1}
                                          />
                                          {/* Vija kryesore me ngjyrë të verdhë të zbehtë për pozicionin e shiritit LED */}
                                          <line
                                            x1={mod.x + 2}
                                            y1={wallBotY}
                                            x2={mod.x + mod.w - 2}
                                            y2={wallBotY}
                                            stroke="#fef08a"
                                            strokeWidth={3}
                                            strokeLinecap="round"
                                            filter="url(#ledGlow)"
                                          />
                                          {/* Vijë e brendshme e hollë e verdhë e zbehtë (pale yellow centerline) */}
                                          <line
                                            x1={mod.x + 4}
                                            y1={wallBotY}
                                            x2={mod.x + mod.w - 4}
                                            y2={wallBotY}
                                            stroke="#fef9c3"
                                            strokeWidth={1.5}
                                            strokeDasharray="6 3"
                                          />
                                          <text
                                            x={mod.x + mod.w / 2}
                                            y={wallBotY - 4}
                                            fill="#fef08a"
                                            fontSize="7.5"
                                            fontFamily="monospace"
                                            fontWeight="bold"
                                            textAnchor="middle"
                                            opacity="0.95"
                                          >
                                            ━ LED ━
                                          </text>
                                        </g>
                                      )}

                                      {/* Wall Cabinet Main Body (nga kuota +145.8 cm në +217.8 cm) */}
                                      <rect
                                        x={mod.x}
                                        y={wallTopY}
                                        width={mod.w}
                                        height={wallH}
                                        fill={isSelected ? '#1e293b' : '#111827'}
                                        data-print-fill={
                                          !modDoorsHidden &&
                                          mod.wallType !== 'OpenShelfWall' &&
                                          mod.wallType !== 'GlassCabinet'
                                            ? doorPrintTint
                                            : undefined
                                        }
                                        fillOpacity={modDoorsHidden ? 0.45 : 1}
                                        stroke={isSelected ? '#38bdf8' : modDoorsHidden ? '#f59e0b' : '#374151'}
                                        strokeWidth={isSelected ? '2' : '1.2'}
                                        strokeDasharray={modDoorsHidden ? '4 2' : undefined}
                                        rx="2"
                                      />

                                      {/* Wall Type Details */}
                                      {mod.wallType === 'StandardDoor' && (
                                        <>
                                          {!modDoorsHidden && renderDoorStyleOverlay(mod.x, wallTopY, mod.w, wallH, modStyle)}
                                          {(modDoorsHidden || modDoorsOpen) && (
                                            (mod.wallHeightCm || 72) < 55 ? (
                                              <line
                                                x1={mod.x + 3}
                                                y1={wallTopY + wallH / 2}
                                                x2={mod.x + mod.w - 3}
                                                y2={wallTopY + wallH / 2}
                                                stroke="#94a3b8"
                                                strokeWidth="1.4"
                                                strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                              />
                                            ) : (
                                              <>
                                                <line
                                                  x1={mod.x + 3}
                                                  y1={wallTopY + wallH / 3}
                                                  x2={mod.x + mod.w - 3}
                                                  y2={wallTopY + wallH / 3}
                                                  stroke="#94a3b8"
                                                  strokeWidth="1.4"
                                                  strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                                />
                                                <line
                                                  x1={mod.x + 3}
                                                  y1={wallTopY + (wallH * 2) / 3}
                                                  x2={mod.x + mod.w - 3}
                                                  y2={wallTopY + (wallH * 2) / 3}
                                                  stroke="#94a3b8"
                                                  strokeWidth="1.4"
                                                  strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                                />
                                              </>
                                            )
                                          )}
                                          {(modDoorsHidden || modDoorsOpen) && mod.widthCm >= 80 && (
                                            <line
                                              x1={mod.x + mod.w / 2}
                                              y1={wallTopY + 2}
                                              x2={mod.x + mod.w / 2}
                                              y2={wallBotY - 2}
                                              stroke="#94a3b8"
                                              strokeWidth="1.4"
                                              strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                            />
                                          )}
                                          {!modDoorsHidden && mod.widthCm >= 80 && (
                                            <line
                                              x1={mod.x + mod.w / 2}
                                              y1={wallTopY}
                                              x2={mod.x + mod.w / 2}
                                              y2={wallBotY}
                                              stroke="#475569"
                                              strokeWidth="1"
                                            />
                                          )}
                                          {!modDoorsHidden && modDoorsOpen && (
                                            mod.widthCm >= 80 ? (
                                              <g stroke="#22d3ee" strokeWidth="1" strokeDasharray="3 2" fill="none">
                                                <polyline points={`${mod.x},${wallTopY} ${mod.x + mod.w / 2},${wallTopY + wallH / 2} ${mod.x},${wallBotY}`} />
                                                <polyline points={`${mod.x + mod.w},${wallTopY} ${mod.x + mod.w / 2},${wallTopY + wallH / 2} ${mod.x + mod.w},${wallBotY}`} />
                                              </g>
                                            ) : (
                                              <polyline
                                                points={`${mod.x},${wallTopY} ${mod.x + mod.w},${wallTopY + wallH / 2} ${mod.x},${wallBotY}`}
                                                fill="none"
                                                stroke="#22d3ee"
                                                strokeWidth="1"
                                                strokeDasharray="3 2"
                                              />
                                            )
                                          )}
                                          {modHandle === 'GolaProfile' ? (() => {
                                            const gola = mod.golaConfig ?? globalGolaConfig;
                                            const inset = gola.runMode === 'stop_inside' ? 1.8 * scale : 0;
                                            return (
                                              <rect
                                                x={mod.x + inset}
                                                y={wallBotY - 5}
                                                width={Math.max(8, mod.w - inset * 2)}
                                                height={5}
                                                fill={GOLA_FINISH_METAS[gola.finish].colorHex}
                                                stroke="#38bdf8"
                                                strokeWidth="0.7"
                                              />
                                            );
                                          })() : !modDoorsHidden && mod.widthCm >= 80 ? (
                                            <>
                                              {renderHandle(
                                                mod.x + mod.w / 2 - 8,
                                                wallBotY - 34,
                                                modHandle,
                                                true,
                                                { minY: wallTopY + 4, maxY: wallBotY - 4, minX: mod.x + 2, maxX: mod.x + mod.w / 2 - 2, leafW: mod.w / 2 },
                                                'wall_door'
                                              )}
                                              {renderHandle(
                                                mod.x + mod.w / 2 + 8,
                                                wallBotY - 34,
                                                modHandle,
                                                false,
                                                { minY: wallTopY + 4, maxY: wallBotY - 4, minX: mod.x + mod.w / 2 + 2, maxX: mod.x + mod.w - 2, leafW: mod.w / 2 },
                                                'wall_door'
                                              )}
                                            </>
                                          ) : !modDoorsHidden ? (
                                            renderHandle(
                                              mod.x + mod.w - 10,
                                              wallBotY - 34,
                                              modHandle,
                                              false,
                                              { minY: wallTopY + 4, maxY: wallBotY - 4, minX: mod.x + 2, maxX: mod.x + mod.w - 2, leafW: mod.w },
                                              'wall_door'
                                            )
                                          ) : null}
                                        </>
                                      )}

                                      {mod.wallType === 'GlassCabinet' && (
                                        <>
                                          {/* Glass frame */}
                                          <rect
                                            x={mod.x + 6}
                                            y={wallTopY + 6}
                                            width={mod.w - 12}
                                            height={wallH - 12}
                                            fill="#0284c7"
                                            fillOpacity="0.1"
                                            stroke="#0284c7"
                                            strokeWidth="1.2"
                                          />
                                          <rect
                                            x={mod.x + 6}
                                            y={wallTopY + 6}
                                            width={mod.w - 12}
                                            height={wallH - 12}
                                            fill="url(#glassHatch)"
                                          />
                                          {mod.widthCm >= 80 && (
                                            <line
                                              x1={mod.x + mod.w / 2}
                                              y1={wallTopY + 2}
                                              x2={mod.x + mod.w / 2}
                                              y2={wallBotY - 2}
                                              stroke="#38bdf8"
                                              strokeWidth="1.2"
                                              strokeDasharray="3 2"
                                            />
                                          )}
                                          {/* Inner glass shelves */}
                                          {(mod.wallHeightCm || 72) < 55 ? (
                                            <line
                                              x1={mod.x + 8}
                                              y1={wallTopY + wallH / 2}
                                              x2={mod.x + mod.w - 8}
                                              y2={wallTopY + wallH / 2}
                                              stroke="#38bdf8"
                                              strokeWidth="1.5"
                                            />
                                          ) : (
                                            <>
                                              <line
                                                x1={mod.x + 8}
                                                y1={wallTopY + wallH / 3}
                                                x2={mod.x + mod.w - 8}
                                                y2={wallTopY + wallH / 3}
                                                stroke="#38bdf8"
                                                strokeWidth="1.5"
                                              />
                                              <line
                                                x1={mod.x + 8}
                                                y1={wallTopY + (wallH * 2) / 3}
                                                x2={mod.x + mod.w - 8}
                                                y2={wallTopY + (wallH * 2) / 3}
                                                stroke="#38bdf8"
                                                strokeWidth="1.5"
                                              />
                                            </>
                                          )}
                                          <text
                                            x={mod.x + mod.w / 2}
                                            y={wallTopY + 18}
                                            fill="#7dd3fc"
                                            fontSize="9"
                                            textAnchor="middle"
                                            fontFamily="sans-serif"
                                          >
                                            VITRINË XHAMI
                                          </text>
                                        </>
                                      )}

                                      {mod.wallType === 'HoodIntegrated' && (
                                        <>
                                          {/* Extractor hood vent */}
                                          <rect
                                            x={mod.x + 10}
                                            y={wallBotY - 18 * scale}
                                            width={mod.w - 20}
                                            height={16 * scale}
                                            fill="#1e293b"
                                            stroke="#f97316"
                                            strokeWidth="1"
                                            rx="2"
                                          />
                                          {(modDoorsHidden || modDoorsOpen) && (
                                            <>
                                              <rect
                                                x={mod.x + mod.w / 2 - 8 * scale}
                                                y={wallTopY + 2}
                                                width={16 * scale}
                                                height={Math.max(4, wallBotY - 18 * scale - wallTopY - 2)}
                                                fill="#0f172a"
                                                stroke="#94a3b8"
                                                strokeWidth="1"
                                                strokeDasharray="2 2"
                                              />
                                              <line
                                                x1={mod.x + 4}
                                                y1={wallBotY - 22 * scale}
                                                x2={mod.x + mod.w - 4}
                                                y2={wallBotY - 22 * scale}
                                                stroke="#94a3b8"
                                                strokeWidth="1.2"
                                              />
                                            </>
                                          )}
                                          {/* Vent grill lines */}
                                          <line x1={mod.x + 14} y1={wallBotY - 10 * scale} x2={mod.x + mod.w - 14} y2={wallBotY - 10 * scale} stroke="#fb923c" strokeWidth="1" strokeDasharray="3 3" />
                                          <line x1={mod.x + 14} y1={wallBotY - 6 * scale} x2={mod.x + mod.w - 14} y2={wallBotY - 6 * scale} stroke="#fb923c" strokeWidth="1" strokeDasharray="3 3" />
                                          <text
                                            x={mod.x + mod.w / 2}
                                            y={wallTopY + 18}
                                            fill="#fdba74"
                                            fontSize="9"
                                            textAnchor="middle"
                                            fontFamily="sans-serif"
                                          >
                                            ASPIRATOR
                                          </text>
                                        </>
                                      )}

                                      {mod.wallType === 'OpenShelfWall' && (
                                        <>
                                          <rect
                                            x={mod.x + 3}
                                            y={wallTopY + 3}
                                            width={mod.w - 6}
                                            height={wallH - 6}
                                            fill="url(#cadHatch)"
                                          />
                                          {mod.widthCm >= 80 && (
                                            <line
                                              x1={mod.x + mod.w / 2}
                                              y1={wallTopY + 2}
                                              x2={mod.x + mod.w / 2}
                                              y2={wallBotY - 2}
                                              stroke="#94a3b8"
                                              strokeWidth="1.5"
                                            />
                                          )}
                                          <line
                                            x1={mod.x + 4}
                                            y1={wallTopY + wallH / 2}
                                            x2={mod.x + mod.w - 4}
                                            y2={wallTopY + wallH / 2}
                                            stroke="#94a3b8"
                                            strokeWidth="2"
                                          />
                                        </>
                                      )}

                                      {mod.wallType === 'LiftUp' && (
                                        <>
                                          <line x1={mod.x + 2} y1={wallTopY + wallH / 2} x2={mod.x + mod.w - 2} y2={wallTopY + wallH / 2} stroke="#60a5fa" strokeWidth="1.2" />
                                          <polyline
                                            points={`${mod.x + mod.w / 2 - 8},${wallTopY + 16} ${mod.x + mod.w / 2},${wallTopY + 8} ${mod.x + mod.w / 2 + 8},${wallTopY + 16}`}
                                            fill="none"
                                            stroke="#38bdf8"
                                            strokeWidth="1.2"
                                          />
                                          <text x={mod.x + mod.w / 2} y={wallBotY - 10} fill="#7dd3fc" fontSize="8" fontFamily="monospace" textAnchor="middle">
                                            LIFT-UP
                                          </text>
                                        </>
                                      )}

                                      {mod.wallType === 'PocketDoors' && (
                                        <>
                                          <line x1={mod.x + 6} y1={wallTopY + 2} x2={mod.x + 6} y2={wallBotY - 2} stroke="#38bdf8" strokeDasharray="3 2" strokeWidth="1" />
                                          <line x1={mod.x + mod.w - 6} y1={wallTopY + 2} x2={mod.x + mod.w - 6} y2={wallBotY - 2} stroke="#38bdf8" strokeDasharray="3 2" strokeWidth="1" />
                                          {(modDoorsHidden || modDoorsOpen || mod.widthCm >= 80) && (
                                            <line
                                              x1={mod.x + mod.w / 2}
                                              y1={wallTopY}
                                              x2={mod.x + mod.w / 2}
                                              y2={wallBotY}
                                              stroke={modDoorsHidden || modDoorsOpen ? '#94a3b8' : '#475569'}
                                              strokeWidth={modDoorsHidden || modDoorsOpen ? '1.3' : '1'}
                                              strokeDasharray={modDoorsOpen ? '3 2' : undefined}
                                            />
                                          )}
                                          <text x={mod.x + mod.w / 2} y={wallTopY + wallH / 2} fill="#94a3b8" fontSize="8" fontFamily="monospace" textAnchor="middle">
                                            POCKET
                                          </text>
                                        </>
                                      )}

                                      {mod.wallType === 'WallCorner' && (
                                        <>
                                          <line x1={mod.x + 4} y1={wallTopY + 4} x2={mod.x + mod.w - 4} y2={wallBotY - 4} stroke="#a855f7" strokeDasharray="3 2" strokeWidth="1" />
                                          <text x={mod.x + mod.w / 2} y={wallTopY + 18} fill="#d8b4fe" fontSize="8" fontFamily="monospace" textAnchor="middle">
                                            QOSHE MURI
                                          </text>
                                        </>
                                      )}

                                      {/* TOPBOX W5 above wall unit */}
                                      {hasTopBox && (
                                        <g>
                                          <rect
                                            x={mod.x}
                                            y={ceilingY + topBoxGapPx}
                                            width={mod.w}
                                            height={Math.max(4, wallTopY - (ceilingY + topBoxGapPx))}
                                            fill="#0f172a"
                                            data-print-fill={!modDoorsHidden ? doorPrintTint : undefined}
                                            stroke="#10b981"
                                            strokeWidth="1.2"
                                          />
                                          {(modDoorsHidden || modDoorsOpen) && (
                                            <>
                                              {mod.widthCm >= 80 && (
                                                <line
                                                  x1={mod.x + mod.w / 2}
                                                  y1={ceilingY + topBoxGapPx}
                                                  x2={mod.x + mod.w / 2}
                                                  y2={wallTopY}
                                                  stroke="#10b981"
                                                  strokeWidth="1"
                                                  strokeDasharray="2 2"
                                                />
                                              )}
                                              {(wallTopY - (ceilingY + topBoxGapPx)) >= 45 * scale && (
                                                <line
                                                  x1={mod.x + 3}
                                                  y1={(ceilingY + topBoxGapPx + wallTopY) / 2}
                                                  x2={mod.x + mod.w - 3}
                                                  y2={(ceilingY + topBoxGapPx + wallTopY) / 2}
                                                  stroke="#10b981"
                                                  strokeWidth="1"
                                                  strokeDasharray="3 2"
                                                />
                                              )}
                                            </>
                                          )}
                                          <text x={mod.x + mod.w / 2} y={(ceilingY + wallTopY) / 2 + 3} fill="#34d399" fontSize="8" fontFamily="monospace" textAnchor="middle">
                                            TOPBOX
                                          </text>
                                        </g>
                                      )}

                                      {/* CORNICE F3 above wall unit */}
                                      {corniceEnabled && (
                                        <rect
                                          x={mod.x - 1}
                                          y={(hasTopBox ? ceilingY + topBoxGapPx : wallTopY) - 8 * scale}
                                          width={mod.w + 2}
                                          height={8 * scale}
                                          fill="#334155"
                                          data-print-fill={doorPrintTint}
                                          stroke="#f59e0b"
                                          strokeWidth="1"
                                        />
                                      )}
                                    </>
                                  );
                                })()}
                              </g>
                            )}

                            {/* LED Strip on base modules without wall unit if hasLedStrip is enabled */}
                            {!isTall && !isFiller && mod.wallType === 'None' && mod.hasLedStrip && (
                              <g data-testid={`led-strip-front-base-${mod.id}`}>
                                <line
                                  x1={mod.x + 2}
                                  y1={worktopTopY + worktopH}
                                  x2={mod.x + mod.w - 2}
                                  y2={worktopTopY + worktopH}
                                  stroke="#fef08a"
                                  strokeWidth={3}
                                  strokeLinecap="round"
                                  filter="url(#ledGlow)"
                                />
                                <line
                                  x1={mod.x + 3}
                                  y1={worktopTopY + worktopH}
                                  x2={mod.x + mod.w - 3}
                                  y2={worktopTopY + worktopH}
                                  stroke="#fef9c3"
                                  strokeWidth={1.5}
                                  strokeDasharray="6 3"
                                />
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={worktopTopY + worktopH + 11}
                                  fill="#fef08a"
                                  fontSize="7.5"
                                  fontFamily="monospace"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  ━ LED ━
                                </text>
                              </g>
                            )}

                            {/* Dimension Text Below Each Module */}
                            {showDimensions && (
                              <g>
                                <line
                                  x1={mod.x}
                                  y1={floorY + 16}
                                  x2={mod.x + mod.w}
                                  y2={floorY + 16}
                                  stroke={isSelected ? '#3b82f6' : '#64748b'}
                                  strokeWidth="1"
                                />
                                {/* Dimension ticks */}
                                <line x1={mod.x} y1={floorY + 12} x2={mod.x} y2={floorY + 20} stroke="#64748b" strokeWidth="1" />
                                <line x1={mod.x + mod.w} y1={floorY + 12} x2={mod.x + mod.w} y2={floorY + 20} stroke="#64748b" strokeWidth="1" />
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={floorY + 30}
                                  fill={isSelected ? '#60a5fa' : '#94a3b8'}
                                  fontSize="10"
                                  fontFamily="monospace"
                                  fontWeight="600"
                                  textAnchor="middle"
                                >
                                  {mod.widthCm} cm
                                </text>
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={floorY + 42}
                                  fill="#52525b"
                                  fontSize="9"
                                  fontFamily="sans-serif"
                                  textAnchor="middle"
                                >
                                  {frontRuns.length > 1 ? `${run.key}#${idx + 1}` : `#${idx + 1}`}
                                </text>
                              </g>
                            )}
                          </g>
                        );
                      })}
                </g>
              );
            })}

            {/* Top View Rendering */}
            {renderSvgMode === 'top' && (
              <g transform={`translate(0, ${paddingY})`} data-testid="kitchen-top-view">
                {(() => {
                  const worktopDepthCm = KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;
                  const carcassDepthCm = KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
                  const wtDepthPx = worktopDepthCm * scale;
                  const carcassDepthPx = carcassDepthCm * scale;
                  const wallDepthPx = KITCHEN_PRODUCTION_STANDARDS.wallDepthCm * scale;
                  const bridgeWidthPx = KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm * scale;
                  const tPx = CAD_2D_STANDARD.dimensions.boardThicknessCm * scale;
                  const hdfSetbackPx = CAD_2D_STANDARD.dimensions.hdfSetbackCm * scale;
                  const kitchenHdfCm = getCadHdfThicknessCm('kitchen');
                  const hdfThickPx = Math.max(1.2, kitchenHdfCm * scale);

                  const kitchenTopLegend: Cad2dLegendItemSpec[] = [
                    {
                      id: 'k-swing',
                      kind: 'arc',
                      color: CAD_2D_STANDARD.palette.swingArcStroke,
                      label: 'Hapja e kanatave 90°',
                    },
                    {
                      id: 'k-drawer',
                      kind: 'dashedRect',
                      color: CAD_2D_STANDARD.palette.drawerAccent,
                      label: 'Sirtarë / Erëzues / Kosh Pull-out',
                    },
                    {
                      id: 'k-wall',
                      kind: 'dashedLine',
                      color: '#22d3ee',
                      label: 'Dollapët e sipërm (35 cm projeksion)',
                    },
                    {
                      id: 'k-led',
                      kind: 'line',
                      color: '#fef08a',
                      label: 'Shiritat LED (vija e verdhë e zbehtë)',
                    },
                    {
                      id: 'k-carcass',
                      kind: 'solidRect',
                      color: CAD_2D_STANDARD.palette.hdfFill,
                      label: `Anësoret 1.8 cm & Shpina HDF ${Math.round(kitchenHdfCm * 10)} mm`,
                    },
                  ];

                  /**
                   * Renderon detajet kanonike CAD 2D të modulit në koordinata lokale (0,0) -> (wPx, modCarcassD)
                   * ku y=0 është muri dhe y=modCarcassD është balli i karkasës.
                   */
                  const renderKitchenModulePlanLocal = (
                    mod: ModularItem,
                    wPx: number,
                    isSelected: boolean
                  ) => {
                    const modCarcassD = (mod.depthCm || carcassDepthCm) * scale;
                    const isFillerOrPanel = mod.baseType === 'EndPanel' || mod.baseType === 'WallFiller';
                    const isCornerSpecial =
                      mod.baseType === 'BaseDiagonalCorner' || mod.baseType === 'BaseCornerBiFold';
                    const effectiveHandle = mod.handle ?? globalHandle;
                    const hasHandle = effectiveHandle !== 'None';
                    const hasSwingDoor =
                      !isFillerOrPanel &&
                      !isCornerSpecial &&
                      mod.baseType !== 'DrawerPack' &&
                      mod.baseType !== 'CooktopUnit' &&
                      mod.baseType !== 'OpenShelfBase' &&
                      mod.baseType !== 'BaseSpiceCabinet' &&
                      mod.baseType !== 'DustbinCabinet' &&
                      mod.baseType !== 'BaseBlindCorner' &&
                      mod.baseType !== 'DishwasherPanel';
                    const isDoubleLeaf =
                      (mod.baseType === 'StandardDoors' ||
                        mod.baseType === 'SinkUnit' ||
                        mod.baseType === 'TallPantry' ||
                        mod.baseType === 'TallDisplay') &&
                      mod.widthCm >= 80;
                    const hasDrawerPullOut =
                      mod.baseType === 'DrawerPack' ||
                      mod.baseType === 'CooktopUnit' ||
                      mod.baseType === 'BaseSpiceCabinet' ||
                      mod.baseType === 'DustbinCabinet';
                    const hasShelfOutline =
                      mod.baseType === 'StandardDoors' ||
                      mod.baseType === 'OpenShelfBase' ||
                      mod.baseType === 'CornerBase' ||
                      mod.baseType === 'TallPantry' ||
                      mod.baseType === 'TallDisplay';
                    const pullOutPx = Math.min(34 * scale, modCarcassD * 0.55);
                    const plinthSetbackPx = plinthVariant === 'flush' ? 0 : 4.5 * scale;

                    return (
                      <g>
                        {/* Recessed plinth footprint */}
                        {!isFillerOrPanel && !isCornerSpecial && plinthSetbackPx > 0 && (
                          <rect
                            x={0.5}
                            y={0}
                            width={Math.max(4, wPx - 1)}
                            height={Math.max(8, modCarcassD - plinthSetbackPx)}
                            fill="none"
                            stroke="#3f3f46"
                            strokeWidth={0.8}
                            strokeDasharray="3 2"
                          />
                        )}

                        {/* Carcass outer outline */}
                        <rect
                          x={0}
                          y={0}
                          width={wPx}
                          height={modCarcassD}
                          fill={isSelected ? '#1e293b' : 'transparent'}
                          stroke={isSelected ? '#3b82f6' : '#475569'}
                          strokeWidth={isSelected ? 2 : 1}
                        />

                        {/* 1.8 cm side panels & 0.3 cm (3 mm) HDF back from rules.json (skipped on fillers/corner polygons) */}
                        {!isFillerOrPanel && !isCornerSpecial && (
                          <g>
                            <rect
                              x={0}
                              y={0}
                              width={Math.min(tPx, wPx * 0.3)}
                              height={modCarcassD}
                              fill="#334155"
                              fillOpacity={0.75}
                              stroke="#94a3b8"
                              strokeWidth={0.7}
                            />
                            <rect
                              x={Math.max(0, wPx - Math.min(tPx, wPx * 0.3))}
                              y={0}
                              width={Math.min(tPx, wPx * 0.3)}
                              height={modCarcassD}
                              fill="#334155"
                              fillOpacity={0.75}
                              stroke="#94a3b8"
                              strokeWidth={0.7}
                            />
                            {mod.baseType === 'SinkUnit' || mod.baseType === 'DishwasherPanel' ? (
                              <line
                                x1={tPx}
                                y1={hdfSetbackPx}
                                x2={Math.max(tPx, wPx - tPx)}
                                y2={hdfSetbackPx}
                                stroke="#38bdf8"
                                strokeWidth={1}
                                strokeDasharray="3 3"
                              />
                            ) : (
                              <rect
                                x={tPx}
                                y={hdfSetbackPx}
                                width={Math.max(2, wPx - 2 * tPx)}
                                height={hdfThickPx}
                                fill="#cbd5e1"
                                opacity={0.7}
                              />
                            )}
                          </g>
                        )}

                        {/* Interior dashed shelf footprint */}
                        {hasShelfOutline && (
                          <rect
                            x={tPx + 2}
                            y={hdfSetbackPx + hdfThickPx + 3}
                            width={Math.max(4, wPx - 2 * tPx - 4)}
                            height={Math.max(8, modCarcassD - hdfSetbackPx - hdfThickPx - 6)}
                            fill="none"
                            stroke="#64748b"
                            strokeWidth={0.85}
                            strokeDasharray="4 3"
                          />
                        )}

                        {/* Tall appliance / glass indicators */}
                        {mod.baseType === 'TallFridge' && (
                          <g>
                            <rect
                              x={tPx + 3}
                              y={4 * scale}
                              width={Math.max(6, wPx - 2 * tPx - 6)}
                              height={Math.max(10, modCarcassD - 8 * scale)}
                              fill="#0c4a6e"
                              fillOpacity={0.22}
                              stroke="#38bdf8"
                              strokeWidth={1}
                              strokeDasharray="4 2"
                            />
                            <line
                              x1={wPx * 0.35}
                              y1={modCarcassD * 0.5}
                              x2={wPx * 0.65}
                              y2={modCarcassD * 0.5}
                              stroke="#7dd3fc"
                              strokeWidth={1.2}
                            />
                          </g>
                        )}

                        {mod.baseType === 'TallOvenTower' && (
                          <rect
                            x={tPx + 4}
                            y={6 * scale}
                            width={Math.max(6, wPx - 2 * tPx - 8)}
                            height={Math.max(10, modCarcassD - 10 * scale)}
                            fill="#18181b"
                            stroke="#f97316"
                            strokeWidth={1.1}
                            strokeDasharray="3 2"
                          />
                        )}

                        {mod.baseType === 'DishwasherPanel' && (
                          <g>
                            <rect
                              x={3}
                              y={3}
                              width={Math.max(6, wPx - 6)}
                              height={Math.max(8, modCarcassD - 6)}
                              fill="#0f172a"
                              fillOpacity={0.4}
                              stroke="#38bdf8"
                              strokeWidth={1}
                            />
                            <line x1={5} y1={5} x2={wPx - 5} y2={modCarcassD - 5} stroke="#38bdf8" strokeWidth={0.9} strokeDasharray="3 3" />
                            <line x1={wPx - 5} y1={5} x2={5} y2={modCarcassD - 5} stroke="#38bdf8" strokeWidth={0.9} strokeDasharray="3 3" />
                          </g>
                        )}

                        {/* Pull-out drawer boxes + dashed forward projection */}
                        {hasDrawerPullOut && (
                          <CadDrawerBoxPlan
                            boxX={tPx + 2}
                            boxY={4 * scale}
                            boxW={Math.max(6, wPx - 2 * tPx - 4)}
                            boxD={Math.max(10, modCarcassD - 6 * scale)}
                            frontX={1}
                            frontY={modCarcassD + tPx}
                            frontW={Math.max(6, wPx - 2)}
                            pullOutPx={pullOutPx}
                          />
                        )}

                        {/* Front drawer face when no hinged door */}
                        {(mod.baseType === 'DrawerPack' ||
                          mod.baseType === 'CooktopUnit' ||
                          mod.baseType === 'BaseSpiceCabinet' ||
                          mod.baseType === 'DustbinCabinet') && (
                          <g>
                            <rect
                              x={0.5}
                              y={modCarcassD}
                              width={Math.max(4, wPx - 1)}
                              height={tPx}
                              fill="#1e293b"
                              stroke="#fbbf24"
                              strokeWidth={1}
                            />
                            {hasHandle && (
                              <rect
                                x={wPx / 2 - Math.min(18, wPx * 0.25)}
                                y={modCarcassD + tPx}
                                width={Math.min(36, wPx * 0.5)}
                                height={2.2}
                                rx={0.8}
                                fill={CAD_2D_STANDARD.palette.handleAccent}
                              />
                            )}
                          </g>
                        )}

                        {/* Hinged door leaves & 90-degree swing arcs */}
                        {hasSwingDoor &&
                          (isDoubleLeaf ? (
                            <g>
                              <CadDoorSwingPlan
                                x={0.5}
                                y={modCarcassD}
                                leafWidthPx={wPx / 2 - 0.8}
                                thicknessPx={tPx}
                                hingeX={0.5}
                                isLeftDoor={true}
                                fillColor={mod.baseType === 'TallDisplay' ? '#0284c7' : '#1e293b'}
                                handleBoxPx={
                                  hasHandle
                                    ? {
                                        cx: wPx / 2 - 4,
                                        width: 5,
                                        isRecessed: effectiveHandle === 'ProfileIncaso' || effectiveHandle === 'FingerPull',
                                      }
                                    : null
                                }
                              />
                              <CadDoorSwingPlan
                                x={wPx / 2 + 0.3}
                                y={modCarcassD}
                                leafWidthPx={wPx / 2 - 0.8}
                                thicknessPx={tPx}
                                hingeX={wPx - 0.5}
                                isLeftDoor={false}
                                fillColor={mod.baseType === 'TallDisplay' ? '#0284c7' : '#1e293b'}
                                handleBoxPx={
                                  hasHandle
                                    ? {
                                        cx: wPx / 2 + 4,
                                        width: 5,
                                        isRecessed: effectiveHandle === 'ProfileIncaso' || effectiveHandle === 'FingerPull',
                                      }
                                    : null
                                }
                              />
                            </g>
                          ) : (
                            <CadDoorSwingPlan
                              x={0.5}
                              y={modCarcassD}
                              leafWidthPx={Math.max(4, wPx - 1)}
                              thicknessPx={tPx}
                              hingeX={0.5}
                              isLeftDoor={true}
                              fillColor={mod.baseType === 'TallDisplay' ? '#0284c7' : '#1e293b'}
                              handleBoxPx={
                                hasHandle
                                  ? {
                                      cx: wPx - 6,
                                      width: 5,
                                      isRecessed: effectiveHandle === 'ProfileIncaso' || effectiveHandle === 'FingerPull',
                                    }
                                  : null
                              }
                            />
                          ))}

                        {/* Overhang line 4cm */}
                        <line
                          x1={0}
                          y1={modCarcassD}
                          x2={wPx}
                          y2={modCarcassD}
                          stroke="#64748b"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />

                        {/* Top View Appliance Symbols */}
                        {mod.baseType === 'SinkUnit' && (
                          <g>
                            <rect
                              x={8}
                              y={10 * scale}
                              width={Math.max(8, wPx - 16)}
                              height={40 * scale}
                              rx="4"
                              fill="#0369a1"
                              fillOpacity="0.2"
                              stroke="#0284c7"
                              strokeWidth="1.5"
                            />
                            <rect
                              x={12}
                              y={14 * scale}
                              width={mod.widthCm >= 80 ? (wPx - 30) * 0.6 : Math.max(6, wPx - 24)}
                              height={32 * scale}
                              rx="3"
                              fill="#0c4a6e"
                              stroke="#38bdf8"
                              strokeWidth="1"
                            />
                            {mod.widthCm >= 80 && (
                              <g>
                                <line x1={wPx - 24} y1={18 * scale} x2={wPx - 8} y2={18 * scale} stroke="#38bdf8" strokeWidth="1" />
                                <line x1={wPx - 24} y1={24 * scale} x2={wPx - 8} y2={24 * scale} stroke="#38bdf8" strokeWidth="1" />
                                <line x1={wPx - 24} y1={30 * scale} x2={wPx - 8} y2={30 * scale} stroke="#38bdf8" strokeWidth="1" />
                                <line x1={wPx - 24} y1={36 * scale} x2={wPx - 8} y2={36 * scale} stroke="#38bdf8" strokeWidth="1" />
                              </g>
                            )}
                            <circle
                              cx={wPx / 2}
                              cy={5 * scale}
                              r="4"
                              fill="#cbd5e1"
                              stroke="#475569"
                              strokeWidth="1"
                            />
                          </g>
                        )}

                        {mod.baseType === 'CooktopUnit' && (
                          <g>
                            <rect
                              x={6}
                              y={8 * scale}
                              width={Math.max(8, wPx - 12)}
                              height={44 * scale}
                              rx="3"
                              fill="#18181b"
                              stroke="#ea580c"
                              strokeWidth="1.5"
                            />
                            {(() => {
                              const cx1 = wPx * 0.32;
                              const cx2 = wPx * 0.68;
                              const cy1 = 18 * scale;
                              const cy2 = 38 * scale;
                              return (
                                <>
                                  <circle cx={cx1} cy={cy1} r={6 * scale} fill="none" stroke="#f97316" strokeWidth="1.5" />
                                  <circle cx={cx1} cy={cy1} r={2} fill="#f97316" />
                                  <circle cx={cx2} cy={cy1} r={8 * scale} fill="none" stroke="#f97316" strokeWidth="1.5" />
                                  <circle cx={cx2} cy={cy1} r={2} fill="#f97316" />
                                  <circle cx={cx1} cy={cy2} r={8 * scale} fill="none" stroke="#f97316" strokeWidth="1.5" />
                                  <circle cx={cx1} cy={cy2} r={2} fill="#f97316" />
                                  <circle cx={cx2} cy={cy2} r={5 * scale} fill="none" stroke="#f97316" strokeWidth="1.5" />
                                  <circle cx={cx2} cy={cy2} r={2} fill="#f97316" />
                                </>
                              );
                            })()}
                          </g>
                        )}

                        {mod.baseType === 'BaseBlindCorner' && (() => {
                          const blindSide = mod.blindSide ?? 'left';
                          const blindFrac = Math.min(0.75, Math.max(0.45, (mod.blindWidthCm ?? 60) / mod.widthCm));
                          const fillerFrac = Math.min(0.12, Math.max(0.02, (mod.fillerWidthCm ?? 4) / mod.widthCm));
                          const blindW = wPx * blindFrac;
                          const fillerW = wPx * fillerFrac;
                          const doorW = Math.max(8, wPx - blindW - fillerW);
                          const blindX = blindSide === 'left' ? 0 : doorW + fillerW;
                          const doorX = blindSide === 'left' ? blindW + fillerW : 0;
                          const isLeftHinge = blindSide !== 'left';
                          return (
                            <g>
                              <rect
                                x={blindX + 2}
                                y={2}
                                width={Math.max(4, blindW - 4)}
                                height={modCarcassD - 4}
                                fill="url(#cadHatch)"
                                stroke="#8b5cf6"
                                strokeDasharray="3 2"
                                strokeWidth="1"
                              />
                              <CadDoorSwingPlan
                                x={doorX}
                                y={modCarcassD}
                                leafWidthPx={doorW}
                                thicknessPx={tPx}
                                hingeX={isLeftHinge ? doorX : doorX + doorW}
                                isLeftDoor={isLeftHinge}
                                fillColor="#1e293b"
                                arcColor="#a78bfa"
                                openLeafColor="#c4b5fd"
                              />
                            </g>
                          );
                        })()}

                        {mod.baseType === 'BaseDiagonalCorner' && (() => {
                          const x0 = 0;
                          const x1 = wPx;
                          const dEdge = modCarcassD;
                          const cornerSpan = wPx * 0.62;
                          return (
                            <g>
                              <polygon
                                points={`${x0},0 ${x1},0 ${x1},${dEdge} ${x0 + cornerSpan},${dEdge} ${x0},${dEdge * 0.45}`}
                                fill="#86198f"
                                fillOpacity="0.18"
                                stroke="#e879f9"
                                strokeWidth="1.2"
                              />
                              <line
                                x1={x0}
                                y1={dEdge * 0.45}
                                x2={x0 + cornerSpan}
                                y2={dEdge}
                                stroke="#f0abfc"
                                strokeWidth="2.2"
                              />
                              <path
                                d={`M ${x0} ${dEdge * 0.45} A ${cornerSpan * 0.72} ${cornerSpan * 0.72} 0 0 0 ${x0 + cornerSpan * 0.4} ${dEdge + cornerSpan * 0.55}`}
                                fill="none"
                                stroke="#e879f9"
                                strokeWidth="1"
                                strokeDasharray="3 3"
                              />
                            </g>
                          );
                        })()}

                        {mod.baseType === 'BaseCornerBiFold' && (
                          <g>
                            <polygon
                              points={`0,0 ${wPx},0 ${wPx},${modCarcassD * 0.62} ${wPx * 0.62},${modCarcassD * 0.62} ${wPx * 0.62},${modCarcassD} 0,${modCarcassD}`}
                              fill="#831843"
                              fillOpacity="0.2"
                              stroke="#f472b6"
                              strokeWidth="1.2"
                            />
                            <polyline
                              points={`${wPx * 0.62},${modCarcassD} ${wPx * 0.62},${modCarcassD * 0.62} ${wPx},${modCarcassD * 0.62}`}
                              fill="none"
                              stroke="#f9a8d4"
                              strokeWidth="2.2"
                            />
                            <path
                              d={`M ${wPx * 0.62} ${modCarcassD} A ${wPx * 0.38} ${wPx * 0.38} 0 0 0 ${wPx} ${modCarcassD * 0.62}`}
                              fill="none"
                              stroke="#f472b6"
                              strokeWidth="1"
                              strokeDasharray="3 2"
                            />
                          </g>
                        )}

                        {mod.baseType === 'BaseSpiceCabinet' && (
                          <g>
                            <rect
                              x={3}
                              y={4 * scale}
                              width={Math.max(6, wPx - 6)}
                              height={modCarcassD - 8 * scale}
                              fill="#365314"
                              fillOpacity="0.22"
                              stroke="#a3e635"
                              strokeWidth="1"
                              strokeDasharray="2 2"
                            />
                            <line x1={wPx / 2} y1={4 * scale} x2={wPx / 2} y2={modCarcassD - 4 * scale} stroke="#bef264" strokeWidth="1" />
                          </g>
                        )}

                        {mod.baseType === 'DustbinCabinet' && (
                          <g>
                            <circle cx={wPx * 0.34} cy={modCarcassD * 0.5} r={Math.min(wPx * 0.18, 9 * scale)} fill="#475569" fillOpacity="0.45" stroke="#94a3b8" strokeWidth="1" />
                            <circle cx={wPx * 0.68} cy={modCarcassD * 0.5} r={Math.min(wPx * 0.18, 9 * scale)} fill="#0284c7" fillOpacity="0.45" stroke="#38bdf8" strokeWidth="1" />
                          </g>
                        )}
                      </g>
                    );
                  };

                  return (
                    <>
                      {/* Back Wall Hatch Strip + Structural Face */}
                      <rect
                        x={paddingX - 30}
                        y={-14}
                        width={Math.max(totalWidthCm, wallLengthCm) * scale + 60}
                        height={14}
                        fill="#1f2937"
                        data-print-fill="#f1f5f9"
                        stroke="#52525b"
                        strokeWidth="1"
                      />
                      <rect
                        x={paddingX - 30}
                        y={-14}
                        width={Math.max(totalWidthCm, wallLengthCm) * scale + 60}
                        height={14}
                        fill="url(#wallBrickHatch)"
                        opacity={0.55}
                      />
                      <line
                        x1={paddingX - 30}
                        y1={0}
                        x2={paddingX + Math.max(totalWidthCm, wallLengthCm) * scale + 30}
                        y2={0}
                        stroke="#71717a"
                        strokeWidth="2.5"
                      />
                      <text
                        x={paddingX - 35}
                        y={-4}
                        fill="#a1a1aa"
                        fontSize="10"
                        fontFamily="monospace"
                        textAnchor="end"
                      >
                        Mur Pasëm
                      </text>

                      {/* Continuous Countertop Slab */}
                      <rect
                        x={paddingX}
                        y={0}
                        width={totalWidthCm * scale}
                        height={wtDepthPx}
                        fill="#0f172a"
                        stroke="#334155"
                        strokeWidth="1.5"
                      />

                      {/* Modules Carcass outline & CAD 2D Top Details */}
                      {moduleLayouts.map((mod, idx) => {
                        const isSelected = mod.id === selectedId;

                        return (
                          <g
                            key={`top_${mod.id}`}
                            className="cursor-pointer"
                            onClick={() => onSelectModule(mod.id)}
                          >
                            <g transform={`translate(${mod.x}, 0)`}>
                              {renderKitchenModulePlanLocal(mod, mod.w, isSelected)}
                            </g>

                            {/* Wall Unit Projection overhead (35cm depth dashed line) */}
                            {mod.wallType !== 'None' && (
                              (() => {
                                const isEndRun = layoutShape === 'UShape';
                                const endClearancePx = isEndRun
                                  ? (KITCHEN_PRODUCTION_STANDARDS.baseDepthCm
                                    + KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm) * scale
                                  : 0;
                                const wallEndX = paddingX + totalWidthCm * scale - endClearancePx;
                                const visibleWidth = Math.max(0, Math.min(mod.w, wallEndX - mod.x));
                                return visibleWidth > 0 ? (
                                  <>
                                    <rect
                                      x={mod.x}
                                      y={0}
                                      width={visibleWidth}
                                      height={wallDepthPx}
                                      fill="none"
                                      stroke="#38bdf8"
                                      strokeDasharray="4 4"
                                      strokeWidth="1"
                                      opacity="0.6"
                                    />
                                    {/* Shirit LED 2D me vijë të verdhë të zbehtë në bazë të hasLedStrip */}
                                    {mod.hasLedStrip && (
                                      <g data-testid={`top-led-strip-${mod.id}`}>
                                        <line
                                          x1={mod.x + 3}
                                          y1={wallDepthPx - 5 * scale}
                                          x2={mod.x + visibleWidth - 3}
                                          y2={wallDepthPx - 5 * scale}
                                          stroke="#fef08a"
                                          strokeWidth={2.5}
                                          strokeLinecap="round"
                                          filter="url(#ledGlow)"
                                        />
                                        <line
                                          x1={mod.x + 4}
                                          y1={wallDepthPx - 5 * scale}
                                          x2={mod.x + visibleWidth - 4}
                                          y2={wallDepthPx - 5 * scale}
                                          stroke="#fef9c3"
                                          strokeWidth={1.2}
                                          strokeDasharray="5 3"
                                        />
                                        <text
                                          x={mod.x + visibleWidth / 2}
                                          y={wallDepthPx - 5 * scale - 3}
                                          fill="#fef08a"
                                          fontSize="7.5"
                                          fontFamily="monospace"
                                          fontWeight="bold"
                                          textAnchor="middle"
                                        >
                                          LED
                                        </text>
                                      </g>
                                    )}
                                  </>
                                ) : null;
                              })()
                            )}

                            {/* Kur moduli nuk ka dollap muri por ka hasLedStrip aktiv */}
                            {mod.wallType === 'None' && mod.hasLedStrip && (
                              <g data-testid={`top-led-strip-base-${mod.id}`}>
                                <line
                                  x1={mod.x + 3}
                                  y1={wtDepthPx - 5 * scale}
                                  x2={mod.x + mod.w - 3}
                                  y2={wtDepthPx - 5 * scale}
                                  stroke="#fef08a"
                                  strokeWidth={2}
                                  strokeDasharray="5 3"
                                  filter="url(#ledGlow)"
                                />
                                <text
                                  x={mod.x + mod.w / 2}
                                  y={wtDepthPx - 5 * scale - 3}
                                  fill="#fef08a"
                                  fontSize="7"
                                  fontFamily="monospace"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                >
                                  LED
                                </text>
                              </g>
                            )}

                            {/* Label */}
                            <text
                              x={mod.x + mod.w / 2}
                              y={wtDepthPx + 20}
                              fill={isSelected ? '#60a5fa' : '#94a3b8'}
                              fontSize="10"
                              fontFamily="monospace"
                              textAnchor="middle"
                            >
                              {mod.widthCm} cm
                            </text>
                            <text
                              x={mod.x + mod.w / 2}
                              y={wtDepthPx + 32}
                              fill="#64748b"
                              fontSize="9"
                              fontFamily="sans-serif"
                              textAnchor="middle"
                            >
                              #{idx + 1} {mod.baseType}
                            </text>
                          </g>
                        );
                      })}

                      {/* L-Shape / U-Shape Arm B */}
                      {(layoutShape === 'LShape' || layoutShape === 'UShape') && modulesB.length > 0 && (() => {
                        const isLeftArm = layoutShape === 'UShape';
                        const armBackX = isLeftArm
                          ? paddingX + wtDepthPx
                          : paddingX + totalWidthCm * scale;
                        const armBX = armBackX - wtDepthPx;
                        let armBYOffset = wtDepthPx;
                        const totalBDepthPx = modulesB.reduce((s, m) => s + m.widthCm, 0) * scale;

                        return (
                          <g>
                            {/* Side Wall line */}
                            <line
                              x1={isLeftArm ? armBX : armBackX}
                              y1={0}
                              x2={isLeftArm ? armBX : armBackX}
                              y2={wtDepthPx + totalBDepthPx + 20}
                              stroke="#71717a"
                              strokeWidth="3"
                            />
                            {/* 21 cm bridge closes the wall-cabinet corner without door overlap */}
                            <g onClick={() => modulesB[0] && onSelectModule(modulesB[0].id)}>
                              <rect
                                x={armBackX - wallDepthPx}
                                y={wallDepthPx}
                                width={wallDepthPx}
                                height={bridgeWidthPx}
                                fill="#0891b2"
                                fillOpacity="0.22"
                                stroke="#22d3ee"
                                strokeWidth="1.5"
                              />
                              <text
                                x={armBackX - wallDepthPx / 2}
                                y={wallDepthPx + bridgeWidthPx / 2}
                                fill="#a5f3fc"
                                fontSize="8"
                                fontFamily="monospace"
                                textAnchor="middle"
                                transform={`rotate(90 ${armBackX - wallDepthPx / 2} ${wallDepthPx + bridgeWidthPx / 2})`}
                              >
                                URË 21 cm
                              </text>
                            </g>
                            {/* Krahu B Countertop */}
                            <rect
                              x={armBX}
                              y={wtDepthPx}
                              width={wtDepthPx}
                              height={totalBDepthPx}
                              fill="#0f172a"
                              stroke="#334155"
                              strokeWidth="1.5"
                            />
                            {layoutShape === 'LShape' && (
                              <g pointerEvents="none">
                                <rect
                                  x={armBackX - KITCHEN_PRODUCTION_STANDARDS.cornerPostSizeCm * scale}
                                  y={wtDepthPx - KITCHEN_PRODUCTION_STANDARDS.cornerPostSizeCm * scale}
                                  width={KITCHEN_PRODUCTION_STANDARDS.cornerPostSizeCm * scale}
                                  height={KITCHEN_PRODUCTION_STANDARDS.cornerPostSizeCm * scale}
                                  fill="#f59e0b"
                                  fillOpacity="0.9"
                                  stroke="#fef3c7"
                                  strokeWidth="1.5"
                                />
                                <text
                                  x={armBackX - KITCHEN_PRODUCTION_STANDARDS.cornerPostSizeCm * scale / 2}
                                  y={wtDepthPx - KITCHEN_PRODUCTION_STANDARDS.cornerPostSizeCm * scale / 2 + 3}
                                  fill="#111827"
                                  fontSize="7"
                                  fontFamily="monospace"
                                  textAnchor="middle"
                                >
                                  5×5
                                </text>
                              </g>
                            )}
                            {/* Krahu B Modules */}
                            {modulesB.map((mod, bIdx) => {
                              const modH = mod.widthCm * scale;
                              const modY = armBYOffset;
                              armBYOffset += modH;
                              const isSelected = mod.id === selectedId;
                              const armBTransform = isLeftArm
                                ? `translate(${armBX}, ${modY + modH}) rotate(-90)`
                                : `translate(${armBackX}, ${modY}) rotate(90)`;
                              return (
                                <g key={`top_b_${mod.id}`} className="cursor-pointer" onClick={() => onSelectModule(mod.id)}>
                                  <g transform={armBTransform}>
                                    {renderKitchenModulePlanLocal(mod, modH, isSelected)}
                                  </g>
                                  {(() => {
                                    const wallStartAdjustment = bIdx === 0
                                      ? (layoutShape === 'LShape' ? -2 * scale : bridgeWidthPx)
                                      : 0;
                                    const wallY = modY + wallStartAdjustment;
                                    const wallLength = Math.max(0, modH - wallStartAdjustment);
                                    if (wallLength <= 0) return null;
                                    return (
                                      <>
                                        <rect
                                          x={isLeftArm ? armBX : armBackX - wallDepthPx}
                                          y={wallY}
                                          width={wallDepthPx}
                                          height={wallLength}
                                          fill="#22d3ee"
                                          fillOpacity="0.06"
                                          stroke="#22d3ee"
                                          strokeDasharray="3 3"
                                          strokeWidth="1"
                                        />
                                        {/* Shirit LED në Krahun B me vija me ngjyrë të verdhë të zbehtë */}
                                        {mod.hasLedStrip && (
                                          <g data-testid={`top-b-led-strip-${mod.id}`}>
                                            <line
                                              x1={isLeftArm ? armBX + wallDepthPx - 5 * scale : armBackX - wallDepthPx + 5 * scale}
                                              y1={wallY + 3}
                                              x2={isLeftArm ? armBX + wallDepthPx - 5 * scale : armBackX - wallDepthPx + 5 * scale}
                                              y2={wallY + wallLength - 3}
                                              stroke="#fef08a"
                                              strokeWidth={2.5}
                                              strokeLinecap="round"
                                              filter="url(#ledGlow)"
                                            />
                                            <line
                                              x1={isLeftArm ? armBX + wallDepthPx - 5 * scale : armBackX - wallDepthPx + 5 * scale}
                                              y1={wallY + 4}
                                              x2={isLeftArm ? armBX + wallDepthPx - 5 * scale : armBackX - wallDepthPx + 5 * scale}
                                              y2={wallY + wallLength - 4}
                                              stroke="#fef9c3"
                                              strokeWidth={1.2}
                                              strokeDasharray="5 3"
                                            />
                                            <text
                                              x={isLeftArm ? armBX + wallDepthPx - 5 * scale + 6 : armBackX - wallDepthPx + 5 * scale - 6}
                                              y={wallY + wallLength / 2}
                                              fill="#fef08a"
                                              fontSize="7"
                                              fontFamily="monospace"
                                              fontWeight="bold"
                                              textAnchor="middle"
                                              transform={`rotate(${isLeftArm ? -90 : 90} ${isLeftArm ? armBX + wallDepthPx - 5 * scale + 6 : armBackX - wallDepthPx + 5 * scale - 6} ${wallY + wallLength / 2})`}
                                            >
                                              LED
                                            </text>
                                          </g>
                                        )}
                                      </>
                                    );
                                  })()}
                                  <text
                                    x={isLeftArm ? armBX + carcassDepthPx / 2 : armBackX - carcassDepthPx / 2}
                                    y={modY + modH / 2}
                                    fill={isSelected ? '#60a5fa' : '#94a3b8'}
                                    fontSize="9"
                                    fontFamily="monospace"
                                    textAnchor="middle"
                                    transform={`rotate(${isLeftArm ? -90 : 90} ${isLeftArm ? armBX + carcassDepthPx / 2 : armBackX - carcassDepthPx / 2} ${modY + modH / 2})`}
                                  >
                                    B#{bIdx + 1}: {mod.widthCm}cm · {mod.baseType}
                                  </text>
                                </g>
                              );
                            })}
                          </g>
                        );
                      })()}

                      {/* U-Shape Right Arm C */}
                      {layoutShape === 'UShape' && modulesC.length > 0 && (() => {
                        const armCX = paddingX + totalWidthCm * scale - wtDepthPx;
                        let armCYOffset = wtDepthPx;
                        const totalCDepthPx = modulesC.reduce((s, m) => s + m.widthCm, 0) * scale;
                        return (
                          <g>
                            <line
                              x1={armCX + wtDepthPx}
                              y1={0}
                              x2={armCX + wtDepthPx}
                              y2={wtDepthPx + totalCDepthPx + 20}
                              stroke="#71717a"
                              strokeWidth="3"
                            />
                            <g onClick={() => modulesC[0] && onSelectModule(modulesC[0].id)}>
                              <rect
                                x={armCX + wtDepthPx - wallDepthPx}
                                y={wtDepthPx}
                                width={wallDepthPx}
                                height={bridgeWidthPx}
                                fill="#0891b2"
                                fillOpacity="0.22"
                                stroke="#22d3ee"
                                strokeWidth="1.5"
                              />
                              <text
                                x={armCX + wtDepthPx - wallDepthPx / 2}
                                y={wtDepthPx + bridgeWidthPx / 2}
                                fill="#a5f3fc"
                                fontSize="8"
                                fontFamily="monospace"
                                textAnchor="middle"
                                transform={`rotate(90 ${armCX + wtDepthPx - wallDepthPx / 2} ${wtDepthPx + bridgeWidthPx / 2})`}
                              >
                                URË 21 cm
                              </text>
                            </g>
                            <rect
                              x={armCX}
                              y={wtDepthPx}
                              width={wtDepthPx}
                              height={totalCDepthPx}
                              fill="#0f172a"
                              stroke="#334155"
                              strokeWidth="1.5"
                            />
                            {modulesC.map((mod, cIdx) => {
                              const modH = mod.widthCm * scale;
                              const modY = armCYOffset;
                              armCYOffset += modH;
                              const isSelected = mod.id === selectedId;
                              return (
                                <g key={`top_c_${mod.id}`} className="cursor-pointer" onClick={() => onSelectModule(mod.id)}>
                                  <g transform={`translate(${armCX + wtDepthPx}, ${modY}) rotate(90)`}>
                                    {renderKitchenModulePlanLocal(mod, modH, isSelected)}
                                  </g>
                                  {(() => {
                                    const trimBridge = cIdx === 0 ? bridgeWidthPx : 0;
                                    const wallY = modY + trimBridge;
                                    const wallLength = Math.max(0, modH - trimBridge);
                                    if (wallLength <= 0) return null;
                                    return (
                                      <>
                                        <rect
                                          x={armCX + wtDepthPx - wallDepthPx}
                                          y={wallY}
                                          width={wallDepthPx}
                                          height={wallLength}
                                          fill="#22d3ee"
                                          fillOpacity="0.06"
                                          stroke="#22d3ee"
                                          strokeDasharray="3 3"
                                          strokeWidth="1"
                                        />
                                        {/* Shirit LED në Krahun C me vija me ngjyrë të verdhë të zbehtë */}
                                        {mod.hasLedStrip && (
                                          <g data-testid={`top-c-led-strip-${mod.id}`}>
                                            <line
                                              x1={armCX + wtDepthPx - wallDepthPx + 5 * scale}
                                              y1={wallY + 3}
                                              x2={armCX + wtDepthPx - wallDepthPx + 5 * scale}
                                              y2={wallY + wallLength - 3}
                                              stroke="#fef08a"
                                              strokeWidth={2.5}
                                              strokeLinecap="round"
                                              filter="url(#ledGlow)"
                                            />
                                            <line
                                              x1={armCX + wtDepthPx - wallDepthPx + 5 * scale}
                                              y1={wallY + 4}
                                              x2={armCX + wtDepthPx - wallDepthPx + 5 * scale}
                                              y2={wallY + wallLength - 4}
                                              stroke="#fef9c3"
                                              strokeWidth={1.2}
                                              strokeDasharray="5 3"
                                            />
                                            <text
                                              x={armCX + wtDepthPx - wallDepthPx + 5 * scale - 6}
                                              y={wallY + wallLength / 2}
                                              fill="#fef08a"
                                              fontSize="7"
                                              fontFamily="monospace"
                                              fontWeight="bold"
                                              textAnchor="middle"
                                              transform={`rotate(90 ${armCX + wtDepthPx - wallDepthPx + 5 * scale - 6} ${wallY + wallLength / 2})`}
                                            >
                                              LED
                                            </text>
                                          </g>
                                        )}
                                      </>
                                    );
                                  })()}
                                  <text
                                    x={armCX + wtDepthPx / 2}
                                    y={modY + modH / 2}
                                    fill={isSelected ? '#60a5fa' : '#94a3b8'}
                                    fontSize="9"
                                    fontFamily="monospace"
                                    textAnchor="middle"
                                    transform={`rotate(90 ${armCX + wtDepthPx / 2} ${modY + modH / 2})`}
                                  >
                                    C#{cIdx + 1}: {mod.widthCm}cm · {mod.baseType}
                                  </text>
                                </g>
                              );
                            })}
                          </g>
                        );
                      })()}

                      {/* Depth dimension on the left */}
                      <g>
                        <line x1={paddingX - 15} y1={0} x2={paddingX - 15} y2={wtDepthPx} stroke="#64748b" strokeWidth="1" />
                        <line x1={paddingX - 20} y1={0} x2={paddingX - 10} y2={0} stroke="#64748b" strokeWidth="1" />
                        <line x1={paddingX - 20} y1={wtDepthPx} x2={paddingX - 10} y2={wtDepthPx} stroke="#64748b" strokeWidth="1" />
                        <text
                          x={paddingX - 22}
                          y={wtDepthPx / 2 + 4}
                          fill="#94a3b8"
                          fontSize="9"
                          fontFamily="monospace"
                          textAnchor="end"
                        >
                          {worktopDepthCm.toFixed(1)} cm
                        </text>
                      </g>

                      {/* Islands / Peninsulas in Top View */}
                      {islands.length > 0 && (() => {
                        let currentIslandY = wtDepthPx;
                        return islands.map((isl, idx) => {
                          const gapPx = isl.walkwayClearanceCm * scale;
                          const islY = currentIslandY + gapPx;
                          const islW = isl.lengthCm * scale;
                          const islD = isl.depthCm * scale;
                          const islX = paddingX + Math.max(0, (totalWidthCm * scale - islW) / 2);
                          currentIslandY = islY + islD;
                          const isSel = isl.id === selectedId;
                          const overhangPx = isl.seatingSide === 'back' ? isl.seatingOverhangCm * scale : 0;

                          return (
                            <g key={`top_isl_${isl.id}`} className="cursor-pointer" onClick={() => onSelectModule(isl.id)}>
                              {/* Walkway distance indicator */}
                              <line
                                x1={islX + 24}
                                y1={islY - gapPx}
                                x2={islX + 24}
                                y2={islY}
                                stroke={isl.walkwayClearanceCm < 75 ? '#ef4444' : isl.walkwayClearanceCm < 90 ? '#f59e0b' : '#10b981'}
                                strokeDasharray="4 3"
                                strokeWidth="1.2"
                              />
                              <text
                                x={islX + 32}
                                y={islY - gapPx / 2 + 3}
                                fill={isl.walkwayClearanceCm < 75 ? '#f87171' : isl.walkwayClearanceCm < 90 ? '#fbbf24' : '#34d399'}
                                fontSize="9"
                                fontFamily="monospace"
                              >
                                Kalimi: {isl.walkwayClearanceCm} cm
                              </text>

                              {/* Main Island slab */}
                              <rect
                                x={islX}
                                y={islY}
                                width={islW}
                                height={islD}
                                fill={isSel ? '#1e293b' : '#0f172a'}
                                stroke={isSel ? '#f59e0b' : '#64748b'}
                                strokeWidth={isSel ? '2.5' : '1.5'}
                                rx="2"
                              />

                              {/* Seating overhang dashed zone */}
                              {overhangPx > 0 && (
                                <rect
                                  x={islX}
                                  y={islY + islD - overhangPx}
                                  width={islW}
                                  height={overhangPx}
                                  fill="#f59e0b"
                                  fillOpacity="0.08"
                                  stroke="#f59e0b"
                                  strokeDasharray="3 2"
                                  strokeWidth="1"
                                />
                              )}

                              {/* Waterfall edge indicators */}
                              {(isl.waterfall === 'left' || isl.waterfall === 'both') && (
                                <line x1={islX + 3} y1={islY} x2={islX + 3} y2={islY + islD} stroke="#fbbf24" strokeWidth="3" />
                              )}
                              {(isl.waterfall === 'right' || isl.waterfall === 'both') && (
                                <line x1={islX + islW - 3} y1={islY} x2={islX + islW - 3} y2={islY + islD} stroke="#fbbf24" strokeWidth="3" />
                              )}

                              {/* Side open shelf / wine rack markers */}
                              {(isl.hasSideOpenShelf || isl.hasWineRack) && (
                                <rect
                                  x={islX + 4}
                                  y={islY + 4}
                                  width={35 * scale}
                                  height={islD - overhangPx - 8}
                                  fill="url(#cadHatch)"
                                  stroke="#38bdf8"
                                  strokeWidth="1"
                                />
                              )}

                              {/* Island Sink or Hob */}
                              {isl.fixture === 'sink' && (
                                <rect
                                  x={islX + islW / 2 - 38 * scale}
                                  y={islY + 8 * scale}
                                  width={76 * scale}
                                  height={40 * scale}
                                  rx="3"
                                  fill="#0c4a6e"
                                  stroke="#38bdf8"
                                  strokeWidth="1.2"
                                />
                              )}
                              {isl.fixture === 'hob' && (
                                <rect
                                  x={islX + islW / 2 - 38 * scale}
                                  y={islY + 8 * scale}
                                  width={76 * scale}
                                  height={42 * scale}
                                  rx="3"
                                  fill="#18181b"
                                  stroke="#f97316"
                                  strokeWidth="1.2"
                                />
                              )}

                              {/* Island Cylinder Hood circle */}
                              {isl.hoodType === 'island_cylinder' && (
                                <circle
                                  cx={islX + islW / 2}
                                  cy={islY + 29 * scale}
                                  r={20 * scale}
                                  fill="none"
                                  stroke="#94a3b8"
                                  strokeDasharray="4 2"
                                  strokeWidth="1.2"
                                />
                              )}

                              <text
                                x={islX + islW / 2}
                                y={islY + islD / 2}
                                fill={isSel ? '#fbbf24' : '#cbd5e1'}
                                fontSize="10"
                                fontFamily="monospace"
                                fontWeight="bold"
                                textAnchor="middle"
                              >
                                {isl.typeId} #{idx + 1} · {isl.lengthCm}×{isl.depthCm} cm
                              </text>
                            </g>
                          );
                        });
                      })()}

                      {/* Unified CAD 2D Legend Strip */}
                      <CadLegendStrip
                        x={paddingX}
                        y={svgHeight - paddingY - 26}
                        items={kitchenTopLegend}
                        spacingPx={205}
                      />
                    </>
                  );
                })()}
              </g>
            )}
          </svg>
      </div>
      )}

      {/* Interactive Legend Bar with Dynamic Viewport Badges */}
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-t border-zinc-800 text-xs text-zinc-400">
        <div className="flex items-center gap-3 flex-wrap">
          {viewMode === 'side' ? (
            <>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-blue-500"></span>
                <span>Baza: <strong>56cm thellësi × 82cm lartësi</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-amber-500/40 text-amber-300">
                <span className="w-2 h-2 rounded-sm bg-amber-400"></span>
                <span>Plinthi: <strong>Variant B (10×5cm Notch)</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-emerald-400"></span>
                <span>Banak: <strong>3.8cm (60cm total, dalje 2cm)</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-sky-500/30 text-sky-300">
                <span className="w-2 h-2 rounded-sm bg-sky-400"></span>
                <span>Backsplash + LED: <strong>60cm distancë (+145.8cm)</strong></span>
              </div>
            </>
          ) : viewMode === 'preview' ? (
            <>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-amber-500/30 text-amber-300">
                <span className="w-2 h-2 rounded-sm bg-amber-400"></span>
                <span>Dorezat: <strong>Kontroll 3D para 3ds Max</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-sky-500/30 text-sky-300">
                <span className="w-2 h-2 rounded-sm bg-sky-400"></span>
                <span>Kanatat: <strong>Kufijtë e Panelit (Three.js)</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-zinc-400"></span>
                <span>Kliko mbi modul: <strong>Selektim me Raycaster</strong></span>
              </div>
            </>
          ) : viewMode === '3d' ? (
            <>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-blue-500/30 text-blue-300">
                <span className="w-2 h-2 rounded-sm bg-blue-500"></span>
                <span>Orbit: <strong>Butoni i Majtë</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-zinc-400"></span>
                <span>Pan: <strong>Butoni i Djathtë</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-emerald-400"></span>
                <span>Zoom: <strong>Rrota e Mausit</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-amber-500/30 text-amber-300">
                <span className="w-2 h-2 rounded-sm bg-amber-400"></span>
                <span>Format: <strong>{layoutShape === 'Straight' ? 'I Drejtë' : layoutShape === 'LShape' ? 'Në Formë L' : 'Në Formë U'}</strong></span>
              </div>
            </>
          ) : viewMode === 'top' ? (
            <>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-blue-500"></span>
                <span>Thellësi Banaku: <strong>{KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm} cm</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-zinc-600"></span>
                <span>Thellësi Karkase: <strong>{KITCHEN_PRODUCTION_STANDARDS.baseDepthCm} cm</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-cyan-400"></span>
                <span>Projekti: <strong>Krahët {layoutShape === 'Straight' ? 'A' : layoutShape === 'LShape' ? 'A + B (90°)' : 'A + B + C (U-Shape)'}</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-yellow-500/30 text-yellow-200">
                <span className="w-2 h-2 rounded-sm bg-yellow-200"></span>
                <span>Shiritat LED: <strong>Vija e verdhë e zbehtë (35cm)</strong></span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-zinc-600"></span>
                <span>Bazat: <strong>0–82 cm</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-amber-400"></span>
                <span>Pllakë: <strong>82–85.8 cm ({worktopThicknessCm}cm)</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-blue-500/30 text-blue-300">
                <span className="w-2 h-2 rounded-sm bg-sky-400"></span>
                <span>Backsplash: <strong>85.8–145.8 cm (60cm)</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-yellow-500/30 text-yellow-200">
                <span className="w-2 h-2 rounded-sm bg-yellow-200"></span>
                <span>Shiritat LED: <strong>Vija e verdhë e zbehtë</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                <span className="w-2 h-2 rounded-sm bg-blue-500"></span>
                <span>Të Sipërme: <strong>145.8–217.8 cm (72cm)</strong></span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-emerald-500/30 text-emerald-300">
                <span className="w-2 h-2 rounded-sm bg-emerald-400"></span>
                <span>Tavani: <strong>{ceilingHeightCm} cm ({Math.round(ceilingHeightCm * 10)} mm)</strong></span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span>
            {viewMode === 'side'
              ? 'Prerje Tërthore CAD 2D · Pamje Anësore'
              : viewMode === 'preview'
              ? 'Preview Mode 3D · Kontrolli i Dorezave'
              : viewMode === '3d'
              ? 'Autodesk 3ds Max Viewport 3D'
              : viewMode === 'top'
              ? `Planimetri CAD 2D · 1cm = ${effectiveScalePxPerCm.toFixed(2)}px · Skala ${Math.round(zoomLevel * 100)}%`
              : `Skicë CAD 2D · 1cm = ${effectiveScalePxPerCm.toFixed(2)}px · Fit ${Math.round(viewportScale.fitRatio * 100)}% · Skala ${Math.round(zoomLevel * 100)}%`}
          </span>
        </div>
      </div>
    </div>
  );
};

// Helper: Door style SVG overlay
function renderDoorStyleOverlay(x: number, y: number, w: number, h: number, style: DoorStyle) {
  if (style === 'Flat' || w < 14 || h < 18) return null;

  if (style === 'Shaker') {
    return (
      <rect
        x={x + 6}
        y={y + 6}
        width={w - 12}
        height={h - 12}
        fill="none"
        stroke="#64748b"
        strokeWidth="1"
        strokeOpacity="0.7"
      />
    );
  }

  if (style === 'Classic') {
    return (
      <g>
        <rect
          x={x + 6}
          y={y + 6}
          width={w - 12}
          height={h - 12}
          fill="none"
          stroke="#94a3b8"
          strokeWidth="1"
          strokeOpacity="0.75"
        />
        {w > 26 && h > 28 && (
          <rect
            x={x + 11}
            y={y + 11}
            width={w - 22}
            height={h - 22}
            fill="none"
            stroke="#64748b"
            strokeWidth="0.9"
            strokeOpacity="0.65"
          />
        )}
      </g>
    );
  }

  if (style === 'FramedGlass') {
    return (
      <g>
        <rect
          x={x + 5}
          y={y + 5}
          width={w - 10}
          height={h - 10}
          fill="#0284c7"
          fillOpacity="0.12"
          stroke="#38bdf8"
          strokeWidth="1.1"
        />
        <rect
          x={x + 5}
          y={y + 5}
          width={w - 10}
          height={h - 10}
          fill="url(#glassHatch)"
        />
      </g>
    );
  }

  if (style === 'Slatted' || style === 'Fluted') {
    const step = style === 'Fluted' ? 5 : 7;
    const count = Math.max(2, Math.floor((w - 8) / step));
    return (
      <g stroke="#64748b" strokeWidth={style === 'Fluted' ? '0.9' : '1.3'} strokeOpacity="0.5">
        {Array.from({ length: count }).map((_, i) => {
          const lx = x + 4 + (i * (w - 8)) / Math.max(1, count - 1);
          return <line key={i} x1={lx} y1={y + 3} x2={lx} y2={y + h - 3} />;
        })}
      </g>
    );
  }

  return null;
}

// Helper: Door handle SVG
function renderHandle(
  x: number,
  y: number,
  handleType: HandleType,
  isLeft: boolean,
  bounds?: { minY: number; maxY: number; minX?: number; maxX?: number; leafW?: number },
  surface: KitchenHandleSurface = 'base_door'
) {
  if (handleType === 'None') return null;

  const clampY = (topY: number, h: number) => {
    if (!bounds) return topY;
    const maxTop = Math.max(bounds.minY, bounds.maxY - h);
    return Math.min(maxTop, Math.max(bounds.minY, topY));
  };

  if (handleType === 'LinearBar') {
    const h = bounds ? Math.min(22, Math.max(8, bounds.maxY - bounds.minY)) : 22;
    const ry = clampY(y, h);
    return (
      <rect
        x={isLeft ? x : x - 4}
        y={ry}
        width={4}
        height={h}
        rx="1"
        fill="#e2e8f0"
        stroke="#475569"
        strokeWidth="0.5"
      />
    );
  }

  if (handleType === 'Knob') {
    const cy = bounds ? Math.min(bounds.maxY - 4, Math.max(bounds.minY + 4, y + 8)) : y + 8;
    return <circle cx={x} cy={cy} r="3.2" fill="#e2e8f0" stroke="#475569" strokeWidth="0.8" />;
  }

  if (handleType === 'ProfileIncaso') {
    const orient = getEffectiveHandleOrientation('ProfileIncaso', surface);
    if (orient === 'horizontal') {
      const leafW = bounds?.leafW ?? (bounds?.minX !== undefined && bounds?.maxX !== undefined ? bounds.maxX - bounds.minX + 4 : 36);
      const barW = Math.max(12, leafW - 4);
      const centerX =
        bounds?.minX !== undefined && bounds?.maxX !== undefined
          ? (bounds.minX + bounds.maxX) / 2
          : x;
      const isBottomLip = surface === 'wall_door' || surface === 'lift_up';
      const barY = bounds
        ? isBottomLip
          ? bounds.maxY - 3
          : bounds.minY - 2
        : y;
      return (
        <rect
          x={centerX - barW / 2}
          y={barY}
          width={barW}
          height={3.2}
          rx="0.5"
          fill="#cbd5e1"
          stroke="#64748b"
          strokeWidth="0.6"
        />
      );
    }
    const h = bounds ? Math.min(30, Math.max(10, bounds.maxY - bounds.minY)) : 30;
    const ry = clampY(y - 4, h);
    return (
      <rect
        x={isLeft ? x - 1 : x - 2}
        y={ry}
        width={3}
        height={h}
        rx="0.5"
        fill="#cbd5e1"
        stroke="#64748b"
        strokeWidth="0.6"
      />
    );
  }

  if (handleType === 'FingerPull') {
    const orient = getEffectiveHandleOrientation('FingerPull', surface);
    if (orient === 'horizontal') {
      const leafW = bounds?.leafW ?? (bounds?.minX !== undefined && bounds?.maxX !== undefined ? bounds.maxX - bounds.minX + 4 : 32);
      const barW = Math.min(32, Math.max(12, leafW * 0.45));
      const centerX =
        bounds?.minX !== undefined && bounds?.maxX !== undefined
          ? (bounds.minX + bounds.maxX) / 2
          : x;
      const isBottomLip = surface === 'wall_door' || surface === 'lift_up';
      const ly = bounds
        ? isBottomLip
          ? bounds.maxY - 1.5
          : bounds.minY + 1
        : y;
      return (
        <line
          x1={centerX - barW / 2}
          y1={ly}
          x2={centerX + barW / 2}
          y2={ly}
          stroke="#94a3b8"
          strokeWidth="3"
          strokeLinecap="round"
        />
      );
    }
    const ly = bounds ? Math.min(bounds.maxY - 2, Math.max(bounds.minY + 2, y)) : y;
    return (
      <line
        x1={x - 8}
        y1={ly}
        x2={x + 8}
        y2={ly}
        stroke="#94a3b8"
        strokeWidth="3"
        strokeLinecap="round"
      />
    );
  }

  if (handleType === 'GolaProfile') {
    const ry = clampY(y - 8, 3.5);
    return (
      <rect
        x={x - 10}
        y={ry}
        width={20}
        height={3.5}
        fill="#1e293b"
        stroke="#0284c7"
        strokeWidth="0.9"
      />
    );
  }

  return null;
}

// Helper: Drawer handle SVG
function renderDrawerHandle(
  cx: number,
  cy: number,
  widthPx: number,
  handleType: HandleType,
  topEdgeY?: number
) {
  if (handleType === 'None') return null;

  if (handleType === 'LinearBar') {
    const handleW = Math.min(widthPx * 0.4, 50);
    return (
      <rect
        x={cx - handleW / 2}
        y={cy - 2}
        width={handleW}
        height={4}
        rx="1"
        fill="#f1f5f9"
        stroke="#334155"
        strokeWidth="0.5"
      />
    );
  }

  if (handleType === 'Knob') {
    return <circle cx={cx} cy={cy} r="3.2" fill="#f1f5f9" stroke="#334155" strokeWidth="0.8" />;
  }

  if (handleType === 'FingerPull') {
    const w = Math.min(widthPx * 0.45, 36);
    const py = topEdgeY !== undefined ? topEdgeY + 2.5 : cy - 8;
    return (
      <rect
        x={cx - w / 2}
        y={py}
        width={w}
        height={3}
        rx="1.5"
        fill="#94a3b8"
        stroke="#e2e8f0"
        strokeWidth="0.4"
      />
    );
  }

  if (handleType === 'ProfileIncaso' || handleType === 'GolaProfile') {
    const w = widthPx - 8;
    const lineY = topEdgeY !== undefined ? topEdgeY + 2.5 : cy - 6;
    return (
      <line
        x1={cx - w / 2}
        y1={lineY}
        x2={cx + w / 2}
        y2={lineY}
        stroke={handleType === 'GolaProfile' ? '#0284c7' : '#cbd5e1'}
        strokeWidth="2.8"
        strokeLinecap="square"
      />
    );
  }

  return null;
}


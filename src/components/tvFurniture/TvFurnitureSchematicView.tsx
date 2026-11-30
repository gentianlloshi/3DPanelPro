/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CABINET_MATERIALS } from '../../types/kitchen';
import {
  TV_FURNITURE_PRODUCTION_STANDARDS,
  TV_SCREEN_DIMENSIONS_CM,
  TvFurnitureConfig,
  computeTvScreenBounds,
} from '../../types/tvFurniture';
import {
  CAD_2D_STANDARD,
  TV_FURNITURE_2D_BLUEPRINT,
  computeNonClippingSvgHeight,
  computeUniformShelfPositions,
  getCadHdfThicknessCm,
  type Cad2dLegendItemSpec,
} from '../../services/cad2dStandard';
import { export2dSvgToPdf } from '../../services/pdfExport';
import {
  CadDoorSwingPlan,
  CadDrawerBoxPlan,
  CadLegendStrip,
  CadModuleSideSelector,
  CadSvgDefs,
  CadWallAndFloorDatum,
} from '../cad/Cad2dPrimitives';
import { ErrorBoundary } from '../ErrorBoundary';
import { TvFurnitureThreeView } from './TvFurnitureThreeView';
import { UnifiedHandlePreview3D } from '../preview/UnifiedHandlePreview3D';
import {
  collectTvFurniturePanelAndHandleSpecs,
  buildTvFurnitureGhostCarcass,
} from '../../services/tvFurnitureHandleHelpers';
import {
  ArrowUpFromLine,
  Box,
  Eye,
  EyeOff,
  FileDown,
  Grid3x3,
  Layers,
  PanelRightClose,
  PanelRightOpen,
  Scissors,
  Sparkles,
  Sun,
} from 'lucide-react';

interface TvFurnitureSchematicViewProps {
  config: TvFurnitureConfig;
  selectedBayId: string | null;
  onSelectBay: (id: string | null) => void;
  doorsHidden?: boolean;
  doorsOpen?: boolean;
  onToggleDoorsHidden?: (next: boolean) => void;
  onToggleDoorsOpen?: (next: boolean) => void;
  isInspectorOpen?: boolean;
  onToggleInspector?: () => void;
  export2dPdfRef?: React.MutableRefObject<(() => Promise<void>) | null>;
}

const TV_LEGEND_ITEMS: Cad2dLegendItemSpec[] = [
  {
    id: 'swing',
    kind: 'arc',
    color: CAD_2D_STANDARD.palette.swingArcStroke,
    label: 'Hapja e kanatave 90°',
  },
  {
    id: 'drawer',
    kind: 'dashedRect',
    color: CAD_2D_STANDARD.palette.drawerAccent,
    label: 'Kutia e sirtarit / Flip-Down',
  },
  {
    id: 'upper',
    kind: 'dashedLine',
    color: '#60a5fa',
    label: 'Projektimi i dollapëve sipër',
  },
  {
    id: 'divider',
    kind: 'solidRect',
    color: CAD_2D_STANDARD.palette.hdfFill,
    label: 'Anësore 1.8 cm & Shpina 0.4 cm',
  },
];

export const TvFurnitureSchematicView: React.FC<TvFurnitureSchematicViewProps> = ({
  config,
  selectedBayId,
  onSelectBay,
  doorsHidden: controlledDoorsHidden,
  doorsOpen: controlledDoorsOpen,
  onToggleDoorsHidden,
  onToggleDoorsOpen,
  isInspectorOpen = true,
  onToggleInspector,
  export2dPdfRef,
}) => {
  const [viewMode, setViewMode] = useState<'front' | 'top' | 'side' | '3d' | 'preview'>('front');
  const tvInspection = useMemo(() => collectTvFurniturePanelAndHandleSpecs(config), [config]);
  const [xrayInterior, setXrayInterior] = useState(true);
  const [localDoorsHidden, setLocalDoorsHidden] = useState(false);
  const [localDoorsOpen, setLocalDoorsOpen] = useState(false);
  const doorsHidden = controlledDoorsHidden ?? localDoorsHidden;
  const doorsOpen = controlledDoorsOpen ?? localDoorsOpen;
  const handleToggleDoorsHidden = onToggleDoorsHidden ?? setLocalDoorsHidden;
  const handleToggleDoorsOpen = onToggleDoorsOpen ?? setLocalDoorsOpen;
  const [ambientIntensity, setAmbientIntensity] = useState(1.0);
  const [edgedFaces, setEdgedFaces] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pendingExternalExport, setPendingExternalExport] = useState<'front' | null>(null);
  const externalExportPromiseRef = useRef<{
    resolve: () => void;
    reject: (err: unknown) => void;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const is2dMode = viewMode !== '3d' && viewMode !== 'preview';

  const scale = CAD_2D_STANDARD.scales.moduleBaselinePxPerCm;
  const hdfCm = getCadHdfThicknessCm('tv_furniture'); // 0.4 cm
  const S = TV_FURNITURE_PRODUCTION_STANDARDS;
  const tCm = S.carcassThicknessCm;
  const tPx = tCm * scale;
  const screen = TV_SCREEN_DIMENSIONS_CM[config.tvScreenSizeInch] ?? TV_SCREEN_DIMENSIONS_CM[65];
  const bounds = computeTvScreenBounds(config);

  const frontSvgWidth = Math.max(920, config.widthCm * scale + 200);
  const frontHeightCalc = computeNonClippingSvgHeight({
    maxVerticalCm: Math.max(config.heightCm, 265),
    scale,
    topHeaderMarginPx: 42,
    bottomRulerAndLegendMarginPx: 88,
    minBandHeightPx: 640,
  });
  const frontSvgHeight = frontHeightCalc.totalHeightPx;

  const topSvgWidth = Math.max(940, config.widthCm * scale + 240);
  const topSvgHeight = Math.max(460, config.depthCm * scale + 290);

  const sideSvgWidth = 940;
  const sideHeightCalc = computeNonClippingSvgHeight({
    maxVerticalCm: Math.max(config.heightCm, 265),
    scale,
    topHeaderMarginPx: 68,
    bottomRulerAndLegendMarginPx: 98,
    minBandHeightPx: 650,
  });
  const sideSvgHeight = sideHeightCalc.totalHeightPx;

  const exportSvgForMode = async (targetView: 'front' | 'top' | 'side') => {
    if (!svgRef.current) {
      throw new Error('Pamja 2D nuk u gjet për eksport.');
    }
    const w = targetView === 'front' ? frontSvgWidth : targetView === 'top' ? topSvgWidth : sideSvgWidth;
    const h = targetView === 'front' ? frontSvgHeight : targetView === 'top' ? topSvgHeight : sideSvgHeight;
    await export2dSvgToPdf(svgRef.current, {
      viewKind: targetView,
      viewTitle: `${TV_FURNITURE_2D_BLUEPRINT.titleSq} — ${
        targetView === 'front' ? 'Pamja Ballore' : targetView === 'top' ? 'Pamja nga Lart' : 'Pamja Anësore'
      }`,
      subtitle: `Gjerësia: ${config.widthCm} cm · Lartësia: ${config.heightCm} cm · TV ${config.tvScreenSizeInch}" · HDF ${hdfCm * 10} mm`,
      filename: `3DPanel_MobiljeTV_2D_${targetView}_${new Date().toISOString().slice(0, 10)}.pdf`,
      widthPx: w,
      heightPx: h,
    });
  };

  const handleExportPdf = async () => {
    if (!svgRef.current || viewMode === '3d' || viewMode === 'preview') return;
    setIsExportingPdf(true);
    try {
      await exportSvgForMode(viewMode as 'front' | 'side' | 'top');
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
      setIsExportingPdf(true);
      if (is2dMode && svgRef.current) {
        try {
          await exportSvgForModeRef.current(viewMode as 'front' | 'top' | 'side');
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
  }, [export2dPdfRef, viewMode, is2dMode]);

  const carcassMat = CABINET_MATERIALS[config.carcassMaterial] ?? CABINET_MATERIALS.MatteAnthracite;
  const frontMat = CABINET_MATERIALS[config.frontMaterial] ?? CABINET_MATERIALS.OakWood;
  const slatsMat = CABINET_MATERIALS[config.slatsMaterial] ?? CABINET_MATERIALS.WalnutWood;

  const activeSideBay =
    config.lowboardBays.find((b) => b.id === selectedBayId) ?? config.lowboardBays[0];

  const activeSvgMode = !is2dMode ? 'front' : viewMode;
  const viewBoxW =
    activeSvgMode === 'front'
      ? frontSvgWidth
      : activeSvgMode === 'top'
        ? topSvgWidth
        : sideSvgWidth;
  const viewBoxH =
    activeSvgMode === 'front'
      ? frontSvgHeight
      : activeSvgMode === 'top'
        ? topSvgHeight
        : sideSvgHeight;

  return (
    <div className="relative w-full h-full bg-zinc-950 rounded-xl border border-zinc-800 overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="px-2.5 sm:px-3 py-1.5 bg-zinc-900/90 border-b border-zinc-800 flex items-center justify-between gap-1.5 sm:gap-2 flex-wrap shrink-0">
        <div
          className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
          role="tablist"
          aria-label="Pamjet e Mobiljes TV"
        >
          {(
            [
              ['front', 'Pamja Ballore', Layers],
              ['top', 'Pamja nga Lart', ArrowUpFromLine],
              ['side', 'Pamja Anësore (Prerje)', Scissors],
              ['preview', 'Preview Mode (Dorezat 3D)', Sparkles],
              ['3d', 'Skena 3D', Box],
            ] as const
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                viewMode === mode
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {viewMode === 'front' && (
            <button
              type="button"
              onClick={() => setXrayInterior((v) => !v)}
              aria-pressed={xrayInterior}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                xrayInterior
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300'
              }`}
            >
              {xrayInterior ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{xrayInterior ? 'X-Ray Brendësia' : 'Pamje me Dyer'}</span>
            </button>
          )}

          {viewMode === '3d' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <label
                htmlFor="tv-ambient-light"
                className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded-lg border bg-zinc-950 border-zinc-800 text-zinc-300 whitespace-nowrap shrink-0"
                title="Rregullo intensitetin e dritës së ambientit në skenën 3D"
              >
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Ambient</span>
                <input
                  id="tv-ambient-light"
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
                className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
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

          {is2dMode && (
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>{isExportingPdf ? 'Po eksportohet...' : 'Eksporto PDF 2D'}</span>
            </button>
          )}

          {onToggleInspector && (
            <button
              type="button"
              onClick={onToggleInspector}
              aria-pressed={isInspectorOpen}
              aria-label={isInspectorOpen ? 'Fshih Inspektorin' : 'Shfaq Inspektorin'}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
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

      {/* Viewport */}
      <div className="flex-1 min-h-[300px] sm:min-h-[380px] lg:min-h-0 overflow-auto bg-zinc-950">
        {viewMode === 'preview' && (
          <ErrorBoundary resetKey={viewMode} fallbackTitle="Preview Mode 3D e Mobiljes TV u ndërpre">
            <UnifiedHandlePreview3D
              title="Preview Mode 3D (Mobilje TV)"
              subtitle="Inspektim i qartë i dorezave dhe kufijve të hapjes së kanatave/sirtarëve"
              vertical="tvFurniture"
              config={config}
              handles={tvInspection.handles}
              panels={tvInspection.panels}
              customSceneBuilder={(root, opts) =>
                buildTvFurnitureGhostCarcass(root, config, opts)
              }
              doorsHidden={doorsHidden}
              doorsOpen={doorsOpen}
              onToggleDoorsHidden={handleToggleDoorsHidden}
              onToggleDoorsOpen={handleToggleDoorsOpen}
              ambientIntensity={ambientIntensity}
              edgedFaces={edgedFaces}
              exportFilenamePrefix="MobiljeTV_Preview3D"
            />
          </ErrorBoundary>
        )}

        {viewMode === '3d' && (
          <ErrorBoundary resetKey={viewMode} fallbackTitle="Pamja 3D e Mobiljes TV u ndërpre">
            <TvFurnitureThreeView
              config={config}
              selectedBayId={selectedBayId}
              onSelectBay={onSelectBay}
              doorsHidden={doorsHidden}
              doorsOpen={doorsOpen}
              onToggleDoorsHidden={handleToggleDoorsHidden}
              onToggleDoorsOpen={handleToggleDoorsOpen}
              ambientIntensity={ambientIntensity}
              edgedFaces={edgedFaces}
            />
          </ErrorBoundary>
        )}

        {(is2dMode || pendingExternalExport === 'front') && (
          <div
            aria-hidden={!is2dMode ? true : undefined}
            className={
              is2dMode
                ? 'w-full h-full'
                : 'fixed -left-[10000px] top-0 pointer-events-none opacity-0 overflow-hidden'
            }
          >
            <svg
              ref={svgRef}
              viewBox={`0 0 ${viewBoxW} ${viewBoxH}`}
              onClick={(e) => {
                if (e.target === e.currentTarget && selectedBayId) {
                  onSelectBay(null);
                }
              }}
              className="w-full h-full min-h-[300px] sm:min-h-[380px] select-none"
            >
              <CadSvgDefs includeLedGlowFilter />
              <rect
                width="100%"
                height="100%"
                fill={CAD_2D_STANDARD.palette.canvasBg}
                onClick={() => {
                  if (selectedBayId) onSelectBay(null);
                }}
              />

              {/* FRONT VIEW */}
              {activeSvgMode === 'front' && (() => {
                const startX = 95;
                const floorY = Math.max(580, frontSvgHeight - 70);
                const ceilingY = Math.max(24, floorY - config.heightCm * scale);
                const totalWPx = config.widthCm * scale;
                const lbTopY = floorY - config.lowboardHeightCm * scale;
                const plinthPx = config.plinthHeightCm * scale;
                const upperH = config.hasUpperCabinets ? config.upperCabinetHeightCm : 0;
                const upperTopY = floorY - config.heightCm * scale;
                const upperBottomY = upperTopY + upperH * scale;
                const acousticTopY = config.hasUpperCabinets ? upperBottomY : ceilingY;
                const acousticH = Math.max(40, lbTopY - acousticTopY);

                let curX = startX;
                let curUpX = startX;

                return (
                  <g data-testid="tv-front-view">
                    <text x={startX} y={24} fill="#a1a1aa" fontSize="11" fontWeight="700">
                      MOBILJE TV BALLORE · {config.widthCm} × {config.heightCm} cm · TV {config.tvScreenSizeInch}" ({screen.widthCm}×{screen.heightCm} cm)
                    </text>

                    {/* Ceiling & Floor lines */}
                    <line
                      x1={startX - 24}
                      y1={ceilingY}
                      x2={startX + totalWPx + 24}
                      y2={ceilingY}
                      stroke={CAD_2D_STANDARD.palette.ceilingStroke}
                      strokeDasharray="6 4"
                      strokeWidth={1}
                    />
                    <text x={startX - 20} y={Math.max(14, ceilingY - 5)} fill="#71717a" fontSize="9">
                      Tavani {config.heightCm} cm
                    </text>
                    <line
                      x1={startX - 24}
                      y1={floorY}
                      x2={startX + totalWPx + 24}
                      y2={floorY}
                      stroke={CAD_2D_STANDARD.palette.floorStroke}
                      strokeWidth={1.6}
                    />

                    {/* Acoustic Slats Wall Zone */}
                    {config.hasAcousticSlats && (() => {
                      const zoneW = Math.min(config.widthCm, config.acousticZoneWidthCm) * scale;
                      const zoneX = startX + (totalWPx - zoneW) / 2;
                      const pitchPx = ((S.slatWidthMm + S.slatGapMm) / 10) * scale;
                      const count = Math.max(6, Math.floor(zoneW / pitchPx));
                      return (
                        <g data-testid="tv-front-acoustic-panel">
                          <rect
                            x={zoneX}
                            y={acousticTopY}
                            width={zoneW}
                            height={acousticH}
                            fill="#111827"
                            data-print-fill="#f1f5f9"
                            stroke="#3f3f46"
                            strokeWidth={1}
                          />
                          {Array.from({ length: count }).map((_, si) => (
                            <rect
                              key={`f-slat-${si}`}
                              x={zoneX + si * pitchPx + 2}
                              y={acousticTopY + 1}
                              width={(S.slatWidthMm / 10) * scale}
                              height={Math.max(10, acousticH - 2)}
                              fill={slatsMat.colorHex}
                              fillOpacity={0.58}
                            />
                          ))}
                          {config.hasLedBacklight && (
                            <>
                              <line x1={zoneX - 2} y1={acousticTopY + 2} x2={zoneX - 2} y2={lbTopY - 2} stroke="#fbbf24" strokeWidth={2.5} />
                              <line x1={zoneX + zoneW + 2} y1={acousticTopY + 2} x2={zoneX + zoneW + 2} y2={lbTopY - 2} stroke="#fbbf24" strokeWidth={2.5} />
                            </>
                          )}
                        </g>
                      );
                    })()}

                    {/* TV Screen Contour + Center Line */}
                    {(() => {
                      const tvW = screen.widthCm * scale;
                      const tvH = screen.heightCm * scale;
                      const tvX = startX + (totalWPx - tvW) / 2;
                      const tvY = Math.max(10, floorY - bounds.tvTopCm * scale);
                      const tvCenterY = floorY - config.tvMountCenterYCm * scale;
                      return (
                        <g data-testid="tv-front-screen">
                          {config.hasLedBacklight && (
                            <rect
                              x={tvX - 4}
                              y={tvY - 4}
                              width={tvW + 8}
                              height={tvH + 8}
                              rx={4}
                              fill="none"
                              stroke="#fbbf24"
                              strokeWidth={2}
                              strokeDasharray="4 2"
                            />
                          )}
                          <rect
                            x={tvX}
                            y={tvY}
                            width={tvW}
                            height={tvH}
                            rx={3}
                            fill="#0f172a"
                            data-print-fill="#e2e8f0"
                            stroke="#38bdf8"
                            strokeWidth={1.8}
                          />
                          <line x1={tvX + 6} y1={tvCenterY} x2={tvX + tvW - 6} y2={tvCenterY} stroke="#38bdf8" strokeDasharray="4 3" strokeWidth={0.8} opacity={0.6} />
                          <text x={tvX + tvW / 2} y={tvCenterY - 6} textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700" fontFamily="monospace">
                            TV {config.tvScreenSizeInch}" ({screen.widthCm}×{screen.heightCm} cm)
                          </text>
                          <text x={tvX + tvW / 2} y={tvCenterY + 10} textAnchor="middle" fill="#7dd3fc" fontSize="9.5" fontFamily="monospace">
                            Qendra ergonomike H = {config.tvMountCenterYCm} cm
                          </text>
                        </g>
                      );
                    })()}

                    {/* Upper Cabinets */}
                    {config.hasUpperCabinets && config.upperBays.map((ub) => {
                      const uwPx = ub.widthCm * scale;
                      const uhPx = config.upperCabinetHeightCm * scale;
                      const ux = curUpX;
                      curUpX += uwPx;
                      const isSel = ub.id === selectedBayId;
                      return (
                        <g
                          key={ub.id}
                          onClick={() => onSelectBay(ub.id)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={ux}
                            y={upperTopY}
                            width={uwPx}
                            height={uhPx}
                            fill={ub.kind === 'GlassVitrine' ? '#0284c7' : xrayInterior || ub.kind === 'OpenShelf' ? carcassMat.colorHex : frontMat.colorHex}
                            fillOpacity={ub.kind === 'GlassVitrine' ? 0.22 : xrayInterior || ub.kind === 'OpenShelf' ? 0.3 : 0.72}
                            stroke={isSel ? '#38bdf8' : '#71717a'}
                            strokeWidth={isSel ? 2.2 : 1.2}
                          />
                          {(xrayInterior || ub.kind === 'OpenShelf' || ub.kind === 'GlassVitrine') &&
                            computeUniformShelfPositions(upperTopY + tPx, upperTopY + uhPx - tPx, ub.shelfCount).map((sy, si) => (
                              <line
                                key={`u-sh-${si}`}
                                x1={ux + 2}
                                y1={sy}
                                x2={ux + uwPx - 2}
                                y2={sy}
                                stroke={ub.kind === 'GlassVitrine' ? '#38bdf8' : '#94a3b8'}
                                strokeWidth={1.2}
                              />
                            ))}
                          {ub.hasLedStrip && (
                            <line x1={ux + 4} y1={upperTopY + uhPx + 3} x2={ux + uwPx - 4} y2={upperTopY + uhPx + 3} stroke="#fbbf24" strokeWidth={2} />
                          )}
                          <text x={ux + uwPx / 2} y={Math.max(12, upperTopY - 5)} textAnchor="middle" fill="#a1a1aa" fontSize="8.5" fontFamily="monospace">
                            {ub.widthCm} cm
                          </text>
                        </g>
                      );
                    })}

                    {/* Lowboard Plinth */}
                    {plinthPx > 0 && (
                      <rect
                        x={startX + 4}
                        y={floorY - plinthPx}
                        width={totalWPx - 8}
                        height={plinthPx}
                        fill="#18181b"
                        stroke="#52525b"
                        strokeWidth={1}
                      />
                    )}

                    {/* Lowboard Bays */}
                    {config.lowboardBays.map((bay, idx) => {
                      const bwPx = bay.widthCm * scale;
                      const bodyPx = (config.lowboardHeightCm - config.plinthHeightCm) * scale;
                      const bx = curX;
                      curX += bwPx;
                      const isSel = bay.id === selectedBayId;
                      return (
                        <g
                          key={bay.id}
                          onClick={() => onSelectBay(bay.id)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={bx}
                            y={lbTopY}
                            width={bwPx}
                            height={bodyPx}
                            fill={xrayInterior || bay.kind === 'OpenMediaShelf' ? carcassMat.colorHex : frontMat.colorHex}
                            fillOpacity={xrayInterior || bay.kind === 'OpenMediaShelf' ? 0.32 : 0.75}
                            stroke={isSel ? '#38bdf8' : '#a1a1aa'}
                            strokeWidth={isSel ? 2.2 : 1.2}
                          />

                          {/* Cable Grommet indicator */}
                          {bay.hasCableGrommet && (
                            <circle cx={bx + bwPx / 2} cy={lbTopY + 5} r={3.2} fill="#38bdf8" stroke="#09090b" strokeWidth={1} />
                          )}

                          {xrayInterior || bay.kind === 'OpenMediaShelf' ? (
                            <>
                              {bay.kind === 'Drawers' &&
                                Array.from({ length: Math.max(1, bay.drawerCount) }).map((_, di) => {
                                  const dH = (bodyPx - 6) / Math.max(1, bay.drawerCount);
                                  return (
                                    <rect
                                      key={`f-drw-${di}`}
                                      x={bx + 4}
                                      y={lbTopY + 3 + di * dH}
                                      width={Math.max(8, bwPx - 8)}
                                      height={Math.max(8, dH - 2)}
                                      fill="#fbbf24"
                                      fillOpacity={0.12}
                                      stroke="#fbbf24"
                                      strokeWidth={1}
                                      strokeDasharray="3 2"
                                    />
                                  );
                                })}
                              {bay.kind === 'DropDownDoor' && (
                                <path
                                  d={`M ${bx + 4} ${lbTopY + 4} L ${bx + bwPx / 2} ${lbTopY + bodyPx - 4} L ${bx + bwPx - 4} ${lbTopY + 4}`}
                                  fill="none"
                                  stroke="#38bdf8"
                                  strokeDasharray="3 2"
                                  strokeWidth={1}
                                />
                              )}
                              {computeUniformShelfPositions(lbTopY + tPx, lbTopY + bodyPx - tPx, bay.shelfCount).map((sy, si) => (
                                <line key={`lb-sh-${si}`} x1={bx + 3} y1={sy} x2={bx + bwPx - 3} y2={sy} stroke="#94a3b8" strokeWidth={1.3} />
                              ))}
                            </>
                          ) : (
                            <>
                              {bay.kind === 'HingedDoors' && bay.widthCm >= 70 && (
                                <line x1={bx + bwPx / 2} y1={lbTopY + 2} x2={bx + bwPx / 2} y2={lbTopY + bodyPx - 2} stroke="#27272a" strokeWidth={1.2} />
                              )}
                              {config.handleType !== 'None' && (
                                <rect
                                  x={bx + bwPx / 2 - 12}
                                  y={lbTopY + 8}
                                  width={24}
                                  height={3}
                                  rx={1}
                                  fill="#e2e8f0"
                                />
                              )}
                            </>
                          )}

                          <text
                            x={bx + bwPx / 2}
                            y={floorY + 18}
                            textAnchor="middle"
                            fill="#e4e4e7"
                            fontSize="9.5"
                            fontFamily="monospace"
                          >
                            #{idx + 1} · {bay.widthCm} cm
                          </text>
                        </g>
                      );
                    })}

                    {/* Total Width Dimension */}
                    <g>
                      <line x1={startX} y1={floorY + 34} x2={startX + totalWPx} y2={floorY + 34} stroke="#38bdf8" strokeWidth={1} />
                      <line x1={startX} y1={floorY + 28} x2={startX} y2={floorY + 40} stroke="#38bdf8" strokeWidth={1} />
                      <line x1={startX + totalWPx} y1={floorY + 28} x2={startX + totalWPx} y2={floorY + 40} stroke="#38bdf8" strokeWidth={1} />
                      <text x={startX + totalWPx / 2} y={floorY + 48} textAnchor="middle" fill="#7dd3fc" fontSize="10" fontFamily="monospace">
                        Gjerësia Totale: {config.widthCm} cm · Lowboard H={config.lowboardHeightCm} cm
                      </text>
                    </g>
                  </g>
                );
              })()}

              {/* TOP PLAN VIEW */}
              {activeSvgMode === 'top' && (() => {
                const startX = 95;
                const startY = 86;
                const wPx = config.widthCm * scale;
                const dPx = config.depthCm * scale;
                const upDPx = config.upperCabinetDepthCm * scale;
                let curX = startX;

                return (
                  <g data-testid="tv-top-view">
                    <text x={startX} y={28} fill="#e4e4e7" fontSize="12" fontWeight="700">
                      PAMJA NGA LART (Planimetria Teknike e Mobiljes TV — Listelat, Sirtarët &amp; Dollapët e Sipërm)
                    </text>

                    {/* Structural back wall */}
                    <rect x={startX - 18} y={startY - 22} width={wPx + 36} height={22} fill="url(#wallBrickHatch)" stroke="#52525b" strokeWidth={1} />

                    {/* Acoustic slat panel plan */}
                    {config.hasAcousticSlats && (() => {
                      const zoneW = Math.min(config.widthCm, config.acousticZoneWidthCm) * scale;
                      const zoneX = startX + (wPx - zoneW) / 2;
                      const pitchPx = ((S.slatWidthMm + S.slatGapMm) / 10) * scale;
                      const count = Math.max(6, Math.floor(zoneW / pitchPx));
                      return (
                        <g>
                          <rect x={zoneX} y={startY} width={zoneW} height={1.2 * scale} fill="#18181b" stroke="#3f3f46" strokeWidth={0.7} />
                          {Array.from({ length: count }).map((_, si) => (
                            <rect
                              key={`t-slat-${si}`}
                              x={zoneX + si * pitchPx + 1.5}
                              y={startY + 1.2 * scale}
                              width={(S.slatWidthMm / 10) * scale}
                              height={2.2 * scale}
                              fill={slatsMat.colorHex}
                              fillOpacity={0.78}
                            />
                          ))}
                        </g>
                      );
                    })()}

                    {/* Lowboard plinth dashed footprint */}
                    {config.plinthHeightCm > 0 && (
                      <rect
                        x={startX + 1}
                        y={startY}
                        width={wPx - 2}
                        height={Math.max(10, (config.depthCm - 3.5) * scale)}
                        fill="none"
                        stroke="#3f3f46"
                        strokeWidth={0.8}
                        strokeDasharray="3 2"
                      />
                    )}

                    {/* Lowboard carcass outline & 0.4 cm HDF back */}
                    <rect x={startX} y={startY} width={wPx} height={dPx} fill={carcassMat.colorHex} fillOpacity={0.18} stroke="#71717a" strokeWidth={1.3} />
                    <rect x={startX} y={startY} width={tPx} height={dPx} fill={carcassMat.colorHex} fillOpacity={0.68} stroke="#d4d4d8" strokeWidth={0.8} />
                    <rect x={startX + wPx - tPx} y={startY} width={tPx} height={dPx} fill={carcassMat.colorHex} fillOpacity={0.68} stroke="#d4d4d8" strokeWidth={0.8} />
                    <rect x={startX + tPx} y={startY + 0.8 * scale} width={wPx - 2 * tPx} height={Math.max(1.5, hdfCm * scale)} fill="#cbd5e1" opacity={0.8} />

                    {/* Lowboard bays in plan */}
                    {config.lowboardBays.map((bay, idx) => {
                      const bwPx = bay.widthCm * scale;
                      const bx = curX;
                      curX += bwPx;
                      const isSel = bay.id === selectedBayId;
                      return (
                        <g key={`top-${bay.id}`} onClick={() => onSelectBay(bay.id)} className="cursor-pointer">
                          {idx > 0 && (
                            <rect x={bx - tPx / 2} y={startY + 1.4 * scale} width={tPx} height={dPx - 2.8 * scale} fill={carcassMat.colorHex} fillOpacity={0.75} stroke="#e2e8f0" strokeWidth={0.8} />
                          )}
                          {isSel && (
                            <rect x={bx} y={startY} width={bwPx} height={dPx} fill="none" stroke="#38bdf8" strokeWidth={2} />
                          )}
                          {bay.hasCableGrommet && (
                            <circle cx={bx + bwPx / 2} cy={startY + 6 * scale} r={3.2} fill="none" stroke="#38bdf8" strokeWidth={1.3} />
                          )}
                          {bay.kind === 'Drawers' && (
                            <CadDrawerBoxPlan
                              boxX={bx + tPx}
                              boxY={startY + 2 * scale}
                              boxW={Math.max(10, bwPx - 2 * tPx)}
                              boxD={Math.max(14, dPx - 4 * scale)}
                              frontX={bx + 2}
                              frontY={startY + dPx}
                              frontW={Math.max(12, bwPx - 4)}
                              pullOutPx={Math.min(54, dPx * 0.55)}
                            />
                          )}
                          {bay.kind === 'DropDownDoor' && (
                            <rect
                              x={bx + 2}
                              y={startY + dPx}
                              width={Math.max(12, bwPx - 4)}
                              height={Math.min(48, (config.lowboardHeightCm - config.plinthHeightCm) * scale * 0.6)}
                              fill="#38bdf8"
                              fillOpacity={0.07}
                              stroke="#38bdf8"
                              strokeDasharray="3 2"
                              strokeWidth={0.9}
                            />
                          )}
                          {bay.kind === 'HingedDoors' && (() => {
                            const leaves = bay.widthCm >= 70 ? 2 : 1;
                            const leafW = bwPx / leaves - 2;
                            return Array.from({ length: leaves }).map((_, li) => {
                              const lx = bx + li * (bwPx / leaves) + 1;
                              const isLeft = li === 0;
                              return (
                                <CadDoorSwingPlan
                                  key={`top-hinge-${li}`}
                                  x={lx}
                                  y={startY + dPx}
                                  leafWidthPx={leafW}
                                  thicknessPx={tPx}
                                  hingeX={isLeft ? lx : lx + leafW}
                                  isLeftDoor={isLeft}
                                  fillColor={frontMat.colorHex}
                                />
                              );
                            });
                          })()}
                          <text x={bx + bwPx / 2} y={startY + dPx / 2 + 3} textAnchor="middle" fill="#a1a1aa" fontSize="9" fontFamily="monospace">
                            #{idx + 1} · {bay.widthCm} cm
                          </text>
                        </g>
                      );
                    })}

                    {/* Upper Cabinets dashed footprint */}
                    {config.hasUpperCabinets && (
                      <rect
                        x={startX}
                        y={startY}
                        width={wPx}
                        height={upDPx}
                        fill="none"
                        stroke="#60a5fa"
                        strokeWidth={1.3}
                        strokeDasharray="6 4"
                      />
                    )}

                    {/* TV Screen projection */}
                    <rect
                      x={startX + (wPx - screen.widthCm * scale) / 2}
                      y={startY + (config.hasAcousticSlats ? 4.2 : 1.5) * scale}
                      width={screen.widthCm * scale}
                      height={screen.depthCm * scale}
                      fill="#0284c7"
                      fillOpacity={0.45}
                      stroke="#38bdf8"
                      strokeWidth={1.2}
                    />

                    {/* Depth Dimension Line */}
                    <g>
                      <line x1={startX + wPx + 24} y1={startY} x2={startX + wPx + 24} y2={startY + dPx} stroke="#94a3b8" strokeWidth={1} />
                      <line x1={startX + wPx + 18} y1={startY} x2={startX + wPx + 30} y2={startY} stroke="#94a3b8" strokeWidth={1} />
                      <line x1={startX + wPx + 18} y1={startY + dPx} x2={startX + wPx + 30} y2={startY + dPx} stroke="#94a3b8" strokeWidth={1} />
                      <text x={startX + wPx + 36} y={startY + dPx / 2 + 4} fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                        Thellësia {config.depthCm} cm
                      </text>
                    </g>

                    <CadLegendStrip x={startX} y={topSvgHeight - 32} items={TV_LEGEND_ITEMS} spacingPx={188} />
                  </g>
                );
              })()}

              {/* SIDE SECTION VIEW */}
              {activeSvgMode === 'side' && activeSideBay && (() => {
                const wallX = 160;
                const bandTop = 16;
                const baseY = bandTop + sideHeightCalc.bandHeightPx - 86;
                const ceilingY = baseY - config.heightCm * scale;
                const dPx = config.depthCm * scale;
                const lbTopY = baseY - config.lowboardHeightCm * scale;
                const plinthPx = config.plinthHeightCm * scale;
                const lbBodyPx = (config.lowboardHeightCm - config.plinthHeightCm) * scale;
                const upDPx = config.upperCabinetDepthCm * scale;
                const upHPx = config.upperCabinetHeightCm * scale;
                const upTopY = baseY - config.heightCm * scale;
                const upBottomY = upTopY + upHPx;

                return (
                  <g data-testid="tv-side-view">
                    <text x={72} y={bandTop + 14} fill="#e4e4e7" fontSize="11.5" fontWeight="700">
                      PRERJA ANËSORE — {activeSideBay.label} ({activeSideBay.widthCm} × {config.depthCm} cm · HDF {hdfCm * 10} mm)
                    </text>

                    <CadModuleSideSelector
                      x={72}
                      y={bandTop + 34}
                      items={config.lowboardBays.map((b, i) => ({
                        id: b.id,
                        label: `#${i + 1} · ${b.widthCm}×${config.depthCm}`,
                      }))}
                      selectedId={activeSideBay.id}
                      onSelect={onSelectBay}
                      testId="tv-side-selector"
                    />

                    <CadWallAndFloorDatum
                      wallX={wallX}
                      floorY={baseY}
                      ceilingY={ceilingY}
                      wallThicknessPx={18}
                      lineLeftPadPx={60}
                      lineRightX={wallX + dPx + 260}
                      ceilingLabel={`Tavani ${config.heightCm} cm`}
                      floorLabel="Dyshemeja ±0.00 cm"
                    />

                    {/* Recessed Plinth */}
                    {plinthPx > 0 && (
                      <rect
                        x={wallX}
                        y={baseY - plinthPx}
                        width={Math.max(12, dPx - 3.5 * scale)}
                        height={plinthPx}
                        fill="#18181b"
                        stroke="#52525b"
                        strokeWidth={1}
                      />
                    )}

                    {/* Lowboard Cut Section */}
                    <rect x={wallX} y={lbTopY} width={dPx} height={lbBodyPx} fill={carcassMat.colorHex} fillOpacity={0.2} stroke="#71717a" strokeWidth={1.2} />
                    <rect x={wallX} y={lbTopY} width={dPx} height={tPx} fill={carcassMat.colorHex} fillOpacity={0.8} stroke="#d4d4d8" strokeWidth={0.8} />
                    <rect x={wallX} y={lbTopY + lbBodyPx - tPx} width={dPx} height={tPx} fill={carcassMat.colorHex} fillOpacity={0.8} stroke="#d4d4d8" strokeWidth={0.8} />
                    {/* 0.4 cm HDF back */}
                    <rect x={wallX + 0.8 * scale} y={lbTopY + tPx} width={Math.max(1.5, hdfCm * scale)} height={Math.max(8, lbBodyPx - 2 * tPx)} fill="#cbd5e1" opacity={0.85} />

                    {/* Lowboard interior drawer or shelf */}
                    {activeSideBay.kind === 'Drawers' && (
                      <rect
                        x={wallX + 6 * scale}
                        y={lbTopY + tPx + 4}
                        width={Math.max(14, dPx - 7 * scale)}
                        height={Math.max(12, lbBodyPx - 2 * tPx - 8)}
                        fill="#fbbf24"
                        fillOpacity={0.14}
                        stroke="#fbbf24"
                        strokeDasharray="3 2"
                        strokeWidth={1}
                      />
                    )}
                    {activeSideBay.shelfCount > 0 &&
                      computeUniformShelfPositions(lbTopY + tPx, lbTopY + lbBodyPx - tPx, activeSideBay.shelfCount).map((sy, si) => (
                        <rect
                          key={`s-lb-sh-${si}`}
                          x={wallX + 1.6 * scale}
                          y={sy - tPx / 2}
                          width={Math.max(10, dPx - 3 * scale)}
                          height={tPx}
                          fill={carcassMat.colorHex}
                          stroke="#e2e8f0"
                          strokeWidth={0.8}
                        />
                      ))}

                    {/* Lowboard Front 1.8 cm + handle */}
                    {activeSideBay.kind !== 'OpenMediaShelf' && (
                      <>
                        <rect x={wallX + dPx} y={lbTopY + 1} width={tPx} height={Math.max(12, lbBodyPx - 2)} fill={frontMat.colorHex} fillOpacity={0.88} stroke="#e4e4e7" strokeWidth={1} />
                        {config.handleType !== 'None' && (
                          <rect x={wallX + dPx + tPx} y={lbTopY + 8} width={3.5} height={10} rx={1} fill="#f59e0b" />
                        )}
                      </>
                    )}

                    {/* Acoustic Slat Panel Section (3.4 cm = 1.2 + 2.2) */}
                    {config.hasAcousticSlats && (() => {
                      const stopY = config.hasUpperCabinets ? upBottomY : ceilingY;
                      return (
                        <g data-testid="side-acoustic-section">
                          <rect x={wallX} y={stopY} width={1.2 * scale} height={Math.max(40, lbTopY - stopY)} fill="#18181b" stroke="#52525b" strokeWidth={0.8} />
                          <rect x={wallX + 1.2 * scale} y={stopY} width={2.2 * scale} height={Math.max(40, lbTopY - stopY)} fill={slatsMat.colorHex} fillOpacity={0.82} stroke="#d4d4d8" strokeWidth={0.8} />
                          {config.hasLedBacklight && (
                            <circle cx={wallX + 3.4 * scale + 2} cy={baseY - config.tvMountCenterYCm * scale} r={2.5} fill="#fbbf24" />
                          )}
                        </g>
                      );
                    })()}

                    {/* VESA Mount + TV Screen Section */}
                    {(() => {
                      const tvTopY = baseY - bounds.tvTopCm * scale;
                      const tvHPx = screen.heightCm * scale;
                      const wallOffPx = (config.hasAcousticSlats ? 3.4 : 0) * scale;
                      return (
                        <g data-testid="side-tv-screen-section">
                          <rect x={wallX + wallOffPx} y={baseY - config.tvMountCenterYCm * scale - 12} width={4.2 * scale} height={24} fill="#334155" stroke="#94a3b8" strokeWidth={0.8} />
                          <rect x={wallX + wallOffPx + 4.2 * scale} y={tvTopY} width={Math.max(4, screen.depthCm * scale)} height={tvHPx} fill="#0f172a" stroke="#38bdf8" strokeWidth={1.4} />
                          <text x={wallX + wallOffPx + 14 * scale} y={baseY - config.tvMountCenterYCm * scale + 3} fill="#7dd3fc" fontSize="9.5" fontFamily="monospace">
                            TV {config.tvScreenSizeInch}" (Qendra {config.tvMountCenterYCm} cm)
                          </text>
                        </g>
                      );
                    })()}

                    {/* Upper Cabinet Cut Section */}
                    {config.hasUpperCabinets && (
                      <g data-testid="side-upper-cabinet-section">
                        <rect x={wallX} y={upTopY} width={upDPx} height={upHPx} fill={carcassMat.colorHex} fillOpacity={0.22} stroke="#60a5fa" strokeWidth={1.2} />
                        <rect x={wallX} y={upTopY} width={upDPx} height={tPx} fill={carcassMat.colorHex} stroke="#93c5fd" strokeWidth={0.8} />
                        <rect x={wallX} y={upBottomY - tPx} width={upDPx} height={tPx} fill={carcassMat.colorHex} stroke="#93c5fd" strokeWidth={0.8} />
                        <rect x={wallX + 0.8 * scale} y={upTopY + tPx} width={Math.max(1.5, hdfCm * scale)} height={Math.max(4, upHPx - 2 * tPx)} fill="#cbd5e1" opacity={0.8} />
                        <rect x={wallX + upDPx} y={upTopY + 1} width={tPx} height={Math.max(8, upHPx - 2)} fill={frontMat.colorHex} stroke="#93c5fd" strokeWidth={1} />
                      </g>
                    )}

                    {/* Vertical Height Dimension Ruler */}
                    <g stroke="#71717a" strokeWidth={0.9}>
                      <line x1={wallX - 42} y1={baseY} x2={wallX - 42} y2={ceilingY} />
                      <line x1={wallX - 48} y1={baseY} x2={wallX - 36} y2={baseY} />
                      <line x1={wallX - 48} y1={ceilingY} x2={wallX - 36} y2={ceilingY} />
                      <line x1={wallX - 46} y1={lbTopY} x2={wallX - 38} y2={lbTopY} />
                    </g>
                    <text x={wallX - 52} y={(baseY + ceilingY) / 2} textAnchor="end" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                      H={config.heightCm} cm
                    </text>
                    <text x={wallX - 52} y={(baseY + lbTopY) / 2 + 3} textAnchor="end" fill="#a1a1aa" fontSize="8.5" fontFamily="monospace">
                      Lowboard {config.lowboardHeightCm}
                    </text>

                    {/* Depth Dimension */}
                    <g>
                      <line x1={wallX} y1={baseY + 20} x2={wallX + dPx} y2={baseY + 20} stroke="#94a3b8" strokeWidth={1} />
                      <line x1={wallX} y1={baseY + 14} x2={wallX} y2={baseY + 26} stroke="#94a3b8" strokeWidth={1} />
                      <line x1={wallX + dPx} y1={baseY + 14} x2={wallX + dPx} y2={baseY + 26} stroke="#94a3b8" strokeWidth={1} />
                      <text x={wallX + dPx / 2} y={baseY + 36} textAnchor="middle" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                        Thellësia Lowboard: {config.depthCm} cm {config.hasUpperCabinets ? `· Sipër: ${config.upperCabinetDepthCm} cm` : ''}
                      </text>
                    </g>
                  </g>
                );
              })()}
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

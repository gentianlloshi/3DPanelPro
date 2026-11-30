/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ModularItem,
  HandleType,
  KitchenLayoutShape,
  PlinthVariant,
  WorktopMaterial,
  GolaConfig,
  DEFAULT_GOLA_CONFIG,
  GOLA_FINISH_METAS,
  supportsInnerDrawers,
  isTallModuleType,
  KITCHEN_PRODUCTION_STANDARDS,
  RULES_CONFIG,
} from '../types/kitchen';
import { ZoomIn, ZoomOut, Maximize2, Layers, CheckCircle2, FileDown } from 'lucide-react';
import { export2dSvgToPdf } from '../services/pdfExport';
import {
  computeSchematicElevationHeightCm,
  computeSchematicViewportScale,
} from '../services/schematicViewport';
import { computeNonClippingSvgHeight, getCadHdfThicknessCm } from '../services/cad2dStandard';
import { CadModuleSideSelector, CadSvgDefs } from './cad/Cad2dPrimitives';

interface SideSectionViewProps {
  selectedModule: ModularItem | null;
  modulesA?: ModularItem[];
  modulesB?: ModularItem[];
  modulesC?: ModularItem[];
  layoutShape?: KitchenLayoutShape;
  selectedId?: string | null;
  onSelectModule?: (id: string | null) => void;
  plinthHeightCm: number;
  worktopThicknessCm: number;
  globalHandle: HandleType;
  globalGolaConfig?: GolaConfig;
  ceilingHeightCm?: number;
  topBoxEnabled?: boolean;
  corniceEnabled?: boolean;
  backsplashMode?: 'to_wall' | 'to_ceiling';
  plinthVariant?: PlinthVariant;
  worktopMaterial?: WorktopMaterial;
}

function pickRepresentativeModule(
  armModules: ModularItem[],
  selectedId?: string | null
): ModularItem | null {
  if (!armModules.length) return null;
  if (selectedId) {
    const selected = armModules.find((m) => m.id === selectedId);
    if (selected) return selected;
  }
  return (
    armModules.find((m) => !isTallModuleType(m.baseType) && m.wallType !== 'None') ||
    armModules.find((m) => !isTallModuleType(m.baseType)) ||
    armModules[0]
  );
}

export const SideSectionView: React.FC<SideSectionViewProps> = ({
  selectedModule,
  modulesA,
  modulesB = [],
  modulesC = [],
  layoutShape = 'Straight',
  selectedId = null,
  onSelectModule,
  plinthHeightCm,
  worktopThicknessCm,
  globalHandle,
  globalGolaConfig = DEFAULT_GOLA_CONFIG,
  ceilingHeightCm = RULES_CONFIG.ceiling.defaultHeightCm,
  topBoxEnabled = false,
  corniceEnabled = false,
  backsplashMode = 'to_wall',
  plinthVariant = 'recessed',
  worktopMaterial = 'stone',
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const svgViewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  useEffect(() => {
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
  }, []);

  const scale = 3.8;
  const paddingX = 140;

  // Build active arms to display in 2D Side Section
  const sectionArms: Array<{
    key: 'A' | 'B' | 'C';
    title: string;
    mod: ModularItem | null;
    armModules: ModularItem[];
  }> = [];
  if (modulesA && modulesA.length > 0) {
    sectionArms.push({
      key: 'A',
      title: 'KRAHU A (Kryesor)',
      mod: pickRepresentativeModule(modulesA, selectedId) || selectedModule,
      armModules: modulesA,
    });
  } else {
    sectionArms.push({
      key: 'A',
      title: 'KRAHU A (Kryesor)',
      mod: selectedModule,
      armModules: selectedModule ? [selectedModule] : [],
    });
  }

  if ((layoutShape === 'LShape' || layoutShape === 'UShape') && modulesB.length > 0) {
    sectionArms.push({
      key: 'B',
      title: layoutShape === 'UShape' ? 'KRAHU B (Majtas)' : 'KRAHU B (Anësor)',
      mod: pickRepresentativeModule(modulesB, selectedId),
      armModules: modulesB,
    });
  }

  if (layoutShape === 'UShape' && modulesC.length > 0) {
    sectionArms.push({
      key: 'C',
      title: 'KRAHU C (Djathtas)',
      mod: pickRepresentativeModule(modulesC, selectedId),
      armModules: modulesC,
    });
  }

  const maxSelectorRows = Math.max(
    1,
    ...sectionArms.map((a) => Math.max(1, Math.ceil(a.armModules.length / 6)))
  );
  const paddingY = onSelectModule ? 64 + maxSelectorRows * 20 : 65;

  // Architectural dimensions (cm) aligned with D-03 (56 + 1.8 + 2 = 59.8 cm), anchored to ceilingHeightCm
  const activeModules = sectionArms.map((a) => a.mod).filter((m): m is ModularItem => Boolean(m));
  const roomHeightCm = computeSchematicElevationHeightCm({
    ceilingHeightCm,
    modules: activeModules,
    worktopThicknessCm,
    corniceEnabled,
  });
  const baseHeightCm = 82;
  const plinthHCm = plinthHeightCm || KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm;
  const plinthSetbackCm = plinthVariant === 'flush' ? 0 : 5;
  const doorThicknessCm = KITCHEN_PRODUCTION_STANDARDS.doorThicknessCm; // 1.8 cm (18 mm)
  const overhangCm = RULES_CONFIG.worktop.frontOverhangCm; // 2.0 cm
  const worktopThickness = worktopThicknessCm || RULES_CONFIG.worktop.defaultThicknessCm;
  const clearanceBacksplashCm = KITCHEN_PRODUCTION_STANDARDS.wallClearanceCm; // 60 cm

  const primaryMod = sectionArms[0]?.mod || selectedModule;
  const primaryBaseDepthCm = primaryMod?.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
  const primaryWorktopDepthCm = Math.round((primaryBaseDepthCm + doorThicknessCm + overhangCm) * 10) / 10;

  const { bandHeightPx: sectionBandHeight, totalHeightPx: svgHeight } = computeNonClippingSvgHeight({
    maxVerticalCm: roomHeightCm,
    scale,
    armCount: sectionArms.length,
    topHeaderMarginPx: paddingY,
    bottomRulerAndLegendMarginPx: paddingY,
    minBandHeightPx: 620,
  });
  const svgWidth = 860;
  const viewportScale = computeSchematicViewportScale({
    viewportWidthPx: viewportSize.width,
    viewportHeightPx: viewportSize.height,
    svgWidthPx: svgWidth,
    bandHeightPx: sectionBandHeight,
    baselineScale: scale,
    containerPaddingPx: 48,
  });
  const displayScale = viewportScale.fitRatio * zoomLevel;
  const worktopLabelMaterial =
    worktopMaterial === 'wood' ? 'Dru Masiv' : worktopMaterial === 'laminate' ? 'HPL Laminat' : 'Kuarc / Gur';

  const handleExportPdf = async () => {
    if (!svgRef.current) return;
    setPdfError(null);
    setIsExportingPdf(true);
    try {
      const armsSummary = sectionArms.map((a) => a.key).join('+');
      await export2dSvgToPdf(svgRef.current, {
        viewKind: 'side',
        viewTitle: 'Prerje Tërthore Teknike (Side Profile Section)',
        subtitle: `Forma: ${layoutShape} (Krahët ${armsSummary}) · Moduli #${primaryMod ? primaryMod.id : 'Standard'} · Banaku ${primaryWorktopDepthCm.toFixed(1)} cm · Tavani ${ceilingHeightCm} cm`,
        widthPx: svgWidth,
        heightPx: svgHeight,
      });
    } catch {
      setPdfError('Eksporti i prerjes 2D në PDF dështoi.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl relative select-none">
      {/* Top Controls Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-900/90 border-b border-zinc-800/80 backdrop-blur-sm z-10">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100 bg-zinc-950 px-3 py-1 rounded-lg border border-zinc-800">
            <Layers className="w-3.5 h-3.5 text-blue-400" />
            <span>Prerje Tërthore Teknike (Side Profile Section)</span>
            <span className="text-[11px] font-mono text-zinc-400">Shkalla 1:10</span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-400 font-mono">
            <span>Krahët: <strong className="text-blue-400">{sectionArms.map((a) => a.key).join(' + ')}</strong></span>
            <span className="text-zinc-500">|</span>
            <span>Thellësia Banakut: <strong className="text-amber-400">{primaryWorktopDepthCm.toFixed(1)} cm</strong></span>
            <span className="text-zinc-500">|</span>
            <span>Tavan: <strong className="text-emerald-400">{ceilingHeightCm} cm</strong></span>
            <span className="text-zinc-500">|</span>
            <span>Hapësirë Muri: <strong className="text-sky-400">{clearanceBacksplashCm}.0 cm</strong></span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg p-0.5">
            <button
              onClick={() => setZoomLevel((z) => Math.max(0.25, z - 0.1))}
              className="p-1 text-zinc-400 hover:text-zinc-200 rounded hover:bg-zinc-800"
              title="Zvogëlo"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono text-zinc-400 px-2 min-w-[3rem] text-center">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(1.8, z + 0.1))}
              className="p-1 text-zinc-400 hover:text-zinc-200 rounded hover:bg-zinc-800"
              title="Zmadho"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1 text-zinc-400 hover:text-zinc-200 rounded hover:bg-zinc-800"
              title="Rivendos pamjen"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            aria-label="Eksporto prerjen 2D në PDF"
            title="Eksporto prerjen anësore 2D në PDF"
            className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{isExportingPdf ? 'Duke eksportuar...' : 'Shkarko PDF'}</span>
          </button>
        </div>
      </div>

      {pdfError && (
        <div role="alert" className="px-4 py-1.5 bg-red-950/70 border-b border-red-800/70 text-xs text-red-200">
          {pdfError}
        </div>
      )}

      {/* Main Technical SVG Canvas Container */}
      <div
        ref={svgViewportRef}
        className="flex-1 min-h-0 min-w-0 overflow-auto p-6 relative flex bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:20px_20px]"
      >
        <div className="absolute bottom-3 left-3 text-[11px] font-mono text-zinc-400 bg-zinc-900/90 px-2.5 py-1 rounded border border-zinc-800 pointer-events-none">
          CAD Cross-Section · Krahët {sectionArms.map((a) => a.key).join('+')} · Tavan {ceilingHeightCm}cm · D-03 ({primaryWorktopDepthCm.toFixed(1)} cm)
        </div>

        <svg
          ref={svgRef}
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="block overflow-visible m-auto"
          style={{
            width: svgWidth * displayScale,
            height: svgHeight * displayScale,
            flex: 'none',
            transition: 'width 0.15s ease-out, height 0.15s ease-out',
          }}
        >
          <CadSvgDefs worktopWoodMode={worktopMaterial === 'wood'} />

          {sectionArms.map((arm, armIdx) => {
            const armMod = arm.mod;
            const baseDepthCm = armMod?.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
            const worktopDepthCm = Math.round((baseDepthCm + doorThicknessCm + overhangCm) * 10) / 10;
            const wallDepthCm = armMod?.wallDepthCm || KITCHEN_PRODUCTION_STANDARDS.wallDepthCm;
            const wallHeightCm = armMod?.wallHeightCm || 72;
            const wallBottomCm = baseHeightCm + worktopThickness + clearanceBacksplashCm;
            const wallTopCm = wallBottomCm + wallHeightCm;

            const topBoxGapCm = RULES_CONFIG.ceiling.topBoxGapCm;
            const topBoxHeightCm = topBoxEnabled ? Math.max(0, ceilingHeightCm - wallTopCm - topBoxGapCm) : 0;
            const hasTopBox = topBoxEnabled && topBoxHeightCm >= RULES_CONFIG.ceiling.minTopBoxHeightCm;
            const corniceHeightCm = corniceEnabled ? 8 : 0;

            const floorY = paddingY + roomHeightCm * scale;
            const ceilingY = floorY - ceilingHeightCm * scale;
            const wallLineX = paddingX + 60;

            const baseTopY = floorY - baseHeightCm * scale;
            const baseFrontX = wallLineX + baseDepthCm * scale;
            const doorFrontX = baseFrontX + doorThicknessCm * scale;
            const plinthFrontX = baseFrontX - plinthSetbackCm * scale;
            const plinthTopY = floorY - plinthHCm * scale;

            const worktopBotY = baseTopY;
            const worktopTopY = baseTopY - worktopThickness * scale;
            const worktopFrontX = wallLineX + worktopDepthCm * scale;

            const wallBotY = floorY - wallBottomCm * scale;
            const wallTopY = floorY - wallTopCm * scale;
            const wallFrontX = wallLineX + wallDepthCm * scale;
            const wallDoorFrontX = wallFrontX + doorThicknessCm * scale;

            const topBoxTopY = ceilingY + topBoxGapCm * scale;
            const topBoxBotY = wallTopY;

            const backsplashTopY = backsplashMode === 'to_ceiling' ? ceilingY : wallBotY;

            return (
              <g
                key={arm.key}
                transform={`translate(0, ${armIdx * sectionBandHeight})`}
                data-testid={`kitchen-side-section-${arm.key}`}
              >
                {armIdx > 0 && (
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

                {/* Arm Header Label */}
                <g>
                  <rect
                    x={wallLineX - 45}
                    y={14}
                    width={310}
                    height={22}
                    rx="4"
                    fill="#0f172a"
                    stroke="#1e40af"
                    strokeWidth="1"
                  />
                  <text
                    x={wallLineX - 35}
                    y={29}
                    fill="#60a5fa"
                    fontSize="11"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    PRERJA ANËSORE · {arm.title}
                  </text>
                  {armMod && (
                    <text
                      x={wallLineX + 275}
                      y={29}
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      Moduli: {armMod.baseType} ({armMod.widthCm}×{armMod.depthCm} cm)
                    </text>
                  )}
                </g>

                {onSelectModule && arm.armModules.length > 0 && (
                  <CadModuleSideSelector
                    x={wallLineX - 45}
                    y={52}
                    items={arm.armModules.map((m, mIdx) => ({
                      id: m.id,
                      label: `#${mIdx + 1} · ${m.widthCm}×${m.depthCm}`,
                    }))}
                    selectedId={armMod?.id ?? null}
                    onSelect={(id) => onSelectModule(id)}
                    testId={`kitchen-side-selector-${arm.key}`}
                  />
                )}

                {/* 0. CEILING LINE */}
                <line
                  x1={wallLineX - 45}
                  y1={ceilingY}
                  x2={wallLineX + 380}
                  y2={ceilingY}
                  stroke="#10b981"
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                />
                <text x={wallLineX + 375} y={ceilingY - 6} fill="#34d399" fontSize="9" fontFamily="monospace" textAnchor="end">
                  Tavani +{ceilingHeightCm} cm
                </text>

                {/* 1. REAR WALL */}
                <rect
                  x={wallLineX - 45}
                  y={ceilingY}
                  width={45}
                  height={ceilingHeightCm * scale}
                  fill="#0f172a"
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                <rect
                  x={wallLineX - 45}
                  y={ceilingY}
                  width={45}
                  height={ceilingHeightCm * scale}
                  fill="url(#wallBrickHatch)"
                  opacity="0.4"
                />
                <line x1={wallLineX} y1={ceilingY} x2={wallLineX} y2={floorY} stroke="#64748b" strokeWidth="2.5" />

                {/* 2. FLOOR */}
                <line x1={wallLineX - 60} y1={floorY} x2={wallLineX + 380} y2={floorY} stroke="#52525b" strokeWidth="2.5" />
                <rect x={wallLineX - 60} y={floorY} width={440} height={25} fill="#18181b" stroke="#3f3f46" strokeWidth="1" />
                <text x={wallLineX - 10} y={floorY + 16} fill="#71717a" fontSize="10" fontFamily="monospace" textAnchor="end">
                  Dysheme e Niveluar Beton / Parket
                </text>

                {/* 3. PLINTH & BASE CARCASS */}
                <path
                  d={`
                    M ${wallLineX},${floorY}
                    L ${plinthFrontX},${floorY}
                    L ${plinthFrontX},${plinthTopY}
                    L ${baseFrontX},${plinthTopY}
                    L ${baseFrontX},${baseTopY}
                    L ${wallLineX},${baseTopY}
                    Z
                  `}
                  fill="#1e293b"
                  stroke="#3b82f6"
                  strokeWidth="2"
                />
                <path
                  d={`
                    M ${wallLineX},${floorY}
                    L ${plinthFrontX},${floorY}
                    L ${plinthFrontX},${plinthTopY}
                    L ${baseFrontX},${plinthTopY}
                    L ${baseFrontX},${baseTopY}
                    L ${wallLineX},${baseTopY}
                    Z
                  `}
                  fill="url(#panelHatch)"
                  opacity="0.25"
                />

                <rect
                  x={plinthFrontX - 3}
                  y={plinthTopY}
                  width={14}
                  height={plinthHCm * scale}
                  fill={plinthVariant === 'black' ? '#09090b' : '#18181b'}
                  stroke="#f59e0b"
                  strokeWidth="1.5"
                />
                <rect x={plinthFrontX - 3} y={floorY - 3} width={14} height={3} fill="#64748b" />

                <rect
                  x={wallLineX}
                  y={plinthTopY - (18 / 10) * scale}
                  width={baseDepthCm * scale}
                  height={(18 / 10) * scale}
                  fill="#334155"
                  stroke="#475569"
                  strokeWidth="0.8"
                />
                {armMod?.baseType === 'SinkUnit' ? (
                  <g data-testid="kitchen-side-sink-section">
                    {/* Traversa frontale & pasme (pa tavan të mbyllur) + veshje alumini në fund + shpinë e shkurtuar */}
                    <rect
                      x={wallLineX}
                      y={baseTopY}
                      width={10 * scale}
                      height={(18 / 10) * scale}
                      fill="#334155"
                      stroke="#38bdf8"
                      strokeWidth="0.8"
                    />
                    <rect
                      x={baseFrontX - 10 * scale}
                      y={baseTopY}
                      width={10 * scale}
                      height={(18 / 10) * scale}
                      fill="#334155"
                      stroke="#38bdf8"
                      strokeWidth="0.8"
                    />
                    <rect
                      x={wallLineX + 2}
                      y={plinthTopY - (18 / 10) * scale - 2.5}
                      width={baseDepthCm * scale - 4}
                      height={2.5}
                      fill="#cbd5e1"
                    />
                    <rect
                      x={wallLineX + 1.5 * scale}
                      y={plinthTopY - 22 * scale}
                      width={getCadHdfThicknessCm('kitchen') * scale}
                      height={20 * scale}
                      fill="#64748b"
                    />
                    <rect
                      x={wallLineX + 10 * scale}
                      y={worktopTopY + 1}
                      width={(baseDepthCm - 16) * scale}
                      height={18 * scale}
                      fill="#0c4a6e"
                      fillOpacity={0.35}
                      stroke="#38bdf8"
                      strokeWidth="1"
                      strokeDasharray="3 2"
                    />
                  </g>
                ) : (
                  <rect
                    x={wallLineX + 8}
                    y={baseTopY + (baseHeightCm - plinthHCm) * scale * 0.5}
                    width={(baseDepthCm - 4) * scale}
                    height={(18 / 10) * scale}
                    fill="#334155"
                    stroke="#475569"
                    strokeWidth="0.8"
                  />
                )}
                {armMod?.baseType !== 'SinkUnit' && (
                  <>
                    <rect
                      x={wallLineX + (15 / 10) * scale}
                      y={baseTopY + 10}
                      width={getCadHdfThicknessCm('kitchen') * scale}
                      height={(baseHeightCm - plinthHCm) * scale - 20}
                      fill="#475569"
                    />
                    <text x={wallLineX + 10} y={baseTopY + 25} fill="#64748b" fontSize="8" fontFamily="monospace">
                      Kanal Shpinde {Math.round(getCadHdfThicknessCm('kitchen') * 10)}mm
                    </text>
                  </>
                )}

                {/* DrawerPack / BaseSpiceCabinet / DustbinCabinet cross-section */}
                {armMod?.baseType === 'DrawerPack' &&
                  (() => {
                    const dCount = armMod.drawerCount || 3;
                    const boxDepthPx = (baseDepthCm - 10) * scale;
                    const boxX = baseFrontX - boxDepthPx - 8;
                    const areaTop = baseTopY + 8;
                    const areaH = (baseHeightCm - plinthHCm) * scale - 16;
                    const slotH = areaH / Math.max(1, dCount);
                    return Array.from({ length: dCount }).map((_, idx) => {
                      const dy = areaTop + idx * slotH + 3;
                      const dh = Math.max(14, slotH - 6);
                      return (
                        <g key={`side-drwpack-${idx}`}>
                          <rect
                            x={boxX}
                            y={dy}
                            width={boxDepthPx}
                            height={dh}
                            fill="#fbbf24"
                            fillOpacity={0.1}
                            stroke="#fbbf24"
                            strokeWidth="1"
                            strokeDasharray="3 2"
                          />
                          <line x1={boxX} y1={dy + dh} x2={baseFrontX} y2={dy + dh} stroke="#94a3b8" strokeWidth="1.4" />
                        </g>
                      );
                    });
                  })()}

                {armMod?.baseType === 'BaseSpiceCabinet' && (
                  <g data-testid="kitchen-side-spice-section">
                    {[0.22, 0.52, 0.8].map((frac, bIdx) => {
                      const by = baseTopY + (baseHeightCm - plinthHCm) * scale * frac;
                      return (
                        <rect
                          key={`spice-basket-${bIdx}`}
                          x={wallLineX + 8 * scale}
                          y={by - 14}
                          width={(baseDepthCm - 12) * scale}
                          height={14}
                          fill="none"
                          stroke="#a3e635"
                          strokeWidth="1.2"
                          strokeDasharray="3 2"
                        />
                      );
                    })}
                  </g>
                )}

                {armMod?.baseType === 'DustbinCabinet' && (
                  <g data-testid="kitchen-side-dustbin-section">
                    <rect
                      x={wallLineX + 10 * scale}
                      y={baseTopY + 18 * scale}
                      width={(baseDepthCm - 14) * scale}
                      height={(baseHeightCm - plinthHCm - 22) * scale}
                      rx="3"
                      fill="#0c4a6e"
                      fillOpacity={0.25}
                      stroke="#38bdf8"
                      strokeWidth="1.2"
                      strokeDasharray="4 2"
                    />
                  </g>
                )}

                {/* Inner Drawers cross-section behind door */}
                {armMod &&
                  (armMod.innerDrawerCount ?? 0) > 0 &&
                  supportsInnerDrawers(armMod.baseType, armMod.cornerVariant) &&
                  (() => {
                    const count = armMod.innerDrawerCount ?? 0;
                    const boxDepthPx = (baseDepthCm - 12) * scale;
                    const boxX = baseFrontX - boxDepthPx - 14;
                    const areaTop = baseTopY + 14;
                    const areaH = (baseHeightCm - plinthHCm) * scale - 24;
                    const slotH = areaH / Math.max(count, 1);

                    return Array.from({ length: count }).map((_, idx) => {
                      const dy = areaTop + idx * slotH + 4;
                      const dh = Math.min(13 * scale, Math.max(16, slotH - 8));
                      return (
                        <g key={`side-inner-${arm.key}-${idx}`}>
                          <rect
                            x={boxX}
                            y={dy}
                            width={boxDepthPx}
                            height={dh}
                            fill="#083344"
                            fillOpacity="0.6"
                            stroke="#22d3ee"
                            strokeWidth="1.1"
                            strokeDasharray="3 2"
                          />
                          <rect
                            x={boxX + boxDepthPx - 5}
                            y={dy}
                            width={5}
                            height={dh}
                            fill="#0e7490"
                            stroke="#67e8f9"
                            strokeWidth="0.9"
                          />
                          <line
                            x1={boxX}
                            y1={dy + dh}
                            x2={boxX + boxDepthPx}
                            y2={dy + dh}
                            stroke="#94a3b8"
                            strokeWidth="1.5"
                          />
                        </g>
                      );
                    });
                  })()}

                {/* Front door (18 mm) */}
                <rect
                  x={baseFrontX}
                  y={plinthTopY + 2}
                  width={doorThicknessCm * scale}
                  height={(baseHeightCm - plinthHCm) * scale - 4}
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                />
                {renderSideHandle(
                  doorFrontX,
                  baseTopY + 25,
                  armMod?.handle ?? globalHandle,
                  armMod?.golaConfig ?? globalGolaConfig
                )}

                {/* 4. WORKTOP SLAB */}
                <rect
                  x={wallLineX}
                  y={worktopTopY}
                  width={worktopDepthCm * scale}
                  height={worktopThickness * scale}
                  fill="url(#quartzHatch)"
                  stroke="#f59e0b"
                  strokeWidth="1.8"
                  rx="2"
                />
                <circle cx={worktopFrontX - 4} cy={worktopBotY - 2} r="1.5" fill="#09090b" />

                {/* 5. BACKSPLASH ZONE (60 cm or to ceiling) */}
                <rect
                  x={wallLineX}
                  y={backsplashTopY}
                  width={8}
                  height={worktopTopY - backsplashTopY}
                  fill="#334155"
                  stroke="#64748b"
                  strokeWidth="1"
                />

                <polygon
                  points={`
                    ${wallLineX + 10},${wallBotY}
                    ${wallFrontX - 8},${wallBotY}
                    ${worktopFrontX - 10},${worktopTopY}
                    ${wallLineX},${worktopTopY}
                  `}
                  fill="url(#ledSideLight)"
                  opacity="0.75"
                />
                <rect x={wallFrontX - 25} y={wallBotY} width={16} height={7} fill="#713f12" stroke="#fef08a" strokeWidth="1" rx="1" />
                <line x1={wallFrontX - 23} y1={wallBotY + 3.5} x2={wallFrontX - 11} y2={wallBotY + 3.5} stroke="#fef9c3" strokeWidth="2" strokeLinecap="round" />

                {/* 6. UPPER WALL CABINET */}
                <rect
                  x={wallLineX}
                  y={wallTopY}
                  width={wallDepthCm * scale}
                  height={wallHeightCm * scale}
                  fill="#1e293b"
                  stroke="#38bdf8"
                  strokeWidth="2"
                  rx="1"
                />
                <rect
                  x={wallLineX}
                  y={wallTopY}
                  width={wallDepthCm * scale}
                  height={wallHeightCm * scale}
                  fill="url(#panelHatch)"
                  opacity="0.15"
                />
                <rect
                  x={wallLineX + 6}
                  y={wallTopY + wallHeightCm * scale * 0.33}
                  width={(wallDepthCm - 3) * scale}
                  height={(18 / 10) * scale}
                  fill="#334155"
                  stroke="#475569"
                  strokeWidth="0.8"
                />
                <rect
                  x={wallLineX + 6}
                  y={wallTopY + wallHeightCm * scale * 0.66}
                  width={(wallDepthCm - 3) * scale}
                  height={(18 / 10) * scale}
                  fill="#334155"
                  stroke="#475569"
                  strokeWidth="0.8"
                />
                <rect
                  x={wallFrontX}
                  y={wallTopY + 2}
                  width={doorThicknessCm * scale}
                  height={wallHeightCm * scale - 4}
                  fill="#0f172a"
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                />
                {renderSideHandle(wallDoorFrontX, wallBotY - 18, globalHandle)}
                <rect x={wallLineX} y={wallTopY + 6} width={18} height={22} fill="#64748b" stroke="#94a3b8" strokeWidth="1" rx="2" />
                <text x={wallLineX + 22} y={wallTopY + 20} fill="#94a3b8" fontSize="8" fontFamily="monospace">
                  Camar 807
                </text>

                {/* 6B. TOPBOX W5 (Second tier up to ceiling - 0.3 cm) */}
                {hasTopBox && (
                  <g>
                    <rect
                      x={wallLineX}
                      y={topBoxTopY}
                      width={wallDepthCm * scale}
                      height={topBoxBotY - topBoxTopY}
                      fill="#0f172a"
                      stroke="#10b981"
                      strokeWidth="1.6"
                    />
                    <rect
                      x={wallFrontX}
                      y={topBoxTopY + 1}
                      width={doorThicknessCm * scale}
                      height={Math.max(4, topBoxBotY - topBoxTopY - 2)}
                      fill="#1e293b"
                      stroke="#34d399"
                      strokeWidth="1.2"
                    />
                    <text x={wallLineX + 8} y={(topBoxTopY + topBoxBotY) / 2 + 3} fill="#34d399" fontSize="8" fontFamily="monospace">
                      TOPBOX W5 ({topBoxHeightCm.toFixed(1)} cm)
                    </text>
                  </g>
                )}

                {/* 6C. CORNICE F3 */}
                {corniceEnabled && (
                  <g>
                    <polygon
                      points={`
                        ${wallLineX},${hasTopBox ? topBoxTopY : wallTopY}
                        ${wallFrontX + doorThicknessCm * scale + 8},${hasTopBox ? topBoxTopY : wallTopY}
                        ${wallFrontX + doorThicknessCm * scale + 14},${(hasTopBox ? topBoxTopY : wallTopY) - corniceHeightCm * scale}
                        ${wallLineX},${(hasTopBox ? topBoxTopY : wallTopY) - corniceHeightCm * scale}
                      `}
                      fill="#334155"
                      stroke="#f59e0b"
                      strokeWidth="1.2"
                    />
                    <text
                      x={wallFrontX + 22}
                      y={(hasTopBox ? topBoxTopY : wallTopY) - 6}
                      fill="#fbbf24"
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      Kornishë F3 (8cm)
                    </text>
                  </g>
                )}

                {/* 7. CAD DIMENSION LINES */}
                <g className="dim-wall-depth">
                  <line x1={wallLineX} y1={wallTopY - 22} x2={wallFrontX} y2={wallTopY - 22} stroke="#38bdf8" strokeWidth="1.2" />
                  <line x1={wallLineX} y1={wallTopY - 28} x2={wallLineX} y2={wallTopY - 16} stroke="#38bdf8" strokeWidth="1.2" />
                  <line x1={wallFrontX} y1={wallTopY - 28} x2={wallFrontX} y2={wallTopY - 16} stroke="#38bdf8" strokeWidth="1.2" />
                  <text x={(wallLineX + wallFrontX) / 2} y={wallTopY - 27} fill="#38bdf8" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {wallDepthCm} cm (Mur)
                  </text>
                </g>

                <g className="dim-worktop-depth">
                  <line x1={wallLineX} y1={worktopBotY + 30} x2={worktopFrontX} y2={worktopBotY + 30} stroke="#f59e0b" strokeWidth="1.2" />
                  <line x1={wallLineX} y1={worktopBotY + 22} x2={wallLineX} y2={worktopBotY + 38} stroke="#f59e0b" strokeWidth="1.2" />
                  <line x1={worktopFrontX} y1={worktopBotY + 22} x2={worktopFrontX} y2={worktopBotY + 38} stroke="#f59e0b" strokeWidth="1.2" />
                  <text x={(wallLineX + worktopFrontX) / 2} y={worktopBotY + 44} fill="#fbbf24" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {worktopDepthCm.toFixed(1)} cm (Pllakë Pune)
                  </text>
                </g>

                <g className="dim-base-depth">
                  <line x1={wallLineX} y1={floorY + 35} x2={baseFrontX} y2={floorY + 35} stroke="#94a3b8" strokeWidth="1" />
                  <line x1={wallLineX} y1={floorY + 28} x2={wallLineX} y2={floorY + 42} stroke="#94a3b8" strokeWidth="1" />
                  <line x1={baseFrontX} y1={floorY + 28} x2={baseFrontX} y2={floorY + 42} stroke="#94a3b8" strokeWidth="1" />
                  <text x={(wallLineX + baseFrontX) / 2} y={floorY + 48} fill="#94a3b8" fontSize="10" fontFamily="monospace" textAnchor="middle">
                    {baseDepthCm} cm (Karkasë)
                  </text>
                </g>

                {plinthSetbackCm > 0 && (
                  <g className="dim-plinth-setback">
                    <line x1={plinthFrontX} y1={floorY + 12} x2={baseFrontX} y2={floorY + 12} stroke="#f59e0b" strokeWidth="1" />
                    <line x1={plinthFrontX} y1={floorY + 8} x2={plinthFrontX} y2={floorY + 16} stroke="#f59e0b" strokeWidth="1" />
                    <line x1={baseFrontX} y1={floorY + 8} x2={baseFrontX} y2={floorY + 16} stroke="#f59e0b" strokeWidth="1" />
                    <text x={(plinthFrontX + baseFrontX) / 2} y={floorY + 24} fill="#fbbf24" fontSize="8" fontFamily="monospace" textAnchor="middle">
                      {plinthSetbackCm}cm Notch
                    </text>
                  </g>
                )}

                {/* Elevation markers */}
                <g className="dim-clearance-vertical">
                  <line x1={worktopFrontX + 35} y1={wallBotY} x2={worktopFrontX + 35} y2={worktopTopY} stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5 3" />
                  <line x1={wallDoorFrontX + 8} y1={wallBotY} x2={worktopFrontX + 45} y2={wallBotY} stroke="#64748b" strokeWidth="0.8" strokeDasharray="2 2" />
                  <line x1={worktopFrontX + 8} y1={worktopTopY} x2={worktopFrontX + 45} y2={worktopTopY} stroke="#64748b" strokeWidth="0.8" strokeDasharray="2 2" />
                  <rect x={worktopFrontX + 45} y={(wallBotY + worktopTopY) / 2 - 12} width="95" height="24" rx="4" fill="#09090b" stroke="#38bdf8" strokeWidth="1" />
                  <text x={worktopFrontX + 92} y={(wallBotY + worktopTopY) / 2 + 4} fill="#38bdf8" fontSize="10" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {clearanceBacksplashCm}.0 cm
                  </text>
                </g>

                <g className="elevation-levels-right" fontFamily="monospace" fontSize="9">
                  <line x1={wallDoorFrontX} y1={wallTopY} x2={worktopFrontX + 90} y2={wallTopY} stroke="#3f3f46" strokeWidth="0.8" strokeDasharray="2 2" />
                  <text x={worktopFrontX + 95} y={wallTopY - 3} fill="#94a3b8">▼ +{wallTopCm.toFixed(1)} cm</text>
                  <text x={worktopFrontX + 95} y={wallTopY + 9} fill="#64748b" fontSize="7">Tavan i të sipërmeve (H={wallHeightCm}cm)</text>

                  <text x={worktopFrontX + 95} y={wallBotY - 3} fill="#38bdf8" fontWeight="bold">▼ +{wallBottomCm.toFixed(1)} cm</text>
                  <text x={worktopFrontX + 95} y={wallBotY + 9} fill="#64748b" fontSize="7">Bazë e të sipërmeve</text>

                  <text x={worktopFrontX + 95} y={worktopTopY - 3} fill="#fbbf24" fontWeight="bold">▼ +{(baseHeightCm + worktopThickness).toFixed(1)} cm</text>
                  <text x={worktopFrontX + 95} y={worktopTopY + 9} fill="#64748b" fontSize="7">Pllakë {worktopThickness}cm ({worktopLabelMaterial})</text>

                  <line x1={doorFrontX} y1={baseTopY} x2={worktopFrontX + 90} y2={baseTopY} stroke="#3f3f46" strokeWidth="0.8" strokeDasharray="2 2" />
                  <text x={worktopFrontX + 95} y={baseTopY - 3} fill="#71717a">▼ +{baseHeightCm.toFixed(1)} cm</text>
                  <text x={worktopFrontX + 95} y={baseTopY + 9} fill="#64748b" fontSize="7">Karkasë baze</text>

                  <line x1={plinthFrontX} y1={plinthTopY} x2={worktopFrontX + 90} y2={plinthTopY} stroke="#3f3f46" strokeWidth="0.8" strokeDasharray="2 2" />
                  <text x={worktopFrontX + 95} y={plinthTopY - 3} fill="#71717a">▼ +{plinthHCm.toFixed(1)} cm</text>
                  <text x={worktopFrontX + 95} y={plinthTopY + 9} fill="#64748b" fontSize="7">Plinth ({plinthVariant})</text>

                  <text x={worktopFrontX + 95} y={floorY - 3} fill="#a1a1aa" fontWeight="bold">±0.00 cm Dysheme</text>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Footer Info Strip */}
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-t border-zinc-800 text-xs text-zinc-400">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
            <span className="w-2 h-2 rounded-sm bg-blue-500"></span>
            <span>Karkasë + Derë + Dalje: <strong>56 + 1.8 + 2 = {primaryWorktopDepthCm.toFixed(1)} cm</strong></span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
            <span className="w-2 h-2 rounded-sm bg-sky-400"></span>
            <span>Tërheqja e Plinthit: <strong>-{plinthSetbackCm * 10} mm</strong></span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Specifikimi v2 · D-03 ({primaryWorktopDepthCm.toFixed(1)} cm)</span>
        </div>
      </div>
    </div>
  );
};

function renderSideHandle(
  x: number,
  y: number,
  handleType: HandleType,
  golaConfig: GolaConfig = DEFAULT_GOLA_CONFIG
) {
  if (handleType === 'None') return null;
  if (handleType === 'LinearBar') {
    return (
      <g>
        <line x1={x} y1={y - 8} x2={x + 10} y2={y - 8} stroke="#cbd5e1" strokeWidth="1.5" />
        <line x1={x + 10} y1={y - 8} x2={x + 10} y2={y + 8} stroke="#e2e8f0" strokeWidth="2.5" />
        <line x1={x} y1={y + 8} x2={x + 10} y2={y + 8} stroke="#cbd5e1" strokeWidth="1.5" />
      </g>
    );
  }
  if (handleType === 'Knob') {
    return <circle cx={x + 5} cy={y} r="3.5" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />;
  }
  if (handleType === 'ProfileIncaso' || handleType === 'FingerPull') {
    return (
      <path
        d={`M ${x - 4} ${y - 12} L ${x + 6} ${y - 12} L ${x + 6} ${y - 6} L ${x} ${y - 6}`}
        fill="#94a3b8"
        stroke="#475569"
        strokeWidth="1"
      />
    );
  }
  if (handleType === 'GolaProfile') {
    const color = GOLA_FINISH_METAS[golaConfig.finish].colorHex;
    const isU = golaConfig.variant === 'gla_u6';
    const isThrough = golaConfig.runMode === 'through';
    const topY = y - 22;
    return (
      <g className="side-gola-profile">
        {isThrough && (
          <rect
            x={x - 14}
            y={topY - 2}
            width={10}
            height={isU ? 24 : 18}
            fill="none"
            stroke="#f59e0b"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
        )}
        {isU ? (
          <path
            d={`M ${x - 3} ${topY} L ${x - 12} ${topY} L ${x - 12} ${topY + 20} L ${x - 3} ${topY + 20}`}
            fill="none"
            stroke={color}
            strokeWidth="3.5"
          />
        ) : (
          <path
            d={`M ${x - 12} ${topY} L ${x - 12} ${topY + 15} L ${x - 3} ${topY + 15}`}
            fill="none"
            stroke={color}
            strokeWidth="3.5"
          />
        )}
        <circle cx={x - 12} cy={topY + 8} r="1.5" fill="#38bdf8" />
      </g>
    );
  }
  return null;
}

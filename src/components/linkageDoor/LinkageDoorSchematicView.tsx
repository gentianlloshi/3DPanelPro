/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { LinkageDoorInput, SYSTEM_CONSTANTS } from '../../types/linkageDoor';
import { solveLinkageSystem } from '../../services/linkageDoorSolver';
import { export2dSvgToPdf } from '../../services/pdfExport';
import { type Cad2dLegendItemSpec, CAD_2D_STANDARD } from '../../services/cad2dStandard';
import { CadLegendStrip, CadSvgDefs } from '../cad/Cad2dPrimitives';
import { Compass, FileDown, Loader2 } from 'lucide-react';

interface LinkageDoorSchematicViewProps {
  input: LinkageDoorInput;
  onChangeInput?: (updater: Partial<LinkageDoorInput>) => void;
  export2dPdfRef?: React.MutableRefObject<(() => Promise<void>) | null>;
}

export const LinkageDoorSchematicView: React.FC<LinkageDoorSchematicViewProps> = ({
  input,
  export2dPdfRef,
}) => {
  const [viewMode, setViewMode] = useState<'combined' | 'plan' | 'elevation' | 'section'>('combined');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const solution = solveLinkageSystem(input);
  const C = SYSTEM_CONSTANTS;

  const totalLength = solution.totalTrackLength;
  const pocketD = input.isPocketMode ? input.D_pocket : 0;
  const clearL = input.L_clear;
  const H_opening = input.H_opening;

  // Përmasat e kanvasit sipas modalitetit të shikimit
  const svgWidth = 1200;
  const svgHeight =
    viewMode === 'combined'
      ? 1260
      : viewMode === 'elevation' || viewMode === 'section'
        ? 960
        : 480;

  // Margjina të bollshme për të shmangur çdo prerje (clipping) të kuotave
  const paddingLeft = 170;
  const paddingRight = 60;
  const contentW = svgWidth - paddingLeft - paddingRight;

  // Shkalla e unifikuar CAD nuk duhet të varet nga lëvizja e H_opening (2000-3200mm),
  // në mënyrë që ndryshimi i lartësisë dysheme-tavan të mos shkurtojë/zgjasë shinën horizontalisht.
  const elevTop = viewMode === 'combined' ? 320 : 50;
  const availableH = 780;
  const maxReferenceCeilingMm = Math.max(3200, H_opening);
  const isometricScale = Math.min(
    contentW / Math.max(1, totalLength),
    availableH / maxReferenceCeilingMm
  );

  const linkageLegendItems: Cad2dLegendItemSpec[] = [
    { id: 'ld-track', kind: 'solidRect', color: '#475569', label: `Shinë Tavani ${C.topTrackRecess}mm` },
    { id: 'ld-glass', kind: 'line', color: '#0284c7', label: `Xham Temperuar ${C.glassThickness}mm` },
    { id: 'ld-stile', kind: 'dashedRect', color: '#38bdf8', label: `Profil Alumini ${C.frameFaceWidth}×${C.frameDepth}mm` },
    { id: 'ld-wheel', kind: 'circle', color: '#10b981', label: `Hapësira Rrotave ${C.bottomWheelGap}mm` },
  ];

  const handleExportPdf = async () => {
    if (!svgRef.current) return;
    setPdfError(null);
    setIsExportingPdf(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const viewLabel =
        viewMode === 'combined'
          ? 'Planimetri + Pamje Ballore'
          : viewMode === 'plan'
            ? 'Planimetri (Top)'
            : viewMode === 'section'
              ? 'Prerje Tërthore (Section)'
              : 'Pamja Ballore (Elevation)';
      await export2dSvgToPdf(svgRef.current, {
        viewKind: viewMode === 'plan' ? 'top' : viewMode === 'section' ? 'side' : 'front',
        viewTitle: `Linkage Pocket Door — ${viewLabel}`,
        subtitle: `L_clear: ${input.L_clear}mm · H_opening: ${input.H_opening}mm · N=${solution.N} kanate (${solution.panelWidth}×${solution.panelHeight}mm)`,
        filename: `3DPanel_LinkageDoor_2D_${viewMode}_${today}.pdf`,
        standardLabel: `Profil Alumin 6063-T5 · Pitch ${solution.trackPitch} mm`,
        footerLabel: 'CAD Blueprint 2D · Linkage Pocket Door (SSOT) · Vektor SVG',
        widthPx: svgWidth,
        heightPx: svgHeight,
      });
    } catch {
      setPdfError('Eksporti i skicës 2D në PDF dështoi. Provoni përsëri.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportPdfRef = useRef(handleExportPdf);
  handleExportPdfRef.current = handleExportPdf;

  useEffect(() => {
    if (!export2dPdfRef) return;
    export2dPdfRef.current = async () => {
      await handleExportPdfRef.current();
    };
    return () => {
      export2dPdfRef.current = null;
    };
  }, [export2dPdfRef]);

  return (
    <div className="flex flex-col h-full bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl relative select-none">
      {/* Top Bar i Skicës 2D */}
      <div className="flex items-center justify-between flex-wrap gap-2 px-4 py-2 bg-zinc-900/90 border-b border-zinc-800 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-zinc-100 bg-zinc-950 px-2.5 py-1 rounded-lg border border-zinc-800">
            <Compass className="w-3.5 h-3.5 text-blue-400" />
            <span>Skica Teknike 2D CAD (Blueprint)</span>
          </div>
          <span className="text-zinc-400 font-mono hidden sm:inline">
            L_clear: <strong className="text-blue-400">{input.L_clear}mm</strong> · H_opening:{' '}
            <strong className="text-emerald-400">{input.H_opening}mm</strong> · W_p:{' '}
            <strong className="text-sky-400">{solution.panelWidth}mm</strong> · N ={' '}
            <strong className="text-amber-400">{solution.N} kanate</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-lg p-1">
            <button
              type="button"
              onClick={() => setViewMode('combined')}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                viewMode === 'combined' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Kombinuar
            </button>
            <button
              type="button"
              onClick={() => setViewMode('plan')}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                viewMode === 'plan' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Planimetri (Top)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('elevation')}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                viewMode === 'elevation' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Ballore (Elevation)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('section')}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                viewMode === 'section' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Prerje Tërthore (Section)
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf}
            aria-label="Eksporto skicën 2D në PDF"
            title="Eksporto skicën aktuale 2D në PDF (White Mode vektor)"
            className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isExportingPdf ? 'Duke eksportuar...' : 'Shkarko PDF'}</span>
          </button>
        </div>
      </div>

      {pdfError && (
        <div role="alert" className="px-4 py-1.5 bg-red-950/70 border-b border-red-800/70 text-xs text-red-200">
          {pdfError}
        </div>
      )}

      {/* SVG Canvas me Scrollbar të brendshëm nëse nevojitet */}
      <div className="flex-1 w-full h-full p-3 sm:p-4 overflow-auto flex items-center justify-center bg-zinc-950">
        <svg
          ref={svgRef}
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto max-h-[85vh] drop-shadow-md select-none font-mono"
        >
          <CadSvgDefs />

          {/* Sfond me rrjetë diskrete CAD */}
          <rect width={svgWidth} height={svgHeight} fill="url(#grid-dots)" data-print-fill="#ffffff" />

          {/* ============================================================ */}
          {/* PJESA 1: PLANIMETRIA (TOP PLAN VIEW)                         */}
          {/* ============================================================ */}
          {(viewMode === 'combined' || viewMode === 'plan') && (() => {
            const planTop = viewMode === 'combined' ? 30 : 60;
            const planScaleX =
              viewMode === 'combined'
                ? isometricScale
                : contentW / Math.max(1, totalLength);
            const startX = paddingLeft;
            const drawW = totalLength * planScaleX;
            const trackPitchPx = 28;
            const cavityDepthPx = solution.N * trackPitchPx + 20;

            return (
              <g transform={`translate(0, ${planTop})`}>
                {/* Titulli i Seksionit */}
                <text x={startX} y={20} fill="#94a3b8" fontSize="13" fontWeight="bold">
                  PLAN VIEW (SHIKIMI NGA LART) — SHINAT PARALELE & XHEPI (PITCH = {solution.trackPitch}mm)
                </text>

                {/* Muri Pritës / Closing Jamb në të djathtë */}
                <rect
                  x={startX + drawW}
                  y={40}
                  width={24}
                  height={cavityDepthPx + 36}
                  fill="#27272a"
                  stroke="#52525b"
                  strokeWidth="1.4"
                  rx="1"
                />
                <text
                  x={startX + drawW + 12}
                  y={cavityDepthPx + 96}
                  fill="#71717a"
                  fontSize="10"
                  textAnchor="middle"
                >
                  Muri Pritës
                </text>

                {/* Karkasa e Xhepit prej Druri në të majtë */}
                {input.isPocketMode && (
                  <g>
                    <rect
                      x={startX}
                      y={40}
                      width={pocketD * planScaleX}
                      height={cavityDepthPx + 36}
                      fill="#1e1b18"
                      data-print-fill="#fef3c7"
                      stroke="#b45309"
                      strokeWidth="1.5"
                      strokeDasharray="4 2"
                      rx="2"
                    />
                    <text
                      x={startX + (pocketD * planScaleX) / 2}
                      y={cavityDepthPx + 62}
                      fill="#f59e0b"
                      fontSize="11"
                      textAnchor="middle"
                      fontWeight="bold"
                    >
                      XHEPI I DRURIT (D = {pocketD} mm)
                    </text>

                    {/* Kanali për derën Pivot & Slide */}
                    {input.hasCoverDoor && (
                      <rect
                        x={startX}
                        y={40 + cavityDepthPx + 10}
                        width={pocketD * planScaleX}
                        height={18}
                        fill="#261d15"
                        data-print-fill="#fde68a"
                        stroke="#d97706"
                        strokeWidth="1"
                        rx="1"
                      />
                    )}
                  </g>
                )}

                {/* Shinat Paralele (Parallel Multi-Tracks) */}
                {Array.from({ length: solution.N }).map((_, idx) => {
                  const ySlot = 56 + idx * trackPitchPx;
                  return (
                    <g key={`track-line-${idx}`}>
                      <line
                        x1={startX}
                        y1={ySlot}
                        x2={startX + drawW}
                        y2={ySlot}
                        stroke="#3f3f46"
                        strokeWidth="2"
                        strokeDasharray="6 3"
                      />
                      <text x={startX - 12} y={ySlot + 3} fill="#71717a" fontSize="9" textAnchor="end">
                        Shina {idx + 1}
                      </text>
                    </g>
                  );
                })}

                {/* Kanatet lëvizëse në Planimetri sipas kinematikës X_i(t) */}
                {solution.kinematics.map((k) => {
                  const xPos = startX + k.xCurrent * planScaleX;
                  const panelW = solution.panelWidth * planScaleX;
                  const yPos = 47 + (k.panelIndex - 1) * trackPitchPx;
                  return (
                    <g key={`top-panel-${k.panelIndex}`}>
                      <rect
                        x={xPos}
                        y={yPos}
                        width={panelW}
                        height={18}
                        fill="#0f172a"
                        data-print-fill="#f1f5f9"
                        stroke={k.panelIndex === 1 ? '#38bdf8' : '#60a5fa'}
                        strokeWidth="1.8"
                        rx="1.5"
                      />
                      {/* Xhami në mes */}
                      <line
                        x1={xPos + 4}
                        y1={yPos + 9}
                        x2={xPos + panelW - 4}
                        y2={yPos + 9}
                        stroke="#0284c7"
                        strokeWidth="3"
                      />
                      {/* Doreza te Paneli 1 */}
                      {k.panelIndex === 1 && (
                        <rect
                          x={xPos + panelW - 8}
                          y={yPos - 2}
                          width={3}
                          height={22}
                          fill="#38bdf8"
                          rx="0.5"
                        />
                      )}
                      <text
                        x={xPos + panelW / 2}
                        y={yPos + 13}
                        fill="#bae6fd"
                        fontSize="9"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        P{k.panelIndex} ({solution.panelWidth}mm)
                      </text>
                    </g>
                  );
                })}

                {/* Kuota e Hapësirës së Lirë L_clear */}
                <line
                  x1={startX + pocketD * planScaleX}
                  y1={cavityDepthPx + 82}
                  x2={startX + drawW}
                  y2={cavityDepthPx + 82}
                  stroke="#38bdf8"
                  strokeWidth="1.4"
                  markerStart="url(#arrow-cad)"
                  markerEnd="url(#arrow-cad)"
                />
                <text
                  x={startX + pocketD * planScaleX + (clearL * planScaleX) / 2}
                  y={cavityDepthPx + 77}
                  fill="#38bdf8"
                  fontSize="11"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  Hapësira e Lirë (L_clear = {input.L_clear} mm)
                </text>

                {/* Kuota e Thellësisë së Xhepit D_pocket */}
                {input.isPocketMode && (
                  <g>
                    <line
                      x1={startX}
                      y1={cavityDepthPx + 82}
                      x2={startX + pocketD * planScaleX}
                      y2={cavityDepthPx + 82}
                      stroke="#f59e0b"
                      strokeWidth="1.4"
                      markerStart="url(#arrow-amber)"
                      markerEnd="url(#arrow-amber)"
                    />
                    <text
                      x={startX + (pocketD * planScaleX) / 2}
                      y={cavityDepthPx + 96}
                      fill="#f59e0b"
                      fontSize="10"
                      textAnchor="middle"
                    >
                      D_pocket = {input.D_pocket} mm
                    </text>
                  </g>
                )}
              </g>
            );
          })()}

          {/* ============================================================ */}
          {/* PJESA 2: PRERJA BALLORE (FRONT ELEVATION VIEW - PROPORTIONAL)*/}
          {/* ============================================================ */}
          {(viewMode === 'combined' || viewMode === 'elevation') && (() => {
            const scale = isometricScale;

            const startX = paddingLeft;
            const drawW = totalLength * scale;
            const drawH = H_opening * scale;

            // Dyshemeja (±0.00mm) mbetet e ankoruar poshtë, ndërsa tavani lëviz vertikalisht sipas H_opening
            const yFloor = elevTop + 30 + availableH;
            const yCeiling = yFloor - drawH;

            const panelTopOffset = 5 * scale;
            const panelH = solution.panelHeight * scale;
            const panelW = solution.panelWidth * scale;
            const frameFacePx = Math.max(3, C.frameFaceWidth * scale);
            const trackRecessPx = Math.max(6, C.topTrackRecess * scale);
            const bottomWheelGapPx = Math.max(2.5, C.bottomWheelGap * scale);

            return (
              <g
                data-testid="linkage-elevation-group"
                data-draw-width={drawW.toFixed(2)}
                data-draw-height={drawH.toFixed(2)}
                data-h-opening={H_opening}
                data-total-track-length={totalLength}
              >
                {/* Titulli i Seksionit Ballor */}
                <text x={startX} y={elevTop + 14} fill="#94a3b8" fontSize="13" fontWeight="bold">
                  FRONT ELEVATION (PRERJE BALLORE) — LARTËSIA DYSHEME-TAVAN (H = {H_opening} mm)
                </text>

                {/* Linja e Tavanit (+2700mm) */}
                <line
                  x1={startX - 15}
                  y1={yCeiling}
                  x2={startX + drawW + 20}
                  y2={yCeiling}
                  stroke="#64748b"
                  strokeWidth="1.8"
                />
                {/* Benchmark i Tavanit */}
                <polygon
                  points={`${startX - 15},${yCeiling} ${startX - 23},${yCeiling - 6} ${startX - 23},${yCeiling + 6}`}
                  fill="#64748b"
                />
                <text x={startX - 28} y={yCeiling + 4} fill="#94a3b8" fontSize="11" textAnchor="end">
                  TAVANI (+{H_opening} mm)
                </text>

                {/* Linja e Dyshemesë (±0.00mm) */}
                <line
                  x1={startX - 15}
                  y1={yFloor}
                  x2={startX + drawW + 20}
                  y2={yFloor}
                  stroke="#94a3b8"
                  strokeWidth="2.5"
                />
                {/* Benchmark i Dyshemesë */}
                <polygon
                  points={`${startX - 15},${yFloor} ${startX - 23},${yFloor - 6} ${startX - 23},${yFloor + 6}`}
                  fill="#94a3b8"
                />
                <text x={startX - 28} y={yFloor + 4} fill="#94a3b8" fontSize="11" textAnchor="end">
                  DYSHEMEJA (±0.00 mm)
                </text>

                {/* Shina e Fshehur në Tavan (Top Recessed Track 50mm) */}
                <rect
                  x={startX}
                  y={yCeiling}
                  width={drawW}
                  height={trackRecessPx}
                  fill="#1e293b"
                  stroke="#475569"
                  strokeWidth="1.2"
                />
                {/* Amortizatorët Soft-Close/Soft-Open brenda shinës */}
                {Array.from({ length: solution.N }).map((_, i) => (
                  <rect
                    key={`damper-${i}`}
                    x={startX + 10 + i * (drawW / (solution.N + 1))}
                    y={yCeiling + 2}
                    width={18}
                    height={Math.max(3, trackRecessPx - 4)}
                    fill="#10b981"
                    opacity="0.8"
                    rx="1"
                  />
                ))}
                <text x={startX + 30} y={yCeiling + trackRecessPx + 12} fill="#94a3b8" fontSize="9">
                  Shinë e Fshehur Tavani (50mm Recess me {solution.damperCount} Amortizatorë)
                </text>

                {/* Karkasa e Xhepit prej Druri në Elevation */}
                {input.isPocketMode && (
                  <g>
                    <rect
                      x={startX}
                      y={yCeiling}
                      width={pocketD * scale}
                      height={drawH}
                      fill="#1c1917"
                      data-print-fill="#fef3c7"
                      fillOpacity="0.85"
                      stroke="#b45309"
                      strokeWidth="1.5"
                      strokeDasharray="4 2"
                    />
                    <text
                      x={startX + (pocketD * scale) / 2}
                      y={yCeiling + drawH / 2}
                      fill="#f59e0b"
                      fontSize="12"
                      textAnchor="middle"
                      fontWeight="bold"
                      transform={`rotate(-90, ${startX + (pocketD * scale) / 2}, ${yCeiling + drawH / 2})`}
                    >
                      XHEPI I DRURIT (H = {H_opening} mm · D = {pocketD} mm)
                    </text>
                  </g>
                )}

                {/* Muri Pritës në të djathtë */}
                <rect
                  x={startX + drawW}
                  y={yCeiling}
                  width={20}
                  height={drawH}
                  fill="#27272a"
                  stroke="#52525b"
                  strokeWidth="1.4"
                />

                {/* Kanatet në Ballore - Shkallëzuar saktësisht me raport real H/W ~4.16 */}
                {solution.kinematics.map((k) => {
                  const xPos = startX + k.xCurrent * scale;
                  const yTop = yCeiling + panelTopOffset;

                  return (
                    <g key={`front-panel-${k.panelIndex}`}>
                      {/* Korniza e Jashtme e Aluminit 20x40mm */}
                      <rect
                        x={xPos}
                        y={yTop}
                        width={panelW}
                        height={panelH}
                        fill="#090d16"
                        stroke={k.panelIndex === 1 ? '#38bdf8' : '#64748b'}
                        strokeWidth="1.8"
                        rx="1"
                      />

                      {/* Vija diagonale qosheje 45 gradë (Miter Joints) */}
                      <line x1={xPos} y1={yTop} x2={xPos + frameFacePx} y2={yTop + frameFacePx} stroke="#475569" strokeWidth="1" />
                      <line x1={xPos + panelW} y1={yTop} x2={xPos + panelW - frameFacePx} y2={yTop + frameFacePx} stroke="#475569" strokeWidth="1" />
                      <line x1={xPos} y1={yTop + panelH} x2={xPos + frameFacePx} y2={yTop + panelH - frameFacePx} stroke="#475569" strokeWidth="1" />
                      <line x1={xPos + panelW} y1={yTop + panelH} x2={xPos + panelW - frameFacePx} y2={yTop + panelH - frameFacePx} stroke="#475569" strokeWidth="1" />

                      {/* Fleta e Xhamit të Temperuar 8mm */}
                      <rect
                        x={xPos + frameFacePx}
                        y={yTop + frameFacePx}
                        width={panelW - 2 * frameFacePx}
                        height={panelH - 2 * frameFacePx}
                        fill="#0284c7"
                        data-print-fill="#e0f2fe"
                        fillOpacity="0.22"
                        stroke="#0ea5e9"
                        strokeWidth="1"
                      />

                      {/* Refleksione estetike të xhamit */}
                      <line
                        x1={xPos + frameFacePx + 10}
                        y1={yTop + frameFacePx + 30}
                        x2={xPos + panelW - frameFacePx - 20}
                        y2={yTop + frameFacePx + 110}
                        stroke="#38bdf8"
                        strokeWidth="1.2"
                        opacity="0.35"
                      />
                      <line
                        x1={xPos + frameFacePx + 10}
                        y1={yTop + frameFacePx + 50}
                        x2={xPos + panelW - frameFacePx - 20}
                        y2={yTop + frameFacePx + 130}
                        stroke="#38bdf8"
                        strokeWidth="0.8"
                        opacity="0.25"
                      />

                      {/* Doreza e Inkasuar te Paneli 1 (Lartësia ergonomike ~1000mm nga dyshemeja) */}
                      {k.panelIndex === 1 && (() => {
                        const handleH = Math.max(25, 300 * scale);
                        const handleY = yFloor - 1000 * scale - handleH / 2;
                        return (
                          <g>
                            <rect
                              x={xPos + panelW - frameFacePx - 3}
                              y={handleY}
                              width={4}
                              height={handleH}
                              fill="#f8fafc"
                              data-print-fill="#cbd5e1"
                              stroke="#0284c7"
                              strokeWidth="0.8"
                              rx="1"
                            />
                            <text
                              x={xPos + panelW + 6}
                              y={handleY + handleH / 2 + 3}
                              fill="#38bdf8"
                              fontSize="8"
                            >
                              Dorezë (300mm)
                            </text>
                          </g>
                        );
                      })()}

                      {/* Rrotat Anti-Sway poshtë kanatit në hapësirën 12mm */}
                      <circle cx={xPos + 16} cy={yTop + panelH + bottomWheelGapPx / 2} r={Math.max(2, 4 * scale)} fill="#94a3b8" />
                      <circle cx={xPos + panelW - 16} cy={yTop + panelH + bottomWheelGapPx / 2} r={Math.max(2, 4 * scale)} fill="#94a3b8" />

                      {/* Etiketa e Kanatit */}
                      <text
                        x={xPos + panelW / 2}
                        y={yTop + 24}
                        fill="#bae6fd"
                        fontSize="10"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        Kanati P{k.panelIndex}
                      </text>
                      <text
                        x={xPos + panelW / 2}
                        y={yTop + 38}
                        fill="#7dd3fc"
                        fontSize="8.5"
                        textAnchor="middle"
                      >
                        {solution.panelWidth} × {solution.panelHeight} mm
                      </text>
                    </g>
                  );
                })}

                {/* Shiriti Mbrojtës i Dyshemesë (Floor Strip 0-0) */}
                {input.hasFloorStrip && (
                  <line
                    x1={startX}
                    y1={yFloor}
                    x2={startX + drawW}
                    y2={yFloor}
                    stroke="#38bdf8"
                    strokeWidth="3.5"
                    strokeDasharray="10 2"
                  />
                )}

                {/* ============================================================ */}
                {/* KUOTA VERTIKALE KRYESORE: H_opening = 2700mm (JO E PRERË!)   */}
                {/* ============================================================ */}
                <g>
                  {/* Vija e plotë e kuotës nga Tavani te Dyshemeja */}
                  <line
                    x1={startX - 48}
                    y1={yCeiling}
                    x2={startX - 48}
                    y2={yFloor}
                    stroke="#10b981"
                    strokeWidth="1.8"
                    markerStart="url(#arrow-green)"
                    markerEnd="url(#arrow-green)"
                  />
                  {/* Linja ndihmëse horizontale lart e poshtë */}
                  <line x1={startX - 58} y1={yCeiling} x2={startX - 15} y2={yCeiling} stroke="#10b981" strokeWidth="1" strokeDasharray="2 2" />
                  <line x1={startX - 58} y1={yFloor} x2={startX - 15} y2={yFloor} stroke="#10b981" strokeWidth="1" strokeDasharray="2 2" />

                  {/* Teksti i Lartësisë i vendosur plotësisht brenda margjinës së majtë (x = 100px) */}
                  <g transform={`translate(${startX - 65}, ${(yCeiling + yFloor) / 2})`}>
                    <text
                      transform="rotate(-90)"
                      fill="#10b981"
                      fontSize="12.5"
                      textAnchor="middle"
                      fontWeight="bold"
                    >
                      Lartësia H_opening = {H_opening} mm
                    </text>
                  </g>
                </g>

                {/* Kuota Vertikale e Kanatit H_p = 2683mm */}
                <g>
                  <line
                    x1={startX - 12}
                    y1={yCeiling + panelTopOffset}
                    x2={startX - 12}
                    y2={yCeiling + panelTopOffset + panelH}
                    stroke="#38bdf8"
                    strokeWidth="1.2"
                    markerStart="url(#arrow-cad)"
                    markerEnd="url(#arrow-cad)"
                  />
                  <g transform={`translate(${startX - 20}, ${yCeiling + panelTopOffset + panelH / 2})`}>
                    <text
                      transform="rotate(-90)"
                      fill="#38bdf8"
                      fontSize="9.5"
                      textAnchor="middle"
                    >
                      H_p = {solution.panelHeight} mm
                    </text>
                  </g>
                </g>

                {/* Kuota Horizontale e Gjerësisë Totale */}
                <g>
                  <line
                    x1={startX}
                    y1={yFloor + 38}
                    x2={startX + drawW}
                    y2={yFloor + 38}
                    stroke="#94a3b8"
                    strokeWidth="1.4"
                    markerStart="url(#arrow-cad)"
                    markerEnd="url(#arrow-cad)"
                  />
                  <text
                    x={startX + drawW / 2}
                    y={yFloor + 54}
                    fill="#cbd5e1"
                    fontSize="11"
                    textAnchor="middle"
                    fontWeight="bold"
                  >
                    Gjatësia Totale e Shinës = {solution.totalTrackLength} mm
                  </text>
                </g>
              </g>
            );
          })()}

          {/* ============================================================ */}
          {/* PJESA 3: PRERJE TËRTHORE KONSTRUKTIVE (VERTICAL CROSS-SECTION)*/}
          {/* ============================================================ */}
          {viewMode === 'section' && (() => {
            const secScaleY = 700 / Math.max(3200, H_opening);
            const depthScale = 1.8;
            const yFloor = 820;
            const yCeiling = yFloor - H_opening * secScaleY;
            const recessH = Math.max(18, C.topTrackRecess * secScaleY * 1.4);
            const panelTopGapPx = 5 * secScaleY;
            const panelH = solution.panelHeight * secScaleY;
            const bottomGapPx = Math.max(4, C.bottomWheelGap * secScaleY);
            const trackPitchPx = solution.trackPitch * depthScale;
            const frameDepthPx = C.frameDepth * depthScale;
            const glassThickPx = Math.max(6, C.glassThickness * depthScale);
            const totalTrackDepthMm = solution.N * solution.trackPitch;
            const totalTrackDepthPx = totalTrackDepthMm * depthScale + 36;
            const secX = Math.max(290, (svgWidth - totalTrackDepthPx) / 2);

            return (
              <g data-testid="linkage-section-group">
                <text x={150} y={40} fill="#94a3b8" fontSize="13" fontWeight="bold">
                  PRERJE TËRTHORE KONSTRUKTIVE (SECTION) — SHINA {C.topTrackRecess}mm · XHAM {C.glassThickness}mm · H = {H_opening} mm
                </text>

                {/* Structural Concrete Ceiling Header Slab */}
                <rect
                  x={150}
                  y={yCeiling - 34}
                  width={svgWidth - 300}
                  height={34}
                  fill="#1f2937"
                  data-print-fill="#f1f5f9"
                  stroke="#52525b"
                  strokeWidth="1.4"
                />
                <rect
                  x={150}
                  y={yCeiling - 34}
                  width={svgWidth - 300}
                  height={34}
                  fill="url(#wallBrickHatch)"
                  opacity={0.55}
                />

                {/* Ceiling & Floor Datum Benchmarks */}
                <line x1={140} y1={yCeiling} x2={svgWidth - 140} y2={yCeiling} stroke="#10b981" strokeWidth="1.6" strokeDasharray="6 4" />
                <text x={svgWidth - 145} y={yCeiling - 10} fill="#34d399" fontSize="10.5" textAnchor="end" fontWeight="bold">
                  TAVANI (+{H_opening} mm)
                </text>

                <line x1={140} y1={yFloor} x2={svgWidth - 140} y2={yFloor} stroke="#94a3b8" strokeWidth="2.4" />
                <text x={svgWidth - 145} y={yFloor - 6} fill="#cbd5e1" fontSize="10.5" textAnchor="end" fontWeight="bold">
                  DYSHEMEJA (±0.00 mm)
                </text>

                {/* Recessed 50mm Ceiling Multi-Track Profile Housing */}
                <rect
                  x={secX - 12}
                  y={yCeiling - recessH}
                  width={totalTrackDepthPx + 24}
                  height={recessH}
                  fill="#0f172a"
                  data-print-fill="#e2e8f0"
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                  rx="2"
                />
                <text
                  x={secX + totalTrackDepthPx / 2}
                  y={yCeiling - recessH - 10}
                  fill="#38bdf8"
                  fontSize="10.5"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  Kutia e Shinës së Fshehur ({C.topTrackRecess}mm Recess · {solution.damperCount} Amortizatorë)
                </text>

                {/* Optional Timber Pocket Housing Outline (left/rear walls 18mm) */}
                {input.isPocketMode && (
                  <g>
                    <rect
                      x={secX - 24}
                      y={yCeiling}
                      width={14}
                      height={H_opening * secScaleY}
                      fill="#292524"
                      data-print-fill="#fef3c7"
                      stroke="#b45309"
                      strokeWidth="1.2"
                      strokeDasharray="4 2"
                    />
                    <rect
                      x={secX + totalTrackDepthPx + 10}
                      y={yCeiling}
                      width={14}
                      height={H_opening * secScaleY}
                      fill="#292524"
                      data-print-fill="#fef3c7"
                      stroke="#b45309"
                      strokeWidth="1.2"
                      strokeDasharray="4 2"
                    />
                    <text
                      x={secX - 30}
                      y={yCeiling + 60}
                      fill="#f59e0b"
                      fontSize="9.5"
                      textAnchor="end"
                    >
                      Mur Xhepi 18mm
                    </text>
                  </g>
                )}

                {/* Cover Door Pivot & Slide Leaf indicator */}
                {input.hasCoverDoor && (
                  <g>
                    <rect
                      x={secX + totalTrackDepthPx + 32}
                      y={yCeiling + panelTopGapPx}
                      width={18 * depthScale}
                      height={panelH}
                      fill="#78350f"
                      data-print-fill="#fde68a"
                      fillOpacity={0.7}
                      stroke="#f59e0b"
                      strokeWidth="1.4"
                    />
                    <text
                      x={secX + totalTrackDepthPx + 48}
                      y={yCeiling + panelH * 0.4}
                      fill="#fbbf24"
                      fontSize="9.5"
                    >
                      Kanat Mbulues (18mm)
                    </text>
                  </g>
                )}

                {/* N Parallel Staggered Tracks + Door Cross-Sections */}
                {Array.from({ length: solution.N }).map((_, idx) => {
                  const centerZ = secX + 24 + idx * trackPitchPx + frameDepthPx / 2;
                  const doorX = centerZ - frameDepthPx / 2;
                  const glassX = centerZ - glassThickPx / 2;
                  const panelTopY = yCeiling + panelTopGapPx;
                  const panelBotY = panelTopY + panelH;
                  return (
                    <g key={`sec-track-${idx}`}>
                      {/* Track Channel Cavity & Soft-Close Damper */}
                      <rect
                        x={doorX + 6}
                        y={yCeiling - recessH + 4}
                        width={frameDepthPx - 12}
                        height={recessH - 6}
                        fill="#1e293b"
                        data-print-fill="#cbd5e1"
                        stroke="#64748b"
                        strokeWidth="1"
                      />
                      <rect
                        x={centerZ - 6}
                        y={yCeiling - recessH + 6}
                        width={12}
                        height={8}
                        fill="#10b981"
                        rx="1"
                      />
                      {/* Suspension Bolt */}
                      <line
                        x1={centerZ}
                        y1={yCeiling - 8}
                        x2={centerZ}
                        y2={panelTopY}
                        stroke="#e2e8f0"
                        strokeWidth="2.5"
                      />

                      {/* 40mm Aluminum Frame Outer Profile */}
                      <rect
                        x={doorX}
                        y={panelTopY}
                        width={frameDepthPx}
                        height={panelH}
                        fill="#090d16"
                        data-print-fill="#f8fafc"
                        stroke={idx === 0 ? '#38bdf8' : '#64748b'}
                        strokeWidth="1.8"
                        rx="1"
                      />

                      {/* 8mm Tempered Glass Center Core */}
                      <rect
                        x={glassX}
                        y={panelTopY + 14}
                        width={glassThickPx}
                        height={Math.max(40, panelH - 28)}
                        fill="#0284c7"
                        data-print-fill="#bae6fd"
                        fillOpacity={0.55}
                        stroke="#38bdf8"
                        strokeWidth="1"
                      />

                      {/* Recessed Handle on Panel 1 */}
                      {idx === 0 && (
                        <rect
                          x={doorX - 3}
                          y={yFloor - 1000 * secScaleY - 26}
                          width={4}
                          height={52}
                          fill="#f59e0b"
                          rx="1"
                        />
                      )}

                      {/* Bottom Anti-Sway Wheel (12mm Gap) */}
                      <circle
                        cx={centerZ}
                        cy={panelBotY + bottomGapPx / 2}
                        r={Math.max(3, bottomGapPx * 0.42)}
                        fill="#94a3b8"
                        stroke="#38bdf8"
                        strokeWidth="1"
                      />

                      {/* Track label */}
                      <text
                        x={centerZ}
                        y={yFloor + 20}
                        fill="#bae6fd"
                        fontSize="9.5"
                        textAnchor="middle"
                        fontWeight="bold"
                      >
                        P{idx + 1}
                      </text>
                      <text
                        x={centerZ}
                        y={yFloor + 33}
                        fill="#71717a"
                        fontSize="8.5"
                        textAnchor="middle"
                      >
                        Shina {idx + 1}
                      </text>
                    </g>
                  );
                })}

                {/* Flush Floor Strip */}
                {input.hasFloorStrip && (
                  <line
                    x1={secX - 10}
                    y1={yFloor}
                    x2={secX + totalTrackDepthPx + 10}
                    y2={yFloor}
                    stroke="#38bdf8"
                    strokeWidth="3.5"
                    strokeDasharray="8 2"
                  />
                )}

                {/* Vertical Rulers */}
                <line
                  x1={190}
                  y1={yCeiling}
                  x2={190}
                  y2={yFloor}
                  stroke="#10b981"
                  strokeWidth="1.8"
                  markerStart="url(#arrow-green)"
                  markerEnd="url(#arrow-green)"
                />
                <g transform={`translate(174, ${(yCeiling + yFloor) / 2})`}>
                  <text transform="rotate(-90)" fill="#10b981" fontSize="12" textAnchor="middle" fontWeight="bold">
                    H_opening = {H_opening} mm
                  </text>
                </g>

                <line
                  x1={230}
                  y1={yCeiling + panelTopGapPx}
                  x2={230}
                  y2={yCeiling + panelTopGapPx + panelH}
                  stroke="#38bdf8"
                  strokeWidth="1.4"
                  markerStart="url(#arrow-cad)"
                  markerEnd="url(#arrow-cad)"
                />
                <g transform={`translate(216, ${(yCeiling + yFloor) / 2})`}>
                  <text transform="rotate(-90)" fill="#38bdf8" fontSize="10" textAnchor="middle">
                    H_p = {solution.panelHeight} mm (Rrotat {C.bottomWheelGap}mm)
                  </text>
                </g>

                {/* Horizontal Total Track Depth Ruler */}
                <line
                  x1={secX}
                  y1={yFloor + 54}
                  x2={secX + totalTrackDepthPx}
                  y2={yFloor + 54}
                  stroke="#f59e0b"
                  strokeWidth="1.4"
                  markerStart="url(#arrow-amber)"
                  markerEnd="url(#arrow-amber)"
                />
                <text
                  x={secX + totalTrackDepthPx / 2}
                  y={yFloor + 72}
                  fill="#fbbf24"
                  fontSize="10.5"
                  textAnchor="middle"
                  fontWeight="bold"
                >
                  Thellësia e Shinave: {solution.N} × {solution.trackPitch} mm = {totalTrackDepthMm} mm (Profil {C.frameDepth} mm · Xham {C.glassThickness} mm)
                </text>
              </g>
            );
          })()}

          {/* Unified CAD Legend Strip */}
          <CadLegendStrip
            x={150}
            y={svgHeight - 26}
            items={linkageLegendItems}
            spacingPx={235}
          />
        </svg>
      </div>
    </div>
  );
};

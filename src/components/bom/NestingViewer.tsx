/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import type { CuttablePanelPart, PanelOverride } from '../../types/cutList';
import {
  FACTORY_SHEET_PRESETS,
  type NestingResult,
  type NestingSheet,
  type SheetStockConfig,
} from '../../types/nesting';
import { runSheetNesting } from '../../services/sheetNestingEngine';
import { exportNestingToPdf } from '../../services/nestingVectorPdf';
import { exportPanelLabelsToPdf } from '../../services/panelLabelPdf';
import {
  Scissors,
  Download,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Layers,
  FileSpreadsheet,
  Settings2,
  RefreshCw,
  QrCode,
} from 'lucide-react';

interface NestingViewerProps {
  parts: CuttablePanelPart[];
  currentRevisionHash?: string;
  initialOverrides?: Record<string, PanelOverride>;
  projectName?: string;
  onOpenSettings?: () => void;
}

export const NestingViewer: React.FC<NestingViewerProps> = ({
  parts,
  currentRevisionHash = '',
  initialOverrides = {},
  projectName = '3DPanel',
  onOpenSettings,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('standard_eu_2800_2070');
  const [sheetLengthMm, setSheetLengthMm] = useState<number>(2800);
  const [sheetWidthMm, setSheetWidthMm] = useState<number>(2070);
  const [trimMarginMm, setTrimMarginMm] = useState<number>(10);
  const [sawKerfMm, setSawKerfMm] = useState<number>(4);
  const [respectGrain, setRespectGrain] = useState<boolean>(true);
  const [overrides, setOverrides] = useState<Record<string, PanelOverride>>(initialOverrides);
  const [selectedSheetIdx, setSelectedSheetIdx] = useState<number | 'all'>('all');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isExportingLabels, setIsExportingLabels] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const [lastCalculatedHash, setLastCalculatedHash] = useState<string>(currentRevisionHash);

  const config: SheetStockConfig = useMemo(
    () => ({
      sheetLengthMm,
      sheetWidthMm,
      trimMarginMm,
      sawKerfMm,
      respectGrain,
    }),
    [sheetLengthMm, sheetWidthMm, trimMarginMm, sawKerfMm, respectGrain]
  );

  // Llogarit nesting-un
  const nestingResult: NestingResult = useMemo(() => {
    return runSheetNesting(parts, config, overrides);
  }, [parts, config, overrides]);

  const isStale = Boolean(
    currentRevisionHash &&
      lastCalculatedHash &&
      nestingResult.modelRevisionHash !== lastCalculatedHash
  );

  const handlePresetChange = (presetId: string) => {
    setSelectedPresetId(presetId);
    const found = FACTORY_SHEET_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setSheetLengthMm(found.lengthMm);
      setSheetWidthMm(found.widthMm);
      setTrimMarginMm(found.trimMarginMm);
      setSawKerfMm(found.sawKerfMm);
    }
  };

  const handleRecalculate = () => {
    setLastCalculatedHash(nestingResult.modelRevisionHash);
  };

  const handleExportPdf = async () => {
    setPdfError(null);
    setIsExportingPdf(true);
    try {
      await exportNestingToPdf(nestingResult, config);
    } catch {
      setPdfError('Eksporti i PDF dështoi. Provoni përsëri.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportLabels = async () => {
    if (isStale) {
      setPdfError('Plani i prerjes është i skaduar. Klikoni "Rillogarit Prerjet" para printimit të etiketave.');
      return;
    }
    setPdfError(null);
    setIsExportingLabels(true);
    try {
      await exportPanelLabelsToPdf(parts, nestingResult, {
        projectName,
        modelRevisionHash: nestingResult.modelRevisionHash,
        isNestingStale: isStale,
        overrides,
      });
    } catch {
      setPdfError('Gjenerimi i etiketave QR dështoi. Provoni përsëri.');
    } finally {
      setIsExportingLabels(false);
    }
  };

  const sheetsToDisplay: NestingSheet[] = useMemo(() => {
    if (selectedSheetIdx === 'all') return nestingResult.sheets;
    return nestingResult.sheets.filter((s) => s.sheetIndex === selectedSheetIdx);
  }, [nestingResult.sheets, selectedSheetIdx]);

  return (
    <div className="flex flex-col gap-5 p-1 text-slate-100" data-testid="nesting-viewer">
      {/* 1. Shiriti i Kontrollit dhe Parametrave */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sky-400 font-semibold text-sm">
            <Settings2 className="w-4 h-4" />
            <span>Formati i Fletës:</span>
          </div>

          <select
            value={selectedPresetId}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:border-sky-500"
            data-testid="nesting-sheet-preset-select"
          >
            {FACTORY_SHEET_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
            <option value="custom">Përmasa Custom…</option>
          </select>

          {selectedPresetId === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={sheetLengthMm}
                onChange={(e) => setSheetLengthMm(Math.max(500, Number(e.target.value)))}
                className="w-20 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-right"
                placeholder="L mm"
              />
              <span className="text-slate-500 text-xs">×</span>
              <input
                type="number"
                value={sheetWidthMm}
                onChange={(e) => setSheetWidthMm(Math.max(500, Number(e.target.value)))}
                className="w-20 bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-right"
                placeholder="W mm"
              />
            </div>
          )}

          <div className="h-4 w-px bg-slate-700 hidden sm:block" />

          {/* Kerf & Trim */}
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span>Kerf:</span>
            <input
              type="number"
              value={sawKerfMm}
              min={1}
              max={12}
              onChange={(e) => setSawKerfMm(Math.max(1, Number(e.target.value)))}
              className="w-12 bg-slate-800 border border-slate-700 rounded px-1.5 py-1 text-center"
              data-testid="nesting-kerf-input"
            />
            <span className="text-slate-500">mm</span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span>Trim:</span>
            <input
              type="number"
              value={trimMarginMm}
              min={0}
              max={50}
              onChange={(e) => setTrimMarginMm(Math.max(0, Number(e.target.value)))}
              className="w-12 bg-slate-800 border border-slate-700 rounded px-1.5 py-1 text-center"
              data-testid="nesting-trim-input"
            />
            <span className="text-slate-500">mm</span>
          </div>

          <div className="h-4 w-px bg-slate-700 hidden sm:block" />

          {/* Toggle Grain Lock */}
          <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={respectGrain}
              onChange={(e) => setRespectGrain(e.target.checked)}
              className="rounded bg-slate-800 border-slate-700 text-sky-600 focus:ring-0 focus:ring-offset-0"
              data-testid="nesting-grain-lock-toggle"
            />
            <span>Respekto fijet e drurit (⇄)</span>
          </label>
        </div>

        {/* Butonat e Veprimit */}
        <div className="flex items-center gap-2">
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-xs font-medium transition cursor-pointer"
              title="Hap Cilësimet e Fabrikës dhe Materialeve"
            >
              <Settings2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Cilësimet</span>
            </button>
          )}

          {isStale && (
            <button
              onClick={handleRecalculate}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-semibold hover:bg-amber-500/30 transition"
              data-testid="nesting-recalculate-button"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Rillogarit Prerjet</span>
            </button>
          )}

          <button
            onClick={handleExportPdf}
            disabled={isExportingPdf || nestingResult.sheets.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold shadow transition disabled:opacity-50"
            data-testid="nesting-export-pdf-button"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExportingPdf ? 'Duke eksportuar…' : 'Shkarko PDF (Prerjet)'}</span>
          </button>

          <button
            onClick={handleExportLabels}
            disabled={isExportingLabels || parts.length === 0 || isStale}
            title={
              isStale
                ? 'Rillogaritni prerjet para printimit të etiketave QR'
                : 'Printo etiketat e prodhimit me kod QR (10 etiketa/faqe A4)'
            }
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow transition disabled:opacity-50"
            data-testid="nesting-export-labels-button"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{isExportingLabels ? 'Duke gjeneruar…' : 'Printo Etiketat (QR)'}</span>
          </button>
        </div>
      </div>

      {pdfError && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-lg p-2.5">
          {pdfError}
        </div>
      )}

      {/* 2. Banner Paralajmërimi kur Modeli ka ndryshuar (Job Invalidation) */}
      {isStale && (
        <div
          className="bg-amber-500/15 border border-amber-500/40 rounded-xl p-3 flex items-center justify-between gap-3 text-amber-200 text-xs"
          data-testid="nesting-stale-alert"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>I skaduar — Rillogarit:</strong> Përmasat ose pjesët e projektit kanë ndryshuar
              që nga llogaritja e fundit. Plani i prerjes poshtë po reflekton konfigurimin e ri.
            </span>
          </div>
          <button
            onClick={handleRecalculate}
            className="px-2.5 py-1 bg-amber-500 text-slate-950 font-bold rounded text-xs hover:bg-amber-400 transition shrink-0"
          >
            Përditëso
          </button>
        </div>
      )}

      {/* 3. Pre-Flight Check: Panelet Oversized */}
      {nestingResult.oversizedParts.length > 0 && (
        <div
          className="bg-rose-950/40 border border-rose-600/50 rounded-xl p-3.5 text-rose-200 text-xs flex flex-col gap-2"
          data-testid="nesting-oversized-alert"
        >
          <div className="flex items-center gap-2 font-semibold text-rose-300">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              Kujdes: {nestingResult.oversizedParts.length} panel(e) nuk hyjnë dot në fletë (Pre-Flight
              Warning):
            </span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-rose-200/90 pl-1">
            {nestingResult.oversizedParts.map((op, idx) => (
              <li key={`oversized_${op.id}_${idx}`}>
                <strong>{op.partName}</strong> ({op.moduleLabel}) — {op.lengthMm} × {op.widthMm} mm
                (maksimumi i lejuar pas trim: {sheetLengthMm - 2 * trimMarginMm} ×{' '}
                {sheetWidthMm - 2 * trimMarginMm} mm)
                {op.grainLocked && respectGrain && ' · [Grain Locked: nuk mund të rrotullohet 90°]'}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 4. Kartat KPI të Statistikave */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex flex-col gap-1">
          <span className="text-[11px] text-slate-400 font-medium">Fletë Totale</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-sky-400" data-testid="nesting-total-sheets">
              {nestingResult.totalSheets}
            </span>
            <span className="text-xs text-slate-500">fletë</span>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex flex-col gap-1">
          <span className="text-[11px] text-slate-400 font-medium">Efikasiteti Mesatar</span>
          <div className="flex items-baseline gap-1.5">
            <span
              className="text-xl font-bold text-emerald-400"
              data-testid="nesting-overall-efficiency"
            >
              {nestingResult.overallEfficiencyPct}%
            </span>
            <span className="text-xs text-slate-500">sipërfaqe</span>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex flex-col gap-1">
          <span className="text-[11px] text-slate-400 font-medium">Mbetje (Waste)</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-amber-400" data-testid="nesting-overall-waste">
              {nestingResult.overallWastePct}%
            </span>
            <span className="text-xs text-slate-500">të fletëve</span>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 flex flex-col gap-1">
          <span className="text-[11px] text-slate-400 font-medium">Panele të Vendosura</span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-slate-200" data-testid="nesting-placed-parts">
              {nestingResult.totalPartsPlaced}
            </span>
            <span className="text-xs text-slate-500">
              nga {nestingResult.totalPartsRequested}
            </span>
          </div>
        </div>
      </div>

      {/* 5. Shiriti i Përzgjedhjes së Fletëve */}
      {nestingResult.sheets.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <button
            onClick={() => setSelectedSheetIdx('all')}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              selectedSheetIdx === 'all'
                ? 'bg-sky-600 text-white'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Të Gjitha Fletët ({nestingResult.sheets.length})
          </button>
          {nestingResult.sheets.map((s) => (
            <button
              key={`tab_sheet_${s.sheetIndex}`}
              onClick={() => setSelectedSheetIdx(s.sheetIndex)}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition ${
                selectedSheetIdx === s.sheetIndex
                  ? 'bg-sky-600 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Fleta #{s.sheetIndex} ({s.materialKey} · {s.thicknessMm}mm · {s.efficiencyPct}%)
            </button>
          ))}
        </div>
      )}

      {/* 6. Diagramet SVG të Fletëve */}
      <div className="flex flex-col gap-6" data-testid="nesting-sheets-container">
        {sheetsToDisplay.map((sheet) => {
          const trimW = sheet.sheetLengthMm - 2 * config.trimMarginMm;
          const trimH = sheet.sheetWidthMm - 2 * config.trimMarginMm;

          return (
            <div
              key={`sheet_card_${sheet.sheetIndex}`}
              className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3 shadow-sm"
              data-testid={`nesting-sheet-${sheet.sheetIndex}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-100 text-sm">
                    Fleta #{sheet.sheetIndex}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                    {sheet.materialKey} · {sheet.thicknessMm} mm
                  </span>
                  <span className="text-slate-400">
                    {sheet.sheetLengthMm} × {sheet.sheetWidthMm} mm
                  </span>
                </div>

                <div className="flex items-center gap-3 text-slate-300">
                  <span>
                    Pjesë: <strong>{sheet.placedParts.length}</strong>
                  </span>
                  <span>
                    Efikasiteti:{' '}
                    <strong className="text-emerald-400">{sheet.efficiencyPct}%</strong>
                  </span>
                  <span>
                    Mbetje: <strong className="text-amber-400">{sheet.wastePct}%</strong>
                  </span>
                </div>
              </div>

              {/* Kanvasi Vektorial SVG i Fletës */}
              <div className="w-full bg-slate-950 rounded-lg p-2 overflow-hidden border border-slate-800/80 flex justify-center">
                <svg
                  viewBox={`0 0 ${sheet.sheetLengthMm} ${sheet.sheetWidthMm}`}
                  className="w-full max-h-[500px] h-auto rounded"
                  style={{ aspectRatio: `${sheet.sheetLengthMm} / ${sheet.sheetWidthMm}` }}
                >
                  <defs>
                    <pattern
                      id={`slat_hatch_${sheet.sheetIndex}`}
                      width="20"
                      height="20"
                      patternTransform="rotate(45 0 0)"
                      patternUnits="userSpaceOnUse"
                    >
                      <line x1="0" y1="0" x2="0" y2="20" stroke="#334155" strokeWidth="1" />
                    </pattern>
                  </defs>

                  {/* Sfondi i fletës */}
                  <rect
                    x={0}
                    y={0}
                    width={sheet.sheetLengthMm}
                    height={sheet.sheetWidthMm}
                    fill="#0f172a"
                    stroke="#475569"
                    strokeWidth={4}
                  />

                  {/* Vija e Krasitjes (Trim Margin) */}
                  {config.trimMarginMm > 0 && (
                    <rect
                      x={config.trimMarginMm}
                      y={config.trimMarginMm}
                      width={trimW}
                      height={trimH}
                      fill="none"
                      stroke="#f43f5e"
                      strokeWidth={2}
                      strokeDasharray="10 8"
                      opacity={0.65}
                    />
                  )}

                  {/* Panelet e vendosura */}
                  {sheet.placedParts.map((p, idx) => {
                    const isRotated = p.rotated90;
                    const hasGrain = p.part.grainLocked;

                    return (
                      <g
                        key={`placed_${p.instanceId}`}
                        className="transition hover:opacity-90 cursor-default"
                      >
                        <title>
                          {`${p.part.partName} (${p.part.moduleLabel})\n${p.part.lengthMm} × ${p.part.widthMm} mm\nMateriali: ${p.part.materialKey}\nRotacioni: ${isRotated ? '90°' : '0°'}\nFije Druri: ${hasGrain ? 'Kyçur (Locked)' : 'Jo'}`}
                        </title>
                        <rect
                          x={p.xMm}
                          y={p.yMm}
                          width={p.placedLengthMm}
                          height={p.placedWidthMm}
                          fill={idx % 2 === 0 ? '#1e293b' : '#334155'}
                          stroke="#38bdf8"
                          strokeWidth={2}
                          rx={3}
                        />

                        {/* Kantet (Edge banding) nëse ekzistojnë */}
                        {Boolean(p.part.edgeBandingMm?.top && p.part.edgeBandingMm.top > 0) && (
                          <line
                            x1={p.xMm}
                            y1={p.yMm}
                            x2={p.xMm + p.placedLengthMm}
                            y2={p.yMm}
                            stroke="#f59e0b"
                            strokeWidth={(p.part.edgeBandingMm?.top ?? 0) >= 2 ? 4 : 2}
                          />
                        )}
                        {Boolean(p.part.edgeBandingMm?.bottom && p.part.edgeBandingMm.bottom > 0) && (
                          <line
                            x1={p.xMm}
                            y1={p.yMm + p.placedWidthMm}
                            x2={p.xMm + p.placedLengthMm}
                            y2={p.yMm + p.placedWidthMm}
                            stroke="#f59e0b"
                            strokeWidth={(p.part.edgeBandingMm?.bottom ?? 0) >= 2 ? 4 : 2}
                          />
                        )}
                        {Boolean(p.part.edgeBandingMm?.left && p.part.edgeBandingMm.left > 0) && (
                          <line
                            x1={p.xMm}
                            y1={p.yMm}
                            x2={p.xMm}
                            y2={p.yMm + p.placedWidthMm}
                            stroke="#f59e0b"
                            strokeWidth={(p.part.edgeBandingMm?.left ?? 0) >= 2 ? 4 : 2}
                          />
                        )}
                        {Boolean(p.part.edgeBandingMm?.right && p.part.edgeBandingMm.right > 0) && (
                          <line
                            x1={p.xMm + p.placedLengthMm}
                            y1={p.yMm}
                            x2={p.xMm + p.placedLengthMm}
                            y2={p.yMm + p.placedWidthMm}
                            stroke="#f59e0b"
                            strokeWidth={(p.part.edgeBandingMm?.right ?? 0) >= 2 ? 4 : 2}
                          />
                        )}

                        {/* Teksti brenda panelit nëse madhësia e lejon */}
                        {p.placedLengthMm >= 180 && p.placedWidthMm >= 80 && (
                          <>
                            <text
                              x={p.xMm + 14}
                              y={p.yMm + Math.min(36, p.placedWidthMm * 0.35)}
                              fill="#f8fafc"
                              fontSize={Math.min(26, Math.max(14, p.placedWidthMm * 0.18))}
                              fontFamily="sans-serif"
                              fontWeight="600"
                            >
                              {p.part.partName.length > 22
                                ? `${p.part.partName.slice(0, 20)}…`
                                : p.part.partName}
                            </text>
                            <text
                              x={p.xMm + 14}
                              y={p.yMm + Math.min(68, p.placedWidthMm * 0.65)}
                              fill="#94a3b8"
                              fontSize={Math.min(22, Math.max(12, p.placedWidthMm * 0.14))}
                              fontFamily="monospace"
                            >
                              {`${p.part.lengthMm} × ${p.part.widthMm} mm`}
                              {isRotated && ' ↻ 90°'}
                              {hasGrain && ' ⇄'}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}

                  {/* Offcuts të ripërdorshme */}
                  {sheet.offcuts.map((oc, ocIdx) => (
                    <g key={`offcut_${ocIdx}`}>
                      <rect
                        x={oc.xMm}
                        y={oc.yMm}
                        width={oc.lengthMm}
                        height={oc.widthMm}
                        fill={`url(#slat_hatch_${sheet.sheetIndex})`}
                        stroke="#64748b"
                        strokeWidth={1.5}
                        strokeDasharray="6 6"
                        opacity={0.4}
                      />
                    </g>
                  ))}
                </svg>
              </div>

              {/* Informacion mbi offcuts */}
              {sheet.offcuts.length > 0 && (
                <div className="text-[11px] text-slate-400 flex items-center gap-2">
                  <span className="text-slate-500 font-medium">Mbetje të ripërdorshme (Offcuts):</span>
                  {sheet.offcuts.slice(0, 4).map((oc, i) => (
                    <span
                      key={`oc_badge_${i}`}
                      className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/60"
                    >
                      {Math.round(oc.lengthMm)} × {Math.round(oc.widthMm)} mm
                    </span>
                  ))}
                  {sheet.offcuts.length > 4 && <span>+{sheet.offcuts.length - 4} të tjera</span>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { useDialog } from '../../hooks/useDialog';
import {
  HallwayBomReport,
  exportHallwayBomToCsv,
  exportHallwayBomToPdf,
} from '../../services/hallwayBom';
import {
  X,
  Download,
  Copy,
  Check,
  FileSpreadsheet,
  FileDown,
  Layers,
  Wrench,
  Hammer,
  Scissors,
  QrCode,
  Receipt,
} from 'lucide-react';
import { NestingViewer } from '../bom/NestingViewer';
import { CostingAndQuotePanel } from '../bom/CostingAndQuotePanel';
import {
  hallwayCuttingPiecesToCuttableParts,
  computeCutListRevisionHash,
} from '../../services/cutListAdapter';
import { runSheetNesting } from '../../services/sheetNestingEngine';
import { exportPanelLabelsToPdf } from '../../services/panelLabelPdf';
import { FACTORY_SHEET_PRESETS } from '../../types/nesting';
import { getActiveFactoryProfile } from '../../services/factoryStorage';

interface HallwayBomModalProps {
  isOpen: boolean;
  onClose: () => void;
  bom: HallwayBomReport;
  onOpenSettings?: () => void;
}

export const HallwayBomModal: React.FC<HallwayBomModalProps> = ({
  isOpen,
  onClose,
  bom,
  onOpenSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'cutting' | 'hardware' | 'assembly' | 'nesting' | 'costing'>('cutting');
  const [copied, setCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingLabels, setIsExportingLabels] = useState(false);
  const [explodeRatio, setExplodeRatio] = useState(0.5);
  const [selectedModName, setSelectedModName] = useState<string>('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useDialog(isOpen, onClose, dialogRef);

  const activeFactory = React.useMemo(() => getActiveFactoryProfile(), []);

  const cuttableParts = React.useMemo(() => {
    return hallwayCuttingPiecesToCuttableParts(bom.cuttingList, activeFactory);
  }, [bom.cuttingList, activeFactory]);

  const nestingResult = React.useMemo(() => {
    return runSheetNesting(cuttableParts, {
      sheetLengthMm: activeFactory.sheetLengthMm,
      sheetWidthMm: activeFactory.sheetWidthMm,
      trimMarginMm: activeFactory.trimMarginMm,
      sawKerfMm: activeFactory.sawKerfMm,
      respectGrain: true,
    });
  }, [cuttableParts, activeFactory]);

  const currentRevisionHash = React.useMemo(() => {
    return computeCutListRevisionHash(cuttableParts);
  }, [cuttableParts]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  if (!isOpen) return null;

  const scheduleTimer = (fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      fn();
    }, ms);
    timersRef.current.add(timer);
  };

  const moduleNames = Array.from(new Set(bom.cuttingList.map((c) => c.moduleName)));
  const activeModName = moduleNames.includes(selectedModName)
    ? selectedModName
    : moduleNames[0] ?? '';

  const handleDownloadCsv = () => {
    const csv = exportHallwayBomToCsv(bom);
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3DPanel_Garderobe_BOM_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    scheduleTimer(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportHallwayBomToPdf(bom);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintLabels = async () => {
    setIsExportingLabels(true);
    try {
      const preset = FACTORY_SHEET_PRESETS[0];
      const nesting = runSheetNesting(cuttableParts, {
        sheetLengthMm: preset.lengthMm,
        sheetWidthMm: preset.widthMm,
        trimMarginMm: preset.trimMarginMm,
        sawKerfMm: preset.sawKerfMm,
        respectGrain: true,
      });
      await exportPanelLabelsToPdf(cuttableParts, nesting, {
        projectName: 'Garderobë Korridori',
        modelRevisionHash: currentRevisionHash,
      });
    } finally {
      setIsExportingLabels(false);
    }
  };

  const handleCopy = async () => {
    const csv = exportHallwayBomToCsv(bom);
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      scheduleTimer(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const renderExplodedSvg = () => {
    const ex = explodeRatio * 48;
    return (
      <svg
        role="img"
        aria-label={`Pamja 3D e montimit — ${activeModName || 'Modul Korridori'}`}
        viewBox="0 0 640 360"
        className="w-full h-72 bg-zinc-950 rounded-xl border border-zinc-800"
      >
        <text x={20} y={26} fill="#e4e4e7" fontSize="12" fontWeight="700">
          Skema Izometrike e Montimit: {activeModName || 'Modul Korridori'}
        </text>
        {/* Back HDF */}
        <polygon
          points={`${220 - ex * 0.4},${80 - ex * 0.3} ${380 - ex * 0.4},${50 - ex * 0.3} ${380 - ex * 0.4},${230 - ex * 0.3} ${220 - ex * 0.4},${260 - ex * 0.3}`}
          fill="#334155"
          fillOpacity={0.55}
          stroke="#64748b"
          strokeWidth={1.5}
        />
        <text x={210 - ex * 0.4} y={70 - ex * 0.3} fill="#94a3b8" fontSize="10">Shpina HDF 4mm / Brinjë</text>

        {/* Left Side */}
        <polygon
          points={`${220 - ex},${100} ${255 - ex},${92} ${255 - ex},${270} ${220 - ex},${278}`}
          fill="#92400e"
          fillOpacity={0.55}
          stroke="#f59e0b"
          strokeWidth={1.5}
        />
        <text x={150 - ex} y={190} fill="#fbbf24" fontSize="10">Anësore Majtas</text>

        {/* Bottom & Top */}
        <polygon
          points="250,260 410,230 450,248 290,278"
          fill="#78350f"
          fillOpacity={0.65}
          stroke="#d97706"
          strokeWidth={1.5}
        />
        <polygon
          points={`250,${95 - ex * 0.6} 410,${65 - ex * 0.6} 450,${83 - ex * 0.6} 290,${113 - ex * 0.6}`}
          fill="#78350f"
          fillOpacity={0.65}
          stroke="#d97706"
          strokeWidth={1.5}
        />

        {/* Right Side */}
        <polygon
          points={`${410 + ex},${68} ${445 + ex},${82} ${445 + ex},${256} ${410 + ex},${242}`}
          fill="#92400e"
          fillOpacity={0.55}
          stroke="#f59e0b"
          strokeWidth={1.5}
        />
        <text x={455 + ex} y={175} fill="#fbbf24" fontSize="10">Anësore Djathtas</text>

        {/* Front Doors / Mirror / Hooks */}
        <polygon
          points={`${290 + ex * 0.7},${122 + ex * 0.4} ${450 + ex * 0.7},${92 + ex * 0.4} ${450 + ex * 0.7},${262 + ex * 0.4} ${290 + ex * 0.7},${292 + ex * 0.4}`}
          fill="#0284c7"
          fillOpacity={0.35}
          stroke="#38bdf8"
          strokeWidth={1.8}
        />
        <text x={355 + ex * 0.7} y={308 + ex * 0.4} fill="#38bdf8" fontSize="10">
          Kanatat / Pasqyra / Grepa
        </text>
      </svg>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="hallway-bom-title"
        tabIndex={-1}
        className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div id="hallway-bom-title" className="text-sm font-bold text-zinc-100">
                Lista e Prerjes &amp; BOM — Garderobë Korridori (v1)
              </div>
              <div className="text-xs text-zinc-400">
                Dimensionet në mm · Kanto 2mm &amp; Kanto 0.4mm · Grepa, Pasqyra &amp; Tilt-Out
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab((p) => (p === 'assembly' ? 'cutting' : 'assembly'))}
              aria-pressed={activeTab === 'assembly'}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                activeTab === 'assembly'
                  ? 'bg-sky-600 border-sky-500 text-white'
                  : 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Assembly Instructions</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'U kopjua' : 'Kopjo CSV'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Shkarko CSV</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExportingPdf ? 'Po gjenerohet...' : 'Eksporto PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintLabels}
              disabled={isExportingLabels || cuttableParts.length === 0}
              aria-label="Printo Etiketat (QR)"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-500 text-white disabled:opacity-50"
            >
              <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExportingLabels ? 'Duke krijuar QR...' : 'Printo Etiketat (QR)'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Mbyll dritaren e BOM"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-4 bg-zinc-950/60 border-b border-zinc-800">
          <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Sipërfaqe Plakë</div>
            <div className="text-base font-mono font-bold text-zinc-100">{bom.totalBoardAreaM2} m²</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Kanto 2mm</div>
            <div className="text-base font-mono font-bold text-blue-400">{bom.totalEdgeBanding2mmM} m</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Kanto 0.4mm</div>
            <div className="text-base font-mono font-bold text-sky-400">{bom.totalEdgeBanding04mmM} m</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Grepa Palltosh</div>
            <div className="text-base font-mono font-bold text-amber-400">{bom.hooksCount} copë</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Rafte Këpucësh</div>
            <div className="text-base font-mono font-bold text-emerald-400">{bom.shoeShelvesCount} copë</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Pasqyra / LED</div>
            <div className="text-base font-mono font-bold text-zinc-100">
              {bom.mirrorsCount} / {bom.ledMeters} m
            </div>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="px-4 pt-3 flex items-center gap-2 border-b border-zinc-800 bg-zinc-900">
          <button
            type="button"
            onClick={() => setActiveTab('cutting')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'cutting'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Lista e Prerjes ({bom.cuttingList.length} rreshta)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hardware')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'hardware'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Aksesorë &amp; Hardware ({bom.hardwareList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('nesting')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'nesting'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Plani i Prerjes (Nesting)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('costing')}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'costing'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
            data-testid="hallway-costing-tab-btn"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Kostoja &amp; Preventivi</span>
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {activeTab === 'cutting' && (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-950 text-zinc-400 text-left border-b border-zinc-800">
                  <th className="p-2">Moduli</th>
                  <th className="p-2">Pjesa</th>
                  <th className="p-2">Materiali</th>
                  <th className="p-2 text-right">Përmasa (mm)</th>
                  <th className="p-2 text-center">Sasia</th>
                  <th className="p-2">Kanto 2mm</th>
                  <th className="p-2">Kanto 0.4mm</th>
                  <th className="p-2">Shënime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {bom.cuttingList.map((piece) => (
                  <tr key={piece.id} className="hover:bg-zinc-800/40">
                    <td className="p-2 text-zinc-300 font-medium">{piece.moduleName}</td>
                    <td className="p-2 text-zinc-100">{piece.partName}</td>
                    <td className="p-2 text-zinc-300">{piece.material}</td>
                    <td className="p-2 text-right font-mono text-blue-300">
                      {piece.lengthMm} × {piece.widthMm} × {piece.thicknessMm}
                    </td>
                    <td className="p-2 text-center font-mono font-bold text-zinc-100">{piece.quantity}</td>
                    <td className="p-2 font-mono text-zinc-300">{piece.edgeBanding2mm}</td>
                    <td className="p-2 font-mono text-zinc-400">{piece.edgeBanding04mm}</td>
                    <td className="p-2 text-zinc-400">{piece.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'hardware' && (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-950 text-zinc-400 text-left border-b border-zinc-800">
                  <th className="p-2">Aksesori</th>
                  <th className="p-2">Përshkrimi</th>
                  <th className="p-2 text-right">Sasia</th>
                  <th className="p-2">Njësia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {bom.hardwareList.map((hw) => (
                  <tr key={hw.name} className="hover:bg-zinc-800/40">
                    <td className="p-2 font-semibold text-zinc-100">{hw.name}</td>
                    <td className="p-2 text-zinc-300">{hw.description}</td>
                    <td className="p-2 text-right font-mono font-bold text-emerald-400">{hw.quantity}</td>
                    <td className="p-2 text-zinc-400">{hw.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'assembly' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <label htmlFor="hrw-asm-mod" className="text-xs text-zinc-300">Moduli:</label>
                  <select
                    id="hrw-asm-mod"
                    value={activeModName}
                    onChange={(e) => setSelectedModName(e.target.value)}
                    className="bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-100"
                  >
                    {moduleNames.map((mn) => (
                      <option key={mn} value={mn}>{mn}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="hrw-asm-explode" className="text-xs text-zinc-300">Hapja izometrike:</label>
                  <input
                    id="hrw-asm-explode"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={explodeRatio}
                    onChange={(e) => setExplodeRatio(Number(e.target.value))}
                  />
                </div>
              </div>

              {renderExplodedSvg()}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="font-semibold text-zinc-100 mb-1">1. Karkasa &amp; Këmbëzat</div>
                  <p className="text-zinc-400">
                    Bashkoni anësoret me bazën/tavanin 18mm duke përdorur kavila druri dhe vida konfirmat, pastaj fusni shpinën HDF 4mm në kanal.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="font-semibold text-zinc-100 mb-1">2. Brinjët, Pasqyra &amp; Siguria</div>
                  <p className="text-zinc-400">
                    Fiksoni kllapat anti-përmbysje në mur mbi 180 cm, montoni panelin me brinjë / pasqyrën dhe grepat e palltove në lartësi ~160 cm.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800">
                  <div className="font-semibold text-zinc-100 mb-1">3. Kanatat, Jastëku &amp; LED</div>
                  <p className="text-zinc-400">
                    Rregulloni menteshat Soft-Close me fugë 3mm, vendosni jastëkun e stolit dhe lidhni shiritin LED 24V me sensorin PIR.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'nesting' && (
            <NestingViewer
              parts={cuttableParts}
              currentRevisionHash={currentRevisionHash}
              projectName="Garderobë Korridori"
              onOpenSettings={onOpenSettings}
            />
          )}

          {activeTab === 'costing' && (
            <CostingAndQuotePanel
              projectName="Garderobë Korridori"
              parts={cuttableParts}
              nestingResult={nestingResult}
              hardwareItems={bom.hardwareList.map((h) => ({
                name: h.name,
                quantity: h.quantity,
                unitPrice: 0,
              }))}
              edgeMeters={{
                twoMm: bom.totalEdgeBanding2mmM,
                zeroPointFourMm: bom.totalEdgeBanding04mmM,
              }}
              onOpenSettings={onOpenSettings}
            />
          )}
        </div>
      </div>
    </div>
  );
};

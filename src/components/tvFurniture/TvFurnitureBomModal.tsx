/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { useDialog } from '../../hooks/useDialog';
import {
  TvFurnitureBomReport,
  exportTvFurnitureBomToCsv,
  exportTvFurnitureBomToPdf,
} from '../../services/tvFurnitureBom';
import {
  computeCutListRevisionHash,
  tvFurnitureCuttingPiecesToCuttableParts,
} from '../../services/cutListAdapter';
import { runSheetNesting } from '../../services/sheetNestingEngine';
import { exportPanelLabelsToPdf } from '../../services/panelLabelPdf';
import { FACTORY_SHEET_PRESETS } from '../../types/nesting';
import { NestingViewer } from '../bom/NestingViewer';
import { CostingAndQuotePanel } from '../bom/CostingAndQuotePanel';
import { getActiveFactoryProfile } from '../../services/factoryStorage';
import {
  Check,
  Copy,
  Download,
  FileDown,
  FileSpreadsheet,
  Layers,
  QrCode,
  Scissors,
  Wrench,
  X,
  Receipt,
} from 'lucide-react';

interface TvFurnitureBomModalProps {
  isOpen: boolean;
  onClose: () => void;
  bom: TvFurnitureBomReport;
  onOpenSettings?: () => void;
}

export const TvFurnitureBomModal: React.FC<TvFurnitureBomModalProps> = ({
  isOpen,
  onClose,
  bom,
  onOpenSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'cutting' | 'hardware' | 'nesting' | 'costing'>('cutting');
  const [copied, setCopied] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingLabels, setIsExportingLabels] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useDialog(isOpen, onClose, dialogRef);

  const activeFactory = React.useMemo(() => getActiveFactoryProfile(), []);

  const cuttableParts = React.useMemo(
    () => tvFurnitureCuttingPiecesToCuttableParts(bom.cuttingList, activeFactory),
    [bom.cuttingList, activeFactory]
  );

  const nestingResult = React.useMemo(() => {
    return runSheetNesting(cuttableParts, {
      sheetLengthMm: activeFactory.sheetLengthMm,
      sheetWidthMm: activeFactory.sheetWidthMm,
      trimMarginMm: activeFactory.trimMarginMm,
      sawKerfMm: activeFactory.sawKerfMm,
      respectGrain: true,
    });
  }, [cuttableParts, activeFactory]);

  const currentRevisionHash = React.useMemo(
    () => computeCutListRevisionHash(cuttableParts),
    [cuttableParts]
  );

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

  const handleDownloadCsv = () => {
    const csv = exportTvFurnitureBomToCsv(bom);
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3DPanel_MobiljeTV_BOM_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    scheduleTimer(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportTvFurnitureBomToPdf(bom);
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
        projectName: 'Mobilje TV Murale',
        modelRevisionHash: currentRevisionHash,
      });
    } finally {
      setIsExportingLabels(false);
    }
  };

  const handleCopy = async () => {
    const csv = exportTvFurnitureBomToCsv(bom);
    try {
      await navigator.clipboard.writeText(csv);
      setCopied(true);
      scheduleTimer(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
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
        aria-labelledby="tv-bom-title"
        tabIndex={-1}
        className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div id="tv-bom-title" className="text-sm font-bold text-zinc-100">
                Lista e Prerjes &amp; BOM — Mobilje TV Murale (v1)
              </div>
              <div className="text-xs text-zinc-400">
                Dimensionet në mm · Kanto 2mm &amp; Kanto 0.4mm · Listela Akustike, VESA &amp; LED
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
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
            <div className="text-[11px] text-zinc-400">Listela Akustike</div>
            <div className="text-base font-mono font-bold text-amber-400">{bom.slatCount} copë</div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Ndarje Lowboard / Sipër</div>
            <div className="text-base font-mono font-bold text-emerald-400">
              {bom.lowboardBaysCount} / {bom.upperBaysCount}
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Ekrani TV / LED</div>
            <div className="text-base font-mono font-bold text-zinc-100">
              {bom.tvScreenSizeInch}" · {bom.ledMeters} m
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
            data-testid="tv-costing-tab-btn"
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

          {activeTab === 'nesting' && (
            <NestingViewer
              parts={cuttableParts}
              currentRevisionHash={currentRevisionHash}
              projectName="Mobilje TV Murale"
              onOpenSettings={onOpenSettings}
            />
          )}

          {activeTab === 'costing' && (
            <CostingAndQuotePanel
              projectName="Mobilje TV Murale"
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

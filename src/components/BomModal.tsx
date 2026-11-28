/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { useDialog } from '../hooks/useDialog';
import { BomReport, exportBomToCsv } from '../services/bomCalculator';
import { exportBomToPdf } from '../services/pdfExport';
import { AssemblyPreview3D } from './AssemblyPreview3D';
import {
  X,
  Download,
  Copy,
  Check,
  FileSpreadsheet,
  FileDown,
  Layers,
  Wrench,
  Box,
  Hammer,
  Scissors,
  QrCode,
  Receipt,
} from 'lucide-react';
import { NestingViewer } from './bom/NestingViewer';
import { CostingAndQuotePanel } from './bom/CostingAndQuotePanel';
import {
  kitchenPartSpecsToCuttableParts,
  kitchenCuttingPiecesToCuttableParts,
  computeCutListRevisionHash,
} from '../services/cutListAdapter';
import { runSheetNesting } from '../services/sheetNestingEngine';
import { exportPanelLabelsToPdf } from '../services/panelLabelPdf';
import { FACTORY_SHEET_PRESETS } from '../types/nesting';
import { getActiveFactoryProfile } from '../services/factoryStorage';

interface BomModalProps {
  isOpen: boolean;
  onClose: () => void;
  bom: BomReport;
  selectedModuleId?: string | null;
  onOpenSettings?: () => void;
}

export const BomModal: React.FC<BomModalProps> = ({
  isOpen,
  onClose,
  bom,
  selectedModuleId = null,
  onOpenSettings,
}) => {
  const [activeTab, setActiveTab] = useState<'cutting' | 'hardware' | 'appliances' | 'assembly' | 'nesting' | 'costing'>('cutting');
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingLabels, setIsExportingLabels] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  useDialog(isOpen, onClose, dialogRef);

  const activeFactory = React.useMemo(() => getActiveFactoryProfile(), []);

  const cuttableParts = React.useMemo(() => {
    if (bom.partSpecs && bom.partSpecs.length > 0) {
      return kitchenPartSpecsToCuttableParts(bom.partSpecs, activeFactory);
    }
    return kitchenCuttingPiecesToCuttableParts(bom.cuttingList, activeFactory);
  }, [bom.partSpecs, bom.cuttingList, activeFactory]);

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

  const handleDownloadCsv = () => {
    const csvContent = exportBomToCsv(bom);
    const blob = new Blob(['\uFEFF', csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `3DPanel_Kuzhina_BOM_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    scheduleTimer(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadPdf = async () => {
    setPdfError(null);
    setIsExportingPdf(true);
    try {
      await exportBomToPdf(bom);
    } catch {
      setPdfError('Eksporti i PDF dështoi. Provoni përsëri.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintLabels = async () => {
    setPdfError(null);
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
        projectName: 'Kuzhina Modulare',
        modelRevisionHash: currentRevisionHash,
      });
    } catch {
      setPdfError('Gjenerimi i etiketave QR dështoi. Provoni përsëri.');
    } finally {
      setIsExportingLabels(false);
    }
  };

  const handleCopy = async () => {
    const csvContent = exportBomToCsv(bom);
    try {
      await navigator.clipboard.writeText(csvContent);
    } catch {
      const area = document.createElement('textarea');
      area.value = csvContent;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      if (!ok) {
        setCopyFailed(true);
        scheduleTimer(() => setCopyFailed(false), 3000);
        return;
      }
    }
    setCopied(true);
    scheduleTimer(() => setCopied(false), 2000);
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
        aria-labelledby="bom-dialog-title"
        tabIndex={-1}
        className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div id="bom-dialog-title" className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <span>Lista e Prerjes & BOM (PartSpec v2)</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {bom.source === 'host-configuration' ? 'Core/Host Autoritet' : 'BOM Paraprak (Browser)'}
                </span>
              </div>
              <div className="text-xs text-zinc-400">
                {bom.source === 'host-configuration'
                  ? 'Nga të njëjtat PartSpec si modeli në 3ds Max'
                  : 'Vlerësim paraprak nga PartSpec[] · Autoriteti prodhues është Core/Host (A6 / D-01)'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab((prev) => (prev === 'assembly' ? 'cutting' : 'assembly'))}
              aria-pressed={activeTab === 'assembly'}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                activeTab === 'assembly'
                  ? 'bg-violet-600 border-violet-500 text-white shadow-sm'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border-zinc-700'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Assembly Instructions</span>
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium rounded-lg border border-zinc-700 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span role="status">{copyFailed ? 'Kopjimi dështoi' : copied ? 'U kopjua!' : 'Kopjo tekstin'}</span>
            </button>
            <button
              onClick={handleDownloadCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Shkarko CSV</span>
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              aria-label="Shkarko BOM në PDF"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'Duke krijuar PDF...' : 'Shkarko PDF'}</span>
            </button>
            <button
              onClick={handlePrintLabels}
              disabled={isExportingLabels || cuttableParts.length === 0}
              aria-label="Printo Etiketat (QR)"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{isExportingLabels ? 'Duke krijuar QR...' : 'Printo Etiketat (QR)'}</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Mbyll dritaren"
              title="Mbyll (Esc)"
              className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {pdfError && (
          <div role="alert" className="px-5 py-2 bg-red-950/70 border-b border-red-800/70 text-xs text-red-200">
            {pdfError}
          </div>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-4 bg-zinc-950/60 border-b border-zinc-800 text-xs font-mono">
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Gjatësia e Plotë</div>
            <div className="text-base font-bold text-blue-400">{Number(bom.totalRunLengthCm.toFixed(1))} cm</div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Melaminë / MDF</div>
            <div className="text-base font-bold text-zinc-200">{Number(bom.totalBoardAreaM2.toFixed(2))} m²</div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Buza 2mm / 0.4mm</div>
            <div className="text-sm font-bold text-emerald-400">
              {Number(bom.totalEdgeBandingM.toFixed(2))}m / {Number((bom.totalEdgeBanding04M ?? 0).toFixed(2))}m
            </div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Banak (59.8cm)</div>
            <div className="text-base font-bold text-amber-400">{Number(bom.totalWorktopAreaM2.toFixed(2))} m²</div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Backsplash / Xham</div>
            <div className="text-sm font-bold text-sky-400">
              {Number((bom.backsplashAreaM2 ?? 0).toFixed(2))} / {Number((bom.glassAreaM2 ?? 0).toFixed(2))} m²
            </div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">LED / Kornishë</div>
            <div className="text-sm font-bold text-purple-300">
              {Number((bom.ledMeters ?? 0).toFixed(2))}m / {Number((bom.corniceMeters ?? 0).toFixed(2))}m
            </div>
            {(bom.golaMeters ?? 0) > 0 && (
              <div className="text-[10px] text-cyan-300 mt-0.5">Gola: {Number((bom.golaMeters ?? 0).toFixed(2))} m</div>
            )}
          </div>
        </div>

        {/* Tabs Bar */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-zinc-800 bg-zinc-900">
          <button
            onClick={() => setActiveTab('cutting')}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 transition-all ${
              activeTab === 'cutting'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Lista e Paneleve ({bom.cuttingList.length} rreshta)</span>
          </button>
          <button
            onClick={() => setActiveTab('hardware')}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 transition-all ${
              activeTab === 'hardware'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Mekanizmat & Hardware ({bom.hardwareList.length} zëra)</span>
          </button>
          <button
            onClick={() => setActiveTab('appliances')}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 transition-all ${
              activeTab === 'appliances'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Fixtures & Pajisje ({bom.appliancesList.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('nesting')}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 transition-all ${
              activeTab === 'nesting'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Plani i Prerjes (Nesting)</span>
          </button>
          <button
            onClick={() => setActiveTab('costing')}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 transition-all ${
              activeTab === 'costing'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
            data-testid="bom-costing-tab-btn"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Kostoja &amp; Preventivi</span>
          </button>
        </div>

        {/* Tab Content Tables */}
        <div className="flex-1 overflow-auto p-4">
          {activeTab === 'cutting' && (
            <div className="border border-zinc-800 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs text-zinc-300">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] border-b border-zinc-800">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Moduli</th>
                    <th className="py-2 px-3">Pjesa (Roli)</th>
                    <th className="py-2 px-3">Materiali</th>
                    <th className="py-2 px-3 text-right">L (mm)</th>
                    <th className="py-2 px-3 text-right">W (mm)</th>
                    <th className="py-2 px-3 text-center">Sasia</th>
                    <th className="py-2 px-3">Buza</th>
                    <th className="py-2 px-3">Operacione / Shënime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono">
                  {bom.cuttingList.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-zinc-800/40 transition-colors">
                      <td className="py-2 px-3 text-zinc-400">{idx + 1}</td>
                      <td className="py-2 px-3 font-sans font-medium text-zinc-200">{item.moduleName}</td>
                      <td className="py-2 px-3 font-sans text-zinc-300">
                        {item.partName}
                        {item.role && (
                          <span className="ml-1.5 text-[10px] font-mono text-zinc-500">[{item.role}]</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-zinc-400">{item.material}</td>
                      <td className="py-2 px-3 text-right text-blue-400">{item.lengthMm}</td>
                      <td className="py-2 px-3 text-right text-blue-400">{item.widthMm}</td>
                      <td className="py-2 px-3 text-center font-bold text-zinc-100">{item.quantity}</td>
                      <td className="py-2 px-3 text-emerald-400 text-[11px]">{item.edgeBanding2mm}</td>
                      <td className="py-2 px-3 font-sans text-[11px] text-zinc-400">
                        {item.operations?.length ? `${item.operations.join(', ')} · ` : ''}
                        {item.notes}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'hardware' && (
            <div className="border border-zinc-800 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs text-zinc-300">
                <thead className="bg-zinc-950 text-zinc-400 font-mono text-[11px] border-b border-zinc-800">
                  <tr>
                    <th className="py-2.5 px-3">Nr</th>
                    <th className="py-2.5 px-3">Emri i Mekanizmit</th>
                    <th className="py-2.5 px-3">Specifikimi Teknik</th>
                    <th className="py-2.5 px-3 text-right">Sasia</th>
                    <th className="py-2.5 px-3">Njësia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 font-mono">
                  {bom.hardwareList.map((hw, idx) => (
                    <tr key={idx} className="hover:bg-zinc-800/40">
                      <td className="py-2.5 px-3 text-zinc-400">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-sans font-semibold text-zinc-100">{hw.name}</td>
                      <td className="py-2.5 px-3 font-sans text-zinc-400">{hw.description}</td>
                      <td className="py-2.5 px-3 text-right text-base font-bold text-blue-400">{hw.quantity}</td>
                      <td className="py-2.5 px-3 text-zinc-400 font-sans">{hw.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'appliances' && (
            <div className="space-y-3">
              <p className="text-[11px] text-zinc-400">
                Sipas parimit A5 (§6.7), pajisjet janë fixtures me nikë/prerje — nuk hyjnë në listën e prerjeve të pllakave.
              </p>
              {bom.appliancesList.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bom.appliancesList.map((app, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-zinc-100">{app.name}</div>
                        <div className="text-xs text-zinc-400 font-mono">
                          Fixture {app.type} {app.variant ? `· ${app.variant}` : ''}
                        </div>
                      </div>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-amber-400">
                        {app.widthCm} cm
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-zinc-400 text-xs">
                  Nuk ka pajisje elektro të zgjedhura në këtë konfigurim.
                </div>
              )}
            </div>
          )}

          {activeTab === 'assembly' && (
            <AssemblyPreview3D
              bomCuttingList={bom.cuttingList}
              partSpecs={bom.partSpecs}
              selectedModuleId={selectedModuleId}
            />
          )}

          {activeTab === 'nesting' && (
            <NestingViewer
              parts={cuttableParts}
              currentRevisionHash={currentRevisionHash}
              projectName="Kuzhina Modulare"
              onOpenSettings={onOpenSettings}
            />
          )}

          {activeTab === 'costing' && (
            <CostingAndQuotePanel
              projectName="Kuzhina Modulare"
              parts={cuttableParts}
              nestingResult={nestingResult}
              hardwareItems={bom.hardwareList.map((h) => ({
                name: h.name,
                quantity: h.quantity,
                unitPrice: 0,
              }))}
              edgeMeters={{
                twoMm: bom.totalEdgeBandingM,
                zeroPointFourMm: bom.totalEdgeBanding04M ?? 0,
              }}
              onOpenSettings={onOpenSettings}
            />
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-zinc-950 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
          <div>
            Njësitë në mm · Kontrata v2 · Përputhshmëri me makineritë CNC Biesse & Homag.
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium rounded-lg"
          >
            Mbyll
          </button>
        </div>
      </div>
    </div>
  );
};

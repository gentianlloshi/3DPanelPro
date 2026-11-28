/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { useDialog } from '../../hooks/useDialog';
import {
  WardrobeBomReport,
  exportWardrobeBomToCsv,
  exportWardrobeBomToPdf,
} from '../../services/wardrobeBom';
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
  wardrobeCuttingPiecesToCuttableParts,
  computeCutListRevisionHash,
} from '../../services/cutListAdapter';
import { runSheetNesting } from '../../services/sheetNestingEngine';
import { exportPanelLabelsToPdf } from '../../services/panelLabelPdf';
import { FACTORY_SHEET_PRESETS } from '../../types/nesting';
import { getActiveFactoryProfile } from '../../services/factoryStorage';

interface WardrobeBomModalProps {
  isOpen: boolean;
  onClose: () => void;
  bom: WardrobeBomReport;
  onOpenSettings?: () => void;
}

export const WardrobeBomModal: React.FC<WardrobeBomModalProps> = ({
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
    return wardrobeCuttingPiecesToCuttableParts(bom.cuttingList, activeFactory);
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
    const csv = exportWardrobeBomToCsv(bom);
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3DPanel_Dollap_BOM_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    scheduleTimer(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportWardrobeBomToPdf(bom);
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
        projectName: 'Dollap Dhome Gjumi',
        modelRevisionHash: currentRevisionHash,
      });
    } finally {
      setIsExportingLabels(false);
    }
  };

  const handleCopy = async () => {
    const csv = exportWardrobeBomToCsv(bom);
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
        aria-labelledby="wardrobe-bom-title"
        tabIndex={-1}
        className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div id="wardrobe-bom-title" className="text-sm font-bold text-zinc-100">
                Lista e Prerjes &amp; BOM — Dollap Dhome Gjumi (v2)
              </div>
              <div className="text-xs text-zinc-400">
                Dimensionet në mm · Finiatura (Melaminë / MDF / Xham) · L1/L2/W1/W2 · Sistem 32 Ø5mm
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
                  ? 'bg-violet-600 border-violet-500 text-white'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border-zinc-700'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Assembly Instructions</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium rounded-lg border border-zinc-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'U kopjua!' : 'Kopjo tekstin'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Shkarko CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              aria-label="Shkarko BOM në PDF"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingPdf ? 'Duke krijuar PDF...' : 'Shkarko PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintLabels}
              disabled={isExportingLabels || cuttableParts.length === 0}
              aria-label="Printo Etiketat (QR)"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{isExportingLabels ? 'Duke krijuar QR...' : 'Printo Etiketat (QR)'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Mbyll dritaren"
              className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 p-4 bg-zinc-950/60 border-b border-zinc-800 text-xs font-mono">
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Gjatësia Totale</div>
            <div className="text-base font-bold text-blue-400">{bom.totalRunLengthCm} cm</div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Dyer / Rafte</div>
            <div className="text-base font-bold text-zinc-100">
              {bom.doorsCount} / {bom.shelvesCount}
            </div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Sirtarë / Shufër / LED</div>
            <div className="text-base font-bold text-amber-400">
              {bom.drawersCount} / {bom.rodMeters}m / {bom.ledMeters}m
            </div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Melaminë 18mm</div>
            <div className="text-base font-bold text-zinc-200">{bom.totalBoardAreaM2} m²</div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">MDF i Lyer (m²)</div>
            <div className="text-base font-bold text-violet-300">{bom.paintedMdfAreaM2} m²</div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Kanto 2mm</div>
            <div className="text-base font-bold text-emerald-400">{bom.totalEdgeBanding2mmM} m</div>
          </div>
          <div className="p-2.5 bg-zinc-900 rounded-lg border border-zinc-800">
            <div className="text-zinc-400 text-[11px]">Kanto 0.4mm</div>
            <div className="text-base font-bold text-sky-400">{bom.totalEdgeBanding04mmM} m</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-zinc-800 bg-zinc-900">
          <button
            type="button"
            onClick={() => setActiveTab('cutting')}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 ${
              activeTab === 'cutting'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Lista e Paneleve ({bom.cuttingList.length} rreshta)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('hardware')}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 ${
              activeTab === 'hardware'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Hardware &amp; Mekanizmat ({bom.hardwareList.length} zëra)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('nesting')}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 ${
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
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 ${
              activeTab === 'costing'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
            data-testid="wardrobe-costing-tab-btn"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Kostoja &amp; Preventivi</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {activeTab === 'cutting' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] font-semibold text-zinc-400 uppercase">
                  <th className="py-2 pr-2">Nr</th>
                  <th className="py-2 px-2">Moduli</th>
                  <th className="py-2 px-2">Pjesa</th>
                  <th className="py-2 px-2">Materiali</th>
                  <th className="py-2 px-2">Finiatura / Forma</th>
                  <th className="py-2 px-2 text-right">Trash.</th>
                  <th className="py-2 px-2 text-right">Gjatësia</th>
                  <th className="py-2 px-2 text-right">Gjerësia</th>
                  <th className="py-2 px-2 text-center">Sasia</th>
                  <th className="py-2 px-2">Kanto 2mm</th>
                  <th className="py-2 px-2">Kanto 0.4mm</th>
                  <th className="py-2 px-2 font-mono">L1/L2/W1/W2</th>
                  <th className="py-2 pl-2">Shënime CNC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {bom.cuttingList.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-zinc-800/30">
                    <td className="py-2 pr-2 font-mono text-zinc-500">{idx + 1}</td>
                    <td className="py-2 px-2 font-medium text-zinc-200">{row.moduleName}</td>
                    <td className="py-2 px-2 text-zinc-300">{row.partName}</td>
                    <td className="py-2 px-2 text-zinc-400">{row.material}</td>
                    <td className="py-2 px-2 text-zinc-300 text-[11px]">
                      <span>{row.finishType}</span>
                      {row.shape !== 'rect' && (
                        <span className="ml-1 text-amber-300 font-semibold">({row.shape})</span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right font-mono">{row.thicknessMm} mm</td>
                    <td className="py-2 px-2 text-right font-mono text-blue-400 font-semibold">{row.lengthMm} mm</td>
                    <td className="py-2 px-2 text-right font-mono text-blue-400 font-semibold">{row.widthMm} mm</td>
                    <td className="py-2 px-2 text-center font-mono font-bold">{row.quantity}</td>
                    <td className="py-2 px-2 text-emerald-400">{row.edgeBanding2mm}</td>
                    <td className="py-2 px-2 text-sky-400">{row.edgeBanding04mm}</td>
                    <td className="py-2 px-2 font-mono text-[10px] text-zinc-400">
                      {row.edgeL1Mm}/{row.edgeL2Mm}/{row.edgeW1Mm}/{row.edgeW2Mm}
                    </td>
                    <td className="py-2 pl-2 text-zinc-400 text-[11px]">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'hardware' && (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-800 text-[11px] font-semibold text-zinc-400 uppercase">
                  <th className="py-2 pr-2">Nr</th>
                  <th className="py-2 px-2">Mekanizmi / Hardware</th>
                  <th className="py-2 px-2">Specifikimi</th>
                  <th className="py-2 px-2 text-right">Sasia</th>
                  <th className="py-2 pl-2">Njësia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {bom.hardwareList.map((hw, idx) => (
                  <tr key={hw.name} className="hover:bg-zinc-800/30">
                    <td className="py-2 pr-2 font-mono text-zinc-500">{idx + 1}</td>
                    <td className="py-2 px-2 font-medium text-zinc-100">{hw.name}</td>
                    <td className="py-2 px-2 text-zinc-400">{hw.description}</td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-blue-400">{hw.quantity}</td>
                    <td className="py-2 pl-2 text-zinc-300">{hw.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'assembly' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 bg-zinc-950 p-3 rounded-lg border border-zinc-800 flex-wrap">
                <div className="flex items-center gap-2">
                  <label htmlFor="wrd-assembly-mod" className="text-zinc-400">Moduli:</label>
                  <select
                    id="wrd-assembly-mod"
                    value={activeModName}
                    onChange={(e) => setSelectedModName(e.target.value)}
                    className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-zinc-100"
                  >
                    {moduleNames.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExplodeRatio(0)}
                    className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
                  >
                    Mblidh
                  </button>
                  <button
                    type="button"
                    onClick={() => setExplodeRatio(0.55)}
                    className="px-2.5 py-1 rounded bg-violet-600 hover:bg-violet-500 text-white"
                  >
                    Shpërnda
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 flex items-center justify-center">
                  <svg
                    role="img"
                    aria-label={`Pamja 3D e montimit të ${activeModName}`}
                    viewBox="0 0 380 300"
                    className="w-full max-w-md h-64"
                  >
                    {(() => {
                      const ex = explodeRatio * 28;
                      // Isometric cube helpers for wardrobe exploded diagram
                      const iso = (x: number, y: number, z: number): [number, number] => [
                        190 + (x - z) * 0.85,
                        220 - y + (x + z) * 0.42,
                      ];
                      const boxPolys = (
                        x: number,
                        y: number,
                        z: number,
                        w: number,
                        h: number,
                        d: number,
                        fill: string,
                        stroke: string
                      ) => {
                        const p001 = iso(x, y, z + d);
                        const p101 = iso(x + w, y, z + d);
                        const p111 = iso(x + w, y + h, z + d);
                        const p011 = iso(x, y + h, z + d);
                        const p010 = iso(x, y + h, z);
                        const p110 = iso(x + w, y + h, z);
                        const p100 = iso(x + w, y, z);
                        return (
                          <g>
                            <polygon points={[p001, p101, p111, p011].map((p) => p.join(',')).join(' ')} fill={fill} stroke={stroke} strokeWidth="1" />
                            <polygon points={[p011, p111, p110, p010].map((p) => p.join(',')).join(' ')} fill={fill} fillOpacity="0.85" stroke={stroke} strokeWidth="1" />
                            <polygon points={[p101, p100, p110, p111].map((p) => p.join(',')).join(' ')} fill={fill} fillOpacity="0.7" stroke={stroke} strokeWidth="1" />
                          </g>
                        );
                      };
                      return (
                        <g>
                          {boxPolys(0, 0, -ex, 90, 140, 4, '#27272a', '#71717a')}
                          {boxPolys(-ex, 0, 0, 6, 140, 50, '#785a3c', '#f59e0b')}
                          {boxPolys(84 + ex, 0, 0, 6, 140, 50, '#785a3c', '#f59e0b')}
                          {boxPolys(6, -ex * 0.6, 0, 78, 6, 50, '#926f4c', '#38bdf8')}
                          {boxPolys(6, 134 + ex * 0.8, 0, 78, 6, 50, '#926f4c', '#38bdf8')}
                          {boxPolys(6, 68, 0, 78, 5, 46, '#64748b', '#93c5fd')}
                          {boxPolys(2, 0, 52 + ex * 1.1, 86, 140, 5, '#334155', '#60a5fa')}
                        </g>
                      );
                    })()}
                  </svg>
                </div>

                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2">
                  <div className="font-semibold text-zinc-100">Hapat e Montimit ({activeModName}):</div>
                  <ol className="list-decimal list-inside space-y-1.5 text-zinc-300">
                    <li>Montoni këmbëzat e nivelimit dhe plinthin e poshtëm në dysheme.</li>
                    <li>Bashkoni pllakën poshtë/lart me anët 18 mm me kamera dhe kunja druri.</li>
                    <li>Rrëshqitni shpinën HDF 4 mm në kanalin 4×8 mm dhe fiksoni diagonalet.</li>
                    <li>Instaloni ndarësit vertikalë, shinat e sirtarëve dhe shufrën ovale me mbajtëse.</li>
                    <li>Fiksoni kllapat anti-përmbysje në mur (për lartësi &gt; 180 cm) dhe rregulloni menteshat / shinat e dyerve.</li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'nesting' && (
            <NestingViewer
              parts={cuttableParts}
              currentRevisionHash={currentRevisionHash}
              projectName="Dollap Dhome Gjumi"
              onOpenSettings={onOpenSettings}
            />
          )}

          {activeTab === 'costing' && (
            <CostingAndQuotePanel
              projectName="Dollap Dhome Gjumi"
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

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import type { CuttablePanelPart } from '../../types/cutList';
import type { NestingResult } from '../../types/nesting';
import type { CostingRates, ProjectCosting } from '../../types/costing';
import { calculateProjectCosting, getDefaultHardwareUnitPrice } from '../../services/costingEngine';
import { exportCommercialQuoteToPdf } from '../../services/quoteVectorPdf';
import { exportBomAndCostingToXlsx } from '../../services/excelExport';
import { getActiveEntitlements } from '../../services/entitlements';
import { loadStudioProfile } from '../../services/studioStorage';
import { listCustomBoardMaterials } from '../../services/factoryStorage';
import {
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Settings2,
  Check,
  AlertCircle,
  TrendingUp,
  Receipt,
  User,
  ShieldAlert,
  ChevronDown,
  ChevronRight,
  Wrench,
  RotateCcw,
} from 'lucide-react';

const HARDWARE_PRICES_STORAGE_KEY = '3dpanel_custom_hardware_prices';

function loadStoredHardwarePrices(): Record<string, number> {
  try {
    const raw = localStorage.getItem(HARDWARE_PRICES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStoredHardwarePrices(prices: Record<string, number>): void {
  try {
    localStorage.setItem(HARDWARE_PRICES_STORAGE_KEY, JSON.stringify(prices));
  } catch {
    // ignore
  }
}

export interface CostingAndQuotePanelProps {
  projectName?: string;
  parts: CuttablePanelPart[];
  nestingResult: NestingResult;
  hardwareItems?: Array<{ name: string; quantity: number; unitPrice?: number }>;
  edgeMeters?: { twoMm: number; zeroPointFourMm: number };
  onOpenSettings?: () => void;
}

export const CostingAndQuotePanel: React.FC<CostingAndQuotePanelProps> = ({
  projectName = '3DPanel Projekti',
  parts,
  nestingResult,
  hardwareItems = [],
  edgeMeters,
  onOpenSettings,
}) => {
  const studio = useMemo(() => loadStudioProfile(), []);
  const customMaterials = useMemo(() => listCustomBoardMaterials(), []);
  const entitlements = useMemo(() => getActiveEntitlements(), []);

  // Client info
  const [clientName, setClientName] = useState<string>('');
  const [clientContact, setClientContact] = useState<string>('');
  const [validityDays, setValidityDays] = useState<number>(30);

  // Toggle to hide internal costs and profit margin when client is looking
  const [hideInternalCost, setHideInternalCost] = useState<boolean>(false);

  // Status message for exports
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingXlsx, setIsExportingXlsx] = useState(false);

  // Compute linear edge meters from parts if not provided
  const computedEdgeMeters = useMemo(() => {
    if (edgeMeters) return edgeMeters;
    let two = 0;
    let zeroFour = 0;
    for (const p of parts) {
      const q = p.quantity ?? 1;
      const lM = (p.lengthMm / 1000) * q;
      const wM = (p.widthMm / 1000) * q;
      const sides = [
        { side: p.edgeBandingMm.top, m: lM },
        { side: p.edgeBandingMm.bottom, m: lM },
        { side: p.edgeBandingMm.left, m: wM },
        { side: p.edgeBandingMm.right, m: wM },
      ];
      for (const s of sides) {
        if (s.side >= 2) two += s.m;
        else if (s.side > 0) zeroFour += s.m;
      }
    }
    return {
      twoMm: Math.round(two * 10) / 10,
      zeroPointFourMm: Math.round(zeroFour * 10) / 10,
    };
  }, [parts, edgeMeters]);

  const [sheetPriceDefault, setSheetPriceDefault] = useState<number>(65);
  const [edge2mmPrice, setEdge2mmPrice] = useState<number>(2.0);
  const [edge04mmPrice, setEdge04mmPrice] = useState<number>(0.8);
  const [laborCost, setLaborCost] = useState<number>(120);
  const [assemblyCost, setAssemblyCost] = useState<number>(80);
  const [transportCost, setTransportCost] = useState<number>(40);
  const [marginPercent, setMarginPercent] = useState<number>(25);
  const [vatPercent, setVatPercent] = useState<number>(20);
  const [currency, setCurrency] = useState<'EUR' | 'ALL'>(studio.currency ?? 'EUR');

  // Custom hardware pricing state & accordion toggle
  const [customHardwarePrices, setCustomHardwarePrices] = useState<Record<string, number>>(loadStoredHardwarePrices);
  const [showHardwareAccordion, setShowHardwareAccordion] = useState<boolean>(false);

  const handleHardwarePriceChange = (name: string, price: number) => {
    setCustomHardwarePrices((prev) => {
      const next = { ...prev, [name]: price };
      saveStoredHardwarePrices(next);
      return next;
    });
  };

  const handleResetHardwarePrices = () => {
    setCustomHardwarePrices({});
    saveStoredHardwarePrices({});
  };

  // Initial rates with auto-match from CustomBoardMaterials and active sheets
  const defaultSheetPrices = useMemo(() => {
    const prices: Record<string, number> = {
      default: sheetPriceDefault,
      HDF: 25,
      MDF: 55,
      Melaminë: sheetPriceDefault,
    };
    for (const cm of customMaterials) {
      prices[cm.name] = cm.pricePerSheet;
      prices[cm.code] = cm.pricePerSheet;
    }
    const allMaterials = new Set<string>();
    for (const s of nestingResult.sheets) allMaterials.add(s.materialKey);
    for (const p of parts) allMaterials.add(p.materialKey);
    for (const mat of allMaterials) {
      if (prices[mat] === undefined) {
        const lower = mat.toLowerCase();
        if (lower.includes('hdf')) {
          prices[mat] = 25;
        } else if (lower.includes('mdf')) {
          prices[mat] = 55;
        } else {
          prices[mat] = sheetPriceDefault;
        }
      }
    }
    return prices;
  }, [customMaterials, nestingResult.sheets, parts, sheetPriceDefault]);

  // Resolved hardware prices combining custom overrides, item-defined prices and keyword defaults
  const resolvedHardwarePrices = useMemo(() => {
    const prices: Record<string, number> = {};
    for (const item of hardwareItems) {
      if (customHardwarePrices[item.name] !== undefined) {
        prices[item.name] = customHardwarePrices[item.name];
      } else if (item.unitPrice !== undefined) {
        prices[item.name] = item.unitPrice;
      } else {
        prices[item.name] = getDefaultHardwareUnitPrice(item.name);
      }
    }
    return prices;
  }, [hardwareItems, customHardwarePrices]);

  // Rates object
  const rates: CostingRates = useMemo(
    () => ({
      sheetPrices: defaultSheetPrices,
      edgeBandingPricePerMl: {
        twoMm: edge2mmPrice,
        zeroPointFourMm: edge04mmPrice,
      },
      hardwarePrices: resolvedHardwarePrices,
      laborCost,
      assemblyCost,
      transportCost,
      marginPercent,
      vatPercent,
      currency,
    }),
    [
      defaultSheetPrices,
      edge2mmPrice,
      edge04mmPrice,
      resolvedHardwarePrices,
      laborCost,
      assemblyCost,
      transportCost,
      marginPercent,
      vatPercent,
      currency,
    ]
  );

  // Realtime costing calculation
  const costing: ProjectCosting = useMemo(() => {
    return calculateProjectCosting({
      parts,
      nestingResult,
      edgeBandingLinearMeters: computedEdgeMeters,
      hardware: hardwareItems,
      rates,
    });
  }, [parts, nestingResult, computedEdgeMeters, hardwareItems, rates]);

  // Handle Export Commercial Quote PDF
  const handleExportQuotePdf = async () => {
    setIsExportingPdf(true);
    setStatusMsg(null);
    try {
      // Build breakdown items for the quote PDF
      const roomPartsMap = new Map<string, { partsCount: number; areaM2: number }>();
      for (const p of parts) {
        const match = p.moduleLabel.match(/^\[(.*?)\]/);
        const roomKey = match ? match[1].trim() : (parts.length > 20 ? p.moduleLabel.split(' ')[0] : 'Mobilim Kryesor');
        const current = roomPartsMap.get(roomKey) || { partsCount: 0, areaM2: 0 };
        const q = p.quantity ?? 1;
        current.partsCount += q;
        current.areaM2 += (p.lengthMm * p.widthMm * q) / 1_000_000;
        roomPartsMap.set(roomKey, current);
      }

      const totalArea = [...roomPartsMap.values()].reduce((sum, r) => sum + r.areaM2, 0);
      const quoteItems: Array<{ description: string; quantity: number; unitPrice: number }> = [];

      if (roomPartsMap.size > 1 && totalArea > 0) {
        let allocatedTotal = 0;
        const entries = [...roomPartsMap.entries()];
        entries.forEach(([roomName, data], idx) => {
          const isLast = idx === entries.length - 1;
          const share = data.areaM2 / totalArea;
          const price = isLast
            ? Number((costing.sellingPrice - allocatedTotal).toFixed(2))
            : Number((costing.sellingPrice * share).toFixed(2));
          allocatedTotal += price;
          quoteItems.push({
            description: `${roomName} — Mobilim modular, panele dhe pajisje montimi (${data.partsCount} copë)`,
            quantity: 1,
            unitPrice: price,
          });
        });
      } else {
        const marginMult = 1 + rates.marginPercent / 100;
        const sheetsPrice = Number((costing.sheetsCost * marginMult).toFixed(2));
        const edgePrice = Number((costing.edgeBandingCost * marginMult).toFixed(2));
        const hwPrice = Number((costing.hardwareCost * marginMult).toFixed(2));
        const servicesCost = costing.laborCost + costing.assemblyCost + costing.transportCost;
        const servicesPrice = Number((costing.sellingPrice - sheetsPrice - edgePrice - hwPrice).toFixed(2));

        quoteItems.push({
          description: `Panele & Fletë Drusore (${nestingResult.sheets.length} fletë industriale, material & prerje CNC)`,
          quantity: nestingResult.sheets.length > 0 ? nestingResult.sheets.length : 1,
          unitPrice: nestingResult.sheets.length > 0 ? Number((sheetsPrice / nestingResult.sheets.length).toFixed(2)) : sheetsPrice,
        });
        if (edgePrice > 0) {
          const totalM = Math.round((computedEdgeMeters.twoMm + computedEdgeMeters.zeroPointFourMm) * 10) / 10;
          quoteItems.push({
            description: `Kantim & Përpunim Kanti (ABS 2mm & 0.4mm · ${totalM} ml)`,
            quantity: 1,
            unitPrice: edgePrice,
          });
        }
        if (hwPrice > 0 || hardwareItems.length > 0) {
          quoteItems.push({
            description: `Hardware, Mekanizma & Aksesorë Montimi (${hardwareItems.length} lloje)`,
            quantity: 1,
            unitPrice: hwPrice > 0 ? hwPrice : 0,
          });
        }
        if (servicesPrice > 0) {
          quoteItems.push({
            description: 'Punë Prodhimi, Montim & Transport në Vendndodhje',
            quantity: 1,
            unitPrice: servicesPrice,
          });
        }
      }

      await exportCommercialQuoteToPdf({
        costing,
        clientName: clientName.trim() || 'Klient i Nderuar',
        projectName: projectName.trim() || '3DPanel Projekti',
        validityDays,
        studioProfile: studio,
        items: quoteItems,
      });
      setStatusMsg({
        type: 'success',
        text: 'Preventivi PDF për klientin u gjenerua dhe u shkarkua me sukses (pa koston e brendshme)!',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Dështoi eksportimi i preventivit PDF.';
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Handle Export Excel XLSX
  const handleExportXlsx = async () => {
    if (!entitlements.canExportXlsx) {
      setStatusMsg({
        type: 'error',
        text: 'Eksportimi në Excel (.xlsx) nuk mbështetet nga paketa juaj e të drejtave.',
      });
      return;
    }
    setIsExportingXlsx(true);
    setStatusMsg(null);
    try {
      await exportBomAndCostingToXlsx({
        costing,
        parts,
        hardware: hardwareItems.map((item) => ({
          ...item,
          unitPrice: resolvedHardwarePrices[item.name] ?? item.unitPrice ?? getDefaultHardwareUnitPrice(item.name),
        })),
        filename: `${projectName.replace(/\s+/g, '_')}_Preventiv_Costing.xlsx`,
      });
      setStatusMsg({
        type: 'success',
        text: 'Skedari Excel (.xlsx) me 3 fletët (Kosto, Prerje, Hardware) u eksportua me sukses!',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Dështoi eksportimi i skedarit Excel.';
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setIsExportingXlsx(false);
    }
  };

  const currSymbol = currency === 'EUR' ? '€' : 'L';

  return (
    <div className="space-y-4 text-zinc-100">
      {/* Top Banner / Privacy & Settings Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-zinc-950/80 border border-zinc-800 rounded-xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setHideInternalCost((prev) => !prev)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
              hideInternalCost
                ? 'bg-amber-950/60 border-amber-500/50 text-amber-300 hover:bg-amber-900/60'
                : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:bg-zinc-800 hover:text-white'
            }`}
          >
            {hideInternalCost ? (
              <>
                <EyeOff className="w-4 h-4 text-amber-400" />
                <span>Kostoja e Brendshme: E Fshehur (Pamje për Klientin)</span>
              </>
            ) : (
              <>
                <Eye className="w-4 h-4 text-zinc-400" />
                <span>Fshih Koston e Brendshme / Marzhin</span>
              </>
            )}
          </button>
          <span className="text-xs text-zinc-400 hidden sm:inline">
            {hideInternalCost
              ? 'Fitimi dhe kostoja e prodhimit janë fshehur nga ekrani.'
              : 'Po shfaqen kostot e plota të prodhimit dhe marzhi.'}
          </span>
        </div>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-blue-400 hover:text-blue-300 text-xs font-semibold rounded-lg border border-blue-500/30 transition-colors cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Cilësimet e Studios &amp; Fabrikës</span>
          </button>
        )}
      </div>

      {/* Alert Status */}
      {statusMsg && (
        <div
          className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/60 border border-red-500/40 text-red-200'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Main 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* COLUMN 1: Inputs & Parameters (Tarifat & Klienti) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Klienti & Projekti */}
          <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-200 border-b border-zinc-800/80 pb-2">
              <User className="w-4 h-4 text-blue-400" />
              <span>Të Dhënat e Klientit &amp; Ofertës</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Emri i Klientit:</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="p.sh. Agron Berisha"
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-zinc-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Kontakt / Telefon:</label>
                <input
                  type="text"
                  value={clientContact}
                  onChange={(e) => setClientContact(e.target.value)}
                  placeholder="+355 68 ..."
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-zinc-100 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Vlefshmëria (Ditë):</label>
                <input
                  type="number"
                  value={validityDays}
                  onChange={(e) => setValidityDays(Number(e.target.value) || 30)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-zinc-100 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Tarifat e Prodhimit & Çmimet e Fletëve */}
          <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
              <span className="text-xs font-bold text-zinc-200 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-400" />
                <span>Tarifat e Materialeve &amp; Punës</span>
              </span>
              <div className="flex items-center gap-1 text-xs">
                <span className="text-zinc-400">Monedha:</span>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'EUR' | 'ALL')}
                  className="bg-zinc-900 border border-zinc-700 rounded px-2 py-0.5 text-zinc-200 font-semibold"
                >
                  <option value="EUR">€ EUR</option>
                  <option value="ALL">ALL</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Çmimi/Fletë Melaminë ({currSymbol}):</label>
                <input
                  type="number"
                  value={sheetPriceDefault}
                  onChange={(e) => setSheetPriceDefault(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Kant 2mm ({currSymbol}/ml):</label>
                <input
                  type="number"
                  step="0.1"
                  value={edge2mmPrice}
                  onChange={(e) => setEdge2mmPrice(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Kant 0.4mm ({currSymbol}/ml):</label>
                <input
                  type="number"
                  step="0.1"
                  value={edge04mmPrice}
                  onChange={(e) => setEdge04mmPrice(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Kosto e Punës ({currSymbol}):</label>
                <input
                  type="number"
                  value={laborCost}
                  onChange={(e) => setLaborCost(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Montimi ({currSymbol}):</label>
                <input
                  type="number"
                  value={assemblyCost}
                  onChange={(e) => setAssemblyCost(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Transporti ({currSymbol}):</label>
                <input
                  type="number"
                  value={transportCost}
                  onChange={(e) => setTransportCost(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Marzhi i Fitimit (%):</label>
                <input
                  type="number"
                  value={marginPercent}
                  onChange={(e) => setMarginPercent(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-amber-300 font-bold"
                />
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">TVSH (%):</label>
                <input
                  type="number"
                  value={vatPercent}
                  onChange={(e) => setVatPercent(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-zinc-100"
                />
              </div>
            </div>
          </div>

          {/* Seksioni i Palosshëm i Çmimeve të Hardware-it */}
          {hardwareItems.length > 0 && (
            <div className="p-4 bg-zinc-950/60 border border-zinc-800 rounded-xl space-y-3">
              <div
                className="flex items-center justify-between cursor-pointer select-none"
                onClick={() => setShowHardwareAccordion((prev) => !prev)}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
                  <Wrench className="w-4 h-4 text-amber-400" />
                  <span>Çmimet e Hardware-it (Opsionale)</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">
                    {hardwareItems.length} aksesorë
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-400">
                    {showHardwareAccordion ? 'Mbyll' : 'Ndrysho çmimet'}
                  </span>
                  {showHardwareAccordion ? (
                    <ChevronDown className="w-4 h-4 text-zinc-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-zinc-400" />
                  )}
                </div>
              </div>

              {showHardwareAccordion && (
                <div className="space-y-3 pt-2 border-t border-zinc-800/80">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>Çmimet njësi të llogaritura automatikisht sipas tregut. Mund t&apos;i rregulloni manualisht:</span>
                    {Object.keys(customHardwarePrices).length > 0 && (
                      <button
                        type="button"
                        onClick={handleResetHardwarePrices}
                        className="flex items-center gap-1 text-amber-400 hover:text-amber-300 text-xs font-semibold cursor-pointer"
                        title="Rivendos çmimet fillestare automatike"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Rivendos Default</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                    {hardwareItems.map((item, idx) => {
                      const currentPrice = resolvedHardwarePrices[item.name] ?? 0;
                      const rowTotal = currentPrice * Math.max(0, item.quantity);
                      const isCustom = customHardwarePrices[item.name] !== undefined;

                      return (
                        <div
                          key={`${item.name}_${idx}`}
                          className="flex items-center justify-between gap-3 p-2 bg-zinc-900/80 border border-zinc-800 rounded-lg text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-zinc-200 truncate" title={item.name}>
                              {item.name}
                            </div>
                            <div className="text-[11px] text-zinc-400">
                              Sasia: <span className="font-mono text-zinc-300">{item.quantity} copë</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={currentPrice}
                                onChange={(e) => handleHardwarePriceChange(item.name, Math.max(0, Number(e.target.value) || 0))}
                                className={`w-20 bg-zinc-950 border rounded px-2 py-1 text-right font-mono text-xs ${
                                  isCustom
                                    ? 'border-amber-500 text-amber-300 font-bold'
                                    : 'border-zinc-700 text-zinc-100'
                                }`}
                              />
                              <span className="text-[11px] text-zinc-400">{currSymbol}</span>
                            </div>

                            <div className="w-20 text-right font-mono text-xs text-zinc-300">
                              ={rowTotal.toFixed(2)} {currSymbol}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* COLUMN 2: Financial Overview & KPI Cards */}
        <div className="lg:col-span-5 space-y-4">
          {/* Internal Production Cost & Profit Card (Hidden if hideInternalCost is true) */}
          {!hideInternalCost ? (
            <div className="p-4 bg-zinc-900/90 border border-zinc-700 rounded-xl space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                  <span>Analiza e Brendshme e Fabrikës</span>
                </span>
                <span className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">
                  Konfidenciale
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-zinc-300">
                  <span>Fletët e Drurit ({nestingResult.sheets.length} fletë):</span>
                  <span className="font-mono">{costing.sheetsCost.toFixed(2)} {currSymbol}</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>
                    Kanti ({computedEdgeMeters.twoMm}m 2mm + {computedEdgeMeters.zeroPointFourMm}m 0.4mm):
                  </span>
                  <span className="font-mono">{costing.edgeBandingCost.toFixed(2)} {currSymbol}</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Aksesori &amp; Hardware:</span>
                  <span className="font-mono">{costing.hardwareCost.toFixed(2)} {currSymbol}</span>
                </div>
                <div className="flex justify-between text-zinc-300">
                  <span>Punë, Montim &amp; Transport:</span>
                  <span className="font-mono">
                    {(costing.laborCost + costing.assemblyCost + costing.transportCost).toFixed(2)}{' '}
                    {currSymbol}
                  </span>
                </div>
                <div className="pt-2 border-t border-zinc-800 flex justify-between font-bold text-zinc-100 text-sm">
                  <span>Kostoja e Plotë e Prodhimit:</span>
                  <span className="font-mono text-amber-400">
                    {costing.estimatedCost.toFixed(2)} {currSymbol}
                  </span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-emerald-400 pt-1">
                  <span>Fitimi i Llogaritur ({marginPercent}% marzh):</span>
                  <span className="font-mono">+{costing.profit.toFixed(2)} {currSymbol}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-950/30 border border-amber-500/30 rounded-xl text-xs text-amber-200 flex items-center gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <span className="font-bold block">Pamje e Sigurt për Klientin</span>
                <span className="text-[11px] text-amber-300/80">
                  Kostoja e fabrikës dhe marzhi i fitimit janë fshehur. Mund t’i shfaqni sërish me butonin sipër.
                </span>
              </div>
            </div>
          )}

          {/* Client Offer & Grand Total Card */}
          <div className="p-4 bg-gradient-to-br from-blue-950/40 via-zinc-900 to-zinc-900 border border-blue-500/40 rounded-xl space-y-3">
            <span className="text-xs font-bold text-blue-300 block border-b border-blue-500/20 pb-2">
              Oferta Përfundimtare për Klientin
            </span>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-zinc-300">
                <span>Çmimi i Shitjes (Nëntotali):</span>
                <span className="font-mono font-semibold text-zinc-100">
                  {costing.sellingPrice.toFixed(2)} {currSymbol}
                </span>
              </div>
              <div className="flex justify-between text-zinc-300">
                <span>TVSH ({vatPercent}%):</span>
                <span className="font-mono text-zinc-300">
                  {costing.vatAmount.toFixed(2)} {currSymbol}
                </span>
              </div>
              <div className="pt-2 border-t border-blue-500/30 flex justify-between items-baseline">
                <span className="text-sm font-bold text-white">TOTALI ME TVSH:</span>
                <span className="text-lg font-black font-mono text-emerald-400">
                  {costing.grandTotal.toFixed(2)} {currSymbol}
                </span>
              </div>
            </div>

            {/* Export Buttons */}
            <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportQuotePdf}
                disabled={isExportingPdf}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{isExportingPdf ? 'Duke gjeneruar...' : 'Shkarko Preventiv PDF'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportXlsx}
                disabled={isExportingXlsx}
                className="flex items-center justify-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{isExportingXlsx ? 'Duke eksportuar...' : 'Eksporto Excel (.xlsx)'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

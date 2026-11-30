/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { UnifiedFooterBar } from '../shared/UnifiedFooterBar';
import { AppTooltip } from '../ui/AppTooltip';
import { UserGuideModal } from '../modals/UserGuideModal';
import { OnboardingTour } from '../../features/onboarding/OnboardingTour';
import { useUserGuideShortcut } from '../../hooks/useUserGuideShortcut';
import {
  LinkageDoorInput,
  SYSTEM_CONSTANTS,
  LinkageDoorSolution,
} from '../../types/linkageDoor';
import {
  solveLinkageSystem,
  generateLinkageBom,
  exportLinkageBomToCsv,
  generateMaxScriptEmitter,
  generateCSharpModelCode,
  exportSolvedLinkageSpecJson,
} from '../../services/linkageDoorSolver';
import { exportLinkageBomToPdf } from '../../services/pdfExport';
import { LinkageDoorThreeView } from './LinkageDoorThreeView';
import { RoomPlacementBar } from '../lrgx/RoomPlacementBar';
import { LinkageDoorSchematicView } from './LinkageDoorSchematicView';
import { CostingAndQuotePanel } from '../bom/CostingAndQuotePanel';
import { StudioAndFactorySettingsModal } from '../settings/StudioAndFactorySettingsModal';
import { runSheetNesting } from '../../services/sheetNestingEngine';
import { getActiveFactoryProfile } from '../../services/factoryStorage';
import type { CuttablePanelPart } from '../../types/cutList';
import {
  DoorClosed,
  Sliders,
  Play,
  Pause,
  Box,
  Compass,
  FileSpreadsheet,
  FileDown,
  Download,
  Loader2,
  Code,
  FileCode,
  ShieldAlert,
  Check,
  Copy,
  X,
  Receipt,
  HelpCircle,
} from 'lucide-react';

interface LinkageDoorWorkspaceProps {
  onBackToHome?: () => void;
  initialInputOverride?: LinkageDoorInput;
  onConfigChange?: (config: LinkageDoorInput) => void;
}

const DEFAULT_LINKAGE_INPUT: LinkageDoorInput = {
  L_clear: 2500,
  H_opening: 2700,
  isPocketMode: true,
  D_pocket: 700,
  hideFullyInPocket: true,
  panelCountMode: 'AUTO',
  hasCoverDoor: false,
  hasFloorStrip: true,
  openRatio: 0.0,
  coverDoorRatio: 1.0,
};

export const LinkageDoorWorkspace: React.FC<LinkageDoorWorkspaceProps> = ({
  onBackToHome,
  initialInputOverride,
  onConfigChange,
}) => {
  const [input, setInput] = useState<LinkageDoorInput>(
    () => initialInputOverride ?? DEFAULT_LINKAGE_INPUT
  );

  useEffect(() => {
    onConfigChange?.(input);
  }, [input, onConfigChange]);
  const [activeTab, setActiveTab] = useState<'3d' | '2d'>('3d');
  const [doorsHidden, setDoorsHidden] = useState<boolean>(false);
  const linkageViewportState = useMemo(
    () => ({ doorsOpen: input.openRatio > 0.1, doorsHidden }),
    [input.openRatio, doorsHidden]
  );
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  useUserGuideShortcut(useCallback(() => setIsHelpOpen((v) => !v), []));
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playDirection, setPlayDirection] = useState<'open' | 'close'>('open');

  // Modale & Eksporte PDF/CSV
  const [showBomModal, setShowBomModal] = useState<boolean>(false);
  const [bomModalTab, setBomModalTab] = useState<'bom' | 'costing'>('bom');
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [showMaxScriptModal, setShowMaxScriptModal] = useState<boolean>(false);
  const [showCSharpModal, setShowCSharpModal] = useState<boolean>(false);
  const [csharpModalTab, setCsharpModalTab] = useState<'csharp' | 'json'>('csharp');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedBom, setCopiedBom] = useState<boolean>(false);
  const [isExportingBomPdf, setIsExportingBomPdf] = useState<boolean>(false);
  const [bomPdfError, setBomPdfError] = useState<string | null>(null);
  const [isExporting2dPdf, setIsExporting2dPdf] = useState<boolean>(false);
  const [pendingOffscreen2dExport, setPendingOffscreen2dExport] = useState<boolean>(false);
  const [schematicPdfError, setSchematicPdfError] = useState<string | null>(null);

  const linkagePdfExportRef = useRef<(() => Promise<void>) | null>(null);
  const offscreenPdfPromiseRef = useRef<{
    resolve: () => void;
    reject: (err: unknown) => void;
  } | null>(null);

  const solution = useMemo(() => solveLinkageSystem(input), [input]);
  const bomItems = useMemo(() => generateLinkageBom(input, solution), [input, solution]);

  const activeFactory = useMemo(() => getActiveFactoryProfile(), []);

  const linkageWoodParts: CuttablePanelPart[] = useMemo(() => {
    return [
      {
        id: 'linkage_pocket_front',
        moduleId: 'linkage_pocket',
        moduleLabel: 'Xhep Druri',
        partName: 'Paneli Mbulues Ballor',
        lengthMm: input.H_opening,
        widthMm: Math.round(solution.panelWidth + 80),
        thicknessMm: 18,
        materialKey: 'Melaminë',
        grainLocked: false,
        edgeBandingMm: { top: 2, bottom: 2, left: 2, right: 2 },
        quantity: 1,
      },
      {
        id: 'linkage_pocket_side',
        moduleId: 'linkage_pocket',
        moduleLabel: 'Xhep Druri',
        partName: 'Anësore e Xhepit',
        lengthMm: input.H_opening,
        widthMm: 150,
        thicknessMm: 18,
        materialKey: 'Melaminë',
        grainLocked: false,
        edgeBandingMm: { top: 0.4, bottom: 0.4, left: 2, right: 2 },
        quantity: 2,
      },
    ];
  }, [input.H_opening, solution.panelWidth]);

  const linkageNestingResult = useMemo(() => {
    return runSheetNesting(linkageWoodParts, {
      sheetLengthMm: activeFactory.sheetLengthMm,
      sheetWidthMm: activeFactory.sheetWidthMm,
      trimMarginMm: activeFactory.trimMarginMm,
      sawKerfMm: activeFactory.sawKerfMm,
      respectGrain: true,
    });
  }, [linkageWoodParts, activeFactory]);

  const updateInput = useCallback((patch: Partial<LinkageDoorInput>) => {
    setInput((prev) => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    return () => {
      if (offscreenPdfPromiseRef.current) {
        offscreenPdfPromiseRef.current.reject(new Error('Eksporti PDF u ndërpre.'));
        offscreenPdfPromiseRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingOffscreen2dExport) return;
    let cancelled = false;
    const run = async () => {
      try {
        await new Promise((r) => setTimeout(r, 0));
        if (cancelled) return;
        if (!linkagePdfExportRef.current) {
          throw new Error('Skica 2D nuk u inicializua për eksport PDF.');
        }
        await linkagePdfExportRef.current();
        offscreenPdfPromiseRef.current?.resolve();
      } catch (err) {
        offscreenPdfPromiseRef.current?.reject(err);
      } finally {
        offscreenPdfPromiseRef.current = null;
        if (!cancelled) {
          setPendingOffscreen2dExport(false);
          setIsExporting2dPdf(false);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [pendingOffscreen2dExport]);

  // Animacioni i simulimit me requestAnimationFrame
  const animRef = useRef<number>(0);
  useEffect(() => {
    if (!isPlaying) {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      return;
    }

    let lastTime = performance.now();
    const step = (time: number) => {
      const delta = (time - lastTime) / 1000;
      lastTime = time;
      const speed = 0.35; // 0.35 rrotullime në sekondë (~2.8 sekonda për cikël)

      setInput((prev) => {
        let next = prev.openRatio;
        if (playDirection === 'open') {
          next += delta * speed;
          if (next >= 1.0) {
            next = 1.0;
            setPlayDirection('close');
          }
        } else {
          next -= delta * speed;
          if (next <= 0.0) {
            next = 0.0;
            setPlayDirection('open');
          }
        }
        return { ...prev, openRatio: Math.max(0, Math.min(1, next)) };
      });

      animRef.current = requestAnimationFrame(step);
    };

    animRef.current = requestAnimationFrame(step);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isPlaying, playDirection]);

  // Kopjimi në clipboard
  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback
    }
  };

  // Eksportet e BOM & Skicës 2D në PDF/CSV
  const handleExport2dSchematicPdf = async () => {
    setSchematicPdfError(null);
    setIsExporting2dPdf(true);
    try {
      if (activeTab === '2d' && linkagePdfExportRef.current) {
        await linkagePdfExportRef.current();
        return;
      }
      await new Promise<void>((resolve, reject) => {
        offscreenPdfPromiseRef.current = { resolve, reject };
        setPendingOffscreen2dExport(true);
      });
    } catch {
      setSchematicPdfError('Eksporti i pamjes 2D në PDF dështoi. Provoni përsëri.');
    } finally {
      setIsExporting2dPdf(false);
    }
  };

  const handleDownloadBomPdf = async () => {
    setBomPdfError(null);
    setIsExportingBomPdf(true);
    try {
      await exportLinkageBomToPdf(input, solution, bomItems);
    } catch {
      setBomPdfError('Eksporti i BOM në PDF dështoi. Provoni përsëri.');
    } finally {
      setIsExportingBomPdf(false);
    }
  };

  const handleDownloadBomCsv = () => {
    const csv = exportLinkageBomToCsv(input, solution, bomItems);
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3DPanel_LinkageDoor_BOM_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleCopyBom = async () => {
    const csv = exportLinkageBomToCsv(input, solution, bomItems);
    try {
      await navigator.clipboard.writeText(csv);
      setCopiedBom(true);
      setTimeout(() => setCopiedBom(false), 2000);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  };

  // Presetat e gatshme inxhinierike
  const applyPreset = (presetName: string) => {
    if (presetName === 'kuzhina_700') {
      setInput({
        L_clear: 2500,
        H_opening: 2700,
        isPocketMode: true,
        D_pocket: 700,
        hideFullyInPocket: true,
        panelCountMode: 'AUTO',
        hasCoverDoor: false,
        hasFloorStrip: true,
        openRatio: 0.0,
        coverDoorRatio: 1.0,
      });
    } else if (presetName === 'pivot_slide') {
      setInput({
        L_clear: 2500,
        H_opening: 2700,
        isPocketMode: true,
        D_pocket: 700,
        hideFullyInPocket: true,
        panelCountMode: 'AUTO',
        hasCoverDoor: true,
        hasFloorStrip: true,
        openRatio: 1.0,
        coverDoorRatio: 0.0,
      });
    } else if (presetName === 'sallon_3200') {
      setInput({
        L_clear: 3200,
        H_opening: 2800,
        isPocketMode: true,
        D_pocket: 900,
        hideFullyInPocket: true,
        panelCountMode: 'AUTO',
        hasCoverDoor: false,
        hasFloorStrip: true,
        openRatio: 0.25,
        coverDoorRatio: 1.0,
      });
    } else if (presetName === 'kompakt_1800') {
      setInput({
        L_clear: 1800,
        H_opening: 2400,
        isPocketMode: true,
        D_pocket: 650,
        hideFullyInPocket: true,
        panelCountMode: 'AUTO',
        hasCoverDoor: false,
        hasFloorStrip: true,
        openRatio: 0.0,
        coverDoorRatio: 1.0,
      });
    }
  };

  return (
    <div className="flex flex-col h-screen bg-zinc-950 text-zinc-100 overflow-hidden font-sans">
      {/* 1. Header Kryesor */}
      <header className="flex items-center justify-between px-4 py-2.5 bg-zinc-900 border-b border-zinc-800 z-20">
        <div className="flex items-center gap-3">
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg border border-zinc-700 transition-colors"
            >
              <span>← Shtëpia</span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-sky-600/20 border border-sky-500/40 flex items-center justify-center text-sky-400">
              <DoorClosed className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Linkage Pocket Door</span>
                <span className="text-[10px] font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/30 px-1.5 py-0.5 rounded">
                  Arkitekturë Inxhinierike
                </span>
              </h1>
              <p className="text-[11px] text-zinc-400">
                Dyer teleskopike me xhep, shina tavanore 6063-T5 dhe mbivendosje të llogaritur
              </p>
            </div>
          </div>
        </div>

        {/* Ndërrimi 3D / 2D & C# */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Ndërrimi 3D / 2D */}
          <div className="flex items-center bg-zinc-950 p-0.5 rounded-lg border border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveTab('3d')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                activeTab === '3d' ? 'bg-sky-600 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>Pamja 3D</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('2d')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
                activeTab === '2d' ? 'bg-sky-600 text-white shadow-sm' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Skica 2D</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowCSharpModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg border border-zinc-700 transition-colors"
          >
            <FileCode className="w-3.5 h-3.5 text-blue-400" />
            <span>C# Engine</span>
          </button>

          <AppTooltip content="Manuali Teknik & Ndihmë" hotkey="F1 / ?" side="bottom">
            <button
              type="button"
              onClick={() => setIsHelpOpen(true)}
              aria-label="Ndihmë dhe Manuali Teknik"
              className="p-1.5 rounded-lg border border-zinc-700 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-blue-400" aria-hidden="true" />
            </button>
          </AppTooltip>
        </div>
      </header>

      <RoomPlacementBar moduleType="linkageDoor" />

      {schematicPdfError && (
        <div role="alert" className="px-4 py-1.5 bg-red-950/70 border-b border-red-800/70 text-xs text-red-200">
          {schematicPdfError}
        </div>
      )}

      {/* 2. Trupi Kryesor: Sidebar Parametrash (Majtas) + Viewport (Qendër) */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar me Inpute Parametrike */}
        <aside className="w-80 sm:w-96 bg-zinc-900/95 border-r border-zinc-800 flex flex-col justify-between overflow-y-auto p-4 space-y-5 text-xs">
          <div className="space-y-4">
            {/* Presetat e Shpejta */}
            <div>
              <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block mb-2">
                Presetat e Shpejta
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset('kuzhina_700')}
                  className="px-2 py-1.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded text-left transition-colors"
                >
                  <div className="font-semibold text-white">Kuzhinë 2500mm</div>
                  <div className="text-[10px] text-zinc-500">D=700mm · 4 Kanate</div>
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('pivot_slide')}
                  className="px-2 py-1.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded text-left transition-colors"
                >
                  <div className="font-semibold text-amber-400">Pivot & Slide</div>
                  <div className="text-[10px] text-zinc-500">Salice / Hawa</div>
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('sallon_3200')}
                  className="px-2 py-1.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded text-left transition-colors"
                >
                  <div className="font-semibold text-white">Sallon 3200mm</div>
                  <div className="text-[10px] text-zinc-500">D=900mm · 4 Kanate</div>
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('kompakt_1800')}
                  className="px-2 py-1.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded text-left transition-colors"
                >
                  <div className="font-semibold text-white">Kompakt 1800mm</div>
                  <div className="text-[10px] text-zinc-500">D=650mm · 3 Kanate</div>
                </button>
              </div>
            </div>

            {/* Simulimi i Lëvizjes Kinematike */}
            <div className="p-3 bg-zinc-950/80 rounded-xl border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-sky-400 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Simulimi i Hapjes (Kinematika)</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border transition-colors ${
                    isPlaying
                      ? 'bg-amber-600/20 border-amber-500/50 text-amber-300'
                      : 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{isPlaying ? 'Ndalo' : 'Animo'}</span>
                </button>
              </div>

              {/* Slider openRatio */}
              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Hapja e Kanateve të Xhamit:</span>
                  <strong className="text-white font-mono">{Math.round(input.openRatio * 100)}%</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={input.openRatio}
                  onChange={(e) => updateInput({ openRatio: parseFloat(e.target.value) })}
                  className="w-full accent-sky-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-zinc-500">
                  <span>0% (Mbyllur)</span>
                  <span>50%</span>
                  <span>100% (Brenda xhepit)</span>
                </div>
              </div>

              {/* Slider coverDoorRatio (Vetëm kur hasCoverDoor = true) */}
              {input.hasCoverDoor && (
                <div className="pt-2 border-t border-zinc-800/80">
                  <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                    <span>Dera Mbuluese Druri (Pivot & Slide):</span>
                    <strong className="text-amber-400 font-mono">
                      {Math.round(input.coverDoorRatio * 100)}%
                    </strong>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    disabled={!solution.canCloseCoverDoor}
                    value={input.coverDoorRatio}
                    onChange={(e) => updateInput({ coverDoorRatio: parseFloat(e.target.value) })}
                    className="w-full accent-amber-500 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                  />
                  {!solution.canCloseCoverDoor ? (
                    <p className="text-[10px] text-amber-400 mt-1 flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3 shrink-0" />
                      <span>Kyçur: Dera e drurit mbyllet vetëm kur xhamat janë 100% brenda xhepit!</span>
                    </p>
                  ) : (
                    <div className="flex justify-between text-[10px] text-zinc-500">
                      <span>0% (Mbyllur para xhepit)</span>
                      <span>100% (Futur në kanal)</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Dimensionet Gjeometrike */}
            <div className="space-y-3">
              <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">
                Parametrat e Hapësirës (Hole & Pocket)
              </label>

              {/* L_clear */}
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300">Gjatësia e Lirë (L_clear):</span>
                  <span className="font-mono text-white font-bold">{input.L_clear} mm</span>
                </div>
                <input
                  type="range"
                  min="1200"
                  max="4500"
                  step="50"
                  value={input.L_clear}
                  onChange={(e) => updateInput({ L_clear: parseInt(e.target.value, 10) })}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              {/* H_opening */}
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-zinc-300">Lartësia Dysheme-Tavan (H_opening):</span>
                  <span className="font-mono text-white font-bold">{input.H_opening} mm</span>
                </div>
                <input
                  type="range"
                  min="2000"
                  max="3200"
                  step="20"
                  value={input.H_opening}
                  onChange={(e) => updateInput({ H_opening: parseInt(e.target.value, 10) })}
                  className="w-full accent-blue-500 cursor-pointer"
                />
              </div>

              {/* isPocketMode toggle */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-zinc-300">Modalitet me Xhep (Pocket Mode):</span>
                <input
                  type="checkbox"
                  checked={input.isPocketMode}
                  onChange={(e) => updateInput({ isPocketMode: e.target.checked })}
                  className="w-4 h-4 accent-sky-600 rounded cursor-pointer"
                />
              </div>

              {/* D_pocket */}
              {input.isPocketMode && (
                <div className="space-y-2 p-2.5 bg-zinc-950/60 rounded-lg border border-zinc-800">
                  <div className="flex justify-between mb-1">
                    <span className="text-zinc-300">Thellësia e Xhepit (D_pocket):</span>
                    <span className="font-mono text-amber-400 font-bold">{input.D_pocket} mm</span>
                  </div>
                  <input
                    type="range"
                    min="500"
                    max="1200"
                    step="25"
                    value={input.D_pocket}
                    onChange={(e) => updateInput({ D_pocket: parseInt(e.target.value, 10) })}
                    className="w-full accent-amber-500 cursor-pointer"
                  />

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-zinc-400">Fshih 100% brenda xhepit:</span>
                    <input
                      type="checkbox"
                      checked={input.hideFullyInPocket}
                      onChange={(e) => updateInput({ hideFullyInPocket: e.target.checked })}
                      className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* panelCountMode */}
              <div>
                <label className="text-zinc-300 block mb-1">Numri i Kanateve (Panel Count):</label>
                <div className="grid grid-cols-4 gap-1">
                  {(['AUTO', 2, 3, 4] as const).map((m) => (
                    <button
                      key={`mode-${m}`}
                      type="button"
                      onClick={() => updateInput({ panelCountMode: m })}
                      className={`py-1 text-center font-medium rounded border transition-colors ${
                        input.panelCountMode === m
                          ? 'bg-sky-600 border-sky-500 text-white shadow-sm'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* hasCoverDoor toggle */}
              {input.isPocketMode && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-zinc-300">Derë Mbuluese Pivot & Slide (Salice/Hawa):</span>
                  <input
                    type="checkbox"
                    checked={input.hasCoverDoor}
                    onChange={(e) => updateInput({ hasCoverDoor: e.target.checked })}
                    className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
                  />
                </div>
              )}

              {/* hasFloorStrip toggle */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-zinc-300">Shirit Mbrojtës Dyshemeje (0–0):</span>
                <input
                  type="checkbox"
                  checked={input.hasFloorStrip}
                  onChange={(e) => updateInput({ hasFloorStrip: e.target.checked })}
                  className="w-4 h-4 accent-sky-600 rounded cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* 3. Kartela e Rezultatit Inxhinierik */}
          <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 space-y-1.5">
            <div className="text-[11px] font-bold text-sky-400 uppercase tracking-wider mb-2">
              Llogaritjet e Solver-it (SSOT)
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Numri i Kanateve (N):</span>
              <span className="font-mono text-white font-bold">{solution.N} kanate</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Gjerësia e Kanatit (W_p):</span>
              <span className="font-mono text-emerald-400 font-bold">{solution.panelWidth} mm</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Lartësia e Kanatit (H_p):</span>
              <span className="font-mono text-white">{solution.panelHeight} mm</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Fleta e Xhamit (glassW × glassH):</span>
              <span className="font-mono text-white text-[11px]">
                {solution.glassW} × {solution.glassH} mm
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-400">Gjerësia Zgavrës së Shinave:</span>
              <span className="font-mono text-zinc-300">{solution.glassCavityWidth} mm</span>
            </div>
            {input.isPocketMode && (
              <div className="flex justify-between">
                <span className="text-zinc-400">Gjerësia Totale e Xhepit:</span>
                <span className="font-mono text-amber-400 font-bold">
                  {solution.totalPocketBlockWidth} mm
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-zinc-400">Peshë e Parashikuar:</span>
              <span className="font-mono text-white font-bold">{solution.panelWeightKg} kg/kanat</span>
            </div>
            {solution.protrusion > 0 && input.isPocketMode && (
              <div className="flex justify-between text-amber-400 pt-1 border-t border-amber-900/50">
                <span>Dalin jashtë xhepit:</span>
                <span className="font-bold font-mono">+{solution.protrusion} mm</span>
              </div>
            )}
            {input.isPocketMode && (
              <div className="flex justify-between items-center pt-1 border-t border-zinc-800 text-[11px]">
                <span className="text-zinc-400">Dorezë e Inkasuar:</span>
                <span className={solution.protrusion === 0 ? "font-semibold text-emerald-400" : "font-semibold text-amber-400"}>
                  {solution.protrusion === 0 ? "100% brenda xhepit ✓" : `Kujdes: del +${solution.protrusion} mm`}
                </span>
              </div>
            )}
          </div>
        </aside>

        {/* Viewport Kryesor: 3D ose 2D */}
        <main className="flex-1 h-full p-2.5 overflow-hidden">
          {activeTab === '3d' ? (
            <>
              <LinkageDoorThreeView
                input={input}
                onChangeInput={updateInput}
                doorsHidden={doorsHidden}
                onToggleDoorsHidden={setDoorsHidden}
              />
              {pendingOffscreen2dExport && (
                <div
                  aria-hidden="true"
                  className="fixed -left-[10000px] top-0 w-[1200px] pointer-events-none opacity-0 overflow-hidden"
                >
                  <LinkageDoorSchematicView
                    input={input}
                    onChangeInput={updateInput}
                    export2dPdfRef={linkagePdfExportRef}
                  />
                </div>
              )}
            </>
          ) : (
            <LinkageDoorSchematicView
              input={input}
              onChangeInput={updateInput}
              export2dPdfRef={linkagePdfExportRef}
            />
          )}
        </main>
      </div>

      <UnifiedFooterBar
        stats={[
          { label: 'Gjerësia Totale', value: `${Math.round(input.L_clear / 10)} cm`, colorClass: 'text-blue-400 font-bold' },
          { label: 'Kanate', value: `${solution.N}`, colorClass: 'text-zinc-100', hideOnClass: 'hidden sm:inline' },
          { label: 'Gjerësia Kanatit', value: `${solution.panelWidth} mm`, colorClass: 'text-emerald-400', hideOnClass: 'hidden md:inline' },
          { label: 'Lartësia', value: `${input.H_opening} mm`, colorClass: 'text-zinc-200', hideOnClass: 'hidden lg:inline' },
        ]}
        onExport2dPdf={handleExport2dSchematicPdf}
        isExporting2dPdf={isExporting2dPdf}
        onOpenBom={() => setShowBomModal(true)}
        onBuildIn3dsMax={() => setShowMaxScriptModal(true)}
        enableCtrlEnterShortcut
      />

      {/* ============================================================ */}
      {/* MODALET: BOM, MAXSCRIPT, C#                                  */}
      {/* ============================================================ */}

      {/* A. Modali i BOM (Lista e Prerjeve) */}
      {showBomModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between gap-2 flex-wrap p-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                <h2 className="text-sm font-bold text-white">
                  Lista e Prerjeve & Pajisjeve (BOM) — Linkage Pocket Door
                </h2>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyBom}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium rounded-lg border border-zinc-700 cursor-pointer"
                >
                  {copiedBom ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedBom ? 'U kopjua!' : 'Kopjo tekstin'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBomCsv}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Shkarko CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBomPdf}
                  disabled={isExportingBomPdf}
                  aria-label="Shkarko BOM në PDF"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>{isExportingBomPdf ? 'Duke krijuar PDF...' : 'Shkarko PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBomModal(false)}
                  aria-label="Mbyll dritaren"
                  className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {bomPdfError && (
              <div role="alert" className="px-4 py-2 bg-red-950/70 border-b border-red-800/70 text-xs text-red-200">
                {bomPdfError}
              </div>
            )}

            {/* Sub-tabs BOM vs Costing */}
            <div className="flex items-center gap-2 px-4 pt-2.5 border-b border-zinc-800 bg-zinc-950/60">
              <button
                type="button"
                onClick={() => setBomModalTab('bom')}
                className={`flex items-center gap-1.5 pb-2 px-3 text-xs font-semibold border-b-2 transition-colors ${
                  bomModalTab === 'bom'
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Lista e BOM ({bomItems.length} zëra)</span>
              </button>
              <button
                type="button"
                onClick={() => setBomModalTab('costing')}
                className={`flex items-center gap-1.5 pb-2 px-3 text-xs font-semibold border-b-2 transition-colors ${
                  bomModalTab === 'costing'
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
                data-testid="linkage-costing-tab-btn"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Kostoja &amp; Preventivi</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {bomModalTab === 'bom' ? (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400">
                      <th className="py-2 px-3">Kategoria</th>
                      <th className="py-2 px-3">Përshkrimi i Artikullit</th>
                      <th className="py-2 px-3">Përmasat (mm)</th>
                      <th className="py-2 px-3">Sasia</th>
                      <th className="py-2 px-3">Materiali</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono">
                    {bomItems.map((item) => (
                      <tr key={item.id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="py-2 px-3">
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-800 text-zinc-300 font-sans">
                            {item.category}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-sans">
                          <div className="font-semibold text-white">{item.name}</div>
                          <div className="text-[11px] text-zinc-400">{item.description}</div>
                        </td>
                        <td className="py-2 px-3 text-emerald-400">{item.dimensionsMm || '—'}</td>
                        <td className="py-2 px-3 font-bold text-white">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-2 px-3 text-zinc-400 font-sans">{item.material || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <CostingAndQuotePanel
                  projectName="Dyer me Xhep (Linkage Pocket Door)"
                  parts={linkageWoodParts}
                  nestingResult={linkageNestingResult}
                  hardwareItems={bomItems.map((b) => ({
                    name: b.name,
                    quantity: b.quantity,
                    unitPrice: 0,
                  }))}
                  onOpenSettings={() => setIsSettingsOpen(true)}
                />
              )}
            </div>

            <div className="p-4 border-t border-zinc-800 flex justify-end">
              <button
                type="button"
                onClick={() => setShowBomModal(false)}
                className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold"
              >
                Mbyll
              </button>
            </div>
          </div>
        </div>
      )}

      {/* B. Modali MaxScript */}
      {showMaxScriptModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Code className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-sm font-bold text-white">
                    MaxScript Generator — Parametric Rig për 3ds Max
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Krijon një Dummy me Custom Attribute & Float_Script për animacion proporcional në Max
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowMaxScriptModal(false)}
                className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-zinc-950 font-mono text-xs">
              <pre className="text-zinc-300 whitespace-pre-wrap select-all">
                {generateMaxScriptEmitter(input, solution)}
              </pre>
            </div>

            <div className="p-4 border-t border-zinc-800 flex justify-between items-center">
              <span className="text-[11px] text-zinc-400">
                Ekzekutojeni direkt në <strong>MAXScript Listener</strong> ose ruajeni si skedar{' '}
                <code className="text-amber-400 font-mono">.ms</code>.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyText(generateMaxScriptEmitter(input, solution))}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'U kopjua ✓' : 'Kopjo MaxScript'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowMaxScriptModal(false)}
                  className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold"
                >
                  Mbyll
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* C. Modali C# Engine & SolvedLinkageSpec JSON (SSOT) */}
      {showCSharpModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between gap-2 flex-wrap p-4 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <FileCode className="w-5 h-5 text-blue-400" />
                <div>
                  <h2 className="text-sm font-bold text-white">
                    C# (.NET Consumer) &amp; SolvedLinkageSpec JSON
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    C# konsumon direkt JSON-in e zgjidhur nga TypeScript SSOT — pa dubluar formulat matematikore
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center bg-zinc-950 p-0.5 rounded-lg border border-zinc-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setCsharpModalTab('csharp')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                      csharpModalTab === 'csharp' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    C# Consumer
                  </button>
                  <button
                    type="button"
                    onClick={() => setCsharpModalTab('json')}
                    className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                      csharpModalTab === 'json' ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    JSON (SolvedLinkageSpec)
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCSharpModal(false)}
                  aria-label="Mbyll C# Engine"
                  className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 bg-zinc-950 font-mono text-xs">
              <pre className="text-blue-300 whitespace-pre-wrap select-all">
                {csharpModalTab === 'csharp'
                  ? generateCSharpModelCode(input, solution, bomItems, linkageViewportState)
                  : exportSolvedLinkageSpecJson(input, solution, bomItems, undefined, linkageViewportState)}
              </pre>
            </div>

            <div className="p-4 border-t border-zinc-800 flex justify-between items-center gap-2 flex-wrap">
              <span className="text-[11px] text-zinc-400">
                Kontrata <code className="text-blue-400 font-mono">3dpanel.linkage.spec.v1</code> për Core Services ose plugin 3ds Max.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const json = exportSolvedLinkageSpecJson(
                      input,
                      solution,
                      bomItems,
                      undefined,
                      linkageViewportState
                    );
                    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `3DPanel_LinkageDoor_Spec_${new Date().toISOString().slice(0, 10)}.json`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    setTimeout(() => URL.revokeObjectURL(url), 1500);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold border border-zinc-700"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Shkarko JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      csharpModalTab === 'csharp'
                        ? generateCSharpModelCode(input, solution, bomItems, linkageViewportState)
                        : exportSolvedLinkageSpecJson(input, solution, bomItems, undefined, linkageViewportState)
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedCode
                      ? 'U kopjua ✓'
                      : csharpModalTab === 'csharp'
                        ? 'Kopjo C# Kodin'
                        : 'Kopjo JSON'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCSharpModal(false)}
                  className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold"
                >
                  Mbyll
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <StudioAndFactorySettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <UserGuideModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        onStartTour={() => setIsTourOpen(true)}
      />

      <OnboardingTour isOpen={isTourOpen} onClose={() => setIsTourOpen(false)} />
    </div>
  );
};

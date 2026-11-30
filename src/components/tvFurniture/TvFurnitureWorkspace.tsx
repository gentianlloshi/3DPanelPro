/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UnifiedFooterBar } from '../shared/UnifiedFooterBar';
import { RoomPlacementBar } from '../lrgx/RoomPlacementBar';
import { UserGuideModal } from '../modals/UserGuideModal';
import { OnboardingTour } from '../../features/onboarding/OnboardingTour';
import { useUserGuideShortcut } from '../../hooks/useUserGuideShortcut';
import {
  TvBayItem,
  TvFurnitureConfig,
  TvLowboardBayKind,
  TvUpperBayItem,
  TvUpperBayKind,
  createTvLowboardBay,
  createTvUpperBay,
  distributeWidthsEvenly,
} from '../../types/tvFurniture';
import {
  INITIAL_TV_FURNITURE_CONFIG,
  TV_FURNITURE_PRESETS,
  type TvFurniturePresetMeta,
} from '../../config/tvFurniturePresets';
import {
  validateTvFurniture,
  type TvFurnitureFixableIssue,
} from '../../services/tvFurnitureValidation';
import { generateTvFurnitureBom } from '../../services/tvFurnitureBom';
import {
  autosaveTvFurnitureProject,
  deleteCustomTvFurniturePreset,
  loadCustomTvFurniturePresets,
  parseTvFurnitureProject,
  readSavedTvFurnitureProject,
  saveCustomTvFurniturePreset,
  serializeTvFurnitureProject,
  type CustomTvFurniturePreset,
} from '../../services/tvFurnitureStorage';
import { buildTvFurniturePayload } from '../../services/tvFurniturePayload';
import { BridgeError, sendTo3dsMax } from '../../services/maxBridge';
import { TvFurnitureHeader } from './TvFurnitureHeader';
import { TvFurnitureSchematicView } from './TvFurnitureSchematicView';
import { TvFurnitureTimeline } from './TvFurnitureTimeline';
import { TvFurnitureInspector } from './TvFurnitureInspector';
import { TvFurnitureBomModal } from './TvFurnitureBomModal';
import { StudioAndFactorySettingsModal } from '../settings/StudioAndFactorySettingsModal';
import { BridgeConsoleModal } from '../BridgeConsoleModal';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CornerDownLeft,
  FileDown,
  FileSpreadsheet,
  Hammer,
  Info,
  Loader2,
  Wrench,
  X,
} from 'lucide-react';

interface TvFurnitureWorkspaceProps {
  onBackToHome: () => void;
  initialConfigOverride?: TvFurnitureConfig;
  onConfigChange?: (config: TvFurnitureConfig) => void;
}

export const TvFurnitureWorkspace: React.FC<TvFurnitureWorkspaceProps> = ({
  onBackToHome,
  initialConfigOverride,
  onConfigChange,
}) => {
  const [initialConfig] = useState<TvFurnitureConfig>(
    () => initialConfigOverride ?? readSavedTvFurnitureProject() ?? INITIAL_TV_FURNITURE_CONFIG
  );
  const [config, setConfig] = useState<TvFurnitureConfig>(initialConfig);

  useEffect(() => {
    onConfigChange?.(config);
  }, [config, onConfigChange]);
  const [selectedBayId, setSelectedBayId] = useState<string | null>(
    () => initialConfig.lowboardBays[0]?.id ?? null
  );
  const [doorsHidden, setDoorsHidden] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [isBomOpen, setIsBomOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isBridgeOpen, setIsBridgeOpen] = useState(false);
  const [isBuilding, setIsBuilding] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  useUserGuideShortcut(useCallback(() => setIsHelpOpen((v) => !v), []));
  const tvPdfExportRef = useRef<(() => Promise<void>) | null>(null);
  const [isExporting2dPdf, setIsExporting2dPdf] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(() =>
    readSavedTvFurnitureProject() ? null : TV_FURNITURE_PRESETS[0].id
  );
  const [customPresets, setCustomPresets] = useState<CustomTvFurniturePreset[]>(() =>
    loadCustomTvFurniturePresets()
  );
  const [showAllIssues, setShowAllIssues] = useState(false);
  const skipPresetResetRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  type ToastAction = { label: string; onClick: () => void };
  const [toast, setToast] = useState<{
    text: string;
    type: 'success' | 'info' | 'warn';
    action?: ToastAction;
  } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const revokeTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const showToast = useCallback(
    (text: string, type: 'success' | 'info' | 'warn' = 'success', action?: ToastAction) => {
      if (!isMountedRef.current) return;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ text, type, action });
      toastTimer.current = setTimeout(
        () => {
          toastTimer.current = null;
          if (isMountedRef.current) setToast(null);
        },
        type === 'warn' ? 7000 : action ? 6000 : 3500
      );
    },
    []
  );

  useEffect(() => {
    document.title = '3DPanel — Mobilje TV Murale';
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      revokeTimersRef.current.forEach((t) => clearTimeout(t));
      revokeTimersRef.current.clear();
    };
  }, []);

  const historyRef = useRef<{
    past: TvFurnitureConfig[];
    future: TvFurnitureConfig[];
    currentKey: string;
    skipRecord: boolean;
  }>({
    past: [],
    future: [],
    currentKey: JSON.stringify(config),
    skipRecord: false,
  });

  const applyConfig = useCallback((updater: (prev: TvFurnitureConfig) => TvFurnitureConfig) => {
    if (!skipPresetResetRef.current) {
      setActivePresetId(null);
    }
    setConfig((prev) => {
      const next = updater(prev);
      const nextKey = JSON.stringify(next);
      if (!historyRef.current.skipRecord && nextKey !== historyRef.current.currentKey) {
        historyRef.current.past.push(prev);
        if (historyRef.current.past.length > 50) historyRef.current.past.shift();
        historyRef.current.future = [];
        historyRef.current.currentKey = nextKey;
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    const prev = historyRef.current.past.pop();
    if (!prev) return;
    historyRef.current.skipRecord = true;
    setActivePresetId(null);
    setConfig((curr) => {
      historyRef.current.future.push(curr);
      historyRef.current.currentKey = JSON.stringify(prev);
      return prev;
    });
    historyRef.current.skipRecord = false;
    showToast('Veprimi u anulua.', 'info');
  }, [showToast]);

  const handleRedo = useCallback(() => {
    const next = historyRef.current.future.pop();
    if (!next) return;
    historyRef.current.skipRecord = true;
    setActivePresetId(null);
    setConfig((curr) => {
      historyRef.current.past.push(curr);
      historyRef.current.currentKey = JSON.stringify(next);
      return next;
    });
    historyRef.current.skipRecord = false;
    showToast('Veprimi u rikthye.', 'info');
  }, [showToast]);

  useEffect(() => {
    const t = setTimeout(() => autosaveTvFurnitureProject(config), 300);
    return () => clearTimeout(t);
  }, [config]);

  const validation = useMemo(() => validateTvFurniture(config), [config]);
  const bom = useMemo(() => generateTvFurnitureBom(config), [config]);
  const isWebView2Available =
    typeof window !== 'undefined' && !!window.chrome?.webview?.postMessage;

  const selectedLowboardBay = useMemo(
    () => config.lowboardBays.find((b) => b.id === selectedBayId) ?? null,
    [config.lowboardBays, selectedBayId]
  );
  const selectedUpperBay = useMemo(
    () => (config.hasUpperCabinets ? config.upperBays.find((b) => b.id === selectedBayId) ?? null : null),
    [config.hasUpperCabinets, config.upperBays, selectedBayId]
  );

  const handleUpdateWidth = (newWidthCm: number) => {
    applyConfig((prev) => {
      const lowWidths = distributeWidthsEvenly(newWidthCm, prev.lowboardBays.length);
      const upWidths = distributeWidthsEvenly(newWidthCm, prev.upperBays.length);
      return {
        ...prev,
        widthCm: newWidthCm,
        acousticZoneWidthCm: prev.acousticZoneWidthCm === prev.widthCm ? newWidthCm : Math.min(prev.acousticZoneWidthCm, newWidthCm),
        lowboardBays: prev.lowboardBays.map((b, i) => ({ ...b, widthCm: lowWidths[i] ?? b.widthCm })),
        upperBays: prev.upperBays.map((u, i) => ({ ...u, widthCm: upWidths[i] ?? u.widthCm })),
      };
    });
  };

  const handleInsertLowboardBay = (kind: TvLowboardBayKind) => {
    const newBay = createTvLowboardBay(kind, 80);
    applyConfig((prev) => {
      const nextBays = [...prev.lowboardBays, newBay];
      const widths = distributeWidthsEvenly(prev.widthCm, nextBays.length);
      return {
        ...prev,
        lowboardBays: nextBays.map((b, i) => ({ ...b, widthCm: widths[i] })),
      };
    });
    setSelectedBayId(newBay.id);
  };

  const handleDuplicateLowboardBay = (id: string) => {
    const idx = config.lowboardBays.findIndex((b) => b.id === id);
    if (idx === -1) return;
    const copy: TvBayItem = {
      ...structuredClone(config.lowboardBays[idx]),
      id: `tv_bay_${crypto.randomUUID().slice(0, 8)}`,
    };
    applyConfig((prev) => {
      const nextBays = [...prev.lowboardBays];
      nextBays.splice(idx + 1, 0, copy);
      const widths = distributeWidthsEvenly(prev.widthCm, nextBays.length);
      return {
        ...prev,
        lowboardBays: nextBays.map((b, i) => ({ ...b, widthCm: widths[i] })),
      };
    });
    setSelectedBayId(copy.id);
  };

  const handleDeleteLowboardBay = (id: string) => {
    if (config.lowboardBays.length <= 1) {
      showToast('Lowboard-i duhet të ketë të paktën një ndarje.', 'warn');
      return;
    }
    applyConfig((prev) => {
      const nextBays = prev.lowboardBays.filter((b) => b.id !== id);
      const widths = distributeWidthsEvenly(prev.widthCm, nextBays.length);
      return {
        ...prev,
        lowboardBays: nextBays.map((b, i) => ({ ...b, widthCm: widths[i] })),
      };
    });
    if (selectedBayId === id) {
      setSelectedBayId(config.lowboardBays.find((b) => b.id !== id)?.id ?? null);
    }
    showToast('Ndarja u fshi.', 'info', { label: 'Anulo', onClick: handleUndo });
  };

  const handleMoveLowboardBay = (id: string, dir: 'left' | 'right') => {
    const idx = config.lowboardBays.findIndex((b) => b.id === id);
    const target = dir === 'left' ? idx - 1 : idx + 1;
    if (idx === -1 || target < 0 || target >= config.lowboardBays.length) return;
    applyConfig((prev) => {
      const next = [...prev.lowboardBays];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, lowboardBays: next };
    });
  };

  const handleInsertUpperBay = (kind: TvUpperBayKind) => {
    const newUp = createTvUpperBay(kind, 80, config.upperCabinetHeightCm);
    applyConfig((prev) => {
      const nextUps = [...prev.upperBays, newUp];
      const widths = distributeWidthsEvenly(prev.widthCm, nextUps.length);
      return {
        ...prev,
        upperBays: nextUps.map((u, i) => ({ ...u, widthCm: widths[i] })),
      };
    });
    setSelectedBayId(newUp.id);
  };

  const handleDeleteUpperBay = (id: string) => {
    if (config.upperBays.length <= 1) return;
    applyConfig((prev) => {
      const nextUps = prev.upperBays.filter((u) => u.id !== id);
      const widths = distributeWidthsEvenly(prev.widthCm, nextUps.length);
      return {
        ...prev,
        upperBays: nextUps.map((u, i) => ({ ...u, widthCm: widths[i] })),
      };
    });
    if (selectedBayId === id) setSelectedBayId(null);
  };

  const handleLoadPreset = (preset: TvFurniturePresetMeta) => {
    const cloned = structuredClone(preset.config);
    skipPresetResetRef.current = true;
    applyConfig(() => cloned);
    skipPresetResetRef.current = false;
    setActivePresetId(preset.id);
    setSelectedBayId(cloned.lowboardBays[0]?.id ?? null);
    showToast(`U ngarkua preseti: ${preset.label}`, 'success');
  };

  const handleLoadCustomPreset = (preset: CustomTvFurniturePreset) => {
    const cloned = structuredClone(preset.config);
    skipPresetResetRef.current = true;
    applyConfig(() => cloned);
    skipPresetResetRef.current = false;
    setActivePresetId(preset.id);
    setSelectedBayId(cloned.lowboardBays[0]?.id ?? null);
    showToast(`U ngarkua preseti custom: ${preset.label}`, 'success');
  };

  const handleSaveCustomPreset = (name: string) => {
    const saved = saveCustomTvFurniturePreset(name, config);
    setCustomPresets(loadCustomTvFurniturePresets());
    setActivePresetId(saved.id);
    showToast(`Preset-i custom "${saved.label}" u ruajt.`, 'success');
  };

  const handleDeleteCustomPreset = (id: string) => {
    const next = deleteCustomTvFurniturePreset(id);
    setCustomPresets(next);
    if (activePresetId === id) setActivePresetId(null);
    showToast('Preset-i custom u fshi.', 'info');
  };

  const handleApplyIssueFix = (issue: TvFurnitureFixableIssue) => {
    if (!issue.applyFix) return;
    applyConfig((prev) => issue.applyFix!(prev));
    showToast(`U rregullua: ${issue.fixLabel ?? 'konfigurimi'}.`, 'success', {
      label: 'Anulo',
      onClick: handleUndo,
    });
  };

  const handleExport2dSchematicPdf = async () => {
    if (!tvPdfExportRef.current || isExporting2dPdf) return;
    setIsExporting2dPdf(true);
    try {
      await tvPdfExportRef.current();
      if (!isMountedRef.current) return;
      showToast('PDF skematike 2D (White Mode, Vektor SVG) u eksportua me sukses.', 'success');
    } catch {
      if (isMountedRef.current) showToast('Eksporti i pamjes 2D në PDF dështoi.', 'warn');
    } finally {
      if (isMountedRef.current) setIsExporting2dPdf(false);
    }
  };

  const handleSaveProject = () => {
    const blob = new Blob([serializeTvFurnitureProject(config)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3DPanel_MobiljeTV_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    const timer = setTimeout(() => {
      revokeTimersRef.current.delete(timer);
      URL.revokeObjectURL(url);
    }, 1500);
    revokeTimersRef.current.add(timer);
    showToast('Projekti i Mobiljes TV u ruajt si JSON.', 'success');
  };

  const handleImportProject = async (file: File) => {
    if (file.size > 1024 * 1024) {
      showToast('Skedari është tepër i madh.', 'warn');
      return;
    }
    const parsed = parseTvFurnitureProject(await file.text());
    if (!isMountedRef.current) return;
    if (!parsed) {
      showToast('Skedari JSON nuk është një projekt i vlefshëm Mobilje TV (3dpanel.tvFurniture.v1).', 'warn');
      return;
    }
    applyConfig(() => parsed);
    setSelectedBayId(parsed.lowboardBays[0]?.id ?? null);
    showToast(`Projekti "${file.name}" u hap.`, 'success');
  };

  const handleBuildIn3dsMax = useCallback(async () => {
    if (!validation.valid) {
      showToast(validation.errors[0], 'warn');
      return;
    }
    setIsBuilding(true);
    try {
      const payload = buildTvFurniturePayload(config, true, { doorsOpen, doorsHidden });
      showToast('Kërkesa BUILD_TV_FURNITURE po dërgohet në 3ds Max…', 'info');
      await sendTo3dsMax('BUILD_TV_FURNITURE', payload);
      if (!isMountedRef.current) return;
      showToast('Mobilja TV u ndërtua me sukses në 3ds Max!', 'success');
    } catch (err) {
      if (err instanceof BridgeError && err.code === 'HOST_UNAVAILABLE') {
        showToast(
          '3ds Max nuk është i lidhur (Gjendje DEMO). Kontrolloni Bridge Console për payload-in BUILD_TV_FURNITURE.',
          'warn'
        );
      } else {
        showToast(err instanceof Error ? err.message : 'Ndërtimi dështoi.', 'warn');
      }
    } finally {
      if (isMountedRef.current) setIsBuilding(false);
    }
  }, [config, validation, showToast, doorsOpen, doorsHidden]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isBomOpen || isBridgeOpen) return;
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleBuildIn3dsMax();
      } else if (!inInput && selectedBayId && e.key === 'Escape') {
        e.preventDefault();
        setSelectedBayId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBomOpen, isBridgeOpen, selectedBayId, handleUndo, handleRedo, handleBuildIn3dsMax]);

  return (
    <div className="flex flex-col h-[100dvh] w-screen bg-zinc-950 text-zinc-100 overflow-y-auto lg:overflow-hidden font-sans antialiased">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportProject(f);
          e.target.value = '';
        }}
      />

      <TvFurnitureHeader
        onBackToHome={onBackToHome}
        onOpenUserGuide={() => setIsHelpOpen(true)}
        config={config}
        onUpdateConfig={(updates) => applyConfig((prev) => ({ ...prev, ...updates }))}
        onUpdateWidth={handleUpdateWidth}
        activePresetId={activePresetId}
        customPresets={customPresets}
        onLoadPreset={handleLoadPreset}
        onLoadCustomPreset={handleLoadCustomPreset}
        onSaveCustomPreset={handleSaveCustomPreset}
        onDeleteCustomPreset={handleDeleteCustomPreset}
        onSaveProject={handleSaveProject}
        onOpenProject={() => fileInputRef.current?.click()}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyRef.current.past.length > 0}
        canRedo={historyRef.current.future.length > 0}
        isWebView2Available={isWebView2Available}
        onOpenBridgeConsole={() => setIsBridgeOpen(true)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg shadow-2xl border flex items-center gap-2 text-xs font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-200'
              : toast.type === 'warn'
                ? 'bg-red-950/95 border-red-500/50 text-red-200'
                : 'bg-zinc-900/95 border-blue-500/50 text-blue-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : toast.type === 'warn' ? (
            <AlertCircle className="w-4 h-4 text-red-400" />
          ) : (
            <Info className="w-4 h-4 text-blue-400" />
          )}
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                setToast(null);
              }}
              className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-600 font-semibold"
            >
              {toast.action.label}
            </button>
          )}
          <button type="button" onClick={() => setToast(null)} className="text-zinc-400 hover:text-zinc-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Workspace */}
      <RoomPlacementBar moduleType="tvFurniture" />
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2 sm:gap-2.5 lg:gap-3 p-2 sm:p-2.5 lg:p-3 overflow-visible lg:overflow-hidden">
        <div className="flex-1 flex flex-col gap-2 sm:gap-2.5 lg:gap-3 min-w-0 min-h-0">
          <div className="flex-1 min-h-[300px] sm:min-h-[380px] lg:min-h-0 relative">
            <TvFurnitureSchematicView
              config={config}
              selectedBayId={selectedBayId}
              onSelectBay={setSelectedBayId}
              doorsHidden={doorsHidden}
              doorsOpen={doorsOpen}
              onToggleDoorsHidden={setDoorsHidden}
              onToggleDoorsOpen={setDoorsOpen}
              isInspectorOpen={isInspectorOpen}
              onToggleInspector={() => setIsInspectorOpen((v) => !v)}
              export2dPdfRef={tvPdfExportRef}
            />
          </div>
          <div className="shrink-0">
            <TvFurnitureTimeline
              lowboardBays={config.lowboardBays}
              upperBays={config.upperBays}
              hasUpperCabinets={config.hasUpperCabinets}
              selectedBayId={selectedBayId}
              onSelectBay={setSelectedBayId}
              onInsertLowboardBay={handleInsertLowboardBay}
              onDuplicateLowboardBay={handleDuplicateLowboardBay}
              onDeleteLowboardBay={handleDeleteLowboardBay}
              onMoveLowboardBay={handleMoveLowboardBay}
              onInsertUpperBay={handleInsertUpperBay}
              onDeleteUpperBay={handleDeleteUpperBay}
            />
          </div>
        </div>

        {isInspectorOpen && (
          <div className="w-full lg:w-[330px] xl:w-[375px] 2xl:w-[415px] shrink-0 h-auto lg:h-full max-h-[540px] lg:max-h-none">
            <TvFurnitureInspector
              config={config}
              selectedLowboardBay={selectedLowboardBay}
              selectedUpperBay={selectedUpperBay}
              onUpdateConfig={(updates) => applyConfig((prev) => ({ ...prev, ...updates }))}
              onUpdateLowboardBay={(id, updates) =>
                applyConfig((prev) => ({
                  ...prev,
                  lowboardBays: prev.lowboardBays.map((b) => (b.id === id ? { ...b, ...updates } : b)),
                }))
              }
              onUpdateUpperBay={(id, updates) =>
                applyConfig((prev) => ({
                  ...prev,
                  upperBays: prev.upperBays.map((u) => (u.id === id ? { ...u, ...updates } : u)),
                }))
              }
              onDeselect={() => setSelectedBayId(null)}
            />
          </div>
        )}
      </div>

      {/* Validation & Ergonomics Status Bar */}
      {validation.issues.length > 0 && (() => {
        const hasErrors = validation.errors.length > 0;
        const primaryList = hasErrors
          ? validation.issues.filter((i) => i.severity === 'error')
          : validation.issues.filter((i) => i.severity === 'warning');
        const primaryIssue = primaryList[0] ?? validation.issues[0];
        const remainingCount = validation.issues.length - 1;

        return (
          <div
            role={hasErrors ? 'alert' : 'status'}
            className={`mx-3 mb-2 rounded-lg border px-3 py-1.5 text-xs select-text ${
              hasErrors
                ? 'border-red-500/40 bg-red-500/10 text-red-200'
                : 'border-amber-500/30 bg-amber-500/5 text-amber-200/90 text-[11px]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                {hasErrors ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
                )}
                <span>
                  <strong>
                    {hasErrors
                      ? `Konfigurimi ka ${validation.errors.length} gabime:`
                      : `Kujdes (${validation.warnings.length}):`}
                  </strong>{' '}
                  {primaryIssue.message}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {primaryIssue.applyFix && (
                  <button
                    type="button"
                    onClick={() => handleApplyIssueFix(primaryIssue)}
                    aria-label={`Fix: ${primaryIssue.message}`}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold text-[11px] border transition-colors cursor-pointer ${
                      hasErrors
                        ? 'bg-red-500/20 hover:bg-red-500/35 text-red-100 border-red-400/50'
                        : 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-100 border-amber-400/50'
                    }`}
                  >
                    <Wrench className="w-3 h-3" aria-hidden="true" />
                    <span>Fix: {primaryIssue.fixLabel ?? 'Rregullo'}</span>
                  </button>
                )}
                {remainingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllIssues((v) => !v)}
                    className="px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-900/70 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 cursor-pointer"
                  >
                    {showAllIssues ? 'Mbyll listën' : `+${remainingCount} të tjera`}
                  </button>
                )}
              </div>
            </div>

            {showAllIssues && remainingCount > 0 && (
              <div className="mt-2 pt-2 border-t border-zinc-800/70 space-y-1.5">
                {validation.issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="flex items-center justify-between gap-2 text-[11px] bg-zinc-950/50 rounded px-2 py-1"
                  >
                    <div className="flex items-start gap-1.5">
                      {issue.severity === 'error' ? (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                      )}
                      <span>{issue.message}</span>
                    </div>
                    {issue.applyFix && (
                      <button
                        type="button"
                        onClick={() => handleApplyIssueFix(issue)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold bg-blue-600/25 hover:bg-blue-600/40 text-blue-100 border border-blue-400/40 shrink-0 cursor-pointer"
                      >
                        <Wrench className="w-3 h-3" />
                        <span>Fix: {issue.fixLabel ?? 'Rregullo'}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Bottom Action Bar */}
      <UnifiedFooterBar
        stats={[
          { label: 'Gjerësia Totale', value: `${bom.totalWidthCm} cm`, colorClass: 'text-blue-400 font-bold' },
          { label: 'Modulet', value: `${config.lowboardBays.length + (config.hasUpperCabinets ? config.upperBays.length : 0)}`, colorClass: 'text-zinc-100', hideOnClass: 'hidden sm:inline' },
          { label: 'Melaminë', value: `${bom.totalBoardAreaM2} m²`, colorClass: 'text-zinc-100', hideOnClass: 'hidden md:inline' },
          { label: 'Kantim', value: `${bom.totalEdgeBanding2mmM} m`, colorClass: 'text-emerald-400', hideOnClass: 'hidden lg:inline' },
        ]}
        onExport2dPdf={handleExport2dSchematicPdf}
        isExporting2dPdf={isExporting2dPdf}
        onOpenBom={() => setIsBomOpen(true)}
        onBuildIn3dsMax={handleBuildIn3dsMax}
        isBuilding={isBuilding}
        disableBuild={!validation.valid}
      />

      <TvFurnitureBomModal
        isOpen={isBomOpen}
        onClose={() => setIsBomOpen(false)}
        bom={bom}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <StudioAndFactorySettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <BridgeConsoleModal
        isOpen={isBridgeOpen}
        onClose={() => setIsBridgeOpen(false)}
        isWebView2Available={isWebView2Available}
        projectId={config.projectId ?? 'tv-furniture-01'}
        v2Payload={
          validation.valid
            ? buildTvFurniturePayload(config, true, { doorsOpen, doorsHidden })
            : { error: validation.errors }
        }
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

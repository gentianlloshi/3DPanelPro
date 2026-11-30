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
import { CabinetMaterial, HandleType } from '../../types/kitchen';
import {
  HALLWAY_PRODUCTION_STANDARDS,
  HallwayConfig,
  HallwayDoorStyle,
  HallwayLayoutShape,
  HallwayModule,
  HallwayModulePresetKind,
  createHallwayModule,
} from '../../types/hallway';
import {
  HALLWAY_PRESETS,
  INITIAL_HALLWAY_CONFIG,
  type HallwayPresetMeta,
} from '../../config/hallwayPresets';
import { validateHallway, type HallwayFixableIssue } from '../../services/hallwayValidation';
import { generateHallwayBom } from '../../services/hallwayBom';
import {
  autosaveHallwayProject,
  deleteCustomHallwayPreset,
  loadCustomHallwayPresets,
  parseHallwayProject,
  readSavedHallwayProject,
  saveCustomHallwayPreset,
  serializeHallwayProject,
  type CustomHallwayPreset,
} from '../../services/hallwayStorage';
import { buildHallwayPayload } from '../../services/hallwayPayload';
import { BridgeError, sendTo3dsMax } from '../../services/maxBridge';
import { HallwayHeader } from './HallwayHeader';
import { HallwaySchematicView } from './HallwaySchematicView';
import { HallwayTimeline } from './HallwayTimeline';
import { HallwayInspector } from './HallwayInspector';
import { HallwayBomModal } from './HallwayBomModal';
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

interface HallwayWorkspaceProps {
  onBackToHome: () => void;
  initialConfigOverride?: HallwayConfig;
  onConfigChange?: (config: HallwayConfig) => void;
}

export const HallwayWorkspace: React.FC<HallwayWorkspaceProps> = ({
  onBackToHome,
  initialConfigOverride,
  onConfigChange,
}) => {
  const [initialConfig] = useState<HallwayConfig>(
    () => initialConfigOverride ?? readSavedHallwayProject() ?? INITIAL_HALLWAY_CONFIG
  );
  const [config, setConfig] = useState<HallwayConfig>(initialConfig);

  useEffect(() => {
    onConfigChange?.(config);
  }, [config, onConfigChange]);
  const [activeRun, setActiveRun] = useState<'A' | 'B'>('A');
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialConfig.modulesA[0]?.id ?? null
  );
  const [fitPreviewActive, setFitPreviewActive] = useState(false);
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
  const hallwayPdfExportRef = useRef<(() => Promise<void>) | null>(null);
  const [isExporting2dPdf, setIsExporting2dPdf] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(() =>
    readSavedHallwayProject() ? null : HALLWAY_PRESETS[0].id
  );
  const [customPresets, setCustomPresets] = useState<CustomHallwayPreset[]>(() =>
    loadCustomHallwayPresets()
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

  const handleExport2dSchematicPdf = async () => {
    if (!hallwayPdfExportRef.current || isExporting2dPdf) return;
    setIsExporting2dPdf(true);
    try {
      await hallwayPdfExportRef.current();
      if (!isMountedRef.current) return;
      showToast('PDF skematike 2D (White Mode, Vektor SVG) u eksportua me sukses.', 'success');
    } catch {
      if (isMountedRef.current) showToast('Eksporti i pamjes 2D në PDF dështoi.', 'warn');
    } finally {
      if (isMountedRef.current) setIsExporting2dPdf(false);
    }
  };

  useEffect(() => {
    document.title = '3DPanel — Garderobë Korridori';
  }, []);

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
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
      revokeTimersRef.current.forEach((t) => clearTimeout(t));
      revokeTimersRef.current.clear();
    };
  }, []);

  const historyRef = useRef<{
    past: HallwayConfig[];
    future: HallwayConfig[];
    currentKey: string;
    skipRecord: boolean;
  }>({
    past: [],
    future: [],
    currentKey: JSON.stringify(config),
    skipRecord: false,
  });

  const applyConfig = useCallback((updater: (prev: HallwayConfig) => HallwayConfig) => {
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
    const t = setTimeout(() => autosaveHallwayProject(config), 300);
    return () => clearTimeout(t);
  }, [config]);

  const currentRunModules = activeRun === 'B' ? config.modulesB : config.modulesA;
  const setRunModules = useCallback(
    (updater: (mods: HallwayModule[]) => HallwayModule[]) => {
      applyConfig((prev) => {
        if (activeRun === 'B') return { ...prev, modulesB: updater(prev.modulesB) };
        return { ...prev, modulesA: updater(prev.modulesA) };
      });
    },
    [activeRun, applyConfig]
  );

  const selectedModule = useMemo(
    () => currentRunModules.find((m) => m.id === selectedId) ?? null,
    [currentRunModules, selectedId]
  );
  const selectedIndex = useMemo(
    () => currentRunModules.findIndex((m) => m.id === selectedId),
    [currentRunModules, selectedId]
  );

  const validation = useMemo(() => validateHallway(config), [config]);
  const bom = useMemo(() => generateHallwayBom(config), [config]);
  const totalRunLengthCm = currentRunModules.reduce((s, m) => s + m.widthCm, 0);
  const isWebView2Available =
    typeof window !== 'undefined' && !!window.chrome?.webview?.postMessage;

  const handleUpdateLayoutShape = (shape: HallwayLayoutShape) => {
    applyConfig((prev) => {
      let modulesB = prev.modulesB;
      if (shape === 'LShape' && modulesB.length === 0) {
        modulesB = [
          createHallwayModule('ShoeCabinet', {
            material: prev.globalMaterial,
            doorStyle: prev.globalDoorStyle,
            handle: prev.globalHandle,
          }),
        ];
      }
      return { ...prev, layoutShape: shape, modulesB };
    });
    if (shape === 'Straight') setActiveRun('A');
  };

  const handleUpdateGlobalDoorStyle = (style: HallwayDoorStyle) => {
    applyConfig((prev) => ({
      ...prev,
      globalDoorStyle: style,
      modulesA: prev.modulesA.map((m) => ({ ...m, doorStyle: style })),
      modulesB: prev.modulesB.map((m) => ({ ...m, doorStyle: style })),
    }));
  };

  const handleUpdateGlobalHandle = (handle: HandleType) => {
    applyConfig((prev) => ({
      ...prev,
      globalHandle: handle,
      modulesA: prev.modulesA.map((m) => ({ ...m, handle })),
      modulesB: prev.modulesB.map((m) => ({ ...m, handle })),
    }));
  };

  const handleUpdateGlobalMaterial = (mat: CabinetMaterial) => {
    applyConfig((prev) => ({
      ...prev,
      globalMaterial: mat,
      modulesA: prev.modulesA.map((m) => ({ ...m, material: mat })),
      modulesB: prev.modulesB.map((m) => ({ ...m, material: mat })),
    }));
  };

  const handleFitWall = () => {
    const gap = config.wallLengthCm - totalRunLengthCm;
    if (gap === 0) {
      showToast('Garderoba është tashmë e puthitur me murin (0 cm diferencë).', 'info');
      return;
    }
    const perModDelta = Math.floor(gap / currentRunModules.length);
    const remainder = gap - perModDelta * currentRunModules.length;
    setRunModules((mods) =>
      mods.map((m, idx) => {
        const nextW = Math.max(
          HALLWAY_PRODUCTION_STANDARDS.minWidthCm,
          Math.min(
            HALLWAY_PRODUCTION_STANDARDS.maxWidthCm,
            m.widthCm + perModDelta + (idx === mods.length - 1 ? remainder : 0)
          )
        );
        return {
          ...m,
          widthCm: nextW,
          verticalDividers: nextW > 80 && m.verticalDividers === 0 ? 1 : m.verticalDividers,
        };
      })
    );
    showToast('Gjerësitë e garderobës u përshtatën me murin.', 'success', {
      label: 'Anulo',
      onClick: handleUndo,
    });
  };

  const handleInsertModule = (preset: HallwayModulePresetKind) => {
    const newMod = createHallwayModule(preset, {
      material: config.globalMaterial,
      doorStyle: config.globalDoorStyle,
      handle: config.globalHandle,
    });
    setRunModules((mods) => [...mods, newMod]);
    setSelectedId(newMod.id);
    showToast(`U shtua moduli në Krahun ${activeRun}.`, 'info');
  };

  const handleDuplicateModule = (id: string) => {
    const idx = currentRunModules.findIndex((m) => m.id === id);
    if (idx === -1) return;
    const copy: HallwayModule = {
      ...structuredClone(currentRunModules[idx]),
      id: `hrw_${crypto.randomUUID().slice(0, 8)}`,
    };
    setRunModules((mods) => {
      const next = [...mods];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setSelectedId(copy.id);
  };

  const handleDeleteModule = useCallback(
    (id: string) => {
      if (currentRunModules.length <= 1) {
        showToast('Krahu duhet të ketë të paktën një modul.', 'warn');
        return;
      }
      const idx = currentRunModules.findIndex((m) => m.id === id);
      const nextSel = currentRunModules[idx + 1]?.id ?? currentRunModules[idx - 1]?.id ?? null;
      setRunModules((mods) => mods.filter((m) => m.id !== id));
      if (selectedId === id) setSelectedId(nextSel);
      showToast('Moduli u fshi.', 'info', { label: 'Anulo', onClick: handleUndo });
    },
    [currentRunModules, selectedId, setRunModules, showToast, handleUndo]
  );

  const handleMoveModule = useCallback(
    (id: string, dir: 'left' | 'right') => {
      const idx = currentRunModules.findIndex((m) => m.id === id);
      const target = dir === 'left' ? idx - 1 : idx + 1;
      if (idx === -1 || target < 0 || target >= currentRunModules.length) return;
      setRunModules((mods) => {
        const next = [...mods];
        [next[idx], next[target]] = [next[target], next[idx]];
        return next;
      });
    },
    [currentRunModules, setRunModules]
  );

  const handleLoadPreset = (preset: HallwayPresetMeta) => {
    const cloned = structuredClone(preset.config);
    skipPresetResetRef.current = true;
    applyConfig(() => cloned);
    skipPresetResetRef.current = false;
    setActivePresetId(preset.id);
    setActiveRun('A');
    setSelectedId(cloned.modulesA[0]?.id ?? null);
    showToast(`U ngarkua preseti: ${preset.label}`, 'success');
  };

  const handleLoadCustomPreset = (preset: CustomHallwayPreset) => {
    const cloned = structuredClone(preset.config);
    skipPresetResetRef.current = true;
    applyConfig(() => cloned);
    skipPresetResetRef.current = false;
    setActivePresetId(preset.id);
    setActiveRun('A');
    setSelectedId(cloned.modulesA[0]?.id ?? null);
    showToast(`U ngarkua preseti custom: ${preset.label}`, 'success');
  };

  const handleSaveCustomPreset = (name: string) => {
    const saved = saveCustomHallwayPreset(name, config);
    setCustomPresets(loadCustomHallwayPresets());
    setActivePresetId(saved.id);
    showToast(`Preset-i custom "${saved.label}" u ruajt.`, 'success');
  };

  const handleDeleteCustomPreset = (id: string) => {
    const next = deleteCustomHallwayPreset(id);
    setCustomPresets(next);
    if (activePresetId === id) setActivePresetId(null);
    showToast('Preset-i custom u fshi.', 'info');
  };

  const handleApplyIssueFix = (issue: HallwayFixableIssue) => {
    if (!issue.applyFix) return;
    applyConfig((prev) => issue.applyFix!(prev));
    showToast(`U rregullua: ${issue.fixLabel ?? 'konfigurimi'}.`, 'success', {
      label: 'Anulo',
      onClick: handleUndo,
    });
  };

  const handleSaveProject = () => {
    const blob = new Blob([serializeHallwayProject(config)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3DPanel_Garderobe_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    const timer = setTimeout(() => {
      revokeTimersRef.current.delete(timer);
      URL.revokeObjectURL(url);
    }, 1500);
    revokeTimersRef.current.add(timer);
    showToast('Projekti i garderobës u ruajt si JSON.', 'success');
  };

  const handleImportProject = async (file: File) => {
    if (file.size > 1024 * 1024) {
      showToast('Skedari është tepër i madh.', 'warn');
      return;
    }
    const parsed = parseHallwayProject(await file.text());
    if (!isMountedRef.current) return;
    if (!parsed) {
      showToast('Skedari JSON nuk është një projekt i vlefshëm garderobe (3dpanel.hallway.v1).', 'warn');
      return;
    }
    applyConfig(() => parsed);
    setActiveRun('A');
    setSelectedId(parsed.modulesA[0]?.id ?? null);
    showToast(`Projekti "${file.name}" u hap.`, 'success');
  };

  const handleBuildIn3dsMax = useCallback(async () => {
    if (!validation.valid) {
      showToast(validation.errors[0], 'warn');
      return;
    }
    setIsBuilding(true);
    try {
      const payload = buildHallwayPayload(config, true, { doorsOpen, doorsHidden });
      showToast('Kërkesa BUILD_HALLWAY po dërgohet në 3ds Max…', 'info');
      await sendTo3dsMax('BUILD_HALLWAY', payload);
      if (!isMountedRef.current) return;
      showToast('Garderoba e korridorit u ndërtua me sukses në 3ds Max!', 'success');
    } catch (err) {
      if (err instanceof BridgeError && err.code === 'HOST_UNAVAILABLE') {
        showToast(
          '3ds Max nuk është i lidhur (Gjendje DEMO). Kontrolloni Bridge Console për payload-in BUILD_HALLWAY.',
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
      } else if (!inInput && selectedId) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setSelectedId(null);
        } else if (e.key === 'Delete') {
          e.preventDefault();
          handleDeleteModule(selectedId);
        } else if (e.altKey && e.key === 'ArrowLeft') {
          e.preventDefault();
          handleMoveModule(selectedId, 'left');
        } else if (e.altKey && e.key === 'ArrowRight') {
          e.preventDefault();
          handleMoveModule(selectedId, 'right');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBomOpen, isBridgeOpen, selectedId, handleUndo, handleRedo, handleBuildIn3dsMax, handleDeleteModule, handleMoveModule]);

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

      <HallwayHeader
        onBackToHome={onBackToHome}
        onOpenUserGuide={() => setIsHelpOpen(true)}
        totalRunLengthCm={totalRunLengthCm}
        wallLengthCm={config.wallLengthCm}
        onUpdateWallLength={(val) => applyConfig((p) => ({ ...p, wallLengthCm: val }))}
        roomHeightCm={config.roomHeightCm}
        onUpdateRoomHeight={(val) => applyConfig((p) => ({ ...p, roomHeightCm: val }))}
        layoutShape={config.layoutShape}
        onUpdateLayoutShape={handleUpdateLayoutShape}
        globalDoorStyle={config.globalDoorStyle}
        onUpdateGlobalDoorStyle={handleUpdateGlobalDoorStyle}
        globalHandle={config.globalHandle}
        onUpdateGlobalHandle={handleUpdateGlobalHandle}
        globalMaterial={config.globalMaterial}
        onUpdateGlobalMaterial={handleUpdateGlobalMaterial}
        onFitWall={handleFitWall}
        onFitWallPreviewChange={setFitPreviewActive}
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
      <RoomPlacementBar moduleType="hallway" />
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-2 sm:gap-2.5 lg:gap-3 p-2 sm:p-2.5 lg:p-3 overflow-visible lg:overflow-hidden">
        <div className="flex-1 flex flex-col gap-2 sm:gap-2.5 lg:gap-3 min-w-0 min-h-0">
          <div className="flex-1 min-h-[300px] sm:min-h-[380px] lg:min-h-0 relative">
            <HallwaySchematicView
              config={config}
              selectedId={selectedId}
              onSelectModule={setSelectedId}
              fitPreviewActive={fitPreviewActive}
              doorsHidden={doorsHidden}
              doorsOpen={doorsOpen}
              onToggleDoorsHidden={setDoorsHidden}
              onToggleDoorsOpen={setDoorsOpen}
              isInspectorOpen={isInspectorOpen}
              onToggleInspector={() => setIsInspectorOpen((v) => !v)}
              export2dPdfRef={hallwayPdfExportRef}
            />
          </div>
          <div className="shrink-0">
            <HallwayTimeline
              layoutShape={config.layoutShape}
              activeRun={activeRun}
              onSelectRun={(arm) => {
                setActiveRun(arm);
                const list = arm === 'B' ? config.modulesB : config.modulesA;
                setSelectedId(list[0]?.id ?? null);
              }}
              modules={currentRunModules}
              selectedId={selectedId}
              onSelectModule={setSelectedId}
              onDuplicateModule={handleDuplicateModule}
              onDeleteModule={handleDeleteModule}
              onMoveModule={handleMoveModule}
              onInsertModule={handleInsertModule}
            />
          </div>
        </div>

        {isInspectorOpen && (
          <div className="w-full lg:w-[330px] xl:w-[375px] 2xl:w-[415px] shrink-0 h-auto lg:h-full max-h-[540px] lg:max-h-none">
            <HallwayInspector
              module={selectedModule}
              moduleIndex={selectedIndex}
              totalModules={currentRunModules.length}
              onUpdateModule={(updates) => {
                if (!selectedId) return;
                setRunModules((mods) => mods.map((m) => (m.id === selectedId ? { ...m, ...updates } : m)));
              }}
              onDuplicateModule={handleDuplicateModule}
              onDeleteModule={handleDeleteModule}
              onDeselect={() => setSelectedId(null)}
              onApplyMaterialToAll={handleUpdateGlobalMaterial}
            />
          </div>
        )}
      </div>

      {/* Validation & Ergonomics Status Bar with One-Click Fix */}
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
          { label: 'Gjerësia Totale', value: `${bom.totalRunLengthCm} cm`, colorClass: 'text-blue-400 font-bold' },
          { label: 'Modulet', value: `${bom.modulesCount}`, colorClass: 'text-zinc-100', hideOnClass: 'hidden sm:inline' },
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

      <HallwayBomModal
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
        projectId={config.projectId ?? 'hallway-01'}
        v2Payload={
          validation.valid
            ? buildHallwayPayload(config, true, { doorsOpen, doorsHidden })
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

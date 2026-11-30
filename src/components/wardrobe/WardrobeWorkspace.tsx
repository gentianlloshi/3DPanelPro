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
import { CabinetMaterial } from '../../types/kitchen';
import {
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeConfig,
  WardrobeDoorStyle,
  WardrobeDoorSystem,
  WardrobeHandleType,
  WardrobeLayoutShape,
  WardrobeModule,
  WardrobeModulePresetKind,
  createWardrobeModule,
  fitBayWidthsToModule,
  getDefaultDoorCount,
  getEffectiveModuleBays,
} from '../../types/wardrobe';
import {
  INITIAL_WARDROBE_CONFIG,
  WARDROBE_PRESETS,
  type WardrobePresetMeta,
} from '../../config/wardrobePresets';
import { validateWardrobe, type WardrobeFixableIssue } from '../../services/wardrobeValidation';
import { generateWardrobeBom } from '../../services/wardrobeBom';
import {
  autosaveWardrobeProject,
  deleteCustomWardrobePreset,
  loadCustomWardrobePresets,
  parseWardrobeProject,
  readSavedWardrobeProject,
  saveCustomWardrobePreset,
  serializeWardrobeProject,
  type CustomWardrobePreset,
} from '../../services/wardrobeStorage';
import { buildWardrobePayload } from '../../services/wardrobePayload';
import { BridgeError, sendTo3dsMax } from '../../services/maxBridge';
import { WardrobeHeader } from './WardrobeHeader';
import { WardrobeSchematicView } from './WardrobeSchematicView';
import { WardrobeTimeline } from './WardrobeTimeline';
import { WardrobeInspector } from './WardrobeInspector';
import { WardrobeBomModal } from './WardrobeBomModal';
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

interface WardrobeWorkspaceProps {
  onBackToHome: () => void;
  initialConfigOverride?: WardrobeConfig;
  onConfigChange?: (config: WardrobeConfig) => void;
}

export const WardrobeWorkspace: React.FC<WardrobeWorkspaceProps> = ({
  onBackToHome,
  initialConfigOverride,
  onConfigChange,
}) => {
  const [initialConfig] = useState<WardrobeConfig>(
    () => initialConfigOverride ?? readSavedWardrobeProject() ?? INITIAL_WARDROBE_CONFIG
  );
  const [config, setConfig] = useState<WardrobeConfig>(initialConfig);

  useEffect(() => {
    onConfigChange?.(config);
  }, [config, onConfigChange]);
  const [activeRun, setActiveRun] = useState<'A' | 'B' | 'C'>('A');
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
  const wardrobePdfExportRef = useRef<(() => Promise<void>) | null>(null);
  const [isExporting2dPdf, setIsExporting2dPdf] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(() =>
    readSavedWardrobeProject() ? null : WARDROBE_PRESETS[0].id
  );
  const [customPresets, setCustomPresets] = useState<CustomWardrobePreset[]>(() =>
    loadCustomWardrobePresets()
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
    if (!wardrobePdfExportRef.current || isExporting2dPdf) return;
    setIsExporting2dPdf(true);
    try {
      await wardrobePdfExportRef.current();
      if (!isMountedRef.current) return;
      showToast('PDF skematike 2D (White Mode, Vektor SVG) u eksportua me sukses.', 'success');
    } catch {
      if (isMountedRef.current) showToast('Eksporti i pamjes 2D në PDF dështoi.', 'warn');
    } finally {
      if (isMountedRef.current) setIsExporting2dPdf(false);
    }
  };

  useEffect(() => {
    document.title = '3DPanel — Dollap Modular';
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

  // Undo/Redo history stack
  const historyRef = useRef<{
    past: WardrobeConfig[];
    future: WardrobeConfig[];
    currentKey: string;
    skipRecord: boolean;
  }>({
    past: [],
    future: [],
    currentKey: JSON.stringify(config),
    skipRecord: false,
  });

  const applyConfig = useCallback((updater: (prev: WardrobeConfig) => WardrobeConfig) => {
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
    queueMicrotask(() => {
      historyRef.current.skipRecord = false;
    });
  }, []);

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
    queueMicrotask(() => {
      historyRef.current.skipRecord = false;
    });
  }, []);

  // Autosave to 3dpanel.wardrobe.v1
  useEffect(() => {
    autosaveWardrobeProject(config);
  }, [config]);

  // Validation & BOM
  const validation = useMemo(() => validateWardrobe(config), [config]);
  const bom = useMemo(() => generateWardrobeBom(config), [config]);

  const allActiveModules = useMemo(() => {
    if (config.layoutShape === 'Straight') return config.modulesA;
    if (config.layoutShape === 'LShape') return [...config.modulesA, ...config.modulesB];
    return [...config.modulesA, ...config.modulesB, ...config.modulesC];
  }, [config]);

  const currentRunModules = useMemo(() => {
    if (activeRun === 'B') return config.modulesB;
    if (activeRun === 'C') return config.modulesC;
    return config.modulesA;
  }, [activeRun, config]);

  const selectedModule = useMemo(
    () => allActiveModules.find((m) => m.id === selectedId) ?? null,
    [allActiveModules, selectedId]
  );

  const selectedIndex = useMemo(
    () => currentRunModules.findIndex((m) => m.id === selectedId),
    [currentRunModules, selectedId]
  );

  const handleSelectModule = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (!id) return;
      if (config.modulesA.some((m) => m.id === id)) setActiveRun('A');
      else if (config.modulesB.some((m) => m.id === id)) setActiveRun('B');
      else if (config.modulesC.some((m) => m.id === id)) setActiveRun('C');
    },
    [config]
  );

  const updateRunModules = useCallback(
    (run: 'A' | 'B' | 'C', fn: (list: WardrobeModule[]) => WardrobeModule[]) => {
      applyConfig((prev) => ({
        ...prev,
        modulesA: run === 'A' ? fn(prev.modulesA) : prev.modulesA,
        modulesB: run === 'B' ? fn(prev.modulesB) : prev.modulesB,
        modulesC: run === 'C' ? fn(prev.modulesC) : prev.modulesC,
      }));
    },
    [applyConfig]
  );

  const handleUpdateModule = useCallback(
    (updates: Partial<WardrobeModule>) => {
      if (!selectedId) return;
      const run: 'A' | 'B' | 'C' = config.modulesB.some((m) => m.id === selectedId)
        ? 'B'
        : config.modulesC.some((m) => m.id === selectedId)
          ? 'C'
          : 'A';
      updateRunModules(run, (list) =>
        list.map((m) => (m.id === selectedId ? { ...m, ...updates } : m))
      );
    },
    [selectedId, config, updateRunModules]
  );

  const handleDuplicateModule = useCallback(
    (id: string) => {
      const idx = currentRunModules.findIndex((m) => m.id === id);
      if (idx === -1) return;
      const orig = currentRunModules[idx];
      const nextBays = getEffectiveModuleBays(orig).map((b) => ({
        ...b,
        id: `bay_${crypto.randomUUID().slice(0, 6)}`,
        zones: b.zones.map((z) => ({ ...z, id: `z_${crypto.randomUUID().slice(0, 8)}` })),
      }));
      const clone: WardrobeModule = {
        ...orig,
        id: `wrd_${crypto.randomUUID().slice(0, 8)}`,
        bays: nextBays,
        interior: nextBays[0]?.zones ?? orig.interior.map((z) => ({ ...z, id: `z_${crypto.randomUUID().slice(0, 8)}` })),
        topRows: orig.topRows?.map((tr) => ({ ...tr, id: `tr_${crypto.randomUUID().slice(0, 6)}` })),
        ledZones: orig.ledZones ? [...orig.ledZones] : undefined,
        composite: orig.composite ? { ...orig.composite } : undefined,
      };
      updateRunModules(activeRun, (list) => {
        const next = [...list];
        next.splice(idx + 1, 0, clone);
        return next;
      });
      setSelectedId(clone.id);
      showToast('Moduli i dollapit u duplikua.', 'info');
    },
    [currentRunModules, activeRun, updateRunModules, showToast]
  );

  const handleDeleteModule = useCallback(
    (id: string) => {
      if (currentRunModules.length <= 1) return;
      const idx = currentRunModules.findIndex((m) => m.id === id);
      if (idx === -1) return;
      const deleted = currentRunModules[idx];
      const runSnapshot = activeRun;
      updateRunModules(activeRun, (list) => list.filter((m) => m.id !== id));
      const fallback = currentRunModules[idx === 0 ? 1 : idx - 1];
      if (selectedId === id && fallback) setSelectedId(fallback.id);
      showToast('Moduli u fshi.', 'info', {
        label: 'Anulo',
        onClick: () => {
          updateRunModules(runSnapshot, (list) => {
            const next = [...list];
            next.splice(idx, 0, deleted);
            return next;
          });
          setSelectedId(deleted.id);
        },
      });
    },
    [currentRunModules, activeRun, selectedId, updateRunModules, showToast]
  );

  const handleMoveModule = useCallback(
    (id: string, dir: 'left' | 'right') => {
      const idx = currentRunModules.findIndex((m) => m.id === id);
      if (idx === -1) return;
      const target = dir === 'left' ? idx - 1 : idx + 1;
      if (target < 0 || target >= currentRunModules.length) return;
      updateRunModules(activeRun, (list) => {
        const next = [...list];
        [next[idx], next[target]] = [next[target], next[idx]];
        return next;
      });
    },
    [currentRunModules, activeRun, updateRunModules]
  );

  const handleInsertModule = useCallback(
    (preset: WardrobeModulePresetKind) => {
      const newMod = createWardrobeModule(preset, {
        doorSystem: config.globalDoorSystem,
        doorStyle: config.globalDoorStyle,
        handle: config.globalHandle,
        material: config.globalMaterial,
      });
      updateRunModules(activeRun, (list) => [...list, newMod]);
      setSelectedId(newMod.id);
    },
    [config, activeRun, updateRunModules]
  );

  const handleFitWall = useCallback(() => {
    const runLen = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
    const diff = config.wallLengthCm - runLen;
    if (diff === 0) {
      showToast('Modulet janë tashmë të puthitura me murin.', 'info');
      return;
    }
    if (diff > 0) {
      const addW = Math.min(120, Math.max(45, diff));
      const newMod = createWardrobeModule('Shelves', {
        widthCm: addW,
        doorSystem: config.globalDoorSystem,
        doorStyle: config.globalDoorStyle,
        handle: config.globalHandle,
        material: config.globalMaterial,
      });
      updateRunModules('A', (list) => [...list, newMod]);
      setSelectedId(newMod.id);
      showToast(`U shtua modul ${addW} cm për puthitje me murin.`, 'success');
    } else {
      // Trim last module within valid minWidthCm
      const last = config.modulesA[config.modulesA.length - 1];
      if (!last) return;
      const targetW = Math.max(WARDROBE_PRODUCTION_STANDARDS.minWidthCm, last.widthCm + diff);
      updateRunModules('A', (list) =>
        list.map((m, i) =>
          i === list.length - 1
            ? {
                ...m,
                widthCm: targetW,
                bays: fitBayWidthsToModule(getEffectiveModuleBays(m), targetW),
                doorCount: getDefaultDoorCount(targetW, m.doorSystem),
              }
            : m
        )
      );
      showToast('Gjerësia u përshtat me gjatësinë e murit.', 'info');
    }
  }, [config, updateRunModules, showToast]);

  const handleSaveJson = () => {
    try {
      const json = serializeWardrobeProject(config);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `3DPanel_Dollap_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      const timer = setTimeout(() => {
        revokeTimersRef.current.delete(timer);
        URL.revokeObjectURL(url);
      }, 1500);
      revokeTimersRef.current.add(timer);
      showToast('Projekti i dollapit u ruajt në JSON.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ruajtja dështoi.', 'warn');
    }
  };

  const handleLoadPreset = (preset: WardrobePresetMeta) => {
    const next = preset.buildConfig();
    skipPresetResetRef.current = true;
    applyConfig(() => next);
    skipPresetResetRef.current = false;
    setActivePresetId(preset.id);
    setActiveRun('A');
    setSelectedId(next.modulesA[0]?.id ?? null);
    showToast(`Preset-i "${preset.title}" u ngarkua.`, 'info');
  };

  const handleLoadCustomPreset = (preset: CustomWardrobePreset) => {
    const cloned = structuredClone(preset.config);
    skipPresetResetRef.current = true;
    applyConfig(() => cloned);
    skipPresetResetRef.current = false;
    setActivePresetId(preset.id);
    setActiveRun('A');
    setSelectedId(cloned.modulesA[0]?.id ?? null);
    showToast(`Preset-i custom "${preset.title}" u ngarkua.`, 'success');
  };

  const handleSaveCustomPreset = (title: string) => {
    const saved = saveCustomWardrobePreset(title, config);
    setCustomPresets(loadCustomWardrobePresets());
    setActivePresetId(saved.id);
    showToast(`Preset-i custom "${saved.title}" u ruajt.`, 'success');
  };

  const handleDeleteCustomPreset = (id: string) => {
    const next = deleteCustomWardrobePreset(id);
    setCustomPresets(next);
    if (activePresetId === id) setActivePresetId(null);
    showToast('Preset-i custom u fshi.', 'info');
  };

  const handleApplyIssueFix = (issue: WardrobeFixableIssue) => {
    if (!issue.applyFix) return;
    applyConfig((prev) => issue.applyFix!(prev));
    showToast(`U rregullua: ${issue.fixLabel ?? 'konfigurimi'}.`, 'success', {
      label: 'Anulo',
      onClick: handleUndo,
    });
  };

  const handleOpenJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      showToast('Skedari është tepër i madh.', 'warn');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (!isMountedRef.current) return;
      try {
        const parsed = parseWardrobeProject(String(reader.result ?? ''));
        applyConfig(() => parsed);
        setSelectedId(parsed.modulesA[0]?.id ?? null);
        showToast('Projekti i dollapit u hap me sukses.', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Skedar JSON i pavlefshëm.', 'warn');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleBuildIn3dsMax = useCallback(async () => {
    if (!validation.valid) {
      showToast(`Ndërtimi u bllokua: ${validation.errors[0]}`, 'warn');
      return;
    }
    let payload;
    try {
      payload = buildWardrobePayload(config, true, { doorsOpen, doorsHidden });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gabim në përgatitjen e payload-it.', 'warn');
      return;
    }

    setIsBuilding(true);
    try {
      const res = await sendTo3dsMax('BUILD_WARDROBE', payload);
      if (!isMountedRef.current) return;
      const returnedPartCount = res.result?.partCount;
      if (
        typeof returnedPartCount === 'number' &&
        returnedPartCount !== payload.bomTotalPieceCount
      ) {
        showToast(
          `Mospërputhje në pjesë: 3ds Max (${returnedPartCount}) ≠ BOM (${payload.bomTotalPieceCount}). Konfirmimi u bllokua.`,
          'warn'
        );
        return;
      }
      showToast(
        `Dollapi u ndërtua në 3ds Max (${payload.bomTotalPieceCount} pjesë të verifikuara me BOM).`,
        'success'
      );
    } catch (err) {
      if (err instanceof BridgeError && err.code === 'HOST_UNAVAILABLE') {
        showToast(
          `Gjendje DEMO: Payload BUILD_WARDROBE i gatshëm (${payload.objects.length} objekte 3D, ${payload.bomTotalPieceCount} pjesë BOM).`,
          'info'
        );
      } else {
        showToast(err instanceof Error ? err.message : 'Ndërtimi në 3ds Max dështoi.', 'warn');
      }
    } finally {
      if (isMountedRef.current) setIsBuilding(false);
    }
  }, [config, validation, showToast, doorsOpen, doorsHidden]);

  // Global keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+Enter, Escape deselect)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.key === 'Escape' && selectedId && !inInput && !document.querySelector('[aria-modal="true"]')) {
        e.preventDefault();
        setSelectedId(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !inInput) {
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z')) && !inInput) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !document.querySelector('[aria-modal="true"]')) {
        e.preventDefault();
        handleBuildIn3dsMax();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, handleUndo, handleRedo, handleBuildIn3dsMax]);

  const isWebView2Available = typeof window !== 'undefined' && !!window.chrome?.webview?.postMessage;
  const safePayload = useMemo(() => {
    try {
      return validation.valid ? buildWardrobePayload(config, true, { doorsOpen, doorsHidden }) : undefined;
    } catch {
      return undefined;
    }
  }, [config, validation.valid, doorsOpen, doorsHidden]);

  return (
    <div className="flex flex-col h-[100dvh] w-screen bg-zinc-950 text-zinc-100 overflow-y-auto lg:overflow-hidden font-sans antialiased">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleOpenJson}
      />

      {toast && (
        <div
          role={toast.type === 'warn' ? 'alert' : 'status'}
          className={`fixed top-16 right-4 z-50 px-4 py-2.5 rounded-lg border shadow-2xl flex items-center gap-2 text-xs font-medium ${
            toast.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
              : toast.type === 'warn'
                ? 'bg-amber-950/90 border-amber-500/40 text-amber-200'
                : 'bg-zinc-900 border-zinc-700 text-zinc-100'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.type === 'warn' ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-blue-400 shrink-0" />
          )}
          <span>{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                setToast(null);
              }}
              className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-600"
            >
              {toast.action.label}
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Mbyll njoftimin"
            className="text-zinc-400 hover:text-zinc-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <WardrobeHeader
        onBackToHome={onBackToHome}
        onOpenUserGuide={() => setIsHelpOpen(true)}
        totalRunLengthCm={bom.totalRunLengthCm}
        wallLengthCm={config.wallLengthCm}
        onUpdateWallLength={(v) => applyConfig((p) => ({ ...p, wallLengthCm: v }))}
        roomHeightCm={config.roomHeightCm}
        onUpdateRoomHeight={(v) => applyConfig((p) => ({ ...p, roomHeightCm: v }))}
        layoutShape={config.layoutShape}
        onUpdateLayoutShape={(shape: WardrobeLayoutShape) => {
          applyConfig((p) => ({
            ...p,
            layoutShape: shape,
            modulesB:
              shape !== 'Straight' && p.modulesB.length === 0
                ? [createWardrobeModule('Corner', { widthCm: 100, material: p.globalMaterial })]
                : p.modulesB,
            modulesC:
              shape === 'UShape' && p.modulesC.length === 0
                ? [createWardrobeModule('HangDouble', { widthCm: 80, material: p.globalMaterial })]
                : p.modulesC,
          }));
        }}
        globalDoorSystem={config.globalDoorSystem}
        onUpdateGlobalDoorSystem={(sys: WardrobeDoorSystem) =>
          applyConfig((p) => ({
            ...p,
            globalDoorSystem: sys,
            modulesA: p.modulesA.map((m) => ({
              ...m,
              doorSystem: sys,
              doorCount: getDefaultDoorCount(m.widthCm, sys),
            })),
            modulesB: p.modulesB.map((m) => ({
              ...m,
              doorSystem: sys,
              doorCount: getDefaultDoorCount(m.widthCm, sys),
            })),
            modulesC: p.modulesC.map((m) => ({
              ...m,
              doorSystem: sys,
              doorCount: getDefaultDoorCount(m.widthCm, sys),
            })),
          }))
        }
        globalDoorStyle={config.globalDoorStyle}
        onUpdateGlobalDoorStyle={(style: WardrobeDoorStyle) =>
          applyConfig((p) => ({
            ...p,
            globalDoorStyle: style,
            modulesA: p.modulesA.map((m) => ({ ...m, doorStyle: style })),
            modulesB: p.modulesB.map((m) => ({ ...m, doorStyle: style })),
            modulesC: p.modulesC.map((m) => ({ ...m, doorStyle: style })),
          }))
        }
        globalHandle={config.globalHandle}
        onUpdateGlobalHandle={(handle: WardrobeHandleType) =>
          applyConfig((p) => ({
            ...p,
            globalHandle: handle,
            modulesA: p.modulesA.map((m) => ({ ...m, handle })),
            modulesB: p.modulesB.map((m) => ({ ...m, handle })),
            modulesC: p.modulesC.map((m) => ({ ...m, handle })),
          }))
        }
        globalMaterial={config.globalMaterial}
        onUpdateGlobalMaterial={(mat: CabinetMaterial) =>
          applyConfig((p) => ({
            ...p,
            globalMaterial: mat,
            modulesA: p.modulesA.map((m) => ({ ...m, material: mat })),
            modulesB: p.modulesB.map((m) => ({ ...m, material: mat })),
            modulesC: p.modulesC.map((m) => ({ ...m, material: mat })),
          }))
        }
        onFitWall={handleFitWall}
        onFitWallPreviewChange={setFitPreviewActive}
        activePresetId={activePresetId}
        customPresets={customPresets}
        onLoadPreset={handleLoadPreset}
        onLoadCustomPreset={handleLoadCustomPreset}
        onSaveCustomPreset={handleSaveCustomPreset}
        onDeleteCustomPreset={handleDeleteCustomPreset}
        onSaveProject={handleSaveJson}
        onOpenProject={() => fileInputRef.current?.click()}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={historyRef.current.past.length > 0}
        canRedo={historyRef.current.future.length > 0}
        isWebView2Available={isWebView2Available}
        onOpenBridgeConsole={() => setIsBridgeOpen(true)}
      />

      <RoomPlacementBar moduleType="wardrobe" />

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-visible lg:overflow-hidden p-2 sm:p-2.5 lg:p-3 gap-2 sm:gap-2.5 lg:gap-3">
        <div className="flex-1 flex flex-col gap-2 sm:gap-2.5 lg:gap-3 overflow-visible lg:overflow-hidden min-w-0 min-h-0">
          <div className="flex-1 min-h-[320px] sm:min-h-[400px] lg:min-h-0">
            <WardrobeSchematicView
              config={config}
              selectedId={selectedId}
              onSelectModule={handleSelectModule}
              fitPreviewActive={fitPreviewActive}
              doorsHidden={doorsHidden}
              doorsOpen={doorsOpen}
              onToggleDoorsHidden={setDoorsHidden}
              onToggleDoorsOpen={setDoorsOpen}
              isInspectorOpen={isInspectorOpen}
              onToggleInspector={() => setIsInspectorOpen((v) => !v)}
              export2dPdfRef={wardrobePdfExportRef}
            />
          </div>

          <div className="shrink-0">
            <WardrobeTimeline
              layoutShape={config.layoutShape}
              activeRun={activeRun}
              onSelectRun={setActiveRun}
              modules={currentRunModules}
              selectedId={selectedId}
              onSelectModule={handleSelectModule}
              onDuplicateModule={handleDuplicateModule}
              onDeleteModule={handleDeleteModule}
              onMoveModule={handleMoveModule}
              onInsertModule={handleInsertModule}
            />
          </div>
        </div>

        {isInspectorOpen && (
          <div className="w-full lg:w-[330px] xl:w-[375px] 2xl:w-[415px] shrink-0 h-auto lg:h-full max-h-[540px] lg:max-h-none">
            <WardrobeInspector
              module={selectedModule}
              moduleIndex={selectedIndex >= 0 ? selectedIndex : 0}
              totalModules={currentRunModules.length}
              onUpdateModule={handleUpdateModule}
              onDuplicateModule={handleDuplicateModule}
              onDeleteModule={handleDeleteModule}
              onDeselect={() => setSelectedId(null)}
              onApplyMaterialToAll={(mat) =>
                applyConfig((p) => ({
                  ...p,
                  globalMaterial: mat,
                  modulesA: p.modulesA.map((m) => ({ ...m, material: mat })),
                  modulesB: p.modulesB.map((m) => ({ ...m, material: mat })),
                  modulesC: p.modulesC.map((m) => ({ ...m, material: mat })),
                }))
              }
            />
          </div>
        )}
      </div>

      {/* Persistent Validation & Ergonomic Banner with One-Click Fix */}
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
                      ? `Gabim konfigurimi (${validation.errors.length}):`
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

      {/* Bottom Footer */}
      <UnifiedFooterBar
        stats={[
          { label: 'Gjerësia Totale', value: `${bom.totalRunLengthCm} cm`, colorClass: 'text-blue-400 font-bold' },
          { label: 'Modulet', value: `${config.modulesA.length + config.modulesB.length + config.modulesC.length}`, colorClass: 'text-zinc-100', hideOnClass: 'hidden sm:inline' },
          { label: 'Melaminë', value: `${bom.totalBoardAreaM2} m²`, colorClass: 'text-zinc-100', hideOnClass: 'hidden md:inline' },
          { label: 'Kantim', value: `${bom.totalEdgeBanding2mmM} m`, colorClass: 'text-emerald-400', hideOnClass: 'hidden lg:inline' },
        ]}
        onExport2dPdf={handleExport2dSchematicPdf}
        isExporting2dPdf={isExporting2dPdf}
        onOpenBom={() => setIsBomOpen(true)}
        onBuildIn3dsMax={handleBuildIn3dsMax}
        isBuilding={isBuilding}
      />

      <WardrobeBomModal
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
        projectId={config.projectId}
        v2Payload={safePayload}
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

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { UserGuideModal } from './components/modals/UserGuideModal';
import { OnboardingTour } from './features/onboarding/OnboardingTour';
import {
  KitchenLayoutShape,
  ModularItem,
  IslandItem,
  BaseModuleType,
  HandleType,
  DoorStyle,
  CabinetMaterial,
  CarcassMaterial,
  CornerVariant,
  PlinthVariant,
  WorktopMaterial,
  BacksplashMaterial,
  CABINET_MATERIALS,
  CARCASS_MATERIALS,
  BASE_MODULE_METAS,
  isTallModuleType,
  getDefaultWidthMode,
  KITCHEN_PRODUCTION_STANDARDS,
  RULES_CONFIG,
  GolaConfig,
  DEFAULT_GOLA_CONFIG,
} from './types/kitchen';
import { sendTo3dsMax, encodeLrgxRecipePayload } from './services/maxBridge';
import { getMcpBridge } from './bridge/mcpClientBridge';
import { LrgxBuildingProvider, useLrgxBuilding } from './context/LrgxBuildingContext';
import { RoomPlacementBar } from './components/lrgx/RoomPlacementBar';
import {
  createRectangleOutline,
  type LrgxFurnitureModuleType,
  type LrgxOpening,
  type LrgxRoofType,
  type LrgxSettings,
} from './types/lrgx';
import { lrgxValidate } from './engine/lrgx/lrgxValidation';
import { kitchenPartSpecsToCuttableParts, kitchenCuttingPiecesToCuttableParts } from './services/cutListAdapter';
import { runSheetNesting, calculateSheetNestingKpis } from './services/sheetNestingEngine';
import { calculateProjectCosting } from './services/costingEngine';
import { getDefaultFactoryProfile } from './services/factoryStorage';
import { buildKitchenPayload, type KitchenBuildConfig } from './services/kitchenBuildRequest';
import { generateBom, generateBomFromConfig, type BomReport } from './services/bomCalculator';
import { validateKitchenReport, validateHiddenBacksplashNiche, equalizeCatalogWidths } from './services/kitchenValidation';
import { parseHostBom } from './services/hostBom';
import {
  autosaveProject,
  deleteCustomKitchenPreset,
  loadCustomKitchenPresets,
  readSavedProject,
  saveCustomKitchenPreset,
  serializeProject,
  parseProject,
  type CustomKitchenPreset,
} from './services/projectStorage';
import { REFERENCE_SCENARIOS, type ReferenceScenarioMeta } from './config/referenceScenarios';
import { Header } from './components/Header';
import { SchematicView } from './components/SchematicView';
import { ModuleTimeline } from './components/ModuleTimeline';
import { ModuleInspector } from './components/ModuleInspector';
import { BottomActionToolbar } from './components/BottomActionToolbar';
import { BomModal } from './components/BomModal';
import { BridgeConsoleModal } from './components/BridgeConsoleModal';
import { ModuleLauncherHome, type AppModuleKind } from './components/ModuleLauncherHome';
import { ProjectDocumentModal } from './components/project/ProjectDocumentModal';
import { StudioAndFactorySettingsModal } from './components/settings/StudioAndFactorySettingsModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { WardrobeConfig } from './types/wardrobe';
import type { HallwayConfig } from './types/hallway';
import type { TvFurnitureConfig } from './types/tvFurniture';
import type { LinkageDoorInput } from './types/linkageDoor';
import type { ProjectDocument, ProjectVerticalKind } from './types/projectDocument';
import { projectRepository } from './services/projectRepository';
import { setActiveProjectDocumentId } from './services/projectDocumentStorage';
const WardrobeWorkspace = React.lazy(() =>
  import('./components/wardrobe/WardrobeWorkspace').then((m) => ({ default: m.WardrobeWorkspace }))
);
const BuildingWorkspace = React.lazy(() =>
  import('./components/lrgx/BuildingWorkspace').then((m) => ({ default: m.BuildingWorkspace }))
);
const HallwayWorkspace = React.lazy(() =>
  import('./components/hallway/HallwayWorkspace').then((m) => ({ default: m.HallwayWorkspace }))
);
const TvFurnitureWorkspace = React.lazy(() =>
  import('./components/tvFurniture/TvFurnitureWorkspace').then((m) => ({ default: m.TvFurnitureWorkspace }))
);
const LinkageDoorWorkspace = React.lazy(() =>
  import('./components/linkageDoor/LinkageDoorWorkspace').then((m) => ({ default: m.LinkageDoorWorkspace }))
);
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle, Save } from 'lucide-react';

import {
  calculateCooktopOvenDrawerDimensions,
  type CooktopOvenDrawerDimensions,
} from './services/kitchenModuleHelpers';
export {
  calculateCooktopOvenDrawerDimensions,
  type CooktopOvenDrawerDimensions,
};

const INITIAL_MODULES_A: ModularItem[] = [
  {
    id: 'mod_1_sink',
    baseType: 'SinkUnit',
    widthCm: 80,
    depthCm: 56,
    heightCm: 82,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
  {
    id: 'mod_2_drawers',
    baseType: 'DrawerPack',
    widthCm: 60,
    depthCm: 56,
    heightCm: 82,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
  {
    id: 'mod_3_cooktop',
    baseType: 'CooktopUnit',
    widthCm: 60,
    depthCm: 56,
    heightCm: 82,
    wallType: 'HoodIntegrated',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
    cooktopVariant: 'oven_drawer',
  },
  {
    id: 'mod_4_doors',
    baseType: 'StandardDoors',
    widthCm: 60,
    depthCm: 56,
    heightCm: 82,
    wallType: 'GlassCabinet',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
];

const INITIAL_MODULES_B: ModularItem[] = [
  {
    id: 'mod_b1_corner',
    baseType: 'CornerBase',
    widthCm: 100,
    depthCm: 56,
    heightCm: 82,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
  {
    id: 'mod_b2_drawers',
    baseType: 'DrawerPack',
    widthCm: 60,
    depthCm: 56,
    heightCm: 82,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
  {
    id: 'mod_b3_doors',
    baseType: 'StandardDoors',
    widthCm: 60,
    depthCm: 56,
    heightCm: 82,
    wallType: 'GlassCabinet',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
];

const INITIAL_MODULES_C: ModularItem[] = [
  {
    id: 'mod_c1_corner',
    baseType: 'CornerBase',
    widthCm: 100,
    depthCm: 56,
    heightCm: 82,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
  {
    id: 'mod_c2_pantry',
    baseType: 'OpenShelfBase',
    widthCm: 45,
    depthCm: 56,
    heightCm: 82,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
  {
    id: 'mod_c3_doors',
    baseType: 'StandardDoors',
    widthCm: 60,
    depthCm: 56,
    heightCm: 82,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
  },
];

function AppInner() {
  const [activeModule, setActiveModule] = useState<'home' | AppModuleKind>('home');
  const [initialProject] = useState(readSavedProject);
  const projectFileInput = useRef<HTMLInputElement>(null);
  const [hostBom, setHostBom] = useState<{ key: string; report: BomReport } | null>(null);

  const [projectId, setProjectId] = useState<string>(() => initialProject?.projectId ?? crypto.randomUUID());
  const [layoutShape, setLayoutShape] = useState<KitchenLayoutShape>(initialProject?.layoutShape ?? 'Straight');
  const [cornerAB, setCornerAB] = useState<CornerVariant>(initialProject?.cornerAB ?? 'meeting');
  const [cornerAC, setCornerAC] = useState<CornerVariant>(initialProject?.cornerAC ?? 'meeting');
  const [activeRun, setActiveRun] = useState<'A' | 'B' | 'C'>('A');

  const [modulesA, setModulesA] = useState<ModularItem[]>(initialProject?.modulesA ?? INITIAL_MODULES_A);
  const [modulesB, setModulesB] = useState<ModularItem[]>(initialProject?.modulesB ?? INITIAL_MODULES_B);
  const [modulesC, setModulesC] = useState<ModularItem[]>(initialProject?.modulesC ?? INITIAL_MODULES_C);
  const [islands, setIslands] = useState<IslandItem[]>(initialProject?.islands ?? []);

  const [selectedId, setSelectedId] = useState<string | null>(initialProject?.modulesA[0]?.id ?? 'mod_1_sink');
  const [wallLengthCm, setWallLengthCm] = useState<number>(initialProject?.wallLengthCm ?? 280);
  const [plinthHeightCm, setPlinthHeightCm] = useState<number>(initialProject?.plinthHeightCm ?? 10);
  const [plinthVariant, setPlinthVariant] = useState<PlinthVariant>(initialProject?.plinthVariant ?? 'recessed');
  const [worktopThicknessCm, setWorktopThicknessCm] = useState<number>(initialProject?.worktopThicknessCm ?? 3.8);
  const [worktopMaterial, setWorktopMaterial] = useState<WorktopMaterial>(initialProject?.worktopMaterial ?? 'stone');
  const [worktopCornerJoint, setWorktopCornerJoint] = useState<'straight' | 'miter45'>(initialProject?.worktopCornerJoint ?? 'straight');
  const [backsplashMode, setBacksplashMode] = useState<'to_wall' | 'to_ceiling'>(initialProject?.backsplashMode ?? 'to_wall');
  const [backsplashMaterial, setBacksplashMaterial] = useState<BacksplashMaterial>(initialProject?.backsplashMaterial ?? 'stone');
  const [ceilingHeightCm, setCeilingHeightCm] = useState<number>(initialProject?.ceilingHeightCm ?? RULES_CONFIG.ceiling.defaultHeightCm);
  const [tallDepthCm, setTallDepthCm] = useState<56 | 58>(initialProject?.tallDepthCm ?? 58);
  const [topBoxEnabled, setTopBoxEnabled] = useState<boolean>(initialProject?.topBoxEnabled ?? false);
  const [corniceEnabled, setCorniceEnabled] = useState<boolean>(initialProject?.corniceEnabled ?? false);
  const [globalHandle, setGlobalHandle] = useState<HandleType>(initialProject?.globalHandle ?? 'ProfileIncaso');
  const [globalGolaConfig, setGlobalGolaConfig] = useState<GolaConfig>(
    initialProject?.globalGolaConfig ?? DEFAULT_GOLA_CONFIG
  );
  const [globalDoorStyle, setGlobalDoorStyle] = useState<DoorStyle>(initialProject?.globalDoorStyle ?? 'Flat');
  const [globalMaterial, setGlobalMaterial] = useState<CabinetMaterial>(initialProject?.globalMaterial ?? 'MatteAnthracite');
  const [globalCarcassMaterial, setGlobalCarcassMaterial] = useState<CarcassMaterial>(initialProject?.globalCarcassMaterial ?? 'White');
  const [globalDoorsHidden, setGlobalDoorsHidden] = useState<boolean>(false);
  const [globalDoorsOpen, setGlobalDoorsOpen] = useState<boolean>(false);

  const [isBuilding, setIsBuilding] = useState(false);
  const buildPending = useRef(false);
  const builtProjectIds = useRef<Set<string>>(new Set());
  const [confirmRebuildOpen, setConfirmRebuildOpen] = useState(false);
  const [isBomOpen, setIsBomOpen] = useState(false);
  const [stretchModalTrigger, setStretchModalTrigger] = useState(0);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [worktopDepthCm, setWorktopDepthCm] = useState<number>(RULES_CONFIG.worktop.canonicalDepthCm);
  const [buildingOpenings, setBuildingOpenings] = useState<
    Array<{
      id: string;
      kind: 'window' | 'door';
      wall: 'A' | 'B' | 'C';
      offsetCm: number;
      widthCm: number;
      heightCm: number;
      sillHeightCm: number;
    }>
  >([]);
  const {
    settings: lrgxSettings,
    setSettings: setLrgxSettings,
    enabled: lrgxEnabled,
    setEnabled: setLrgxEnabled,
    placements: lrgxPlacements,
    assignModulePlacement: assignLrgxModulePlacement,
  } = useLrgxBuilding();
  const [lrgxKitchenWallIndex] = useState<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mcp') !== 'true') return;
    const bridge = getMcpBridge();
    bridge.connect(activeModule);
    return () => bridge.destroy();
    // Lidhet një herë kur aktivizohet ?mcp=true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    getMcpBridge().setActiveModule(activeModule);
  }, [activeModule]);

  useEffect(() => {
    const onHelpKey = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setIsHelpOpen((v) => !v);
        return;
      }
      if (e.key === '?') {
        const target = e.target as HTMLElement | null;
        const inInput =
          target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
        if (!inInput) {
          e.preventDefault();
          setIsHelpOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onHelpKey);
    return () => window.removeEventListener('keydown', onHelpKey);
  }, []);
  const [isBridgeConsoleOpen, setIsBridgeConsoleOpen] = useState(false);
  const [isProjectManagerOpen, setIsProjectManagerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [workspaceOverrideKey, setWorkspaceOverrideKey] = useState(0);
  const [wardrobeOverride, setWardrobeOverride] = useState<WardrobeConfig | undefined>(undefined);
  const [hallwayOverride, setHallwayOverride] = useState<HallwayConfig | undefined>(undefined);
  const [tvFurnitureOverride, setTvFurnitureOverride] = useState<TvFurnitureConfig | undefined>(undefined);
  const [linkageDoorOverride, setLinkageDoorOverride] = useState<LinkageDoorInput | undefined>(undefined);
  const [activeProjectContext, setActiveProjectContext] = useState<{
    projectId: string;
    instanceId: string;
    vertical: ProjectVerticalKind;
    projectName: string;
    instanceLabel: string;
  } | null>(null);
  const latestWorkspaceConfigRef = useRef<unknown>(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);
  const schematicPdfExportRef = useRef<(() => Promise<void>) | null>(null);
  const [isExporting2dPdf, setIsExporting2dPdf] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [customPresets, setCustomPresets] = useState<CustomKitchenPreset[]>(() =>
    loadCustomKitchenPresets()
  );
  const skipPresetResetRef = useRef(false);
  type ToastAction = { label: string; onClick: () => void };
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'warn'; action?: ToastAction } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const revokeTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = null;
    setToastMessage(null);
  }, []);

  const showToast = useCallback((text: string, type: 'success' | 'info' | 'warn' = 'success', action?: ToastAction) => {
    if (!isMountedRef.current) return;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastMessage({ text, type, action });
    toastTimer.current = setTimeout(() => {
      toastTimer.current = null;
      if (isMountedRef.current) setToastMessage(null);
    }, type === 'warn' ? 8000 : action ? 6000 : 4000);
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

  useEffect(() => {
    console.log('[App] MOUNTED. activeModule:', activeModule, 'root element exists:', !!document.getElementById('root'));
  }, []);

  useEffect(() => {
    console.log('[App] activeModule changed to:', activeModule);
    if (activeModule === 'home') {
      document.title = '3DPanel — Studio Arkitekturore 2D/3D';
    } else if (activeModule === 'kitchen') {
      document.title = '3DPanel — Kuzhina Modulare';
    } else if (activeModule === 'wardrobe') {
      document.title = '3DPanel — Dollapë Rrobash';
    } else if (activeModule === 'hallway') {
      document.title = '3DPanel — Garderobë Korridori';
    } else if (activeModule === 'tvFurniture') {
      document.title = '3DPanel — Mobilje TV';
    } else if (activeModule === 'linkageDoor') {
      document.title = '3DPanel — Dyer me Xhep (Linkage Pocket Door)';
    }
  }, [activeModule]);

  const isWebView2Available = typeof window !== 'undefined' && !!window.chrome?.webview?.postMessage;

  const currentRunModules = useMemo(() => {
    if (activeRun === 'B') return modulesB;
    if (activeRun === 'C') return modulesC;
    return modulesA;
  }, [activeRun, modulesA, modulesB, modulesC]);

  const setCurrentRunModules = useCallback((updater: (prev: ModularItem[]) => ModularItem[]) => {
    if (activeRun === 'B') {
      setModulesB(updater);
    } else if (activeRun === 'C') {
      setModulesC(updater);
    } else {
      setModulesA(updater);
    }
  }, [activeRun]);

  const allActiveModules = useMemo(() => {
    if (layoutShape === 'Straight') return modulesA;
    if (layoutShape === 'LShape') return [...modulesA, ...modulesB];
    return [...modulesA, ...modulesB, ...modulesC];
  }, [layoutShape, modulesA, modulesB, modulesC]);

  const selectedModule = useMemo(() => {
    return allActiveModules.find((m) => m.id === selectedId) || null;
  }, [allActiveModules, selectedId]);

  const selectedCooktopOvenSpec = useMemo<CooktopOvenDrawerDimensions | null>(() => {
    if (!selectedModule || selectedModule.baseType !== 'CooktopUnit') return null;
    if ((selectedModule.cooktopVariant ?? 'two_drawers') !== 'oven_drawer') return null;
    return calculateCooktopOvenDrawerDimensions({
      totalModuleHeightCm: selectedModule.heightCm,
      plinthHeightCm,
      handle: selectedModule.handle ?? globalHandle,
    });
  }, [selectedModule, plinthHeightCm, globalHandle]);

  const selectedIsland = useMemo(() => {
    return islands.find((isl) => isl.id === selectedId) || null;
  }, [islands, selectedId]);

  const selectedIndex = useMemo(() => {
    return currentRunModules.findIndex((m) => m.id === selectedId);
  }, [currentRunModules, selectedId]);

  const projectConfig = useMemo<KitchenBuildConfig>(() => ({
    projectId,
    modulesA,
    modulesB,
    modulesC,
    islands,
    layoutShape,
    cornerAB,
    cornerAC,
    globalHandle,
    globalGolaConfig,
    globalDoorStyle,
    globalMaterial,
    globalCarcassMaterial,
    plinthHeightCm,
    plinthVariant,
    worktopThicknessCm,
    worktopMaterial,
    worktopCornerJoint,
    backsplashMode,
    backsplashMaterial,
    wallLengthCm,
    ceilingHeightCm,
    tallDepthCm,
    topBoxEnabled,
    corniceEnabled,
    doorsOpen: globalDoorsOpen,
    doorsHidden: globalDoorsHidden,
  }), [
    projectId,
    modulesA,
    modulesB,
    modulesC,
    islands,
    layoutShape,
    cornerAB,
    cornerAC,
    globalHandle,
    globalGolaConfig,
    globalDoorStyle,
    globalMaterial,
    globalCarcassMaterial,
    plinthHeightCm,
    plinthVariant,
    worktopThicknessCm,
    worktopMaterial,
    worktopCornerJoint,
    backsplashMode,
    backsplashMaterial,
    wallLengthCm,
    ceilingHeightCm,
    tallDepthCm,
    topBoxEnabled,
    corniceEnabled,
    globalDoorsOpen,
    globalDoorsHidden,
  ]);

  const configKey = useMemo(() => JSON.stringify(buildKitchenPayload(projectConfig)), [projectConfig]);
  const latestConfigKey = useRef(configKey);
  latestConfigKey.current = configKey;

  const validationReport = useMemo(() => validateKitchenReport(projectConfig), [projectConfig]);
  const validationErrors = useMemo(() => validationReport.errors.map((e) => e.message), [validationReport]);
  const validationWarnings = useMemo(() => validationReport.warnings.map((w) => w.message), [validationReport]);

  const prevConfigKeyRef = useRef(configKey);
  useEffect(() => {
    if (prevConfigKeyRef.current !== configKey) {
      prevConfigKeyRef.current = configKey;
      if (skipPresetResetRef.current) {
        skipPresetResetRef.current = false;
      } else {
        setActivePresetId(null);
      }
    }
  }, [configKey]);

  useEffect(() => {
    autosaveProject(projectConfig);
  }, [projectConfig]);

  // ---- Undo / Redo ----
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const currentConfigRef = useRef<KitchenBuildConfig>(projectConfig);
  currentConfigRef.current = projectConfig;
  const historyRef = useRef<{ past: KitchenBuildConfig[]; future: KitchenBuildConfig[]; last: KitchenBuildConfig; lastKey: string }>({
    past: [],
    future: [],
    last: projectConfig,
    lastKey: JSON.stringify(projectConfig),
  });
  const [, setHistoryTick] = useState(0);

  const applyConfig = useCallback((config: KitchenBuildConfig) => {
    if (config.projectId) setProjectId(config.projectId);
    setModulesA(config.modulesA);
    setModulesB(config.modulesB);
    setModulesC(config.modulesC);
    setIslands(config.islands ?? []);
    setLayoutShape(config.layoutShape);
    setCornerAB(config.cornerAB ?? 'meeting');
    setCornerAC(config.cornerAC ?? 'meeting');
    setGlobalHandle(config.globalHandle);
    setGlobalGolaConfig(config.globalGolaConfig ?? DEFAULT_GOLA_CONFIG);
    setGlobalDoorStyle(config.globalDoorStyle);
    if (config.globalMaterial) setGlobalMaterial(config.globalMaterial);
    setGlobalCarcassMaterial(config.globalCarcassMaterial ?? 'White');
    setPlinthHeightCm(config.plinthHeightCm);
    setPlinthVariant(config.plinthVariant ?? 'recessed');
    setWorktopThicknessCm(config.worktopThicknessCm);
    setWorktopMaterial(config.worktopMaterial ?? 'stone');
    setWorktopCornerJoint(config.worktopCornerJoint ?? 'straight');
    setBacksplashMode(config.backsplashMode ?? 'to_wall');
    setBacksplashMaterial(config.backsplashMaterial ?? 'stone');
    setWallLengthCm(config.wallLengthCm);
    setCeilingHeightCm(config.ceilingHeightCm ?? RULES_CONFIG.ceiling.defaultHeightCm);
    setTallDepthCm(config.tallDepthCm ?? 58);
    setTopBoxEnabled(Boolean(config.topBoxEnabled));
    setCorniceEnabled(Boolean(config.corniceEnabled));
    if (typeof config.doorsOpen === 'boolean') setGlobalDoorsOpen(config.doorsOpen);
    if (typeof config.doorsHidden === 'boolean') setGlobalDoorsHidden(config.doorsHidden);

    const active =
      config.layoutShape === 'Straight'
        ? config.modulesA
        : config.layoutShape === 'LShape'
          ? [...config.modulesA, ...config.modulesB]
          : [...config.modulesA, ...config.modulesB, ...config.modulesC];
    const current = selectedIdRef.current;
    const sel =
      current && (active.some((m) => m.id === current) || (config.islands ?? []).some((i) => i.id === current))
        ? current
        : config.modulesA[0]?.id ?? null;
    setSelectedId(sel);
    setActiveRun(
      config.modulesA.some((m) => m.id === sel)
        ? 'A'
        : config.modulesB.some((m) => m.id === sel)
          ? 'B'
          : config.modulesC.some((m) => m.id === sel)
            ? 'C'
            : 'A'
    );
  }, []);

  const commitHistory = useCallback(() => {
    const h = historyRef.current;
    const cur = currentConfigRef.current;
    const key = JSON.stringify(cur);
    if (key === h.lastKey) return;
    h.past.push(h.last);
    if (h.past.length > 100) h.past.shift();
    h.future = [];
    h.last = cur;
    h.lastKey = key;
    setHistoryTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const timer = setTimeout(commitHistory, 500);
    return () => clearTimeout(timer);
  }, [projectConfig, commitHistory]);

  const handleUndo = useCallback(() => {
    commitHistory();
    const h = historyRef.current;
    const prev = h.past.pop();
    if (!prev) {
      showToast('Nuk ka çfarë të anulohet.', 'info');
      return;
    }
    h.future.push(h.last);
    h.last = prev;
    h.lastKey = JSON.stringify(prev);
    applyConfig(prev);
    setHistoryTick((t) => t + 1);
    showToast('Ndryshimi u anulua.', 'info');
  }, [applyConfig, commitHistory, showToast]);

  const handleRedo = useCallback(() => {
    const h = historyRef.current;
    const next = h.future.pop();
    if (!next) {
      showToast('Nuk ka çfarë të ribëhet.', 'info');
      return;
    }
    h.past.push(h.last);
    h.last = next;
    h.lastKey = JSON.stringify(next);
    applyConfig(next);
    setHistoryTick((t) => t + 1);
    showToast('Ndryshimi u ribë.', 'info');
  }, [applyConfig, showToast]);

  const mcpStateRef = useRef({
    activeModule,
    projectConfig,
    handleUndo,
    handleRedo,
    worktopDepthCm,
    buildingOpenings,
    lrgxSettings,
    lrgxEnabled,
    lrgxPlacements,
  });
  mcpStateRef.current = {
    activeModule,
    projectConfig,
    handleUndo,
    handleRedo,
    worktopDepthCm,
    buildingOpenings,
    lrgxSettings,
    lrgxEnabled,
    lrgxPlacements,
  };

  useEffect(() => {
    const bridge = getMcpBridge();
    const unsubs = [
      bridge.registerHandler('get_scene_state', (params) => {
        const { activeModule: mod, projectConfig: cfg } = mcpStateRef.current;
        const summary = {
          activeModule: mod,
          projectId: cfg.projectId,
          layoutShape: cfg.layoutShape,
          wallLengthCm: cfg.wallLengthCm,
          wallLengthBCm: cfg.wallLengthBCm,
          wallLengthCCm: cfg.wallLengthCCm,
          globalMaterial: cfg.globalMaterial,
          globalHandle: cfg.globalHandle,
          modulesACount: cfg.modulesA.length,
          modulesBCount: cfg.modulesB.length,
          modulesCCount: cfg.modulesC.length,
          islandsCount: (cfg.islands ?? []).length,
        };
        if (params.detail === 'full') {
          return {
            ...summary,
            modulesA: cfg.modulesA,
            modulesB: cfg.modulesB,
            modulesC: cfg.modulesC,
            islands: cfg.islands,
          };
        }
        return summary;
      }),
      bridge.registerHandler('undo', (params) => {
        const steps = Math.max(1, Math.min(20, params.steps ?? 1));
        for (let i = 0; i < steps; i++) mcpStateRef.current.handleUndo();
        return { undone: steps };
      }),
      bridge.registerHandler('redo', (params) => {
        const steps = Math.max(1, Math.min(20, params.steps ?? 1));
        for (let i = 0; i < steps; i++) mcpStateRef.current.handleRedo();
        return { redone: steps };
      }),
      bridge.registerHandler('clear_project', () => {
        setModulesA([]);
        setModulesB([]);
        setModulesC([]);
        setIslands([]);
        setSelectedId(null);
        return { cleared: true };
      }),
      bridge.registerHandler('capture_viewport', async (params) => {
        const capturer = bridge.getViewportCapturer();
        if (capturer) {
          return await capturer(params);
        }
        const canvas = document.querySelector('canvas');
        if (!canvas) {
          throw new Error('VIEWPORT_UNAVAILABLE: Nuk u gjet asnjë canvas 3D aktiv në skenë.');
        }
        const format = params.format ?? 'jpeg';
        const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
        const quality = params.quality ?? 0.85;
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const commaIdx = dataUrl.indexOf(',');
        const imageBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        return {
          imageBase64,
          mimeType,
          format,
          width: canvas.width,
          height: canvas.height,
        };
      }),
      bridge.registerHandler('cabinet_list_presets', () => ({
        kitchenPresets: REFERENCE_SCENARIOS.map((s) => ({
          id: s.id,
          title: s.title,
          style: s.style,
          layoutShape: s.config.layoutShape,
          wallLengthCm: s.config.wallLengthCm,
        })),
        baseModuleTypes: Object.keys(BASE_MODULE_METAS),
      })),
      bridge.registerHandler('cabinet_add', (params) => {
        const baseType = params.baseType as keyof typeof BASE_MODULE_METAS;
        const meta = BASE_MODULE_METAS[baseType];
        if (!meta) {
          throw new Error(`VALIDATION_ERROR: Lloji i modulit '${params.baseType}' nuk ekziston.`);
        }
        const cfg = mcpStateRef.current.projectConfig;
        const run = params.run ?? 'A';
        const newMod: ModularItem = {
          id: `mcp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          baseType,
          widthCm: params.widthCm ?? meta.defaultWidth,
          depthCm: params.depthCm ?? (isTallModuleType(baseType) ? 58 : 56),
          heightCm: params.heightCm ?? (isTallModuleType(baseType) ? 217.8 : 82),
          wallType: (params.wallType as ModularItem['wallType']) ?? 'StandardDoor',
          wallHeightCm: params.wallHeightCm ?? 72,
          wallDepthCm: params.wallDepthCm ?? 35,
          handle: (params.handle as HandleType) ?? cfg.globalHandle,
          material: (params.material as CabinetMaterial) ?? cfg.globalMaterial,
          hasLedStrip: params.hasLedStrip ?? false,
          ...(params.drawerCount !== undefined ? { drawerCount: params.drawerCount as 2 | 3 | 4 } : {}),
        };
        const insertInto = (prev: ModularItem[]) => {
          const idx = params.insertIndex;
          if (idx !== undefined && idx >= 0 && idx <= prev.length) {
            return [...prev.slice(0, idx), newMod, ...prev.slice(idx)];
          }
          return [...prev, newMod];
        };
        if (run === 'B') setModulesB(insertInto);
        else if (run === 'C') setModulesC(insertInto);
        else setModulesA(insertInto);
        setSelectedId(newMod.id);
        return { added: newMod, run };
      }),
      bridge.registerHandler('cabinet_update', (params) => {
        const { id, ...patch } = params;
        const applyPatch = (list: ModularItem[]): { next: ModularItem[]; updated: ModularItem | null } => {
          let updated: ModularItem | null = null;
          const next = list.map((m) => {
            if (m.id !== id) return m;
            updated = { ...m, ...(patch as Partial<ModularItem>) };
            return updated;
          });
          return { next, updated };
        };
        const cfg = mcpStateRef.current.projectConfig;
        const a = applyPatch(cfg.modulesA);
        if (a.updated) { setModulesA(a.next); return { updated: a.updated, run: 'A' }; }
        const b = applyPatch(cfg.modulesB);
        if (b.updated) { setModulesB(b.next); return { updated: b.updated, run: 'B' }; }
        const c = applyPatch(cfg.modulesC);
        if (c.updated) { setModulesC(c.next); return { updated: c.updated, run: 'C' }; }
        throw new Error(`NOT_FOUND: Moduli me id '${id}' nuk u gjet.`);
      }),
      bridge.registerHandler('cabinet_delete', (params) => {
        const { id } = params;
        const cfg = mcpStateRef.current.projectConfig;
        if (cfg.modulesA.some((m) => m.id === id)) {
          setModulesA((prev) => prev.filter((m) => m.id !== id));
          setSelectedId((cur) => (cur === id ? null : cur));
          return { deletedId: id, run: 'A' };
        }
        if (cfg.modulesB.some((m) => m.id === id)) {
          setModulesB((prev) => prev.filter((m) => m.id !== id));
          setSelectedId((cur) => (cur === id ? null : cur));
          return { deletedId: id, run: 'B' };
        }
        if (cfg.modulesC.some((m) => m.id === id)) {
          setModulesC((prev) => prev.filter((m) => m.id !== id));
          setSelectedId((cur) => (cur === id ? null : cur));
          return { deletedId: id, run: 'C' };
        }
        throw new Error(`NOT_FOUND: Moduli me id '${id}' nuk u gjet.`);
      }),
      bridge.registerHandler('get_cutlist_bom', (params) => {
        const cfg = mcpStateRef.current.projectConfig;
        const bom = generateBomFromConfig(cfg);
        const parts = bom.partSpecs?.length
          ? kitchenPartSpecsToCuttableParts(bom.partSpecs)
          : kitchenCuttingPiecesToCuttableParts(bom.cuttingList);
        return {
          projectId: cfg.projectId,
          totalBoardAreaM2: bom.totalBoardAreaM2,
          totalWorktopAreaM2: bom.totalWorktopAreaM2,
          totalEdgeBandingM: bom.totalEdgeBandingM,
          totalEdgeBanding04M: bom.totalEdgeBanding04M ?? 0,
          partsCount: parts.length,
          hardwareCount: bom.hardwareList.length,
          ...(params.includeParts !== false ? { parts } : {}),
          ...(params.includeHardware !== false ? { hardware: bom.hardwareList } : {}),
          appliances: bom.appliancesList,
        };
      }),
      bridge.registerHandler('run_2d_nesting', (params) => {
        const cfg = mcpStateRef.current.projectConfig;
        const bom = generateBomFromConfig(cfg);
        const parts = bom.partSpecs?.length
          ? kitchenPartSpecsToCuttableParts(bom.partSpecs)
          : kitchenCuttingPiecesToCuttableParts(bom.cuttingList);
        const profile = getDefaultFactoryProfile();
        const sheetCfg = {
          sheetLengthMm: params.sheetLengthMm ?? profile.sheetLengthMm,
          sheetWidthMm: params.sheetWidthMm ?? profile.sheetWidthMm,
          trimMarginMm: profile.trimMarginMm,
          sawKerfMm: profile.sawKerfMm,
          respectGrain: true,
        };
        const nesting = runSheetNesting(parts, sheetCfg);
        const kpis = calculateSheetNestingKpis(nesting.sheets);
        return {
          totalSheets: nesting.sheets.length,
          oversizedCount: nesting.oversizedParts.length,
          nonSheetCount: (nesting.nonSheetParts ?? []).length,
          kpis,
          sheets: nesting.sheets.map((s, idx) => ({
            sheetIndex: idx + 1,
            materialKey: s.materialKey,
            thicknessMm: s.thicknessMm,
            placedCount: s.placedParts.length,
            efficiencyPct: s.efficiencyPct,
            ...(params.includePlacements ? { placedParts: s.placedParts } : {}),
          })),
        };
      }),
      bridge.registerHandler('export_dxf_or_labels', (params) => {
        const cfg = mcpStateRef.current.projectConfig;
        const bom = generateBomFromConfig(cfg);
        const parts = bom.partSpecs?.length
          ? kitchenPartSpecsToCuttableParts(bom.partSpecs)
          : kitchenCuttingPiecesToCuttableParts(bom.cuttingList);
        const profile = getDefaultFactoryProfile();
        const nesting = runSheetNesting(parts, {
          sheetLengthMm: profile.sheetLengthMm,
          sheetWidthMm: profile.sheetWidthMm,
          trimMarginMm: profile.trimMarginMm,
          sawKerfMm: profile.sawKerfMm,
          respectGrain: true,
        });
        const labels = nesting.sheets.flatMap((s, sheetIdx) =>
          s.placedParts.map((p, partIdx) => ({
            sheetIndex: sheetIdx + 1,
            partIndex: partIdx + 1,
            partId: p.part.id,
            label: p.part.partName,
            materialKey: s.materialKey,
            thicknessMm: s.thicknessMm,
            widthMm: p.placedLengthMm,
            heightMm: p.placedWidthMm,
            edgeBandingMm: p.part.edgeBandingMm,
          }))
        );
        return {
          kind: params.kind ?? 'labels_summary',
          totalLabels: labels.length,
          totalSheets: nesting.sheets.length,
          labels,
        };
      }),
      bridge.registerHandler('calculate_quote', (params) => {
        const cfg = mcpStateRef.current.projectConfig;
        const bom = generateBomFromConfig(cfg);
        const parts = bom.partSpecs?.length
          ? kitchenPartSpecsToCuttableParts(bom.partSpecs)
          : kitchenCuttingPiecesToCuttableParts(bom.cuttingList);
        const profile = getDefaultFactoryProfile();
        const nesting = runSheetNesting(parts, {
          sheetLengthMm: profile.sheetLengthMm,
          sheetWidthMm: profile.sheetWidthMm,
          trimMarginMm: profile.trimMarginMm,
          sawKerfMm: profile.sawKerfMm,
          respectGrain: true,
        });
        const costing = calculateProjectCosting({
          parts,
          nestingResult: nesting,
          edgeBandingLinearMeters: {
            twoMm: bom.totalEdgeBandingM,
            zeroPointFourMm: bom.totalEdgeBanding04M ?? 0,
          },
          hardware: bom.hardwareList.map((h) => ({ name: h.name, quantity: h.quantity })),
          rates: {
            sheetPrices: { default: 55, HDF: 22, MDF: 68 },
            edgeBandingPricePerMl: { twoMm: 1.5, zeroPointFourMm: 0.7 },
            hardwarePrices: {},
            laborCost: 180,
            assemblyCost: 150,
            transportCost: 60,
            marginPercent: 25,
            vatPercent: 20,
            currency: 'EUR',
          },
        });
        return params.includeBreakdown === false
          ? { currency: costing.currency, grandTotal: costing.grandTotal, sellingPrice: costing.sellingPrice }
          : costing;
      }),
      bridge.registerHandler('sync_to_3dsmax', async (params) => {
        const cfg = mcpStateRef.current.projectConfig;
        const basePayload = buildKitchenPayload(cfg);
        const payload = mcpStateRef.current.lrgxEnabled
          ? { ...basePayload, lrgxBuilding: encodeLrgxRecipePayload(mcpStateRef.current.lrgxSettings, mcpStateRef.current.lrgxPlacements) }
          : basePayload;
        const action = params.action ?? 'BUILD_KITCHEN';
        const res = await sendTo3dsMax(action, payload);
        return { action, hasLrgxBuilding: mcpStateRef.current.lrgxEnabled, result: res };
      }),
      bridge.registerHandler('export_glb', (params) => {
        const cfg = mcpStateRef.current.projectConfig;
        const payload = buildKitchenPayload(cfg);
        return {
          status: 'metadata_ready',
          projectId: cfg.projectId,
          modulesCount: cfg.modulesA.length + cfg.modulesB.length + cfg.modulesC.length,
          islandsCount: (cfg.islands ?? []).length,
          ...(params.includeMetadata !== false ? { scenePayload: payload } : {}),
        };
      }),
      bridge.registerHandler('building_set_outline', (params) => {
        const cfg = mcpStateRef.current.projectConfig;
        if (params.layoutShape) setLayoutShape(params.layoutShape);
        if (params.wallLengthCm !== undefined) setWallLengthCm(params.wallLengthCm);
        if (params.cornerAB) setCornerAB(params.cornerAB);
        if (params.cornerAC) setCornerAC(params.cornerAC);

        let nextOutline = mcpStateRef.current.lrgxSettings.outline;
        let nextEnabled = mcpStateRef.current.lrgxEnabled;
        if (params.points && params.points.length >= 3) {
          nextOutline = params.points.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z ?? 0 }));
          nextEnabled = params.lrgxEnabled ?? true;
        } else if (params.rectangle) {
          nextOutline = createRectangleOutline(params.rectangle.widthCm, params.rectangle.lengthCm);
          nextEnabled = params.lrgxEnabled ?? true;
        } else if (params.lrgxEnabled !== undefined) {
          nextEnabled = params.lrgxEnabled;
        }

        const nextLrgx: LrgxSettings = { ...mcpStateRef.current.lrgxSettings, outline: nextOutline };
        setLrgxSettings(nextLrgx);
        setLrgxEnabled(nextEnabled);
        const validation = lrgxValidate(nextLrgx);

        return {
          layoutShape: params.layoutShape ?? cfg.layoutShape,
          wallLengthCm: params.wallLengthCm ?? cfg.wallLengthCm,
          cornerAB: params.cornerAB ?? cfg.cornerAB,
          cornerAC: params.cornerAC ?? cfg.cornerAC,
          lrgxEnabled: nextEnabled,
          outlineCount: nextOutline.length,
          lrgxValidation: validation,
        };
      }),
      bridge.registerHandler('building_update_params', (params) => {
        const cfg = mcpStateRef.current.projectConfig;
        if (params.ceilingHeightCm !== undefined) setCeilingHeightCm(params.ceilingHeightCm);
        if (params.plinthHeightCm !== undefined) setPlinthHeightCm(params.plinthHeightCm);
        if (params.worktopDepthCm !== undefined) setWorktopDepthCm(params.worktopDepthCm);
        if (params.worktopThicknessCm !== undefined) setWorktopThicknessCm(params.worktopThicknessCm);
        if (params.backsplashMode) setBacksplashMode(params.backsplashMode);
        if (params.topBoxEnabled !== undefined) setTopBoxEnabled(params.topBoxEnabled);
        if (params.corniceEnabled !== undefined) setCorniceEnabled(params.corniceEnabled);

        const curLrgx = mcpStateRef.current.lrgxSettings;
        const lrgxPatch: Partial<LrgxSettings> = {};
        if (params.wallHeight !== undefined) lrgxPatch.wallHeight = params.wallHeight;
        if (params.wallThickness !== undefined) lrgxPatch.wallThickness = params.wallThickness;
        if (params.stories !== undefined) lrgxPatch.stories = params.stories;
        if (params.floors !== undefined) lrgxPatch.floors = params.floors;
        if (params.floorThickness !== undefined) lrgxPatch.floorThickness = params.floorThickness;
        if (params.addCeilings !== undefined) lrgxPatch.addCeilings = params.addCeilings;
        if (params.ceilingThickness !== undefined) lrgxPatch.ceilingThickness = params.ceilingThickness;
        if (params.roof !== undefined) lrgxPatch.roof = params.roof as LrgxRoofType;
        if (params.pitch !== undefined) lrgxPatch.pitch = params.pitch;
        if (params.overhang !== undefined) lrgxPatch.overhang = params.overhang;
        if (params.roofThickness !== undefined) lrgxPatch.roofThickness = params.roofThickness;
        if (params.ridge90 !== undefined) lrgxPatch.ridge90 = params.ridge90;
        if (params.addChimney !== undefined) lrgxPatch.addChimney = params.addChimney;
        if (params.chimneySize !== undefined) lrgxPatch.chimneySize = params.chimneySize;
        if (params.chimneyHeight !== undefined) lrgxPatch.chimneyHeight = params.chimneyHeight;
        if (params.chimneyX !== undefined) lrgxPatch.chimneyX = params.chimneyX;
        if (params.chimneyY !== undefined) lrgxPatch.chimneyY = params.chimneyY;
        if (params.skirting !== undefined) lrgxPatch.skirting = params.skirting;
        if (params.skirtingHeight !== undefined) lrgxPatch.skirtingHeight = params.skirtingHeight;
        if (params.crown !== undefined) lrgxPatch.crown = params.crown;
        if (params.crownHeight !== undefined) lrgxPatch.crownHeight = params.crownHeight;
        if (params.trimDepth !== undefined) lrgxPatch.trimDepth = params.trimDepth;
        if (params.stairs !== undefined) lrgxPatch.stairs = params.stairs;
        if (params.stairWall !== undefined) lrgxPatch.stairWall = params.stairWall;
        if (params.stairWidth !== undefined) lrgxPatch.stairWidth = params.stairWidth;
        if (params.stairRun !== undefined) lrgxPatch.stairRun = params.stairRun;
        if (params.stairSteps !== undefined) lrgxPatch.stairSteps = params.stairSteps;
        if (params.stairOffset !== undefined) lrgxPatch.stairOffset = params.stairOffset;
        if (params.rails !== undefined) lrgxPatch.rails = params.rails;
        if (params.railHeight !== undefined) lrgxPatch.railHeight = params.railHeight;
        if (params.visuals !== undefined) lrgxPatch.visuals = params.visuals;

        const hasLrgxChanges = Object.keys(lrgxPatch).length > 0;
        const nextLrgx: LrgxSettings = { ...curLrgx, ...lrgxPatch };
        if (hasLrgxChanges) setLrgxSettings(nextLrgx);
        const nextEnabled = params.lrgxEnabled ?? (hasLrgxChanges ? true : mcpStateRef.current.lrgxEnabled);
        if (params.lrgxEnabled !== undefined || hasLrgxChanges) setLrgxEnabled(nextEnabled);

        return {
          ceilingHeightCm: params.ceilingHeightCm ?? cfg.ceilingHeightCm,
          plinthHeightCm: params.plinthHeightCm ?? cfg.plinthHeightCm,
          worktopDepthCm: params.worktopDepthCm ?? mcpStateRef.current.worktopDepthCm,
          worktopThicknessCm: params.worktopThicknessCm ?? cfg.worktopThicknessCm,
          backsplashMode: params.backsplashMode ?? cfg.backsplashMode,
          topBoxEnabled: params.topBoxEnabled ?? cfg.topBoxEnabled,
          corniceEnabled: params.corniceEnabled ?? cfg.corniceEnabled,
          lrgxEnabled: nextEnabled,
          lrgx: nextLrgx,
          lrgxValidation: lrgxValidate(nextLrgx),
        };
      }),
      bridge.registerHandler('building_manage_opening', (params) => {
        const op = params.operation ?? 'list';
        const isLrgx =
          params.target === 'lrgx' ||
          params.wallIndex !== undefined ||
          params.lrgxType !== undefined ||
          params.centerPercent !== undefined ||
          (params.target === undefined && mcpStateRef.current.lrgxEnabled && !params.wall);

        if (isLrgx) {
          const curLrgx = mcpStateRef.current.lrgxSettings;
          if (op === 'list') {
            return { target: 'lrgx', operation: op, openings: curLrgx.openings };
          }
          if (op === 'add') {
            const type =
              params.lrgxType ?? (params.kind === 'door' ? 'Door' : 'Window');
            const item: LrgxOpening = {
              id: params.id ?? `lrgx_open_${Date.now().toString(36)}_${curLrgx.openings.length + 1}`,
              wallIndex: params.wallIndex ?? 0,
              level: params.level ?? 0,
              type,
              centerPercent: params.centerPercent ?? 50,
              width: params.widthCm ?? (type === 'Door' ? 90 : 120),
              height: params.heightCm ?? (type === 'Door' ? 210 : 110),
              sillHeight: params.sillHeightCm ?? (type === 'Window' ? 90 : 0),
              doorOpenPercent: params.doorOpenPercent ?? (type === 'Door' ? 25 : 0),
              hinge: (params.hinge as 1 | 2 | undefined) ?? 1,
            };
            const nextLrgx: LrgxSettings = { ...curLrgx, openings: [...curLrgx.openings, item] };
            setLrgxSettings(nextLrgx);
            setLrgxEnabled(true);
            return { target: 'lrgx', operation: op, added: item, openings: nextLrgx.openings, validation: lrgxValidate(nextLrgx) };
          }
          if (!params.id) {
            throw new Error("VALIDATION_ERROR: 'id' është i detyrueshëm për update/remove.");
          }
          if (op === 'remove') {
            const nextOpenings = curLrgx.openings.filter((o) => o.id !== params.id);
            const nextLrgx: LrgxSettings = { ...curLrgx, openings: nextOpenings };
            setLrgxSettings(nextLrgx);
            return { target: 'lrgx', operation: op, removedId: params.id, openings: nextOpenings };
          }
          const nextOpenings = curLrgx.openings.map((o) =>
            o.id !== params.id
              ? o
              : {
                  ...o,
                  ...(params.wallIndex !== undefined ? { wallIndex: params.wallIndex } : {}),
                  ...(params.level !== undefined ? { level: params.level } : {}),
                  ...(params.lrgxType ? { type: params.lrgxType } : {}),
                  ...(params.centerPercent !== undefined ? { centerPercent: params.centerPercent } : {}),
                  ...(params.widthCm !== undefined ? { width: params.widthCm } : {}),
                  ...(params.heightCm !== undefined ? { height: params.heightCm } : {}),
                  ...(params.sillHeightCm !== undefined ? { sillHeight: params.sillHeightCm } : {}),
                  ...(params.doorOpenPercent !== undefined ? { doorOpenPercent: params.doorOpenPercent } : {}),
                  ...(params.hinge !== undefined ? { hinge: params.hinge as 1 | 2 } : {}),
                }
          );
          const nextLrgx: LrgxSettings = { ...curLrgx, openings: nextOpenings };
          setLrgxSettings(nextLrgx);
          return { target: 'lrgx', operation: op, openings: nextOpenings, validation: lrgxValidate(nextLrgx) };
        }

        const current = mcpStateRef.current.buildingOpenings;
        if (op === 'list') {
          return { operation: op, openings: current };
        }
        if (op === 'add') {
          const item = {
            id: params.id ?? `open_${Date.now().toString(36)}`,
            kind: params.kind ?? ('window' as const),
            wall: params.wall ?? ('A' as const),
            offsetCm: params.offsetCm ?? 60,
            widthCm: params.widthCm ?? 120,
            heightCm: params.heightCm ?? 110,
            sillHeightCm: params.sillHeightCm ?? 100,
          };
          const next = [...current, item];
          setBuildingOpenings(next);
          return { operation: op, added: item, openings: next };
        }
        if (!params.id) {
          throw new Error("VALIDATION_ERROR: 'id' është i detyrueshëm për update/remove.");
        }
        if (op === 'remove') {
          const next = current.filter((o) => o.id !== params.id);
          setBuildingOpenings(next);
          return { operation: op, removedId: params.id, openings: next };
        }
        const next = current.map((o) =>
          o.id !== params.id
            ? o
            : {
                ...o,
                ...(params.kind ? { kind: params.kind } : {}),
                ...(params.wall ? { wall: params.wall } : {}),
                ...(params.offsetCm !== undefined ? { offsetCm: params.offsetCm } : {}),
                ...(params.widthCm !== undefined ? { widthCm: params.widthCm } : {}),
                ...(params.heightCm !== undefined ? { heightCm: params.heightCm } : {}),
                ...(params.sillHeightCm !== undefined ? { sillHeightCm: params.sillHeightCm } : {}),
              }
        );
        setBuildingOpenings(next);
        return { operation: op, openings: next };
      }),
      bridge.registerHandler('building_manage_room', (params) => {
        const op = params.operation ?? 'list';
        const curLrgx = mcpStateRef.current.lrgxSettings;
        const rooms = curLrgx.rooms ?? [];
        if (op === 'list') {
          return { target: 'lrgx', operation: op, rooms };
        }
        if (op === 'add') {
          const fallbackPoly = curLrgx.outline.length >= 3
            ? curLrgx.outline.map((p) => ({ ...p }))
            : [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }];
          const room = {
            id: params.id ?? `room_${Date.now().toString(36)}_${rooms.length + 1}`,
            name: params.name ?? `Dhoma ${rooms.length + 1}`,
            level: params.level ?? 1,
            polygon: params.polygon ?? fallbackPoly,
          };
          const nextLrgx: LrgxSettings = { ...curLrgx, rooms: [...rooms, room] };
          setLrgxSettings(nextLrgx);
          setLrgxEnabled(true);
          return { target: 'lrgx', operation: op, added: room, rooms: nextLrgx.rooms };
        }
        if (!params.id) {
          throw new Error("VALIDATION_ERROR: 'id' është i detyrueshëm për update/remove.");
        }
        if (op === 'remove') {
          const nextRooms = rooms.filter((r) => r.id !== params.id);
          const nextLrgx: LrgxSettings = { ...curLrgx, rooms: nextRooms };
          setLrgxSettings(nextLrgx);
          return { target: 'lrgx', operation: op, removedId: params.id, rooms: nextRooms };
        }
        const nextRooms = rooms.map((r) =>
          r.id !== params.id
            ? r
            : {
                ...r,
                ...(params.name !== undefined ? { name: params.name } : {}),
                ...(params.level !== undefined ? { level: params.level } : {}),
                ...(params.polygon !== undefined ? { polygon: params.polygon } : {}),
              }
        );
        const nextLrgx: LrgxSettings = { ...curLrgx, rooms: nextRooms };
        setLrgxSettings(nextLrgx);
        return { target: 'lrgx', operation: op, rooms: nextRooms };
      }),
      bridge.registerHandler('assign_module_to_room', (params) => {
        const moduleType = params.moduleType as LrgxFurnitureModuleType;
        const current = mcpStateRef.current.lrgxPlacements[moduleType] ?? {
          moduleType,
          level: 1,
          roomId: null,
          wallIndex: null,
          offsetCm: 0,
        };
        const next = {
          ...current,
          moduleType,
          ...(params.level !== undefined ? { level: params.level } : {}),
          ...(params.roomId !== undefined ? { roomId: params.roomId } : {}),
          ...(params.wallIndex !== undefined ? { wallIndex: params.wallIndex } : {}),
          ...(params.offsetCm !== undefined ? { offsetCm: params.offsetCm } : {}),
        };
        assignLrgxModulePlacement(next);
        return {
          assigned: next,
          lrgxEnabled: mcpStateRef.current.lrgxEnabled,
          rooms: mcpStateRef.current.lrgxSettings.rooms ?? [],
        };
      }),
    ];
    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (activeModule !== 'kitchen') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      if (e.key === 'Escape' && selectedId) {
        e.preventDefault();
        setSelectedId(null);
        return;
      }
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeModule, selectedId, handleUndo, handleRedo]);

  const undoAction: ToastAction = { label: 'Anulo', onClick: handleUndo };

  useEffect(() => {
    if (!isWebView2Available || validationErrors.length) return;
    let current = true;
    const timer = setTimeout(() => {
      sendTo3dsMax('EXPORT_BOM', buildKitchenPayload(projectConfig))
        .then((result) => {
          if (current && result.payload) {
            setHostBom({ key: configKey, report: parseHostBom(result.payload) });
          }
        })
        .catch((error) => {
          if (current) showToast(error instanceof Error ? error.message : 'Hosti nuk ktheu pjesët.', 'warn');
        });
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [configKey, validationErrors, isWebView2Available, projectConfig, showToast]);

  const localBom = useMemo(() => {
    if (validationErrors.length) {
      return generateBom([], plinthHeightCm, worktopThicknessCm);
    }
    return generateBomFromConfig(projectConfig);
  }, [projectConfig, validationErrors.length, plinthHeightCm, worktopThicknessCm]);

  const bomReport = hostBom?.key === configKey ? hostBom.report : localBom;

  const handleSaveProject = () => {
    try {
      const url = URL.createObjectURL(new Blob([serializeProject(projectConfig)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `3DPanel_Projekt_${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      const timer = setTimeout(() => {
        revokeTimersRef.current.delete(timer);
        URL.revokeObjectURL(url);
      }, 1500);
      revokeTimersRef.current.add(timer);
      showToast('Projekti u eksportua si JSON (v2).', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Ruajtja dështoi.', 'warn');
    }
  };

  const handleImportProject = async (file: File) => {
    try {
      if (file.size > 1024 * 1024) throw new Error('Skedari është tepër i madh.');
      const config = parseProject(await file.text());
      if (!isMountedRef.current) return;
      applyConfig(config);
      setActiveRun('A');
      setSelectedId(config.modulesA[0]?.id ?? null);
      setHostBom(null);
      setIsBomOpen(false);
      showToast('Projekti u hap me sukses.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Importi dështoi.', 'warn');
    }
  };

  const handleLoadScenario = (scenario: ReferenceScenarioMeta) => {
    const newProjId = crypto.randomUUID();
    skipPresetResetRef.current = true;
    applyConfig({
      ...structuredClone(scenario.config),
      projectId: newProjId,
    });
    setActivePresetId(scenario.id);
    setActiveRun('A');
    setSelectedId(scenario.config.modulesA[0]?.id ?? null);
    setHostBom(null);
    showToast(`U ngarkua preseti: ${scenario.title}`, 'success', undoAction);
  };

  const handleLoadCustomPreset = (preset: CustomKitchenPreset) => {
    const newProjId = crypto.randomUUID();
    skipPresetResetRef.current = true;
    applyConfig({
      ...structuredClone(preset.config),
      projectId: newProjId,
    });
    setActivePresetId(preset.id);
    setActiveRun('A');
    setSelectedId(preset.config.modulesA[0]?.id ?? null);
    setHostBom(null);
    showToast(`U ngarkua preseti custom: ${preset.title}`, 'success', undoAction);
  };

  const handleSaveCustomPreset = (title: string) => {
    const saved = saveCustomKitchenPreset(title, projectConfig);
    setCustomPresets(loadCustomKitchenPresets());
    setActivePresetId(saved.id);
    showToast(`Preset-i custom "${saved.title}" u ruajt.`, 'success');
  };

  const handleDeleteCustomPreset = (id: string) => {
    const next = deleteCustomKitchenPreset(id);
    setCustomPresets(next);
    if (activePresetId === id) setActivePresetId(null);
    showToast('Preset-i custom u fshi.', 'info');
  };

  const handleOpenBom = async () => {
    if (validationErrors.length) {
      showToast(validationErrors[0], 'warn');
      return;
    }
    if (!isWebView2Available) {
      setIsBomOpen(true);
      return;
    }
    try {
      const payload = buildKitchenPayload(projectConfig);
      const result = await sendTo3dsMax('EXPORT_BOM', payload);
      if (!isMountedRef.current) return;
      if (latestConfigKey.current !== JSON.stringify(payload)) {
        showToast('Konfigurimi ndryshoi; hapeni raportin sërish.', 'info');
        return;
      }
      if (result.payload) {
        setHostBom({ key: JSON.stringify(payload), report: parseHostBom(result.payload) });
      }
      setIsBomOpen(true);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'BOM-i nuk u llogarit.', 'warn');
    }
  };

  const handleExport2dSchematicPdf = async () => {
    if (!schematicPdfExportRef.current || isExporting2dPdf) return;
    setIsExporting2dPdf(true);
    try {
      await schematicPdfExportRef.current();
      if (!isMountedRef.current) return;
      showToast('PDF skematike 2D (White Mode, Vektor SVG) u eksportua me sukses.', 'success');
    } catch {
      if (isMountedRef.current) showToast('Eksporti i pamjes 2D në PDF dështoi.', 'warn');
    } finally {
      if (isMountedRef.current) setIsExporting2dPdf(false);
    }
  };

  const handleUpdateTallDepth = (depth: 56 | 58) => {
    setTallDepthCm(depth);
    const updater = (list: ModularItem[]) =>
      list.map((m) => (isTallModuleType(m.baseType) ? { ...m, depthCm: depth } : m));
    setModulesA(updater);
    setModulesB(updater);
    setModulesC(updater);
    showToast(`Thellësia e kolonave u vendos në ${depth} cm`, 'info', undoAction);
  };

  const handleUpdateLayoutShape = (newShape: KitchenLayoutShape) => {
    setLayoutShape(newShape);
    if (newShape === 'Straight') {
      setActiveRun('A');
      showToast('Forma e kuzhinës: I Drejtë (Straight)', 'info');
    } else if (newShape === 'LShape') {
      if (!modulesB.some((m) => m.baseType === 'CornerBase')) {
        setModulesB((prev) => [
          {
            id: 'mod_corner_' + Date.now(),
            baseType: 'CornerBase',
            widthCm: 100,
            depthCm: 56,
            heightCm: 82,
            wallType: 'StandardDoor',
            wallHeightCm: 72,
            wallDepthCm: 35,
            handle: globalHandle,
            hasLedStrip: true,
            cornerVariant: cornerAB,
          },
          ...prev,
        ]);
      }
      showToast('Forma e kuzhinës: Në Formë L (L-Shape) me modul qosheje', 'success');
    } else if (newShape === 'UShape') {
      if (!modulesB.some((m) => m.baseType === 'CornerBase')) {
        setModulesB((prev) => [
          {
            id: 'mod_corner_b_' + Date.now(),
            baseType: 'CornerBase',
            widthCm: 100,
            depthCm: 56,
            heightCm: 82,
            wallType: 'StandardDoor',
            wallHeightCm: 72,
            wallDepthCm: 35,
            handle: globalHandle,
            hasLedStrip: true,
            cornerVariant: cornerAB,
          },
          ...prev,
        ]);
      }
      if (!modulesC.some((m) => m.baseType === 'CornerBase')) {
        setModulesC((prev) => [
          {
            id: 'mod_corner_c_' + Date.now(),
            baseType: 'CornerBase',
            widthCm: 100,
            depthCm: 56,
            heightCm: 82,
            wallType: 'StandardDoor',
            wallHeightCm: 72,
            wallDepthCm: 35,
            handle: globalHandle,
            hasLedStrip: true,
            cornerVariant: cornerAC,
          },
          ...prev,
        ]);
      }
      showToast('Forma e kuzhinës: Në Formë U (U-Shape) me 3 krahë', 'success');
    }
  };

  const handleSelectModule = (id: string | null) => {
    setSelectedId(id);
    if (!id) return;
    if (modulesA.some((m) => m.id === id)) {
      setActiveRun('A');
    } else if (modulesB.some((m) => m.id === id)) {
      setActiveRun('B');
    } else if (modulesC.some((m) => m.id === id)) {
      setActiveRun('C');
    }
  };

  const handleUpdateModule = (updatedProps: Partial<ModularItem>) => {
    if (!selectedId) return;
    const updater = (list: ModularItem[]) =>
      list.map((m) => {
        if (m.id !== selectedId) return m;
        const nextBaseType = updatedProps.baseType ?? m.baseType;
        const nextMeta = BASE_MODULE_METAS[nextBaseType];
        const widthCm =
          updatedProps.baseType && updatedProps.widthCm === undefined
            ? nextMeta.allowedWidths.includes(m.widthCm)
              ? m.widthCm
              : nextMeta.defaultWidth
            : updatedProps.widthCm ?? m.widthCm;
        const depthCm = updatedProps.baseType
          ? isTallModuleType(nextBaseType)
            ? tallDepthCm
            : isTallModuleType(m.baseType)
              ? KITCHEN_PRODUCTION_STANDARDS.baseDepthCm
              : updatedProps.depthCm ?? m.depthCm
          : updatedProps.depthCm ?? m.depthCm;
        const cooktopVariant =
          nextBaseType === 'CooktopUnit'
            ? updatedProps.cooktopVariant ?? m.cooktopVariant ?? 'oven_drawer'
            : m.cooktopVariant;
        const blindDefaults =
          nextBaseType === 'BaseBlindCorner'
            ? {
                blindSide: updatedProps.blindSide ?? m.blindSide ?? ('left' as const),
                blindWidthCm: updatedProps.blindWidthCm ?? m.blindWidthCm ?? 60,
                fillerWidthCm: updatedProps.fillerWidthCm ?? m.fillerWidthCm ?? 4,
              }
            : {};
        const baseHeightCm = isTallModuleType(nextBaseType)
          ? KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm
          : nextBaseType === 'DishwasherPanel'
            ? 82
            : isTallModuleType(m.baseType)
              ? 82
              : updatedProps.heightCm ?? m.heightCm;
        const heightCm =
          nextBaseType === 'CooktopUnit' && cooktopVariant === 'oven_drawer'
            ? calculateCooktopOvenDrawerDimensions({
                totalModuleHeightCm: baseHeightCm,
                plinthHeightCm,
                handle: updatedProps.handle ?? m.handle ?? globalHandle,
              }).totalModuleHeightCm
            : baseHeightCm;
        const widthMode =
          updatedProps.widthMode !== undefined
            ? updatedProps.widthMode
            : updatedProps.baseType && updatedProps.baseType !== m.baseType
              ? getDefaultWidthMode(nextBaseType)
              : m.widthMode;
        return {
          ...m,
          ...updatedProps,
          widthCm,
          depthCm,
          heightCm,
          ...(widthMode !== undefined ? { widthMode } : {}),
          ...blindDefaults,
          ...(nextBaseType === 'CooktopUnit' ? { cooktopVariant } : {}),
        };
      });

    if (modulesA.some((m) => m.id === selectedId)) {
      setModulesA(updater);
    } else if (modulesB.some((m) => m.id === selectedId)) {
      setModulesB(updater);
    } else if (modulesC.some((m) => m.id === selectedId)) {
      setModulesC(updater);
    }
  };

  const handleAddIsland = () => {
    if (islands.length >= RULES_CONFIG.limits.maxIslands) {
      showToast(`Maksimumi i ishujve është ${RULES_CONFIG.limits.maxIslands}.`, 'warn');
      return;
    }
    const id = 'isl_' + Date.now().toString(36);
    const newIsland: IslandItem = {
      id,
      typeId: 'ISLAND',
      lengthCm: 220,
      depthCm: 100,
      heightCm: 82,
      waterfall: 'none',
      seatingSide: 'back',
      seatingOverhangCm: 30,
      fixture: 'none',
      hoodType: 'none',
      hasSideOpenShelf: false,
      hasWineRack: false,
      frontStyle: globalDoorStyle,
      material: globalMaterial,
      carcassMaterial: globalCarcassMaterial,
      walkwayClearanceCm: 105,
    };
    setIslands((prev) => [...prev, newIsland]);
    setSelectedId(id);
    showToast('U shtua ishulli i ri (220×100 cm).', 'success', undoAction);
  };

  const handleUpdateIsland = (id: string, updated: Partial<IslandItem>) => {
    setIslands((prev) => prev.map((isl) => (isl.id === id ? { ...isl, ...updated } : isl)));
  };

  const handleDeleteIsland = (id: string) => {
    setIslands((prev) => prev.filter((isl) => isl.id !== id));
    if (selectedId === id) {
      setSelectedId(currentRunModules[0]?.id ?? null);
    }
    showToast('Ishulli u fshi.', 'info', undoAction);
  };

  const handleDuplicateModule = (id: string) => {
    const target = currentRunModules.find((m) => m.id === id);
    if (!target) return;
    const targetIndex = currentRunModules.findIndex((m) => m.id === id);
    const newId = 'mod_' + Date.now().toString(36);
    const cloned: ModularItem = { ...target, id: newId };

    setCurrentRunModules((prev) => {
      const next = [...prev];
      next.splice(targetIndex + 1, 0, cloned);
      return next;
    });

    setSelectedId(newId);
    showToast(`Moduli u duplikua me sukses në Krahun ${activeRun}!`, 'info');
  };

  const handleDeleteModule = (id: string) => {
    if (currentRunModules.length <= 1) {
      showToast('Krahu duhet të ketë të paktën 1 modul.', 'warn');
      return;
    }
    const idx = currentRunModules.findIndex((m) => m.id === id);
    const nextModules = currentRunModules.filter((m) => m.id !== id);
    const newSelectedId = nextModules[Math.max(0, idx - 1)]?.id || nextModules[0]?.id || null;

    setCurrentRunModules(() => nextModules);
    setSelectedId(newSelectedId);
    showToast('Moduli u fshi.', 'info', undoAction);
  };

  const handleMoveModule = (id: string, direction: 'left' | 'right') => {
    const idx = currentRunModules.findIndex((m) => m.id === id);
    if (idx === -1) return;
    if (direction === 'left' && idx === 0) return;
    if (direction === 'right' && idx === currentRunModules.length - 1) return;

    const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
    setCurrentRunModules((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleInsertModule = (atIndex: number, type: BaseModuleType = 'StandardDoors') => {
    const meta = BASE_MODULE_METAS[type];
    const newId = 'mod_' + Date.now().toString(36);
    const insertHeightCm = isTallModuleType(type)
      ? KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm
      : type === 'CooktopUnit'
        ? calculateCooktopOvenDrawerDimensions({
            totalModuleHeightCm: 82,
            plinthHeightCm,
            handle: globalHandle,
          }).totalModuleHeightCm
        : 82;
    const newModule: ModularItem = {
      id: newId,
      baseType: type,
      widthCm: meta.defaultWidth,
      depthCm: isTallModuleType(type) ? tallDepthCm : KITCHEN_PRODUCTION_STANDARDS.baseDepthCm,
      heightCm: insertHeightCm,
      wallType: isTallModuleType(type) || type === 'EndPanel' || type === 'WallFiller' ? 'None' : 'StandardDoor',
      wallHeightCm: 72,
      wallDepthCm: 35,
      handle: globalHandle,
      ...(globalHandle === 'GolaProfile' ? { golaConfig: globalGolaConfig } : {}),
      hasLedStrip: !isTallModuleType(type) && type !== 'EndPanel' && type !== 'WallFiller',
      material: globalMaterial,
      carcassMaterial: globalCarcassMaterial,
      doorStyle: globalDoorStyle,
      widthMode: getDefaultWidthMode(type),
      ...(type === 'CooktopUnit' ? { cooktopVariant: 'oven_drawer' as const } : {}),
      ...(type === 'BaseBlindCorner' ? { blindSide: 'left' as const, blindWidthCm: 60, fillerWidthCm: 4 } : {}),
    };

    setCurrentRunModules((prev) => {
      const next = [...prev];
      next.splice(atIndex, 0, newModule);
      return next;
    });

    setSelectedId(newId);
    showToast(`U shtua moduli i ri në Krahun ${activeRun}: ${meta.label}`, 'info');
  };

  const handleFitWallFillers = () => {
    const currentRun = currentRunModules.reduce((sum, m) => sum + m.widthCm, 0);
    const gap = wallLengthCm - currentRun;

    if (gap === 0) {
      showToast('Kuzhina është tashmë saktësisht e puthitur me murin (0 cm diferencë).', 'info');
      return;
    }
    if (gap < 0) {
      showToast(
        `Kuzhina tejkalon gjatësinë e murit me ${Math.abs(gap)} cm! Zvogëloni një modul ose rritni gjatësinë e murit.`,
        'warn'
      );
      return;
    }

    const halfGap = Math.floor(gap / 2);
    const leftWidth = halfGap;
    const rightWidth = gap - halfGap;

    setCurrentRunModules((prev) => {
      const next = [...prev];
      if (next[0]?.baseType === 'WallFiller') {
        next[0] = { ...next[0], widthCm: next[0].widthCm + leftWidth };
      } else if (leftWidth > 0) {
        next.unshift({
          id: 'filler_left_' + Date.now(),
          baseType: 'WallFiller',
          widthCm: leftWidth,
          depthCm: 56,
          heightCm: 82,
          wallType: 'None',
          wallHeightCm: 72,
          wallDepthCm: 35,
          handle: 'None',
          hasLedStrip: false,
        });
      }

      const lastIdx = next.length - 1;
      if (next[lastIdx]?.baseType === 'WallFiller') {
        next[lastIdx] = { ...next[lastIdx], widthCm: next[lastIdx].widthCm + rightWidth };
      } else if (rightWidth > 0) {
        next.push({
          id: 'filler_right_' + Date.now(),
          baseType: 'WallFiller',
          widthCm: rightWidth,
          depthCm: 56,
          heightCm: 82,
          wallType: 'None',
          wallHeightCm: 72,
          wallDepthCm: 35,
          handle: 'None',
          hasLedStrip: false,
        });
      }
      return next;
    });

    showToast(`U shtuan fashat e murit: Majtas ${leftWidth} cm, Djathtas ${rightWidth} cm!`, 'success', undoAction);
  };

  const handleEqualizeWidths = () => {
    const next = equalizeCatalogWidths(currentRunModules, wallLengthCm);
    if (!next) {
      showToast('Nuk ka kombinim gjerësish katalogu që e mbush saktë murin. Përdorni fasha ose ndryshoni modulet.', 'warn');
      return;
    }
    setCurrentRunModules(() => next);
    showToast('Gjerësitë u barazuan sipas katalogut.', 'success', undoAction);
  };

  const handleApplyStretchRun = useCallback(
    (nextModules: ModularItem[], nextWallLengthCm?: number) => {
      commitHistory();
      if (activeRun === 'A' && nextWallLengthCm !== undefined && Number.isFinite(nextWallLengthCm)) {
        setWallLengthCm(nextWallLengthCm);
      }
      setCurrentRunModules(() => nextModules);
      if (selectedId && !nextModules.some((m) => m.id === selectedId)) {
        setSelectedId(nextModules[0]?.id ?? null);
      }
      const total = Math.round(nextModules.reduce((s, m) => s + m.widthCm, 0) * 10) / 10;
      showToast(
        `Krahu ${activeRun} u përshtat me murin (${total} cm).`,
        'success',
        undoAction
      );
    },
    [activeRun, commitHistory, selectedId, setCurrentRunModules, showToast]
  );

  const handleApplyAutoFillRun = useCallback(
    (nextModules: ModularItem[], nextWallLengthCm?: number) => {
      commitHistory();
      if (activeRun === 'A' && nextWallLengthCm !== undefined && Number.isFinite(nextWallLengthCm)) {
        setWallLengthCm(nextWallLengthCm);
      }
      setCurrentRunModules(() => nextModules);
      setSelectedId(nextModules[0]?.id ?? null);
      const total = Math.round(nextModules.reduce((s, m) => s + m.widthCm, 0) * 10) / 10;
      showToast(
        `Krahu ${activeRun} u plotësua automatikisht (${nextModules.length} module · ${total} cm).`,
        'success',
        undoAction
      );
    },
    [activeRun, commitHistory, setCurrentRunModules, showToast]
  );

  const handleUpdateGlobalHandle = (handle: HandleType) => {
    setGlobalHandle(handle);
    const updater = (list: ModularItem[]) =>
      list.map((m) => ({
        ...m,
        handle,
        ...(handle === 'GolaProfile' ? { golaConfig: m.golaConfig ?? globalGolaConfig } : {}),
      }));
    setModulesA(updater);
    setModulesB(updater);
    setModulesC(updater);
    showToast(`Dorezat u ndryshuan në: ${handle}`, 'info', undoAction);
  };

  const handleUpdateGlobalGolaConfig = (cfg: GolaConfig) => {
    setGlobalGolaConfig(cfg);
    const updater = (list: ModularItem[]) =>
      list.map((m) => (m.handle === 'GolaProfile' ? { ...m, golaConfig: cfg } : m));
    setModulesA(updater);
    setModulesB(updater);
    setModulesC(updater);
    showToast(`Konfigurimi Gola u përditësua (${cfg.variant} · ${cfg.runMode}).`, 'info', undoAction);
  };

  const handleUpdateGlobalDoorStyle = (style: DoorStyle) => {
    setGlobalDoorStyle(style);
    const updater = (list: ModularItem[]) => list.map((m) => ({ ...m, doorStyle: style }));
    setModulesA(updater);
    setModulesB(updater);
    setModulesC(updater);
    showToast(`Stili i fronteve u ndryshua në: ${style}`, 'info', undoAction);
  };

  const handleApplyMaterialToAll = (material: CabinetMaterial) => {
    setGlobalMaterial(material);
    const updater = (list: ModularItem[]) => list.map((m) => ({ ...m, material }));
    setModulesA(updater);
    setModulesB(updater);
    setModulesC(updater);
    setIslands((prev) => prev.map((i) => ({ ...i, material })));
    showToast(`Materiali u zbatua në të gjitha modulet: ${CABINET_MATERIALS[material].name}`, 'success', undoAction);
  };

  const handleApplyCarcassMaterialToAll = (carcassMaterial: CarcassMaterial) => {
    setGlobalCarcassMaterial(carcassMaterial);
    const updater = (list: ModularItem[]) => list.map((m) => ({ ...m, carcassMaterial }));
    setModulesA(updater);
    setModulesB(updater);
    setModulesC(updater);
    setIslands((prev) => prev.map((i) => ({ ...i, carcassMaterial })));
    showToast(
      `Materiali i karkasës u zbatua në të gjitha modulet: ${CARCASS_MATERIALS[carcassMaterial].name}`,
      'success',
      undoAction
    );
  };

  const handleToggleGlobalDoorsHidden = useCallback((next: boolean) => {
    skipPresetResetRef.current = true;
    setGlobalDoorsHidden(next);
    const clearOverride = (list: ModularItem[]) =>
      list.map((m) => (m.doorsHidden !== undefined ? { ...m, doorsHidden: undefined } : m));
    setModulesA(clearOverride);
    setModulesB(clearOverride);
    setModulesC(clearOverride);
  }, []);

  const handleToggleGlobalDoorsOpen = useCallback((next: boolean) => {
    skipPresetResetRef.current = true;
    setGlobalDoorsOpen(next);
    const clearOverride = (list: ModularItem[]) =>
      list.map((m) => (m.doorsOpen !== undefined ? { ...m, doorsOpen: undefined } : m));
    setModulesA(clearOverride);
    setModulesB(clearOverride);
    setModulesC(clearOverride);
  }, []);

  const executeBuildIn3dsMax = async () => {
    if (buildPending.current) return;
    if (validationErrors.length) {
      showToast(validationErrors[0], 'warn');
      return;
    }
    buildPending.current = true;
    setIsBuilding(true);

    const payload = buildKitchenPayload(projectConfig);

    try {
      showToast('Kërkesa v2 po dërgohet në 3ds Max; pritet konfirmimi.', 'info');
      const result = await sendTo3dsMax('BUILD_KITCHEN', payload, (state, progress) => {
        showToast(
          `3ds Max: ${state}${typeof progress === 'number' ? ` (${progress}%)` : ''}…`,
          'info'
        );
      });
      if (!isMountedRef.current) return;
      builtProjectIds.current.add(projectId);
      if (result.payload) {
        setHostBom({ key: JSON.stringify(payload), report: parseHostBom(result.payload) });
      }
      showToast('Kuzhina u ndërtua me sukses në 3ds Max.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Ndërtimi dështoi.', 'warn');
    } finally {
      buildPending.current = false;
      if (isMountedRef.current) setIsBuilding(false);
    }
  };

  const handleBuildIn3dsMax = () => {
    if (buildPending.current) return;
    if (validationErrors.length) {
      showToast(validationErrors[0], 'warn');
      return;
    }
    // §5.6: Ask confirmation inside WebView2 before replacing an already-built projectId root group
    if (isWebView2Available && builtProjectIds.current.has(projectId)) {
      setConfirmRebuildOpen(true);
      return;
    }
    void executeBuildIn3dsMax();
  };

  const clearWorkspaceOverrides = useCallback(() => {
    setWardrobeOverride(undefined);
    setHallwayOverride(undefined);
    setTvFurnitureOverride(undefined);
    setLinkageDoorOverride(undefined);
    latestWorkspaceConfigRef.current = null;
  }, []);

  const handleBackToHome = useCallback(() => {
    setActiveProjectContext(null);
    clearWorkspaceOverrides();
    setActiveModule('home');
  }, [clearWorkspaceOverrides]);

  const handleSelectModuleFromHome = useCallback(
    (mod: AppModuleKind) => {
      setActiveProjectContext(null);
      clearWorkspaceOverrides();
      setActiveModule(mod);
    },
    [clearWorkspaceOverrides]
  );

  const handleOpenPlacedModule = useCallback(
    (
      vertical: ProjectVerticalKind,
      config: unknown,
      projectId?: string,
      placedId?: string,
      projectName?: string,
      instanceLabel?: string
    ) => {
      clearWorkspaceOverrides();
      setIsProjectManagerOpen(false);

      if (projectId && placedId) {
        setActiveProjectContext({
          projectId,
          instanceId: placedId,
          vertical,
          projectName: projectName ?? 'Projekti',
          instanceLabel: instanceLabel ?? placedId,
        });
      } else {
        setActiveProjectContext(null);
      }

      latestWorkspaceConfigRef.current = structuredClone(config);

      if (vertical === 'kitchen') {
        const cloned = structuredClone(config as KitchenBuildConfig);
        applyConfig(cloned);
        setActiveRun('A');
        setSelectedId(cloned.modulesA[0]?.id ?? null);
        setHostBom(null);
        setIsBomOpen(false);
        setActiveModule('kitchen');
        return;
      }
      setWorkspaceOverrideKey((prev) => prev + 1);
      if (vertical === 'wardrobe') {
        setWardrobeOverride(structuredClone(config as WardrobeConfig));
        setActiveModule('wardrobe');
      } else if (vertical === 'hallway') {
        setHallwayOverride(structuredClone(config as HallwayConfig));
        setActiveModule('hallway');
      } else if (vertical === 'tvFurniture') {
        setTvFurnitureOverride(structuredClone(config as TvFurnitureConfig));
        setActiveModule('tvFurniture');
      } else if (vertical === 'linkageDoor') {
        setLinkageDoorOverride(structuredClone(config as LinkageDoorInput));
        setActiveModule('linkageDoor');
      }
    },
    [applyConfig, clearWorkspaceOverrides]
  );

  const handleSaveAndReturnToProject = useCallback(async () => {
    if (!activeProjectContext) return;
    const { projectId, instanceId, vertical } = activeProjectContext;

    let currentConfig: unknown = null;
    if (vertical === 'kitchen') {
      currentConfig = structuredClone(projectConfig);
    } else {
      currentConfig = structuredClone(latestWorkspaceConfigRef.current);
    }

    if (!currentConfig) {
      if (vertical === 'wardrobe') currentConfig = wardrobeOverride;
      else if (vertical === 'hallway') currentConfig = hallwayOverride;
      else if (vertical === 'tvFurniture') currentConfig = tvFurnitureOverride;
      else if (vertical === 'linkageDoor') currentConfig = linkageDoorOverride;
    }

    try {
      const doc = await projectRepository.get(projectId);
      if (doc) {
        const updatedDoc: ProjectDocument = {
          ...doc,
          updatedAt: new Date().toISOString(),
          revision: (doc.revision || 1) + 1,
          kitchens:
            doc.kitchens?.map((k) =>
              k.id === instanceId ? { ...k, config: currentConfig as KitchenBuildConfig } : k
            ) ?? [],
          wardrobes:
            doc.wardrobes?.map((w) =>
              w.id === instanceId ? { ...w, config: currentConfig as WardrobeConfig } : w
            ) ?? [],
          hallways:
            doc.hallways?.map((h) =>
              h.id === instanceId ? { ...h, config: currentConfig as HallwayConfig } : h
            ) ?? [],
          tvFurnitures:
            doc.tvFurnitures?.map((tv) =>
              tv.id === instanceId ? { ...tv, config: currentConfig as TvFurnitureConfig } : tv
            ) ?? [],
          linkageDoors:
            doc.linkageDoors?.map((ld) =>
              ld.id === instanceId ? { ...ld, config: currentConfig as LinkageDoorInput } : ld
            ) ?? [],
        };
        await projectRepository.save(updatedDoc);
        setActiveProjectDocumentId(projectId);
      }
    } catch (err) {
      console.error('Dështoi ruajtja e instancës në projekt:', err);
    }

    setActiveProjectContext(null);
    clearWorkspaceOverrides();
    setActiveModule('home');
    setIsProjectManagerOpen(true);
  }, [
    activeProjectContext,
    projectConfig,
    wardrobeOverride,
    hallwayOverride,
    tvFurnitureOverride,
    linkageDoorOverride,
    clearWorkspaceOverrides,
  ]);

  const handleCancelAndReturnToProject = useCallback(() => {
    const targetId = activeProjectContext?.projectId;
    setActiveProjectContext(null);
    clearWorkspaceOverrides();
    setActiveModule('home');
    if (targetId) setActiveProjectDocumentId(targetId);
    setIsProjectManagerOpen(true);
  }, [activeProjectContext, clearWorkspaceOverrides]);

  const renderProjectContextBanner = () => {
    if (!activeProjectContext) return null;
    return (
      <div className="bg-blue-950/95 border-b border-blue-500/40 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs z-50 shadow-lg sticky top-0 backdrop-blur-sm shrink-0">
        <div className="flex items-center gap-2 text-blue-200">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-400 animate-pulse shrink-0" />
          <span>
            Po editoni <strong className="text-white font-bold">&quot;{activeProjectContext.instanceLabel}&quot;</strong> brenda projektit <strong className="text-blue-300 font-bold">&quot;{activeProjectContext.projectName}&quot;</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveAndReturnToProject}
            className="flex items-center gap-1.5 px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg shadow transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Ruaj &amp; Kthehu te Projekti</span>
          </button>
          <button
            type="button"
            onClick={handleCancelAndReturnToProject}
            className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium rounded-lg transition-colors cursor-pointer"
          >
            Anulo
          </button>
        </div>
      </div>
    );
  };

  if (activeModule === 'home') {
    return (
      <>
        <ModuleLauncherHome
          onSelectModule={handleSelectModuleFromHome}
          onOpenProjectManager={() => setIsProjectManagerOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
        <ProjectDocumentModal
          isOpen={isProjectManagerOpen}
          onClose={() => setIsProjectManagerOpen(false)}
          onOpenPlacedModule={handleOpenPlacedModule}
        />
        <StudioAndFactorySettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
        />
      </>
    );
  }

  if (activeModule === 'building') {
    return (
      <ErrorBoundary
        resetKey="building"
        fallbackTitle="Hapësira e Ndërtesës LRGX nuk u ngarkua"
        onBackToHome={() => setActiveModule('home')}
      >
        <React.Suspense
          fallback={
            <div className="flex items-center justify-center h-[100dvh] w-screen bg-slate-950 text-slate-100 text-xs">
              Duke ngarkuar Ndërtesën LRGX...
            </div>
          }
        >
          <BuildingWorkspace onBackToHome={() => setActiveModule('home')} />
        </React.Suspense>
      </ErrorBoundary>
    );
  }

  if (activeModule === 'wardrobe') {
    return (
      <div className="flex flex-col h-[100dvh] w-screen overflow-hidden">
        {renderProjectContextBanner()}
        <ErrorBoundary
          resetKey="wardrobe"
          fallbackTitle="Hapësira e Dollapit nuk u ngarkua"
          onBackToHome={handleBackToHome}
        >
          <React.Suspense fallback={<div className="flex items-center justify-center h-[100dvh] w-screen bg-zinc-950 text-zinc-100 text-xs">Duke ngarkuar Dollapin...</div>}>
            <WardrobeWorkspace
              key={`wardrobe-${workspaceOverrideKey}`}
              onBackToHome={handleBackToHome}
              initialConfigOverride={wardrobeOverride}
              onConfigChange={(cfg) => {
                latestWorkspaceConfigRef.current = cfg;
              }}
            />
          </React.Suspense>
        </ErrorBoundary>
      </div>
    );
  }

  if (activeModule === 'hallway') {
    return (
      <div className="flex flex-col h-[100dvh] w-screen overflow-hidden">
        {renderProjectContextBanner()}
        <ErrorBoundary
          resetKey="hallway"
          fallbackTitle="Hapësira e Korridorit nuk u ngarkua"
          onBackToHome={handleBackToHome}
        >
          <React.Suspense fallback={<div className="flex items-center justify-center h-[100dvh] w-screen bg-zinc-950 text-zinc-100 text-xs">Duke ngarkuar Korridorin...</div>}>
            <HallwayWorkspace
              key={`hallway-${workspaceOverrideKey}`}
              onBackToHome={handleBackToHome}
              initialConfigOverride={hallwayOverride}
              onConfigChange={(cfg) => {
                latestWorkspaceConfigRef.current = cfg;
              }}
            />
          </React.Suspense>
        </ErrorBoundary>
      </div>
    );
  }

  if (activeModule === 'tvFurniture') {
    return (
      <div className="flex flex-col h-[100dvh] w-screen overflow-hidden">
        {renderProjectContextBanner()}
        <ErrorBoundary
          resetKey="tvFurniture"
          fallbackTitle="Hapësira e Mobiljes TV nuk u ngarkua"
          onBackToHome={handleBackToHome}
        >
          <React.Suspense fallback={<div className="flex items-center justify-center h-[100dvh] w-screen bg-zinc-950 text-zinc-100 text-xs">Duke ngarkuar Mobiljen TV...</div>}>
            <TvFurnitureWorkspace
              key={`tv-${workspaceOverrideKey}`}
              onBackToHome={handleBackToHome}
              initialConfigOverride={tvFurnitureOverride}
              onConfigChange={(cfg) => {
                latestWorkspaceConfigRef.current = cfg;
              }}
            />
          </React.Suspense>
        </ErrorBoundary>
      </div>
    );
  }

  if (activeModule === 'linkageDoor') {
    return (
      <div className="flex flex-col h-[100dvh] w-screen overflow-hidden">
        {renderProjectContextBanner()}
        <ErrorBoundary
          resetKey="linkageDoor"
          fallbackTitle="Hapësira e Dyer me Xhep nuk u ngarkua"
          onBackToHome={handleBackToHome}
        >
          <React.Suspense fallback={<div className="flex items-center justify-center h-[100dvh] w-screen bg-zinc-950 text-zinc-100 text-xs">Duke ngarkuar Dyer me Xhep...</div>}>
            <LinkageDoorWorkspace
              key={`linkage-${workspaceOverrideKey}`}
              onBackToHome={handleBackToHome}
              initialInputOverride={linkageDoorOverride}
              onConfigChange={(cfg) => {
                latestWorkspaceConfigRef.current = cfg;
              }}
            />
          </React.Suspense>
        </ErrorBoundary>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[100dvh] w-screen bg-zinc-950 text-zinc-100 overflow-y-auto lg:overflow-hidden font-sans antialiased">
      {renderProjectContextBanner()}
      <input
        ref={projectFileInput}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleImportProject(file);
          event.target.value = '';
        }}
      />
      <div aria-live="polite" className="sr-only">
        {toastMessage && toastMessage.type !== 'warn' ? toastMessage.text : ''}
      </div>

      {/* §5.6 In-app rebuild confirmation modal (no window.confirm) */}
      {confirmRebuildOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-5 max-w-md w-full shadow-2xl space-y-3">
            <h2 className="text-sm font-bold text-zinc-100">Rindërtim i skenës ekzistuese</h2>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Projekti me ID <code className="font-mono text-amber-300">{projectId.slice(0, 8)}</code> ekziston tashmë në skenën e 3ds Max. Dëshironi të zëvendësoni grupin ekzistues?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmRebuildOpen(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-zinc-700 text-zinc-300 hover:bg-zinc-800"
              >
                Anulo
              </button>
              <button
                onClick={() => {
                  setConfirmRebuildOpen(false);
                  void executeBuildIn3dsMax();
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white"
              >
                Po, zëvendëso në skenë
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Alert Notification */}
      {toastMessage && (
        <div
          role={toastMessage.type === 'warn' ? 'alert' : undefined}
          className={`fixed top-12 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 pl-4 pr-2 py-2 rounded-lg bg-zinc-900 border shadow-2xl text-xs text-zinc-100 animate-in fade-in slide-in-from-top-4 duration-200 max-w-[90vw] ${
            toastMessage.type === 'warn' ? 'border-amber-500/60' : 'border-blue-500/50'
          }`}
        >
          {toastMessage.type === 'warn' ? (
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          ) : toastMessage.type === 'info' ? (
            <Info className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          <span>{toastMessage.text}</span>
          {toastMessage.action && (
            <button
              onClick={() => {
                const action = toastMessage.action;
                dismissToast();
                action?.onClick();
              }}
              className="ml-1 px-2 py-0.5 rounded border border-zinc-700 text-blue-400 hover:bg-zinc-800 font-semibold"
            >
              {toastMessage.action.label}
            </button>
          )}
          <button
            onClick={dismissToast}
            aria-label="Mbyll njoftimin"
            className="p-1 text-zinc-400 hover:text-zinc-200 rounded"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ZONE A: Top Header & Global Actions */}
      <Header
        layoutShape={layoutShape}
        onUpdateLayoutShape={handleUpdateLayoutShape}
        cornerAB={cornerAB}
        onUpdateCornerAB={setCornerAB}
        cornerAC={cornerAC}
        onUpdateCornerAC={setCornerAC}
        totalRunLengthCm={bomReport.totalRunLengthCm}
        wallLengthCm={wallLengthCm}
        onUpdateWallLength={setWallLengthCm}
        onFitWallFillers={handleFitWallFillers}
        onOpenStretchModal={() => setStretchModalTrigger((n) => n + 1)}
        onEqualizeWidths={handleEqualizeWidths}
        globalHandle={globalHandle}
        onUpdateGlobalHandle={handleUpdateGlobalHandle}
        globalGolaConfig={globalGolaConfig}
        onUpdateGlobalGolaConfig={handleUpdateGlobalGolaConfig}
        globalDoorStyle={globalDoorStyle}
        onUpdateGlobalDoorStyle={handleUpdateGlobalDoorStyle}
        plinthHeightCm={plinthHeightCm}
        onUpdatePlinthHeight={setPlinthHeightCm}
        plinthVariant={plinthVariant}
        onUpdatePlinthVariant={setPlinthVariant}
        worktopThicknessCm={worktopThicknessCm}
        onUpdateWorktopThickness={setWorktopThicknessCm}
        worktopMaterial={worktopMaterial}
        onUpdateWorktopMaterial={setWorktopMaterial}
        backsplashMode={backsplashMode}
        onUpdateBacksplashMode={setBacksplashMode}
        ceilingHeightCm={ceilingHeightCm}
        onUpdateCeilingHeight={setCeilingHeightCm}
        tallDepthCm={tallDepthCm}
        onUpdateTallDepth={handleUpdateTallDepth}
        topBoxEnabled={topBoxEnabled}
        onToggleTopBox={setTopBoxEnabled}
        corniceEnabled={corniceEnabled}
        onToggleCornice={setCorniceEnabled}
        isWebView2Available={isWebView2Available}
        onOpenBridgeConsole={() => setIsBridgeConsoleOpen(true)}
        onSaveProject={handleSaveProject}
        onOpenProject={() => projectFileInput.current?.click()}
        activePresetId={activePresetId}
        customPresets={customPresets}
        onLoadScenario={handleLoadScenario}
        onLoadCustomPreset={handleLoadCustomPreset}
        onSaveCustomPreset={handleSaveCustomPreset}
        onDeleteCustomPreset={handleDeleteCustomPreset}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenHelp={() => setIsHelpOpen(true)}
        canUndo={historyRef.current.past.length > 0 || JSON.stringify(projectConfig) !== historyRef.current.lastKey}
        canRedo={historyRef.current.future.length > 0}
        onBackToHome={() => setActiveModule('home')}
      />

      <RoomPlacementBar moduleType="kitchen" />

      {/* CENTER WORKSPACE: ZONE B & ZONE C */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-visible lg:overflow-hidden p-2 sm:p-2.5 lg:p-3 gap-2 sm:gap-2.5 lg:gap-3">
        {/* ZONE B: Center (Schematic Preview + Timeline Ribbon) */}
        <div className="flex-1 flex flex-col gap-2 sm:gap-2.5 lg:gap-3 overflow-visible lg:overflow-hidden min-w-0 min-h-0">
          <div className="flex-1 min-h-[340px] sm:min-h-[420px] lg:min-h-0">
            <SchematicView
              canonicalParts={bomReport.sceneParts}
              modules={modulesA}
              modulesB={modulesB}
              modulesC={modulesC}
              islands={islands}
              layoutShape={layoutShape}
              cornerAB={cornerAB}
              cornerAC={cornerAC}
              selectedId={selectedId}
              onSelectModule={handleSelectModule}
              wallLengthCm={wallLengthCm}
              plinthHeightCm={plinthHeightCm}
              plinthVariant={plinthVariant}
              worktopThicknessCm={worktopThicknessCm}
              worktopMaterial={worktopMaterial}
              backsplashMode={backsplashMode}
              ceilingHeightCm={ceilingHeightCm}
              topBoxEnabled={topBoxEnabled}
              corniceEnabled={corniceEnabled}
              globalHandle={globalHandle}
              globalGolaConfig={globalGolaConfig}
              globalDoorStyle={globalDoorStyle}
              globalDoorsHidden={globalDoorsHidden}
              globalDoorsOpen={globalDoorsOpen}
              onToggleGlobalDoorsHidden={handleToggleGlobalDoorsHidden}
              onToggleGlobalDoorsOpen={handleToggleGlobalDoorsOpen}
              isInspectorOpen={isInspectorOpen}
              onToggleInspector={() => setIsInspectorOpen((v) => !v)}
              globalMaterial={globalMaterial}
              carcassMaterial={globalCarcassMaterial}
              export2dPdfRef={schematicPdfExportRef}
              lrgxSettings={lrgxSettings}
              lrgxEnabled={lrgxEnabled}
              lrgxKitchenWallIndex={lrgxKitchenWallIndex}
            />
          </div>

          <div className="shrink-0">
            <ModuleTimeline
              layoutShape={layoutShape}
              activeRun={activeRun}
              onSelectRun={setActiveRun}
              modules={currentRunModules}
              islands={islands}
              selectedId={selectedId}
              onSelectModule={handleSelectModule}
              onDuplicateModule={handleDuplicateModule}
              onDeleteModule={handleDeleteModule}
              onMoveModule={handleMoveModule}
              onInsertModule={handleInsertModule}
              onAddIsland={handleAddIsland}
              onDeleteIsland={handleDeleteIsland}
              wallLengthCm={wallLengthCm}
              globalHandle={globalHandle}
              globalGolaConfig={globalGolaConfig}
              globalDoorStyle={globalDoorStyle}
              globalMaterial={globalMaterial}
              globalCarcassMaterial={globalCarcassMaterial}
              tallDepthCm={tallDepthCm}
              plinthHeightCm={plinthHeightCm}
              onApplyStretchRun={handleApplyStretchRun}
              onApplyAutoFillRun={handleApplyAutoFillRun}
              stretchModalTrigger={stretchModalTrigger}
            />
          </div>
        </div>

        {/* ZONE C: Right Sidebar (Selected Module / Island Inspector) */}
        {isInspectorOpen && (
          <div className="w-full lg:w-[328px] xl:w-[372px] 2xl:w-[412px] shrink-0 h-auto lg:h-full max-h-[540px] lg:max-h-none">
            <ModuleInspector
              module={selectedModule}
              selectedIsland={selectedIsland}
              modulesA={modulesA}
              modulesB={modulesB}
              modulesC={modulesC}
              layoutShape={layoutShape}
              islands={islands}
              moduleIndex={selectedIndex}
              totalModules={currentRunModules.length}
              onUpdateModule={handleUpdateModule}
              onUpdateIsland={handleUpdateIsland}
              onDeleteIsland={handleDeleteIsland}
              onDuplicateModule={handleDuplicateModule}
              onDeleteModule={handleDeleteModule}
              onDeselect={() => setSelectedId(null)}
              onApplyMaterialToAll={handleApplyMaterialToAll}
              globalCarcassMaterial={globalCarcassMaterial}
              onApplyCarcassMaterialToAll={handleApplyCarcassMaterialToAll}
              globalHandle={globalHandle}
              globalGolaConfig={globalGolaConfig}
              globalDoorsHidden={globalDoorsHidden}
              globalDoorsOpen={globalDoorsOpen}
              onToggleGlobalDoorsHidden={handleToggleGlobalDoorsHidden}
              onToggleGlobalDoorsOpen={handleToggleGlobalDoorsOpen}
              cooktopOvenDrawerSpec={selectedCooktopOvenSpec}
            />
          </div>
        )}
      </div>

      {/* Persistent validation status */}
      {(() => {
        const nicheIssue = validateHiddenBacksplashNiche(currentRunModules, worktopDepthCm);
        if (!nicheIssue) return null;
        return (
          <div
            role="status"
            className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200"
          >
            <span>{nicheIssue.message}</span>
            <button
              type="button"
              onClick={() => {
                setWorktopDepthCm(nicheIssue.targetWorktopDepthCm);
                showToast(`Banaku i krahut u thellua në ${nicheIssue.targetWorktopDepthCm} cm për kamaret e backsplash-it.`, 'success');
              }}
              className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 text-amber-100 border border-amber-400/50 font-semibold whitespace-nowrap cursor-pointer"
            >
              {nicheIssue.fixLabel}
            </button>
          </div>
        );
      })()}

      {validationErrors.length > 0 ? (
        <div
          role="alert"
          title={validationErrors.join('\n')}
          className="mx-3 mb-2 flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200 select-text"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-px text-red-400" aria-hidden="true" />
          <span>
            <strong>Konfigurimi ka {validationErrors.length} {validationErrors.length === 1 ? 'gabim' : 'gabime'}:</strong>{' '}
            {validationErrors[0]}
            {validationErrors.length > 1 && ` (+${validationErrors.length - 1} të tjera)`}
          </span>
        </div>
      ) : validationWarnings.length > 0 ? (
        <div
          title={validationWarnings.join('\n')}
          className="mx-3 mb-2 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-1.5 text-[11px] text-amber-200/90 select-text"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px text-amber-400" aria-hidden="true" />
          <span>
            <strong>Kujdes ({validationWarnings.length}):</strong> {validationWarnings[0]}
            {validationWarnings.length > 1 && ` (+${validationWarnings.length - 1} të tjera)`}
          </span>
        </div>
      ) : null}

      {/* ZONE D: Bottom Action & Export Bar */}
      <BottomActionToolbar
        totalRunLengthCm={bomReport.totalRunLengthCm}
        baseModulesCount={bomReport.baseModulesCount}
        wallModulesCount={bomReport.wallModulesCount}
        edgeBanding2mmM={bomReport.totalEdgeBandingM}
        worktopAreaM2={bomReport.totalWorktopAreaM2}
        onBuildIn3dsMax={handleBuildIn3dsMax}
        onOpenBom={handleOpenBom}
        onExport2dPdf={handleExport2dSchematicPdf}
        isExporting2dPdf={isExporting2dPdf}
        isBuilding={isBuilding}
        blockedReason={validationErrors[0] ?? null}
      />

      {/* MODALS */}
      <BomModal
        isOpen={isBomOpen}
        onClose={() => setIsBomOpen(false)}
        bom={bomReport}
        selectedModuleId={selectedId}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <StudioAndFactorySettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <BridgeConsoleModal
        isOpen={isBridgeConsoleOpen}
        onClose={() => setIsBridgeConsoleOpen(false)}
        isWebView2Available={isWebView2Available}
        projectId={projectId}
        v2Payload={buildKitchenPayload(projectConfig)}
      />

      <UserGuideModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        onStartTour={() => setIsTourOpen(true)}
      />

      <OnboardingTour
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <LrgxBuildingProvider>
      <AppInner />
    </LrgxBuildingProvider>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FolderPlus,
  Hammer,
  Layers,
  Package,
  Play,
  Plus,
  QrCode,
  Trash2,
  Upload,
  X,
  AlertCircle,
  Lock,
  Unlock,
  Receipt,
} from 'lucide-react';
import { useDialog } from '../../hooks/useDialog';
import { CostingAndQuotePanel } from '../bom/CostingAndQuotePanel';
import { StudioAndFactorySettingsModal } from '../settings/StudioAndFactorySettingsModal';
import { getActiveFactoryProfile } from '../../services/factoryStorage';
import {
  PROJECT_DOCUMENT_SCHEMA,
  type PlacedModule,
  type ProjectDocument,
  type ProjectRotationDeg,
  type ProjectScenePlacement,
  type ProjectVerticalKind,
} from '../../types/projectDocument';
import {
  addModuleToProjectDocument,
  countProjectInstances,
  createEmptyProjectDocument,
  deleteProjectDocument,
  getActiveProjectDocumentId,
  importActiveWorkspacesToProjectDocument,
  listProjectDocuments,
  parseProjectDocument,
  removeModuleFromProjectDocument,
  saveProjectDocument,
  serializeProjectDocument,
  setActiveProjectDocumentId,
  updateModulePlacementInProjectDocument,
} from '../../services/projectDocumentStorage';
import {
  buildProjectPayload,
  collectProjectCuttableParts,
  collectProjectHardwareItems,
  convertThreeYUpToMaxZUp,
} from '../../services/projectBuildRequest';
import { BridgeError, createLocalDispatcher, sendTo3dsMax } from '../../services/maxBridge';
import { runSheetNesting } from '../../services/sheetNestingEngine';
import { exportPanelLabelsToPdf } from '../../services/panelLabelPdf';
import { exportNestingPlanToPdf } from '../../services/nestingVectorPdf';
import { FACTORY_SHEET_PRESETS, type SheetStockConfig } from '../../types/nesting';
import { REFERENCE_SCENARIOS } from '../../config/referenceScenarios';
import { WARDROBE_PRESETS } from '../../config/wardrobePresets';
import { INITIAL_HALLWAY_CONFIG } from '../../config/hallwayPresets';
import { INITIAL_TV_FURNITURE_CONFIG } from '../../config/tvFurniturePresets';
import type { LinkageDoorInput } from '../../types/linkageDoor';
import { ProjectScenePlan2D, computeInstanceBoundingBox } from './ProjectScenePlan2D';

interface ProjectDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPlacedModule: (
    vertical: ProjectVerticalKind,
    config: unknown,
    projectId: string,
    placedId: string,
    projectName?: string,
    instanceLabel?: string
  ) => void;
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

const VERTICAL_LABELS: Record<ProjectVerticalKind, string> = {
  kitchen: 'Kuzhinë',
  wardrobe: 'Dollap',
  hallway: 'Korridor',
  tvFurniture: 'Mobilje TV',
  linkageDoor: 'Dyer me Xhep',
};

const VERTICAL_BADGE_CLASSES: Record<ProjectVerticalKind, string> = {
  kitchen: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  wardrobe: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  hallway: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  tvFurniture: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  linkageDoor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

interface FlattenedPlacedRow {
  vertical: ProjectVerticalKind;
  item: PlacedModule<unknown>;
}

export const ProjectDocumentModal: React.FC<ProjectDocumentModalProps> = ({
  isOpen,
  onClose,
  onOpenPlacedModule,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useDialog(isOpen, onClose, dialogRef);

  const [projects, setProjects] = useState<ProjectDocument[]>([]);
  const [activeDoc, setActiveDoc] = useState<ProjectDocument | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [buildPreviewText, setBuildPreviewText] = useState<string | null>(null);
  const [isBuilding, setIsBuilding] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [projectTab, setProjectTab] = useState<'scene' | 'costing'>('scene');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const activeFactory = useMemo(() => getActiveFactoryProfile(), []);

  const handleToggleLockProject = async () => {
    if (!activeDoc) return;
    if (activeDoc.lockedAt) {
      const updated: ProjectDocument = {
        ...activeDoc,
        lockedAt: undefined,
      };
      await persistActiveDoc(updated, `Projekti "${updated.name}" u zhbllokua për modifikim.`);
    } else {
      const updated: ProjectDocument = {
        ...activeDoc,
        lockedAt: new Date().toISOString(),
      };
      await persistActiveDoc(
        updated,
        `Projekti "${updated.name}" u miratua dhe u kyç.`
      );
    }
  };

  const refreshProjects = useCallback(async (preferredId?: string | null) => {
    setIsLoading(true);
    try {
      const list = await listProjectDocuments();
      setProjects(list);
      const targetId = preferredId ?? getActiveProjectDocumentId();
      const found =
        (targetId ? list.find((d) => d.id === targetId) : undefined) ?? list[0] ?? null;
      setActiveDoc(found);
      if (found) setActiveProjectDocumentId(found.id);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gabim gjatë ngarkimit të projekteve.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setStatusMsg(null);
      setBuildPreviewText(null);
      void refreshProjects();
    }
  }, [isOpen, refreshProjects]);

  const flattenedRows = useMemo<FlattenedPlacedRow[]>(() => {
    if (!activeDoc) return [];
    const rows: FlattenedPlacedRow[] = [];
    for (const item of activeDoc.kitchens ?? []) rows.push({ vertical: 'kitchen', item });
    for (const item of activeDoc.wardrobes ?? []) rows.push({ vertical: 'wardrobe', item });
    for (const item of activeDoc.hallways ?? []) rows.push({ vertical: 'hallway', item });
    for (const item of activeDoc.tvFurnitures ?? []) rows.push({ vertical: 'tvFurniture', item });
    for (const item of activeDoc.linkageDoors ?? []) rows.push({ vertical: 'linkageDoor', item });
    return rows;
  }, [activeDoc]);

  const projectCuttableParts = useMemo(() => {
    if (!activeDoc) return [];
    try {
      return collectProjectCuttableParts(activeDoc, activeFactory);
    } catch {
      return [];
    }
  }, [activeDoc, activeFactory]);

  const projectHardwareItems = useMemo(() => {
    if (!activeDoc) return [];
    try {
      return collectProjectHardwareItems(activeDoc);
    } catch {
      return [];
    }
  }, [activeDoc]);

  const nestingSummary = useMemo(() => {
    if (projectCuttableParts.length === 0) return null;
    try {
      const sheetConfig: SheetStockConfig = {
        sheetLengthMm: FACTORY_SHEET_PRESETS[0].lengthMm,
        sheetWidthMm: FACTORY_SHEET_PRESETS[0].widthMm,
        trimMarginMm: FACTORY_SHEET_PRESETS[0].trimMarginMm,
        sawKerfMm: FACTORY_SHEET_PRESETS[0].sawKerfMm,
        respectGrain: true,
      };
      const plan = runSheetNesting(projectCuttableParts, sheetConfig);
      const byMaterial: Record<string, { sheets: number; efficiency: number }> = {};
      for (const sh of plan.sheets) {
        const mat = `${sh.materialKey} (${sh.thicknessMm}mm)`;
        if (!byMaterial[mat]) {
          byMaterial[mat] = { sheets: 0, efficiency: sh.efficiencyPct };
        }
        byMaterial[mat].sheets += 1;
        byMaterial[mat].efficiency = Math.round((byMaterial[mat].efficiency + sh.efficiencyPct) / 2);
      }
      const summaryText = Object.entries(byMaterial)
        .map(([mat, data]) => `${mat}: ${data.sheets} fletë (${data.efficiency}%)`)
        .join(' · ');
      const nonSheetCount = plan.nonSheetParts?.length ?? 0;
      return {
        summaryText: summaryText || '0 fletë druri',
        totalSheets: plan.sheets.length,
        partsCount: plan.totalPartsPlaced,
        nonSheetCount,
        overallEfficiencyPct: plan.overallEfficiencyPct,
      };
    } catch {
      return null;
    }
  }, [projectCuttableParts]);

  const projectNestingPlan = useMemo(() => {
    return runSheetNesting(projectCuttableParts, {
      sheetLengthMm: activeFactory.sheetLengthMm,
      sheetWidthMm: activeFactory.sheetWidthMm,
      trimMarginMm: activeFactory.trimMarginMm,
      sawKerfMm: activeFactory.sawKerfMm,
      respectGrain: true,
    });
  }, [projectCuttableParts, activeFactory]);

  const persistActiveDoc = useCallback(async (nextDoc: ProjectDocument, infoText?: string) => {
    try {
      const saved = await saveProjectDocument(nextDoc);
      setActiveDoc(saved);
      setActiveProjectDocumentId(saved.id);
      const list = await listProjectDocuments();
      setProjects(list);
      if (infoText) {
        setStatusMsg({ type: 'success', text: infoText });
      }
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Ruajtja në IndexedDB dështoi.',
      });
    }
  }, []);

  if (!isOpen) return null;

  const handleCreateEmptyProject = async () => {
    const doc = createEmptyProjectDocument(newProjectName.trim() || undefined);
    setNewProjectName('');
    await persistActiveDoc(doc, `Projekti "${doc.name}" u krijua në IndexedDB.`);
  };

  const handleImportActiveWorkspaces = async () => {
    const targetName =
      newProjectName.trim() || activeDoc?.name || 'Projekti i Unifikuar (Workspace-et Aktive)';
    const imported = importActiveWorkspacesToProjectDocument(targetName);
    const baseDoc =
      activeDoc ??
      projects.find((p) => p.name === targetName) ??
      (projects.length > 0 && !newProjectName.trim() ? projects[0] : null);

    const targetDoc: ProjectDocument = baseDoc
      ? {
          ...baseDoc,
          name: targetName,
          kitchens: imported.kitchens,
          wardrobes: imported.wardrobes,
          hallways: imported.hallways,
          tvFurnitures: imported.tvFurnitures,
          linkageDoors: imported.linkageDoors,
          updatedAt: new Date().toISOString(),
        }
      : imported;

    setNewProjectName('');
    const count = countProjectInstances(targetDoc);
    await persistActiveDoc(
      targetDoc,
      count > 0
        ? `U përditësuan ${count} module aktive në projektin "${targetDoc.name}".`
        : 'Nuk u gjetën projekte aktive të ruajtura më parë.'
    );
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProjectDocument(id);
    setStatusMsg({ type: 'info', text: 'Projekti u fshi nga IndexedDB.' });
    await refreshProjects(null);
  };

  const handleAddVerticalInstance = async (vertical: ProjectVerticalKind) => {
    const baseDoc = activeDoc ?? createEmptyProjectDocument('Vila / Projekti i Unifikuar');
    let nextDoc: ProjectDocument;
    if (vertical === 'kitchen') {
      nextDoc = addModuleToProjectDocument(baseDoc, 'kitchen', REFERENCE_SCENARIOS[0].config);
    } else if (vertical === 'wardrobe') {
      nextDoc = addModuleToProjectDocument(baseDoc, 'wardrobe', WARDROBE_PRESETS[0].buildConfig());
    } else if (vertical === 'hallway') {
      nextDoc = addModuleToProjectDocument(baseDoc, 'hallway', INITIAL_HALLWAY_CONFIG);
    } else if (vertical === 'tvFurniture') {
      nextDoc = addModuleToProjectDocument(baseDoc, 'tvFurniture', INITIAL_TV_FURNITURE_CONFIG);
    } else {
      nextDoc = addModuleToProjectDocument(baseDoc, 'linkageDoor', DEFAULT_LINKAGE_INPUT);
    }
    await persistActiveDoc(nextDoc, `U shtua ${VERTICAL_LABELS[vertical]} në skenë.`);
  };

  const handlePlacementChange = async (
    vertical: ProjectVerticalKind,
    placedId: string,
    patch: { label?: string; placement?: ProjectScenePlacement }
  ) => {
    if (!activeDoc) return;
    try {
      const nextDoc = updateModulePlacementInProjectDocument(activeDoc, vertical, placedId, patch);
      await persistActiveDoc(nextDoc);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Pozicionimi është i pavlefshëm.',
      });
    }
  };

  const handleRemoveInstance = async (vertical: ProjectVerticalKind, placedId: string) => {
    if (!activeDoc) return;
    const nextDoc = removeModuleFromProjectDocument(activeDoc, vertical, placedId);
    await persistActiveDoc(nextDoc, 'Moduli u hoq nga skena e projektit.');
  };

  const handleExportJson = () => {
    if (!activeDoc) return;
    try {
      const json = serializeProjectDocument(activeDoc);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeDoc.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}_${activeDoc.id}.3dpanel.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg({ type: 'success', text: 'Projekti u eksportua si JSON.' });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Eksporti JSON dështoi.',
      });
    }
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseProjectDocument(text);
      await persistActiveDoc(parsed, `Projekti "${parsed.name}" u ngarkua në IndexedDB.`);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Skedari JSON nuk është i vlefshëm.',
      });
    }
  };

  const getProjectSheetConfig = (): SheetStockConfig => ({
    sheetLengthMm: activeFactory.sheetLengthMm,
    sheetWidthMm: activeFactory.sheetWidthMm,
    trimMarginMm: activeFactory.trimMarginMm,
    sawKerfMm: activeFactory.sawKerfMm,
    respectGrain: true,
  });

  const handleExportProjectNestingPdf = () => {
    if (!activeDoc || projectCuttableParts.length === 0) {
      setStatusMsg({ type: 'error', text: 'Nuk ka panele drusore për nesting në projekt.' });
      return;
    }
    const sheetConfig = getProjectSheetConfig();
    const plan = runSheetNesting(projectCuttableParts, sheetConfig);
    void exportNestingPlanToPdf(plan, sheetConfig);
    setStatusMsg({
      type: 'success',
      text: `Plani i prerjes së projektit (${plan.sheets.length} fletë) u eksportua në PDF.`,
    });
  };

  const handleExportProjectQrLabels = () => {
    if (!activeDoc || projectCuttableParts.length === 0) {
      setStatusMsg({ type: 'error', text: 'Nuk ka panele për gjenerimin e etiketave QR.' });
      return;
    }
    const sheetConfig = getProjectSheetConfig();
    const plan = runSheetNesting(projectCuttableParts, sheetConfig);
    void exportPanelLabelsToPdf(projectCuttableParts, plan, {
      projectName: activeDoc.name,
    });
    setStatusMsg({
      type: 'success',
      text: `Etiketat QR të projektit u eksportuan në PDF (${plan.sheets.length} fletë).`,
    });
  };

  const handleBuildUnifiedProject = async (demoLocalOnly = false) => {
    if (!activeDoc) return;
    setIsBuilding(true);
    setBuildPreviewText(null);
    try {
      const payload = buildProjectPayload(activeDoc);
      if (demoLocalOnly) {
        const dispatcher = createLocalDispatcher(activeDoc.id);
        const res = dispatcher({
          schema: '3dpanel.msg.v2',
          requestId: crypto.randomUUID(),
          action: 'BUILD_PROJECT',
          sentAt: new Date().toISOString(),
          origin: '3dpanel.local',
          payload,
        });
        setBuildPreviewText(JSON.stringify({ requestSummary: payload.summary, response: res }, null, 2));
        if (res.state === 'DONE') {
          setStatusMsg({
            type: 'success',
            text: `BUILD_PROJECT (DEMO): ${res.result?.verticalCount ?? payload.entries.length} instanca (${payload.summary.totalModules} module, units="mm", det=+1).`,
          });
        } else {
          setStatusMsg({
            type: 'error',
            text: res.error?.message ?? 'BUILD_PROJECT dështoi.',
          });
        }
        return;
      }

      const res = await sendTo3dsMax('BUILD_PROJECT', payload);
      setBuildPreviewText(JSON.stringify({ requestSummary: payload.summary, response: res }, null, 2));
      setStatusMsg({
        type: 'success',
        text: `Projekti u ndërtua në 3ds Max (${payload.entries.length} instanca në mm, Z-up).`,
      });
    } catch (err) {
      if (err instanceof BridgeError && err.code === 'HOST_UNAVAILABLE') {
        const payload = buildProjectPayload(activeDoc);
        const dispatcher = createLocalDispatcher(activeDoc.id);
        const demoRes = dispatcher({
          schema: '3dpanel.msg.v2',
          requestId: crypto.randomUUID(),
          action: 'BUILD_PROJECT',
          sentAt: new Date().toISOString(),
          origin: '3dpanel.local',
          payload,
        });
        setBuildPreviewText(
          JSON.stringify({ requestSummary: payload.summary, demoResponse: demoRes }, null, 2)
        );
        setStatusMsg({
          type: 'info',
          text: `3ds Max nuk është i lidhur (DEMO): BUILD_PROJECT validuar me sukses (${payload.entries.length} instanca në mm, Z-up det=+1).`,
        });
      } else {
        setStatusMsg({
          type: 'error',
          text: err instanceof Error ? err.message : 'BUILD_PROJECT dështoi.',
        });
      }
    } finally {
      setIsBuilding(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-doc-dialog-title"
        tabIndex={-1}
        className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl w-full max-w-7xl w-[95vw] h-[90vh] max-h-[92vh] flex flex-col overflow-hidden text-zinc-100"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleImportJson(file);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="px-5 py-3.5 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 id="project-doc-dialog-title" className="text-sm sm:text-base font-bold truncate">
                  Projekti i Unifikuar (Multi-Dhomë &amp; IndexedDB)
                </h2>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  v2.12.0 · mm / Z-up
                </span>
              </div>
              <p className="text-xs text-zinc-400 truncate">
                Menaxho disa kuzhina, dollapë, korridore, mobilje TV dhe dyer me xhep në një skenë të vetme 3D.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Mbyll dritaren e projektit të unifikuar"
            className="p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status banner */}
        {statusMsg && (
          <div
            className={`mx-4 mt-3 px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
              statusMsg.type === 'error'
                ? 'bg-red-500/10 border-red-500/40 text-red-200'
                : statusMsg.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                  : 'bg-blue-500/10 border-blue-500/40 text-blue-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMsg.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              )}
              <span>{statusMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              className="text-zinc-400 hover:text-zinc-100"
              aria-label="Mbyll mesazhin"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Sidebar: Saved ProjectDocuments */}
          <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-zinc-800 bg-zinc-950/50 p-3 flex flex-col gap-3 shrink-0 overflow-y-auto max-h-60 lg:max-h-none">
            <div className="space-y-2">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block">
                Krijo ose Importo Projekt
              </label>
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="Emri (p.sh. Vila Durrës)"
                className="w-full px-2.5 py-1.5 text-xs bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-blue-500"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCreateEmptyProject()}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Projekt i Ri</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleImportActiveWorkspaces()}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg border border-zinc-700"
                  title="Sill projektet e ruajtura nga Workspace-et aktive"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Sill Aktive</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg border border-zinc-800"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Ngarko Projekt (.json)</span>
              </button>
            </div>

            <div className="border-t border-zinc-800 pt-2 flex-1 min-h-0 flex flex-col gap-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                <span>Projektet në IndexedDB</span>
                <span>{projects.length}</span>
              </div>

              {isLoading ? (
                <div className="text-xs text-zinc-400 py-4 text-center">Duke ngarkuar...</div>
              ) : projects.length === 0 ? (
                <div className="text-xs text-zinc-500 py-4 text-center border border-dashed border-zinc-800 rounded-lg px-2">
                  Ende nuk ka projekte të unifikuara. Klikoni &quot;Projekt i Ri&quot; ose &quot;Sill Aktive&quot;.
                </div>
              ) : (
                <div className="space-y-1.5 overflow-y-auto">
                  {projects.map((p) => {
                    const isSelected = activeDoc?.id === p.id;
                    const count = countProjectInstances(p);
                    return (
                      <div
                        key={p.id}
                        className={`p-2 rounded-lg border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-600/15 border-blue-500/50 text-zinc-100'
                            : 'bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                        }`}
                        onClick={() => {
                          setActiveDoc(p);
                          setActiveProjectDocumentId(p.id);
                        }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{p.name}</div>
                          <div className="text-[11px] text-zinc-400">
                            {count} {count === 1 ? 'modul' : 'module'} · {p.id.slice(0, 10)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteProject(p.id);
                          }}
                          aria-label={`Fshi projektin ${p.name}`}
                          className="p-1 text-zinc-500 hover:text-red-400 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>

          {/* Main Area: Active ProjectDocument Details */}
          <div className="flex-1 min-w-0 flex flex-col overflow-y-auto p-4 gap-4">
            {!activeDoc ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 border border-dashed border-zinc-800 rounded-xl bg-zinc-950/30">
                <Box className="w-10 h-10 text-zinc-600 mb-3" />
                <div className="text-sm font-semibold text-zinc-200">
                  Zgjidhni ose krijoni një ProjectDocument
                </div>
                <p className="text-xs text-zinc-400 max-w-md mt-1">
                  Një dokument i unifikuar ruan disa kuzhina, dollapë, korridore, mobilje TV dhe dyer me xhep në IndexedDB dhe i eksporton së bashku në 3ds Max.
                </p>
              </div>
            ) : (
              <>
                {/* Project Header & Add Modules */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-950/60 border border-zinc-800 rounded-xl p-3">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <input
                      type="text"
                      aria-label="Emri i projektit të unifikuar"
                      value={activeDoc.name}
                      onChange={(e) => {
                        const updated = { ...activeDoc, name: e.target.value };
                        setActiveDoc(updated);
                      }}
                      onBlur={() => {
                        if (activeDoc.name.trim()) {
                          void persistActiveDoc(activeDoc);
                        }
                      }}
                      className="px-2.5 py-1.5 text-sm font-bold bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:border-blue-500 min-w-[200px] flex-1 max-w-sm"
                    />
                    <span className="text-xs text-zinc-400 whitespace-nowrap">
                      {flattenedRows.length} instanca · {projectCuttableParts.length} panele prerjeje
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {/* Mirato / Kyç Projektin */}
                    <button
                      type="button"
                      onClick={() => void handleToggleLockProject()}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                        activeDoc.lockedAt
                          ? 'bg-amber-950/70 border-amber-500/60 text-amber-300 hover:bg-amber-900/80'
                          : 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300 hover:bg-emerald-900/80'
                      }`}
                      data-testid="project-lock-btn"
                    >
                      {activeDoc.lockedAt ? (
                        <>
                          <Lock className="w-3.5 h-3.5 text-amber-400" />
                          <span>I Kyçur (Rev. {activeDoc.revision ?? 1})</span>
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Mirato &amp; Kyç Projektin</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg border border-zinc-700"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Eksporto JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportProjectNestingPdf}
                      disabled={projectCuttableParts.length === 0}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 rounded-lg border border-zinc-700"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>Nesting PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportProjectQrLabels}
                      disabled={projectCuttableParts.length === 0}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 rounded-lg border border-zinc-700"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Etiketa QR</span>
                    </button>
                  </div>
                </div>

                {/* Unified Project Sub-Tabs */}
                <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-950/40 px-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setProjectTab('scene')}
                    className={`flex items-center gap-1.5 pb-2 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      projectTab === 'scene'
                        ? 'border-blue-500 text-blue-400'
                        : 'border-transparent text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Planimetria &amp; Dhomat ({flattenedRows.length} instanca)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProjectTab('costing')}
                    className={`flex items-center gap-1.5 pb-2 px-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      projectTab === 'costing'
                        ? 'border-blue-500 text-blue-400'
                        : 'border-transparent text-zinc-400 hover:text-zinc-200'
                    }`}
                    data-testid="project-costing-tab-btn"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>Kostoja &amp; Preventivi i Gjithë Banesës</span>
                  </button>
                </div>

                {projectTab === 'costing' ? (
                  <div className="p-2">
                    <CostingAndQuotePanel
                      projectName={activeDoc.name}
                      parts={projectCuttableParts}
                      nestingResult={projectNestingPlan}
                      hardwareItems={projectHardwareItems}
                      onOpenSettings={() => setIsSettingsOpen(true)}
                    />
                  </div>
                ) : (
                  <>

                {/* Live Nesting Summary Strip */}
                {nestingSummary && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-emerald-500/30 text-xs text-zinc-300 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="truncate">
                        <strong>Nesting Live (1:N):</strong> {nestingSummary.summaryText} · Gjithsej: {nestingSummary.partsCount} panele drusore
                        {nestingSummary.nonSheetCount > 0 && ` (+${nestingSummary.nonSheetCount} pjesë kuarc/xham/profile)`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono font-semibold border border-emerald-500/30">
                        {nestingSummary.totalSheets} {nestingSummary.totalSheets === 1 ? 'fletë' : 'fletë'} ({nestingSummary.overallEfficiencyPct}% shfrytëzim)
                      </span>
                    </div>
                  </div>
                )}

                {/* Add Vertical Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-zinc-400">Shto në skenë:</span>
                  {(['kitchen', 'wardrobe', 'hallway', 'tvFurniture', 'linkageDoor'] as ProjectVerticalKind[]).map(
                    (vert) => (
                      <button
                        key={vert}
                        type="button"
                        onClick={() => void handleAddVerticalInstance(vert)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700"
                      >
                        <Plus className="w-3 h-3 text-blue-400" />
                        <span>{VERTICAL_LABELS[vert]}</span>
                      </button>
                    )
                  )}
                </div>

                {/* 2D Planimetry & Auto-Align (Visible immediately without scroll) */}
                <ProjectScenePlan2D
                  document={activeDoc}
                  onAutoAlign={() => {
                    let currentX = 0;
                    const nextDoc: ProjectDocument = structuredClone(activeDoc);
                    if (nextDoc.kitchens) {
                      nextDoc.kitchens = nextDoc.kitchens.map((item) => {
                        const dim = computeInstanceBoundingBox('kitchen', item.config);
                        const placed = { ...item, placement: { ...item.placement, xMm: currentX, zMm: 0 } };
                        currentX += dim.widthMm + 500;
                        return placed;
                      });
                    }
                    if (nextDoc.wardrobes) {
                      nextDoc.wardrobes = nextDoc.wardrobes.map((item) => {
                        const dim = computeInstanceBoundingBox('wardrobe', item.config);
                        const placed = { ...item, placement: { ...item.placement, xMm: currentX, zMm: 0 } };
                        currentX += dim.widthMm + 500;
                        return placed;
                      });
                    }
                    if (nextDoc.hallways) {
                      nextDoc.hallways = nextDoc.hallways.map((item) => {
                        const dim = computeInstanceBoundingBox('hallway', item.config);
                        const placed = { ...item, placement: { ...item.placement, xMm: currentX, zMm: 0 } };
                        currentX += dim.widthMm + 500;
                        return placed;
                      });
                    }
                    if (nextDoc.tvFurnitures) {
                      nextDoc.tvFurnitures = nextDoc.tvFurnitures.map((item) => {
                        const dim = computeInstanceBoundingBox('tvFurniture', item.config);
                        const placed = { ...item, placement: { ...item.placement, xMm: currentX, zMm: 0 } };
                        currentX += dim.widthMm + 500;
                        return placed;
                      });
                    }
                    if (nextDoc.linkageDoors) {
                      nextDoc.linkageDoors = nextDoc.linkageDoors.map((item) => {
                        const dim = computeInstanceBoundingBox('linkageDoor', item.config);
                        const placed = { ...item, placement: { ...item.placement, xMm: currentX, zMm: 0 } };
                        currentX += dim.widthMm + 500;
                        return placed;
                      });
                    }
                    void persistActiveDoc(nextDoc, 'Dhomat u rreshtuan automatikisht me hapësirë 500mm.');
                  }}
                />

                {/* Placed Modules Table */}
                {flattenedRows.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-400 border border-dashed border-zinc-800 rounded-xl">
                    Ky projekt është bosh. Shtoni një modul më sipër ose klikoni &quot;Sill Aktive&quot;.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {flattenedRows.map(({ vertical, item }) => {
                      const maxCoords = convertThreeYUpToMaxZUp(item.placement);
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${VERTICAL_BADGE_CLASSES[vertical]}`}
                              >
                                {VERTICAL_LABELS[vertical]}
                              </span>
                              <input
                                type="text"
                                aria-label={`Emërtimi i ${item.label}`}
                                value={item.label}
                                onChange={(e) =>
                                  void handlePlacementChange(vertical, item.id, {
                                    label: e.target.value,
                                  })
                                }
                                className="px-2 py-1 text-xs font-semibold bg-zinc-900 border border-zinc-700 rounded text-zinc-100 focus:outline-none focus:border-blue-500 min-w-[160px]"
                              />
                              <span className="text-[11px] font-mono text-zinc-400 hidden sm:inline">
                                Max Z-up: ({maxCoords.xMm}, {maxCoords.yMm}, {maxCoords.zMm}) mm ·{' '}
                                {maxCoords.rotationZDeg}°
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenPlacedModule(
                                    vertical,
                                    item.config,
                                    activeDoc.id,
                                    item.id,
                                    activeDoc.name,
                                    item.label
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 rounded-lg"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Hap në Workspace</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveInstance(vertical, item.id)}
                                aria-label={`Hiq ${item.label}`}
                                className="p-1.5 text-zinc-400 hover:text-red-400 hover:bg-zinc-900 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <label className="text-[11px] text-zinc-400 flex flex-col gap-1">
                              <span>Majtas / Djathtas (X, mm)</span>
                              <input
                                type="number"
                                aria-label="X (Three Y-up, mm) - Majtas / Djathtas (X, mm)"
                                step={100}
                                value={item.placement.xMm}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (!Number.isFinite(v)) return;
                                  void handlePlacementChange(vertical, item.id, {
                                    placement: { ...item.placement, xMm: v },
                                  });
                                }}
                                className="px-2 py-1 text-xs font-mono bg-zinc-900 border border-zinc-700 rounded text-zinc-100"
                              />
                            </label>
                            <label className="text-[11px] text-zinc-400 flex flex-col gap-1">
                              <span>Lartësia nga dyshemeja (Y, mm)</span>
                              <input
                                type="number"
                                aria-label="Y lartësi (Three Y-up, mm) - Lartësia nga dyshemeja (Y, mm)"
                                step={50}
                                value={item.placement.yMm}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (!Number.isFinite(v)) return;
                                  void handlePlacementChange(vertical, item.id, {
                                    placement: { ...item.placement, yMm: v },
                                  });
                                }}
                                className="px-2 py-1 text-xs font-mono bg-zinc-900 border border-zinc-700 rounded text-zinc-100"
                              />
                            </label>
                            <label className="text-[11px] text-zinc-400 flex flex-col gap-1">
                              <span>Para / Prapa (Z, mm)</span>
                              <input
                                type="number"
                                aria-label="Z thellësi (Three Y-up, mm) - Para / Prapa (Z, mm)"
                                step={100}
                                value={item.placement.zMm}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (!Number.isFinite(v)) return;
                                  void handlePlacementChange(vertical, item.id, {
                                    placement: { ...item.placement, zMm: v },
                                  });
                                }}
                                className="px-2 py-1 text-xs font-mono bg-zinc-900 border border-zinc-700 rounded text-zinc-100"
                              />
                            </label>
                            <label className="text-[11px] text-zinc-400 flex flex-col gap-1">
                              <span>Rrotullim (deg)</span>
                              <select
                                value={item.placement.rotationDeg}
                                onChange={(e) => {
                                  const rot = Number(e.target.value) as ProjectRotationDeg;
                                  void handlePlacementChange(vertical, item.id, {
                                    placement: { ...item.placement, rotationDeg: rot },
                                  });
                                }}
                                className="px-2 py-1 text-xs font-mono bg-zinc-900 border border-zinc-700 rounded text-zinc-100"
                              >
                                <option value={0}>0°</option>
                                <option value={90}>90°</option>
                                <option value={180}>180°</option>
                                <option value={270}>270°</option>
                              </select>
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Collapsible Technical Details & Debug 3ds Max */}
                <details className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 text-xs text-zinc-300">
                  <summary className="font-semibold cursor-pointer text-blue-400 hover:text-blue-300 flex items-center gap-2">
                    <span>&lt;/&gt; Detaje Teknike &amp; Debug 3ds Max</span>
                  </summary>
                  <div className="mt-3 space-y-3 pt-3 border-t border-zinc-800">
                    <div className="text-zinc-400">
                      Transformimi 3ds Max: <code className="font-mono text-zinc-200">(Max.X, Max.Y, Max.Z) = (xMm, -zMm, yMm)</code> · <code className="font-mono text-emerald-300">det = +1</code>
                    </div>
                    {buildPreviewText && (
                      <pre className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-emerald-300 max-h-40 overflow-auto">
                        {buildPreviewText}
                      </pre>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!activeDoc || flattenedRows.length === 0 || isBuilding}
                        onClick={() => void handleBuildUnifiedProject(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 rounded-lg border border-zinc-700"
                      >
                        <Play className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Testo BUILD_PROJECT (DEMO)</span>
                      </button>
                    </div>
                  </div>
                </details>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 bg-zinc-950 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-zinc-400">
            Skena 3D e Unifikuar · 1:N Modular &amp; Nesting
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!activeDoc || flattenedRows.length === 0 || isBuilding}
              onClick={() => void handleBuildUnifiedProject(false)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white rounded-lg"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Ndërto të Gjitha në 3ds Max</span>
            </button>
          </div>
        </div>
      </div>

      <StudioAndFactorySettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { pdfSaveSpy } = vi.hoisted(() => ({
  pdfSaveSpy: vi.fn(),
}));

vi.mock('jspdf', async () => {
  const actual = await vi.importActual<typeof import('jspdf')>('jspdf');
  const RealJsPDF = actual.jsPDF;
  function MockJsPDF(...args: ConstructorParameters<typeof actual.jsPDF>) {
    const doc = new RealJsPDF(...args);
    doc.save = ((...sArgs: unknown[]) => {
      pdfSaveSpy(...sArgs);
      return doc;
    }) as typeof doc.save;
    return doc;
  }
  return {
    ...actual,
    jsPDF: MockJsPDF,
  };
});

import App from '../src/App';
import { ModuleLauncherHome } from '../src/components/ModuleLauncherHome';
import { ProjectDocumentModal } from '../src/components/project/ProjectDocumentModal';
import {
  ProjectScenePlan2D,
  checkBoxesCollision,
  extractProjectBoxes,
} from '../src/components/project/ProjectScenePlan2D';
import {
  BUILD_PROJECT_SCHEMA,
  PROJECT_DOCUMENT_SCHEMA,
  type ProjectDocument,
  type ProjectRotationDeg,
} from '../src/types/projectDocument';
import {
  assertValidScenePlacement,
  buildProjectPayload,
  cmToMm,
  collectProjectCuttableParts,
  convertLocalCmBoundsToMm,
  convertMaxZUpToThreeYUp,
  convertThreeYUpToMaxZUp,
} from '../src/services/projectBuildRequest';
import {
  ACTIVE_PROJECT_DOC_ID_KEY,
  MAX_PROJECT_DOC_BYTES,
  PROJECT_DOCS_FALLBACK_KEY,
  addModuleToProjectDocument,
  createEmptyProjectDocument,
  deleteProjectDocument,
  getActiveProjectDocumentId,
  getProjectDocument,
  importActiveWorkspacesToProjectDocument,
  listProjectDocuments,
  parseProjectDocument,
  removeModuleFromProjectDocument,
  saveProjectDocument,
  serializeProjectDocument,
  setActiveProjectDocumentId,
  updateModuleConfigInProjectDocument,
  updateModulePlacementInProjectDocument,
} from '../src/services/projectDocumentStorage';
import { BRIDGE_SCHEMA_REQ, EXPECTED_ORIGIN, createLocalDispatcher } from '../src/services/maxBridge';
import { REFERENCE_SCENARIOS } from '../src/config/referenceScenarios';
import { WARDROBE_PRESETS } from '../src/config/wardrobePresets';
import { INITIAL_HALLWAY_CONFIG } from '../src/config/hallwayPresets';
import { INITIAL_TV_FURNITURE_CONFIG } from '../src/config/tvFurniturePresets';
import { autosaveProject } from '../src/services/projectStorage';
import { autosaveWardrobeProject } from '../src/services/wardrobeStorage';
import { autosaveHallwayProject } from '../src/services/hallwayStorage';
import { autosaveTvFurnitureProject } from '../src/services/tvFurnitureStorage';
import { runSheetNesting } from '../src/services/sheetNestingEngine';
import { FACTORY_SHEET_PRESETS } from '../src/types/nesting';
import { buildPanelLabelsPdfDocument } from '../src/services/panelLabelPdf';
import { exportNestingPlanToPdf } from '../src/services/nestingVectorPdf';
import type { LinkageDoorInput } from '../src/types/linkageDoor';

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

function createMockIndexedDbFactory() {
  const stores = new Map<string, Map<string, unknown>>();
  const createdStores: string[] = [];

  const createRequest = <T,>(executor: () => T) => {
    const req: {
      result: T | undefined;
      error: Error | null;
      onsuccess: ((ev: unknown) => void) | null;
      onerror: ((ev: unknown) => void) | null;
      onupgradeneeded: ((ev: unknown) => void) | null;
    } = {
      result: undefined,
      error: null,
      onsuccess: null,
      onerror: null,
      onupgradeneeded: null,
    };

    queueMicrotask(() => {
      try {
        req.result = executor();
        req.onsuccess?.({});
      } catch (err) {
        req.error = err instanceof Error ? err : new Error(String(err));
        req.onerror?.({});
      }
    });

    return req;
  };

  const factory = {
    open: (_name: string) => {
      const req: {
        result: unknown;
        error: Error | null;
        onsuccess: ((ev: unknown) => void) | null;
        onerror: ((ev: unknown) => void) | null;
        onupgradeneeded: ((ev: unknown) => void) | null;
      } = {
        result: undefined,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
      };

      const db = {
        objectStoreNames: {
          contains: (storeName: string) => stores.has(storeName),
        },
        createObjectStore: (storeName: string) => {
          if (!stores.has(storeName)) {
            stores.set(storeName, new Map());
            createdStores.push(storeName);
          }
          return {};
        },
        transaction: (storeName: string) => ({
          objectStore: () => {
            if (!stores.has(storeName)) stores.set(storeName, new Map());
            const map = stores.get(storeName)!;
            return {
              getAll: () => createRequest(() => Array.from(map.values())),
              get: (key: string) => createRequest(() => map.get(key)),
              put: (val: { id: string }) =>
                createRequest(() => {
                  map.set(val.id, structuredClone(val));
                  return val.id;
                }),
              delete: (key: string) =>
                createRequest(() => {
                  map.delete(key);
                  return undefined;
                }),
            };
          },
        }),
        close: () => undefined,
      };

      req.result = db;
      queueMicrotask(() => {
        req.onupgradeneeded?.({});
        req.onsuccess?.({});
      });

      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;

  return { factory, stores, createdStores };
}

function buildSampleMultiVerticalDoc(): ProjectDocument {
  let doc = createEmptyProjectDocument('Vila Adriatik 1:N');
  doc = addModuleToProjectDocument(
    doc,
    'kitchen',
    structuredClone(REFERENCE_SCENARIOS[0].config),
    'Kuzhina Kryesore',
    { xMm: 0, yMm: 0, zMm: 0, rotationDeg: 0 }
  );
  doc = addModuleToProjectDocument(
    doc,
    'kitchen',
    structuredClone(REFERENCE_SCENARIOS[1].config),
    'Kuzhina e Verës',
    { xMm: 6000, yMm: 0, zMm: -1500, rotationDeg: 90 }
  );
  doc = addModuleToProjectDocument(
    doc,
    'wardrobe',
    WARDROBE_PRESETS[0].buildConfig(),
    'Dollap Matrimonial',
    { xMm: 0, yMm: 3000, zMm: 2000, rotationDeg: 180 }
  );
  doc = addModuleToProjectDocument(
    doc,
    'hallway',
    structuredClone(INITIAL_HALLWAY_CONFIG),
    'Garderobë Hyrje',
    { xMm: -3200, yMm: 0, zMm: 800, rotationDeg: 270 }
  );
  doc = addModuleToProjectDocument(
    doc,
    'tvFurniture',
    structuredClone(INITIAL_TV_FURNITURE_CONFIG),
    'Mobilje TV Salloni',
    { xMm: 2400, yMm: 0, zMm: 3500, rotationDeg: 0 }
  );
  doc = addModuleToProjectDocument(
    doc,
    'linkageDoor',
    structuredClone(DEFAULT_LINKAGE_INPUT),
    'Derë me Xhep Kuzhinë',
    { xMm: 1200, yMm: 0, zMm: 0, rotationDeg: 90 }
  );
  doc = addModuleToProjectDocument(
    doc,
    'linkageDoor',
    { ...DEFAULT_LINKAGE_INPUT, L_clear: 2200, isPocketMode: false },
    'Derë me Xhep Zyrë',
    { xMm: 4800, yMm: 0, zMm: 1200, rotationDeg: 0 }
  );
  return doc;
}

describe('Faza 4 (v2.9.0) — ProjectDocument (1:N) & BUILD_PROJECT (cm -> mm, Y-up -> Z-up)', () => {
  const originalIndexedDbDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');

  beforeEach(() => {
    window.localStorage.clear();
    pdfSaveSpy.mockClear();
  });

  afterEach(() => {
    if (originalIndexedDbDescriptor) {
      Object.defineProperty(globalThis, 'indexedDB', originalIndexedDbDescriptor);
    } else {
      delete (globalThis as Record<string, unknown>).indexedDB;
    }
    vi.restoreAllMocks();
  });

  it('konverton me saktësi cm -> mm dhe Three.js Y-up në 3ds Max Z-up (det = +1) pa pasqyrim', () => {
    expect(cmToMm(72.5)).toBe(725);
    expect(cmToMm(3.8)).toBe(38);
    expect(cmToMm(0)).toBe(0);
    expect(() => cmToMm(Number.NaN)).toThrow();

    const maxCoords = convertThreeYUpToMaxZUp({
      xMm: 1250,
      yMm: 3000,
      zMm: -850,
      rotationDeg: 90,
    });
    expect(maxCoords).toEqual({
      xMm: 1250,
      yMm: 850,
      zMm: 3000,
      rotationZDeg: 90,
      determinant: 1,
    });

    // Normalizimi i -0 në +0
    const zeroMax = convertThreeYUpToMaxZUp({ xMm: 0, yMm: 0, zMm: 0, rotationDeg: 0 });
    expect(Object.is(zeroMax.yMm, -0)).toBe(false);
    expect(zeroMax.yMm).toBe(0);

    // Konvertimi i anasjelltë (round-trip)
    const roundTrip = convertMaxZUpToThreeYUp(maxCoords);
    expect(roundTrip).toEqual({
      xMm: 1250,
      yMm: 3000,
      zMm: -850,
      rotationDeg: 90,
    });

    // Validimi i kufijve lokalë cm -> mm
    expect(
      convertLocalCmBoundsToMm({ x: 10, y: 5, z: 220, w: 180, d: 60, h: 45 })
    ).toEqual({
      xMm: 100,
      yMm: 50,
      zMm: 2200,
      wMm: 1800,
      dMm: 600,
      hMm: 450,
    });

    // Refuzon rrotullimet jo-90° dhe koordinatat NaN
    expect(() =>
      assertValidScenePlacement({
        xMm: 0,
        yMm: 0,
        zMm: 0,
        rotationDeg: 45 as unknown as ProjectRotationDeg,
      })
    ).toThrow();
    expect(() =>
      assertValidScenePlacement({ xMm: Number.POSITIVE_INFINITY, yMm: 0, zMm: 0, rotationDeg: 0 })
    ).toThrow();
  });

  it('ndërton BUILD_PROJECT payload për të 5 vertikalet (1:N = 7 instanca) me units="mm" dhe det=+1', () => {
    const doc = buildSampleMultiVerticalDoc();
    const payload = buildProjectPayload(doc);

    expect(payload.schema).toBe(BUILD_PROJECT_SCHEMA);
    expect(payload.units).toBe('mm');
    expect(payload.coordinateSystem).toBe('3dsMax_Zup_RightHanded');
    expect(payload.axisMapping).toBe('(xMm, -zMm, yMm)');
    expect(payload.determinant).toBe(1);
    expect(payload.summary.totalVerticalInstances).toBe(7);
    expect(payload.summary.countsByVertical).toEqual({
      kitchen: 2,
      wardrobe: 1,
      hallway: 1,
      tvFurniture: 1,
      linkageDoor: 2,
    });
    expect(payload.summary.totalModules).toBeGreaterThan(10);
    expect(payload.summary.totalParts).toBeGreaterThan(40);

    const secondKitchen = payload.entries.find((e) => e.label === 'Kuzhina e Verës');
    expect(secondKitchen?.sourceUnits).toBe('cm');
    expect(secondKitchen?.maxTransform).toEqual({
      xMm: 6000,
      yMm: 1500,
      zMm: 0,
      rotationZDeg: 90,
      determinant: 1,
    });
    expect((secondKitchen?.verticalPayload as { wallLengthMm?: number })?.wallLengthMm).toBe(
      REFERENCE_SCENARIOS[1].config.wallLengthCm * 10
    );

    const wardrobeEntry = payload.entries.find((e) => e.vertical === 'wardrobe');
    expect(wardrobeEntry?.objectsMaxMm?.length).toBeGreaterThan(0);
    expect(wardrobeEntry?.maxTransform).toEqual({
      xMm: 0,
      yMm: -2000,
      zMm: 3000,
      rotationZDeg: 180,
      determinant: 1,
    });

    const emptyDoc = createEmptyProjectDocument('Bosh');
    expect(() => buildProjectPayload(emptyDoc)).toThrow(/asnjë modul/);
  });

  it('grumbullon CuttablePanelPart[] nga të gjitha instancat dhe gjeneron Nesting + QR + PDF pa gabime', async () => {
    const doc = buildSampleMultiVerticalDoc();
    const parts = collectProjectCuttableParts(doc);

    expect(parts.length).toBeGreaterThan(20);
    expect(parts.some((p) => p.moduleLabel.startsWith('[Kuzhina Kryesore]'))).toBe(true);
    expect(parts.some((p) => p.moduleLabel.startsWith('[Kuzhina e Verës]'))).toBe(true);
    expect(parts.some((p) => p.moduleLabel.startsWith('[Dollap Matrimonial]'))).toBe(true);
    expect(parts.some((p) => p.moduleLabel.startsWith('[Garderobë Hyrje]'))).toBe(true);
    expect(parts.some((p) => p.moduleLabel.startsWith('[Mobilje TV Salloni]'))).toBe(true);

    // ID-të e instancave janë të izoluara unikisht
    const uniqueIds = new Set(parts.map((p) => p.id));
    expect(uniqueIds.size).toBe(parts.length);

    const sheetConfig = {
      sheetLengthMm: FACTORY_SHEET_PRESETS[0].lengthMm,
      sheetWidthMm: FACTORY_SHEET_PRESETS[0].widthMm,
      trimMarginMm: FACTORY_SHEET_PRESETS[0].trimMarginMm,
      sawKerfMm: FACTORY_SHEET_PRESETS[0].sawKerfMm,
      respectGrain: true,
    };
    const nesting = runSheetNesting(parts, sheetConfig);
    expect(nesting.sheets.length).toBeGreaterThan(0);
    expect(nesting.oversizedParts).toHaveLength(0);

    const qrPdf = await buildPanelLabelsPdfDocument(parts, nesting, { projectName: doc.name });
    expect(qrPdf.getNumberOfPages()).toBeGreaterThan(0);

    await expect(exportNestingPlanToPdf(nesting, sheetConfig)).resolves.toBeUndefined();
    expect(pdfSaveSpy).toHaveBeenCalledTimes(1);
  });

  it('maxBridge.ts njeh BUILD_PROJECT në HELLO, e proceson me saktësi dhe refuzon gabimet kontraktuale', () => {
    const doc = buildSampleMultiVerticalDoc();
    const payload = buildProjectPayload(doc);
    const dispatch = createLocalDispatcher(doc.id);

    const helloRes = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req_hello_v29',
      origin: EXPECTED_ORIGIN,
      action: 'HELLO',
      payload: {},
    });
    expect(helloRes.state).toBe('DONE');
    expect(helloRes.result?.supportsUnifiedProject).toBe(true);
    expect(helloRes.result?.coordinateMapping).toBe('(xMm, -zMm, yMm)');
    expect((helloRes.result?.actions as string[]) ?? []).toContain('BUILD_PROJECT');

    const buildRes = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req_build_v29',
      origin: EXPECTED_ORIGIN,
      action: 'BUILD_PROJECT',
      payload,
    });
    expect(buildRes.state).toBe('DONE');
    expect(buildRes.result).toMatchObject({
      rootGuid: doc.id,
      units: 'mm',
      determinant: 1,
      axisMapping: '(xMm, -zMm, yMm)',
      verticalCount: 7,
      moduleCount: payload.summary.totalModules,
      partCount: payload.summary.totalParts,
    });

    // PROJECT_NOT_OWNED
    const wrongOwnerRes = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req_wrong_owner',
      origin: EXPECTED_ORIGIN,
      action: 'BUILD_PROJECT',
      payload: { ...payload, projectId: 'other_project_id' },
    });
    expect(wrongOwnerRes.state).toBe('REJECTED');
    expect(wrongOwnerRes.error?.code).toBe('PROJECT_NOT_OWNED');

    // SCHEMA_MISMATCH kur entries është bosh ose units != 'mm'
    const badSchemaRes = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req_bad_schema',
      origin: EXPECTED_ORIGIN,
      action: 'BUILD_PROJECT',
      payload: { ...payload, units: 'cm', entries: [] },
    });
    expect(badSchemaRes.state).toBe('FAILED');
    expect(badSchemaRes.error?.code).toBe('SCHEMA_MISMATCH');

    // OUT_OF_RANGE kur maxTransform ka koordinatë të pavlefshme (null / NaN e serializuar)
    const badTransformRes = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req_bad_transform',
      origin: EXPECTED_ORIGIN,
      action: 'BUILD_PROJECT',
      payload: {
        ...payload,
        entries: [
          {
            ...payload.entries[0],
            maxTransform: { xMm: null as unknown as number, yMm: 0, zMm: 0, rotationZDeg: 0, determinant: 1 },
          },
        ],
      },
    });
    expect(badTransformRes.state).toBe('FAILED');
    expect(badTransformRes.error?.code).toBe('OUT_OF_RANGE');
  });

  it('projectDocumentStorage ruan dhe lexon në IndexedDB (mock) dhe bie në localStorage kur IndexedDB mungon', async () => {
    const mockIdb = createMockIndexedDbFactory();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: mockIdb.factory,
    });

    let doc = buildSampleMultiVerticalDoc();
    const saved = await saveProjectDocument(doc);
    expect(mockIdb.createdStores).toContain('projects');
    expect(mockIdb.stores.get('projects')?.has(saved.id)).toBe(true);

    const fetched = await getProjectDocument(saved.id);
    expect(fetched?.name).toBe('Vila Adriatik 1:N');
    expect(fetched?.kitchens).toHaveLength(2);

    const listed = await listProjectDocuments();
    expect(listed.some((d) => d.id === saved.id)).toBe(true);

    // Përditësim i placement & config + heqje
    const firstKitchenId = saved.kitchens![0].id;
    doc = updateModulePlacementInProjectDocument(saved, 'kitchen', firstKitchenId, {
      label: 'Kuzhina e Rinovuar',
      placement: { xMm: 500, yMm: 0, zMm: 200, rotationDeg: 180 },
    });
    doc = updateModuleConfigInProjectDocument(doc, 'kitchen', firstKitchenId, {
      ...saved.kitchens![0].config,
      wallLengthCm: 360,
    });
    expect(doc.kitchens![0].label).toBe('Kuzhina e Rinovuar');
    expect(doc.kitchens![0].config.wallLengthCm).toBe(360);

    const removed = removeModuleFromProjectDocument(doc, 'kitchen', firstKitchenId);
    expect(removed.kitchens).toHaveLength(1);

    await deleteProjectDocument(saved.id);
    expect(mockIdb.stores.get('projects')?.has(saved.id)).toBe(false);

    // Fallback test kur indexedDB === undefined
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: undefined,
    });

    const fallbackDoc = createEmptyProjectDocument('Fallback Local');
    await saveProjectDocument(fallbackDoc);
    setActiveProjectDocumentId(fallbackDoc.id);
    expect(getActiveProjectDocumentId()).toBe(fallbackDoc.id);
    expect(window.localStorage.getItem(PROJECT_DOCS_FALLBACK_KEY)).toContain('Fallback Local');

    const fallbackList = await listProjectDocuments();
    expect(fallbackList).toHaveLength(1);
    expect(fallbackList[0].id).toBe(fallbackDoc.id);

    // Serializimi / importi JSON v3 dhe mbrojtja nga >5MB ose skemë e gabuar
    const rawJson = serializeProjectDocument(doc);
    const parsed = parseProjectDocument(rawJson);
    expect(parsed.schema).toBe(PROJECT_DOCUMENT_SCHEMA);
    expect(parsed.kitchens).toHaveLength(2);
    expect(() => parseProjectDocument('{"schema":"3dpanel.project.v1","id":"x","name":"y","updatedAt":"z"}')).toThrow();
    expect(() => parseProjectDocument('x'.repeat(MAX_PROJECT_DOC_BYTES + 10))).toThrow();
  });

  it('importActiveWorkspacesToProjectDocument migron projektet aktive të localStorage në 1:N', () => {
    autosaveProject(REFERENCE_SCENARIOS[0].config);
    autosaveWardrobeProject(WARDROBE_PRESETS[0].buildConfig());
    autosaveHallwayProject(INITIAL_HALLWAY_CONFIG);
    autosaveTvFurnitureProject(INITIAL_TV_FURNITURE_CONFIG);

    const migrated = importActiveWorkspacesToProjectDocument('Migrimi Im');
    expect(migrated.name).toBe('Migrimi Im');
    expect(migrated.kitchens).toHaveLength(1);
    expect(migrated.wardrobes).toHaveLength(1);
    expect(migrated.hallways).toHaveLength(1);
    expect(migrated.tvFurnitures).toHaveLength(1);

    // Pozicionet e ndara me hap 4500 mm në X
    expect(migrated.kitchens![0].placement.xMm).toBe(0);
    expect(migrated.wardrobes![0].placement.xMm).toBe(4500);
    expect(migrated.hallways![0].placement.xMm).toBe(9000);
    expect(migrated.tvFurnitures![0].placement.xMm).toBe(13500);
  });

  it('UI E2E: hap Projekti i Unifikuar (1:N) nga Home, shton disa vertikale, konverton Z-up, ekzekuton BUILD_PROJECT (DEMO) dhe hap modulin në Workspace', async () => {
    const mockIdb = createMockIndexedDbFactory();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: mockIdb.factory,
    });

    const onSelectModule = vi.fn();
    const onOpenManager = vi.fn();
    const { unmount } = render(
      <ModuleLauncherHome
        onSelectModule={onSelectModule}
        onOpenProjectManager={onOpenManager}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Projekti i Unifikuar \(1:N\)/i }));
    expect(onOpenManager).toHaveBeenCalledTimes(1);
    unmount();

    // Testojmë rrjedhën e plotë brenda App.tsx
    render(<App />);

    // Hapim modalin e Projektit të Unifikuar nga Home
    fireEvent.click(screen.getByRole('button', { name: /Projekti i Unifikuar \(1:N\)/i }));
    await screen.findByRole('dialog');

    // Krijojmë projekt të ri
    const nameInput = screen.getByPlaceholderText(/Vila Durrës/i);
    fireEvent.change(nameInput, { target: { value: 'Apartament Blloku' } });
    fireEvent.click(screen.getByRole('button', { name: /Projekt i Ri/i }));

    await screen.findByDisplayValue('Apartament Blloku');

    // Shtojmë 2× Kuzhinë + 1× Mobilje TV + 1× Dyer me Xhep (1:N)
    fireEvent.click(screen.getByRole('button', { name: /^Kuzhinë$/i }));
    await screen.findByDisplayValue('Kuzhinë #1');

    fireEvent.click(screen.getByRole('button', { name: /^Kuzhinë$/i }));
    await screen.findByDisplayValue('Kuzhinë #2');

    fireEvent.click(screen.getByRole('button', { name: /^Mobilje TV$/i }));
    await screen.findByDisplayValue('Mobilje TV #1');

    fireEvent.click(screen.getByRole('button', { name: /^Dyer me Xhep$/i }));
    await screen.findByDisplayValue('Dyer me Xhep #1');

    // Ndryshojmë koordinatën Z (Three.js Y-up) të instancës së parë dhe verifikojmë readout Z-up (-zMm)
    const zInputs = screen.getAllByLabelText(/Z thellësi \(Three Y-up, mm\)/i);
    fireEvent.change(zInputs[0], { target: { value: '-1200' } });
    await waitFor(() => {
      expect(screen.getByText(/Max Z-up: \(0, 1200, 0\) mm/i)).toBeTruthy();
    });

    // Ekzekutojmë Testo BUILD_PROJECT (DEMO) nga paneli i palosshëm teknik
    fireEvent.click(screen.getByText(/Detaje Teknike & Debug 3ds Max/i));
    fireEvent.click(screen.getByRole('button', { name: /Testo BUILD_PROJECT \(DEMO\)/i }));
    await waitFor(() => {
      expect(screen.getByText(/BUILD_PROJECT \(DEMO\): 4 instanca/i)).toBeTruthy();
    });

    // Klikojmë "Hap në Workspace" te instanca e Mobilje TV (#3) dhe verifikojmë hapjen e saj
    const openBtns = screen.getAllByRole('button', { name: /Hap në Workspace/i });
    fireEvent.click(openBtns[2]);

    await waitFor(() => {
      expect(document.title).toContain('Mobilje TV');
    });
  });

  it('refuzon BUILD_PROJECT kur një vertikal i brendshëm ka konfigurim të pavlefshëm', () => {
    let invalidLinkageDoc = createEmptyProjectDocument('Test Invalid');
    invalidLinkageDoc = addModuleToProjectDocument(
      invalidLinkageDoc,
      'linkageDoor',
      { ...DEFAULT_LINKAGE_INPUT, L_clear: -100 },
      'Derë e Pavlefshme'
    );
    expect(() => buildProjectPayload(invalidLinkageDoc)).toThrow(/pozitive/i);

    let invalidKitchenDoc = createEmptyProjectDocument('Kuzhinë e Pavlefshme');
    invalidKitchenDoc = addModuleToProjectDocument(
      invalidKitchenDoc,
      'kitchen',
      {
        ...REFERENCE_SCENARIOS[0].config,
        modulesA: REFERENCE_SCENARIOS[0].config.modulesA.map((m, idx) =>
          idx === 0 ? { ...m, widthCm: 5 } : m
        ),
      },
      'Kuzhinë e Pavlefshme'
    );
    expect(() => buildProjectPayload(invalidKitchenDoc)).toThrow();

    // Dispatcher refuzon gjithashtu payload-in nëse futet një dollap me wallLengthCm të pamjaftueshëm
    const validDoc = buildSampleMultiVerticalDoc();
    const payload = buildProjectPayload(validDoc);
    const wardrobeEntry = payload.entries.find((e) => e.vertical === 'wardrobe')!;
    const wardrobePayloadObj = wardrobeEntry.verticalPayload as Record<string, unknown>;
    const badWardrobeConfig = structuredClone(wardrobePayloadObj.config as Record<string, unknown>);
    badWardrobeConfig.wallLengthCm = 20;
    const dispatch = createLocalDispatcher(validDoc.id);
    const badRes = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req_bad_wardrobe_entry',
      origin: EXPECTED_ORIGIN,
      action: 'BUILD_PROJECT',
      payload: {
        ...payload,
        entries: [
          {
            ...wardrobeEntry,
            verticalPayload: {
              ...wardrobePayloadObj,
              config: badWardrobeConfig,
            },
          },
        ],
      },
    });
    expect(badRes.state).toBe('FAILED');
    expect(badRes.error?.code).toBe('OUT_OF_RANGE');
  });

  it('UI: butoni "Sill Aktive" migron workspace-et e ruajtura dhe shfaq instancat në ProjectDocumentModal', async () => {
    const mockIdb = createMockIndexedDbFactory();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: mockIdb.factory,
    });

    autosaveProject(REFERENCE_SCENARIOS[0].config);
    autosaveWardrobeProject(WARDROBE_PRESETS[0].buildConfig());
    autosaveHallwayProject(INITIAL_HALLWAY_CONFIG);
    autosaveTvFurnitureProject(INITIAL_TV_FURNITURE_CONFIG);

    const onOpenPlacedModule = vi.fn();
    render(
      <ProjectDocumentModal
        isOpen={true}
        onClose={() => undefined}
        onOpenPlacedModule={onOpenPlacedModule}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Sill Aktive/i }));
    await waitFor(() => {
      expect(screen.getByText(/4 instanca ·/i)).toBeTruthy();
    });
    expect(screen.getByDisplayValue('Kuzhina Kryesore')).toBeTruthy();
    expect(screen.getByDisplayValue('Dollapi Kryesor')).toBeTruthy();
    expect(screen.getByDisplayValue('Garderoba e Korridorit')).toBeTruthy();
    expect(screen.getByDisplayValue('Mobilje TV Salloni')).toBeTruthy();
  });

  it('UI E2E: hapja e një Kuzhine nga Projekti i Unifikuar (1:N) ngarkon konfigurimin e saj në App.tsx', async () => {
    const mockIdb = createMockIndexedDbFactory();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: mockIdb.factory,
    });

    let doc = createEmptyProjectDocument('Shtëpi me 2 Kuzhina');
    doc = addModuleToProjectDocument(
      doc,
      'kitchen',
      structuredClone(REFERENCE_SCENARIOS[1].config),
      'Kuzhina L-Shape'
    );
    await saveProjectDocument(doc);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Projekti i Unifikuar \(1:N\)/i }));
    await screen.findByDisplayValue('Kuzhina L-Shape');

    fireEvent.click(screen.getByRole('button', { name: /Hap në Workspace/i }));
    await waitFor(() => {
      expect(document.title).toContain('Kuzhina Modulare');
    });
  });

  it('UI: ProjectScenePlan2D shfaq planimetrinë 2D, detekton përplasjet kur dy module mbivendosen, dhe Auto-Rreshto i ndan', async () => {
    const mockIdb = createMockIndexedDbFactory();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: mockIdb.factory,
    });

    let doc = createEmptyProjectDocument('Test Planimetria 2D');
    doc = addModuleToProjectDocument(doc, 'kitchen', REFERENCE_SCENARIOS[0].config, 'Kuzhina A', {
      xMm: 0,
      yMm: 0,
      zMm: 0,
      rotationDeg: 0,
    });
    doc = addModuleToProjectDocument(doc, 'wardrobe', WARDROBE_PRESETS[0].buildConfig(), 'Dollapi B', {
      xMm: 0,
      yMm: 0,
      zMm: 0,
      rotationDeg: 0,
    });
    await saveProjectDocument(doc);

    render(
      <ProjectDocumentModal
        isOpen={true}
        onClose={() => undefined}
        onOpenPlacedModule={() => undefined}
      />
    );

    await screen.findByText(/Planimetria 2D e Skenës/i);
    expect(screen.getByText(/Kujdes: Dy ose më shumë module mbivendosen në hapësirë/i)).toBeTruthy();

    const autoAlignBtn = screen.getByRole('button', { name: /Auto-Rreshto Dhomat/i });
    expect(autoAlignBtn).toBeTruthy();

    fireEvent.click(autoAlignBtn);

    await waitFor(() => {
      expect(screen.queryByText(/Kujdes: Dy ose më shumë module mbivendosen në hapësirë/i)).toBeNull();
    });

    expect(screen.getByText(/Nesting Live \(1:N\):/i)).toBeTruthy();
  });

  it('UI: klikimi i përsëritur i "Sill Aktive" nuk krijon projekte të reja dublikatë në IndexedDB', async () => {
    const mockIdb = createMockIndexedDbFactory();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      writable: true,
      value: mockIdb.factory,
    });

    autosaveProject(REFERENCE_SCENARIOS[0].config);
    autosaveWardrobeProject(WARDROBE_PRESETS[0].buildConfig());

    render(
      <ProjectDocumentModal
        isOpen={true}
        onClose={() => undefined}
        onOpenPlacedModule={() => undefined}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Sill Aktive/i }));
    await waitFor(() => {
      expect(screen.getByText(/2 instanca ·/i)).toBeTruthy();
    });

    let currentList = await listProjectDocuments();
    expect(currentList.length).toBe(1);
    const initialId = currentList[0].id;

    fireEvent.click(screen.getByRole('button', { name: /Sill Aktive/i }));
    await waitFor(async () => {
      currentList = await listProjectDocuments();
      expect(currentList.length).toBe(1);
    });
    expect(currentList[0].id).toBe(initialId);
  });
});


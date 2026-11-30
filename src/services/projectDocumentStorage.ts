/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  PROJECT_DOCUMENT_SCHEMA,
  type PlacedModule,
  type ProjectDocument,
  type ProjectRotationDeg,
  type ProjectScenePlacement,
  type ProjectVerticalKind,
} from '../types/projectDocument';
import type { KitchenBuildConfig } from './kitchenBuildRequest';
import type { WardrobeConfig } from '../types/wardrobe';
import type { HallwayConfig } from '../types/hallway';
import type { TvFurnitureConfig } from '../types/tvFurniture';
import type { LinkageDoorInput } from '../types/linkageDoor';
import { readSavedProject } from './projectStorage';
import { readSavedWardrobeProject } from './wardrobeStorage';
import { readSavedHallwayProject } from './hallwayStorage';
import { readSavedTvFurnitureProject } from './tvFurnitureStorage';
import { assertValidScenePlacement } from './projectBuildRequest';

export const PROJECT_DB_NAME = '3dpanel_projects_db' as const;
export const PROJECT_DB_VERSION = 1;
export const PROJECT_STORE_NAME = 'projects' as const;
export const PROJECT_DOCS_FALLBACK_KEY = '3dpanel.projectDocs.v3' as const;
export const ACTIVE_PROJECT_DOC_ID_KEY = '3dpanel.activeProjectDocId.v3' as const;
export const MAX_PROJECT_DOC_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_ROTATIONS = new Set<ProjectRotationDeg>([0, 90, 180, 270]);

function cloneValue<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function getIndexedDbFactory(): IDBFactory | null {
  try {
    if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis && globalThis.indexedDB) {
      return globalThis.indexedDB;
    }
    if (typeof window !== 'undefined' && window.indexedDB) {
      return window.indexedDB;
    }
    return null;
  } catch {
    return null;
  }
}

function openProjectsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const idb = getIndexedDbFactory();
    if (!idb) {
      reject(new Error('IndexedDB nuk është i disponueshëm.'));
      return;
    }
    const req = idb.open(PROJECT_DB_NAME, PROJECT_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PROJECT_STORE_NAME)) {
        db.createObjectStore(PROJECT_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Dështoi hapja e bazës së të dhënave IndexedDB.'));
  });
}

function readFallbackList(): ProjectDocument[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(PROJECT_DOCS_FALLBACK_KEY);
    if (!raw || raw.length > MAX_PROJECT_DOC_BYTES) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((d): d is ProjectDocument => isValidProjectDocumentShape(d));
  } catch {
    return [];
  }
}

function writeFallbackList(docs: ProjectDocument[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const serialized = JSON.stringify(docs);
    if (serialized.length > MAX_PROJECT_DOC_BYTES) {
      throw new Error('Koleksioni i projekteve tejkalon kufirin prej 5 MB.');
    }
    window.localStorage.setItem(PROJECT_DOCS_FALLBACK_KEY, serialized);
  } catch (err) {
    if (err instanceof Error && err.message.includes('5 MB')) throw err;
  }
}

function isValidPlacedArray(arr: unknown): boolean {
  if (arr === undefined) return true;
  if (!Array.isArray(arr)) return false;
  return arr.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const rec = item as Partial<PlacedModule<unknown>>;
    if (typeof rec.id !== 'string' || !rec.id.trim()) return false;
    if (typeof rec.label !== 'string') return false;
    if (!rec.placement || typeof rec.placement !== 'object') return false;
    const p = rec.placement as Partial<ProjectScenePlacement>;
    if (
      typeof p.xMm !== 'number' ||
      !Number.isFinite(p.xMm) ||
      typeof p.yMm !== 'number' ||
      !Number.isFinite(p.yMm) ||
      typeof p.zMm !== 'number' ||
      !Number.isFinite(p.zMm) ||
      !ALLOWED_ROTATIONS.has(p.rotationDeg as ProjectRotationDeg)
    ) {
      return false;
    }
    return Boolean(rec.config) && typeof rec.config === 'object';
  });
}

export function isValidProjectDocumentShape(raw: unknown): raw is ProjectDocument {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const doc = raw as Partial<ProjectDocument>;
  if (typeof doc.id !== 'string' || !doc.id.trim()) return false;
  if (typeof doc.name !== 'string' || !doc.name.trim()) return false;
  if (typeof doc.updatedAt !== 'string') return false;
  return (
    isValidPlacedArray(doc.kitchens) &&
    isValidPlacedArray(doc.wardrobes) &&
    isValidPlacedArray(doc.hallways) &&
    isValidPlacedArray(doc.tvFurnitures) &&
    isValidPlacedArray(doc.linkageDoors)
  );
}

export function normalizeProjectDocument(doc: ProjectDocument): ProjectDocument {
  const now = new Date().toISOString();
  return {
    schema: PROJECT_DOCUMENT_SCHEMA,
    id: doc.id,
    name: doc.name.trim() || 'Projekt i Ri 3DPanel',
    createdAt: doc.createdAt ?? now,
    updatedAt: doc.updatedAt || now,
    revision: Number.isFinite(doc.revision) && (doc.revision ?? 0) >= 0 ? Math.floor(doc.revision ?? 0) : 0,
    lockedAt: doc.lockedAt,
    kitchens: cloneValue(doc.kitchens ?? []),
    wardrobes: cloneValue(doc.wardrobes ?? []),
    hallways: cloneValue(doc.hallways ?? []),
    tvFurnitures: cloneValue(doc.tvFurnitures ?? []),
    linkageDoors: cloneValue(doc.linkageDoors ?? []),
  };
}

export function serializeProjectDocument(doc: ProjectDocument): string {
  const normalized = normalizeProjectDocument(doc);
  const text = JSON.stringify(normalized, null, 2);
  if (text.length > MAX_PROJECT_DOC_BYTES) {
    throw new Error('Projekti i unifikuar kalon kufirin prej 5 MB.');
  }
  return text;
}

export function parseProjectDocument(raw: string): ProjectDocument {
  if (typeof raw !== 'string' || raw.length > MAX_PROJECT_DOC_BYTES) {
    throw new Error('Skedari i ProjectDocument është tepër i madh (> 5 MB) ose i pavlefshëm.');
  }
  const parsed: unknown = JSON.parse(raw);
  if (!isValidProjectDocumentShape(parsed)) {
    throw new Error('Struktura e skedarit ProjectDocument (3dpanel.project.v3) nuk është e vlefshme.');
  }
  if (parsed.schema && parsed.schema !== PROJECT_DOCUMENT_SCHEMA) {
    throw new Error(`Skema '${parsed.schema}' nuk mbështetet.`);
  }
  // Validate placements strictly
  for (const list of [
    parsed.kitchens ?? [],
    parsed.wardrobes ?? [],
    parsed.hallways ?? [],
    parsed.tvFurnitures ?? [],
    parsed.linkageDoors ?? [],
  ]) {
    for (const entry of list) {
      assertValidScenePlacement(entry.placement, entry.label || entry.id);
    }
  }
  return normalizeProjectDocument(parsed);
}

export async function listProjectDocuments(): Promise<ProjectDocument[]> {
  const idb = getIndexedDbFactory();
  if (!idb) {
    return readFallbackList().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
  try {
    const db = await openProjectsDb();
    return await new Promise<ProjectDocument[]>((resolve, reject) => {
      const tx = db.transaction(PROJECT_STORE_NAME, 'readonly');
      const store = tx.objectStore(PROJECT_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        const valid = rows
          .filter((r): r is ProjectDocument => isValidProjectDocumentShape(r))
          .map(normalizeProjectDocument)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        db.close();
        resolve(valid);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Gabim gjatë leximit nga IndexedDB.'));
      };
    });
  } catch {
    return readFallbackList().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

export async function getProjectDocument(id: string): Promise<ProjectDocument | null> {
  if (!id) return null;
  const idb = getIndexedDbFactory();
  if (!idb) {
    return readFallbackList().find((d) => d.id === id) ?? null;
  }
  try {
    const db = await openProjectsDb();
    return await new Promise<ProjectDocument | null>((resolve, reject) => {
      const tx = db.transaction(PROJECT_STORE_NAME, 'readonly');
      const store = tx.objectStore(PROJECT_STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const res = req.result;
        db.close();
        resolve(isValidProjectDocumentShape(res) ? normalizeProjectDocument(res) : null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Gabim gjatë leximit të projektit nga IndexedDB.'));
      };
    });
  } catch {
    return readFallbackList().find((d) => d.id === id) ?? null;
  }
}

export async function saveProjectDocument(doc: ProjectDocument): Promise<ProjectDocument> {
  const updated: ProjectDocument = normalizeProjectDocument({
    ...doc,
    updatedAt: new Date().toISOString(),
    revision: (doc.revision ?? 0) + 1,
  });
  // Enforce size and placement constraints via serialize + parse validation
  serializeProjectDocument(updated);
  for (const list of [
    updated.kitchens ?? [],
    updated.wardrobes ?? [],
    updated.hallways ?? [],
    updated.tvFurnitures ?? [],
    updated.linkageDoors ?? [],
  ]) {
    for (const item of list) {
      assertValidScenePlacement(item.placement, item.label || item.id);
    }
  }

  const idb = getIndexedDbFactory();
  if (!idb) {
    const existing = readFallbackList().filter((d) => d.id !== updated.id);
    writeFallbackList([updated, ...existing]);
    return updated;
  }

  try {
    const db = await openProjectsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROJECT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(PROJECT_STORE_NAME);
      const req = store.put(updated);
      req.onsuccess = () => {
        db.close();
        resolve();
      };
      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Gabim gjatë ruajtjes në IndexedDB.'));
      };
    });
    // Mirror lightweight backup in localStorage fallback if within size
    try {
      const existing = readFallbackList().filter((d) => d.id !== updated.id);
      writeFallbackList([updated, ...existing]);
    } catch {
      /* ignore localStorage quota overflow when IndexedDB succeeded */
    }
    return updated;
  } catch {
    const existing = readFallbackList().filter((d) => d.id !== updated.id);
    writeFallbackList([updated, ...existing]);
    return updated;
  }
}

export async function deleteProjectDocument(id: string): Promise<void> {
  if (!id) return;
  const idb = getIndexedDbFactory();
  if (idb) {
    try {
      const db = await openProjectsDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(PROJECT_STORE_NAME, 'readwrite');
        const store = tx.objectStore(PROJECT_STORE_NAME);
        const req = store.delete(id);
        req.onsuccess = () => {
          db.close();
          resolve();
        };
        req.onerror = () => {
          db.close();
          reject(req.error ?? new Error('Gabim gjatë fshirjes nga IndexedDB.'));
        };
      });
    } catch {
      /* fallback below */
    }
  }
  const existing = readFallbackList().filter((d) => d.id !== id);
  writeFallbackList(existing);
  if (getActiveProjectDocumentId() === id) {
    setActiveProjectDocumentId(null);
  }
}

export function getActiveProjectDocumentId(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage.getItem(ACTIVE_PROJECT_DOC_ID_KEY);
  } catch {
    return null;
  }
}

export function setActiveProjectDocumentId(id: string | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!id) {
      window.localStorage.removeItem(ACTIVE_PROJECT_DOC_ID_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_PROJECT_DOC_ID_KEY, id);
    }
  } catch {
    /* ignore storage error */
  }
}

export function createEmptyProjectDocument(name = 'Vila / Projekti i Unifikuar'): ProjectDocument {
  const now = new Date().toISOString();
  return {
    schema: PROJECT_DOCUMENT_SCHEMA,
    id: `proj_${crypto.randomUUID().slice(0, 12)}`,
    name,
    createdAt: now,
    updatedAt: now,
    kitchens: [],
    wardrobes: [],
    hallways: [],
    tvFurnitures: [],
    linkageDoors: [],
  };
}

export function getVerticalListKey(
  vertical: ProjectVerticalKind
): 'kitchens' | 'wardrobes' | 'hallways' | 'tvFurnitures' | 'linkageDoors' {
  switch (vertical) {
    case 'kitchen':
      return 'kitchens';
    case 'wardrobe':
      return 'wardrobes';
    case 'hallway':
      return 'hallways';
    case 'tvFurniture':
      return 'tvFurnitures';
    case 'linkageDoor':
      return 'linkageDoors';
  }
}

export function countProjectInstances(doc: ProjectDocument): number {
  return (
    (doc.kitchens?.length ?? 0) +
    (doc.wardrobes?.length ?? 0) +
    (doc.hallways?.length ?? 0) +
    (doc.tvFurnitures?.length ?? 0) +
    (doc.linkageDoors?.length ?? 0)
  );
}

export type VerticalConfigMap = {
  kitchen: KitchenBuildConfig;
  wardrobe: WardrobeConfig;
  hallway: HallwayConfig;
  tvFurniture: TvFurnitureConfig;
  linkageDoor: LinkageDoorInput;
};

export function addModuleToProjectDocument<K extends ProjectVerticalKind>(
  doc: ProjectDocument,
  vertical: K,
  config: VerticalConfigMap[K],
  label?: string,
  placement?: ProjectScenePlacement
): ProjectDocument {
  const normalized = normalizeProjectDocument(doc);
  const existingCount = countProjectInstances(normalized);
  const defaultPlacement: ProjectScenePlacement = placement
    ? assertValidScenePlacement(placement)
    : {
        xMm: existingCount * 4500,
        yMm: 0,
        zMm: 0,
        rotationDeg: 0,
      };

  const defaultLabels: Record<ProjectVerticalKind, string> = {
    kitchen: `Kuzhinë #${(normalized.kitchens?.length ?? 0) + 1}`,
    wardrobe: `Dollap #${(normalized.wardrobes?.length ?? 0) + 1}`,
    hallway: `Korridor #${(normalized.hallways?.length ?? 0) + 1}`,
    tvFurniture: `Mobilje TV #${(normalized.tvFurnitures?.length ?? 0) + 1}`,
    linkageDoor: `Dyer me Xhep #${(normalized.linkageDoors?.length ?? 0) + 1}`,
  };

  const entry: PlacedModule<VerticalConfigMap[K]> = {
    id: `${vertical}_${crypto.randomUUID().slice(0, 8)}`,
    label: label?.trim() || defaultLabels[vertical],
    placement: defaultPlacement,
    config: cloneValue(config),
  };

  const key = getVerticalListKey(vertical);
  return {
    ...normalized,
    updatedAt: new Date().toISOString(),
    [key]: [...(normalized[key] ?? []), entry],
  };
}

export function updateModulePlacementInProjectDocument(
  doc: ProjectDocument,
  vertical: ProjectVerticalKind,
  placedId: string,
  patch: { label?: string; placement?: ProjectScenePlacement }
): ProjectDocument {
  const normalized = normalizeProjectDocument(doc);
  const key = getVerticalListKey(vertical);
  const list = normalized[key] ?? [];
  const nextList = list.map((item) => {
    if (item.id !== placedId) return item;
    return {
      ...item,
      label: patch.label !== undefined ? patch.label : item.label,
      placement: patch.placement
        ? assertValidScenePlacement(patch.placement, patch.label ?? item.label)
        : item.placement,
    };
  });
  return {
    ...normalized,
    updatedAt: new Date().toISOString(),
    [key]: nextList,
  };
}

export function updateModuleConfigInProjectDocument<K extends ProjectVerticalKind>(
  doc: ProjectDocument,
  vertical: K,
  placedId: string,
  config: VerticalConfigMap[K]
): ProjectDocument {
  const normalized = normalizeProjectDocument(doc);
  const key = getVerticalListKey(vertical);
  const list = (normalized[key] ?? []) as PlacedModule<VerticalConfigMap[K]>[];
  const nextList = list.map((item) =>
    item.id === placedId ? { ...item, config: cloneValue(config) } : item
  );
  return {
    ...normalized,
    updatedAt: new Date().toISOString(),
    [key]: nextList,
  };
}

export function removeModuleFromProjectDocument(
  doc: ProjectDocument,
  vertical: ProjectVerticalKind,
  placedId: string
): ProjectDocument {
  const normalized = normalizeProjectDocument(doc);
  const key = getVerticalListKey(vertical);
  const list = normalized[key] ?? [];
  return {
    ...normalized,
    updatedAt: new Date().toISOString(),
    [key]: list.filter((item) => item.id !== placedId),
  };
}

/**
 * Migron projektet aktive të ruajtura në `localStorage` (Kuzhinë, Dollap, Korridor, Mobilje TV)
 * në një `ProjectDocument` të unifikuar `1:N` me pozicione të ndara automatikisht në boshtin X (`mm`).
 */
export function importActiveWorkspacesToProjectDocument(
  name = 'Projekti i Importuar (LocalStorage → 1:N)'
): ProjectDocument {
  let doc = createEmptyProjectDocument(name);

  const kitchen = readSavedProject();
  if (kitchen) {
    doc = addModuleToProjectDocument(doc, 'kitchen', kitchen, 'Kuzhina Kryesore', {
      xMm: 0,
      yMm: 0,
      zMm: 0,
      rotationDeg: 0,
    });
  }

  const wardrobe = readSavedWardrobeProject();
  if (wardrobe) {
    doc = addModuleToProjectDocument(doc, 'wardrobe', wardrobe, 'Dollapi Kryesor', {
      xMm: 4500,
      yMm: 0,
      zMm: 0,
      rotationDeg: 0,
    });
  }

  const hallway = readSavedHallwayProject();
  if (hallway) {
    doc = addModuleToProjectDocument(doc, 'hallway', hallway, 'Garderoba e Korridorit', {
      xMm: 9000,
      yMm: 0,
      zMm: 0,
      rotationDeg: 0,
    });
  }

  const tv = readSavedTvFurnitureProject();
  if (tv) {
    doc = addModuleToProjectDocument(doc, 'tvFurniture', tv, 'Mobilje TV Salloni', {
      xMm: 13500,
      yMm: 0,
      zMm: 0,
      rotationDeg: 0,
    });
  }

  return doc;
}

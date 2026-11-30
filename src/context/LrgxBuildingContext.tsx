/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-4: Konteksti dhe Store-i Global i Ndërtesës LRGX (`LrgxBuildingContext`),
 * i aksesueshëm nga `BuildingWorkspace` dhe nga të 5 modulet e mobiljeve.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createDefaultLrgxSettings,
  type LrgxFurnitureModuleType,
  type LrgxInteriorWall,
  type LrgxModulePlacement,
  type LrgxRoomZone,
  type LrgxSettings,
  type LrgxWallDisplayMode,
} from '../types/lrgx';

const STORAGE_KEY = '3dpanel.lrgx.building.v1';

export interface LrgxBuildingContextValue {
  settings: LrgxSettings;
  setSettings: React.Dispatch<React.SetStateAction<LrgxSettings>>;
  enabled: boolean;
  setEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  wallDisplayMode: LrgxWallDisplayMode;
  setWallDisplayMode: React.Dispatch<React.SetStateAction<LrgxWallDisplayMode>>;
  placements: Record<LrgxFurnitureModuleType, LrgxModulePlacement>;
  assignModulePlacement: (placement: LrgxModulePlacement) => void;
  addInteriorWall: (wall: LrgxInteriorWall) => void;
  removeInteriorWall: (id: string) => void;
  addRoomZone: (room: LrgxRoomZone) => void;
  updateRoomZone: (id: string, patch: Partial<LrgxRoomZone>) => void;
  removeRoomZone: (id: string) => void;
}

const DEFAULT_PLACEMENTS: Record<LrgxFurnitureModuleType, LrgxModulePlacement> = {
  kitchen: { moduleType: 'kitchen', level: 1, roomId: null, wallIndex: null, offsetCm: 0 },
  wardrobe: { moduleType: 'wardrobe', level: 1, roomId: null, wallIndex: null, offsetCm: 0 },
  hallway: { moduleType: 'hallway', level: 1, roomId: null, wallIndex: null, offsetCm: 0 },
  tvFurniture: { moduleType: 'tvFurniture', level: 1, roomId: null, wallIndex: null, offsetCm: 0 },
  linkageDoor: { moduleType: 'linkageDoor', level: 1, roomId: null, wallIndex: null, offsetCm: 0 },
};

const LrgxBuildingContext = createContext<LrgxBuildingContextValue | null>(null);

function loadPersistedState(): {
  settings?: LrgxSettings;
  enabled?: boolean;
  placements?: Record<LrgxFurnitureModuleType, LrgxModulePlacement>;
} {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const LrgxBuildingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadPersistedState(), []);
  const [settings, setSettings] = useState<LrgxSettings>(() =>
    createDefaultLrgxSettings(initial.settings ?? {})
  );
  const [enabled, setEnabled] = useState<boolean>(() => Boolean(initial.enabled ?? false));
  const [wallDisplayMode, setWallDisplayMode] = useState<LrgxWallDisplayMode>('transparent');
  const [placements, setPlacements] = useState<Record<LrgxFurnitureModuleType, LrgxModulePlacement>>(
    () => ({ ...DEFAULT_PLACEMENTS, ...(initial.placements ?? {}) })
  );

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ settings, enabled, placements })
        );
      }
    } catch {
      // Injoro gabimet e kuotës së localStorage
    }
  }, [settings, enabled, placements]);

  const assignModulePlacement = useCallback((placement: LrgxModulePlacement) => {
    setPlacements((prev) => ({ ...prev, [placement.moduleType]: placement }));
  }, []);

  const addInteriorWall = useCallback((wall: LrgxInteriorWall) => {
    setSettings((prev) => ({
      ...prev,
      interiorWalls: [...(prev.interiorWalls ?? []), wall],
    }));
    setEnabled(true);
  }, []);

  const removeInteriorWall = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      interiorWalls: (prev.interiorWalls ?? []).filter((w) => w.id !== id),
    }));
  }, []);

  const addRoomZone = useCallback((room: LrgxRoomZone) => {
    setSettings((prev) => ({
      ...prev,
      rooms: [...(prev.rooms ?? []), room],
    }));
    setEnabled(true);
  }, []);

  const updateRoomZone = useCallback((id: string, patch: Partial<LrgxRoomZone>) => {
    setSettings((prev) => ({
      ...prev,
      rooms: (prev.rooms ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }, []);

  const removeRoomZone = useCallback((id: string) => {
    setSettings((prev) => ({
      ...prev,
      rooms: (prev.rooms ?? []).filter((r) => r.id !== id),
    }));
  }, []);

  const value = useMemo<LrgxBuildingContextValue>(
    () => ({
      settings,
      setSettings,
      enabled,
      setEnabled,
      wallDisplayMode,
      setWallDisplayMode,
      placements,
      assignModulePlacement,
      addInteriorWall,
      removeInteriorWall,
      addRoomZone,
      updateRoomZone,
      removeRoomZone,
    }),
    [
      settings,
      enabled,
      wallDisplayMode,
      placements,
      assignModulePlacement,
      addInteriorWall,
      removeInteriorWall,
      addRoomZone,
      updateRoomZone,
      removeRoomZone,
    ]
  );

  return <LrgxBuildingContext.Provider value={value}>{children}</LrgxBuildingContext.Provider>;
};

const FALLBACK_CONTEXT: LrgxBuildingContextValue = {
  settings: createDefaultLrgxSettings(),
  setSettings: () => {},
  enabled: false,
  setEnabled: () => {},
  wallDisplayMode: 'transparent',
  setWallDisplayMode: () => {},
  placements: DEFAULT_PLACEMENTS,
  assignModulePlacement: () => {},
  addInteriorWall: () => {},
  removeInteriorWall: () => {},
  addRoomZone: () => {},
  updateRoomZone: () => {},
  removeRoomZone: () => {},
};

export function useLrgxBuilding(): LrgxBuildingContextValue {
  const ctx = useContext(LrgxBuildingContext);
  return ctx ?? FALLBACK_CONTEXT;
}

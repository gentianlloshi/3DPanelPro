/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { KitchenBuildConfig } from '../services/kitchenBuildRequest';
import type { WardrobeConfig } from './wardrobe';
import type { HallwayConfig } from './hallway';
import type { TvFurnitureConfig } from './tvFurniture';
import type { LinkageDoorInput, SolvedLinkageSpec } from './linkageDoor';

export const PROJECT_DOCUMENT_SCHEMA = '3dpanel.project.v3' as const;
export const BUILD_PROJECT_SCHEMA = '3dpanel.project.build.v1' as const;

export type ProjectRotationDeg = 0 | 90 | 180 | 270;

export type ProjectVerticalKind =
  | 'kitchen'
  | 'wardrobe'
  | 'hallway'
  | 'tvFurniture'
  | 'linkageDoor';

/**
 * Pozicionimi hapësinor në koordinatat e Three.js (`Y-up`, njësi në milimetra).
 */
export interface ProjectScenePlacement {
  xMm: number; // Pozicioni X në mm (Three.js X)
  yMm: number; // Pozicioni Y (lartësia nga dyshemeja) në mm (Three.js Y)
  zMm: number; // Pozicioni Z në mm (Three.js Z)
  rotationDeg: ProjectRotationDeg;
}

/**
 * Koordinatat e konvertuara për 3ds Max (`Z-up`, right-handed det = +1):
 * (Max.X, Max.Y, Max.Z) = (xMm, -zMm, yMm)
 */
export interface MaxCoordinatesMm {
  xMm: number;
  yMm: number;
  zMm: number;
  rotationZDeg: ProjectRotationDeg;
  determinant: 1;
}

export interface PlacedModule<T> {
  id: string;
  label: string;
  placement: ProjectScenePlacement;
  config: T;
}

/**
 * Skema e unifikuar e projektit me kardinalitet 1:N (`v2.9.0`).
 * Një projekt i vetëm mund të përmbajë disa kuzhina, dollapë, korridore, mobilje TV dhe dyer me xhep.
 */
export interface ProjectDocument {
  schema?: typeof PROJECT_DOCUMENT_SCHEMA;
  id: string;
  name: string;
  createdAt?: string;
  updatedAt: string;
  revision?: number;
  lockedAt?: string;
  kitchens?: PlacedModule<KitchenBuildConfig>[];
  wardrobes?: PlacedModule<WardrobeConfig>[];
  hallways?: PlacedModule<HallwayConfig>[];
  tvFurnitures?: PlacedModule<TvFurnitureConfig>[];
  linkageDoors?: PlacedModule<LinkageDoorInput>[];
}

export interface BuildProjectBoundsMm {
  xMm: number;
  yMm: number;
  zMm: number;
  wMm: number;
  dMm: number;
  hMm: number;
}

export interface BuildProjectObjectOpenState {
  isOpen: boolean;
  isHidden: boolean;
  openAngleDeg?: number;
  openRotXDeg?: number;
  slideOffsetMm?: number;
  pullOutMm?: number;
  openBoundsMm?: BuildProjectBoundsMm;
}

export interface BuildProjectEntry {
  instanceId: string;
  label: string;
  vertical: ProjectVerticalKind;
  sourceUnits: 'cm' | 'mm';
  placementThreeYUpMm: ProjectScenePlacement;
  maxTransform: MaxCoordinatesMm;
  moduleCount: number;
  partCount: number;
  viewportState?: {
    doorsOpen: boolean;
    doorsHidden: boolean;
  };
  /**
   * Koordinata/dimensione të konvertuara në `mm` për objektet e skenës 3ds Max
   * (e pranishme për Dollap, Korridor, Mobilje TV; LinkageDoor është tashmë në `mm`).
   */
  objectsMaxMm?: Array<{
    name: string;
    layer: string;
    materialId: string;
    rotationDeg?: number;
    maxBoundsMm: BuildProjectBoundsMm;
    openState?: BuildProjectObjectOpenState;
  }>;
  /** Payload i plotë i vertikalit (p.sh. KitchenBuildPayload, WardrobeBuildPayload, SolvedLinkageSpec) */
  verticalPayload: Record<string, unknown> | SolvedLinkageSpec;
}

export interface BuildProjectPayload {
  schema: typeof BUILD_PROJECT_SCHEMA;
  projectId: string;
  projectName: string;
  units: 'mm';
  coordinateSystem: '3dsMax_Zup_RightHanded';
  axisMapping: '(xMm, -zMm, yMm)';
  determinant: 1;
  generatedAt: string;
  entries: BuildProjectEntry[];
  summary: {
    totalVerticalInstances: number;
    totalModules: number;
    totalParts: number;
    countsByVertical: Record<ProjectVerticalKind, number>;
  };
}

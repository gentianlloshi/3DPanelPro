/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-1 — Detyra 1.1: Tipet dhe Schema v3/v4 për gjeneratorin e ndërtesave LRGX
 * (portim i `Room_Generator_Next_0_6.ms`).
 * Të gjitha njësitë janë në centimetra (cm), në përputhje të plotë me `LRGX3_Encode`.
 */

export interface LrgxPoint2D {
  x: number;
  y: number;
  z?: number;
}

export interface LrgxInteriorWall {
  id: string;
  /** Kati: 0 = të gjitha katet, 1..stories = kat specifik. */
  level: number;
  start: LrgxPoint2D;
  end: LrgxPoint2D;
  thickness: number;
  height?: number;
}

export interface LrgxRoomZone {
  id: string;
  name: string;
  /** Kati 1..stories. */
  level: number;
  /** Poligoni 2D i mbyllur i dhomës në cm. */
  polygon: LrgxPoint2D[];
}

export type LrgxFurnitureModuleType =
  | 'kitchen'
  | 'wardrobe'
  | 'hallway'
  | 'tvFurniture'
  | 'linkageDoor';

export interface LrgxModulePlacement {
  moduleType: LrgxFurnitureModuleType;
  level: number;
  roomId: string | null;
  wallIndex: number | null;
  offsetCm: number;
}

export type LrgxWallDisplayMode = 'solid' | 'transparent' | 'hidden';

export type LrgxOpeningType = 'Door' | 'Window' | 'SlidingDoor' | 'Arch';

/** 1 = Pa çati, 2 = Flat, 3 = Shed (1 ujë), 4 = Gable (2 ujë), 5 = Hip (4 ujëra) */
export type LrgxRoofType = 1 | 2 | 3 | 4 | 5;

export interface LrgxOpening {
  id: string;
  /** Indeksi 0-bazar i murit në `outline` (0 .. outline.length - 1). */
  wallIndex: number;
  /** Kati: 0 = të gjitha katet, 1..stories = kat specifik. */
  level?: number;
  type: LrgxOpeningType;
  /** Pozicioni i qendrës përgjatë murit në përqindje (0 .. 100). */
  centerPercent: number;
  /** Gjerësia në cm. */
  width: number;
  /** Lartësia në cm. */
  height: number;
  /** Lartësia e pragut nga dyshemeja në cm (0 për dyert, dyert rrëshqitëse dhe harqet). */
  sillHeight: number;
  /** Hapja e kanatës së derës në % (0 .. 100, `swing` në 0.6). */
  doorOpenPercent: number;
  /** Ana e menteshës: 1 = majtas, 2 = djathtas. */
  hinge?: 1 | 2;
  /** Numri i paneleve për SlidingDoor (2 .. 4). */
  panels?: number;
  /** Lartësia e harkut për Arch në cm. */
  archRise?: number;
  /** Numri i segmenteve të harkut për Arch (4 .. 64). */
  archSegments?: number;
  /** A ka shkallë hyrjeje të lidhura me këtë hapje. */
  entrance?: boolean;
}

export interface LrgxSettings {
  schema: 3 | 4;
  units: 'cm';
  /** Pikat e vijës qendrore (centerline) të mureve në cm. */
  outline: LrgxPoint2D[];
  wallHeight: number;
  wallThickness: number;
  stories: number;
  floors: boolean;
  floorThickness: number;
  addCeilings: boolean;
  ceilingThickness: number;
  roof: LrgxRoofType;
  pitch: number;
  overhang: number;
  roofThickness: number;
  ridge90: boolean;
  addChimney: boolean;
  chimneySize: number;
  chimneyHeight: number;
  /** Pozicioni i oxhakut në % përgjatë boshtit U (0 .. 100). */
  chimneyX: number;
  /** Pozicioni i oxhakut në % përgjatë boshtit V (0 .. 100). */
  chimneyY: number;
  skirting: boolean;
  skirtingHeight: number;
  crown: boolean;
  crownHeight: number;
  trimDepth: number;
  stairs: boolean;
  /** Indeksi 0-bazar i murit ku mbështeten shkallët. */
  stairWall: number;
  stairWidth: number;
  stairRun: number;
  stairSteps: number;
  /** Distanca nga muri mbështetës deri te fillimi i shkallëve në cm. */
  stairOffset: number;
  /** 1 = E drejtë, 2 = Me kthesë L, 3 = Me kthesë U. */
  stairKind: 1 | 2 | 3;
  landingDepth: number;
  stairGap: number;
  turnSide: 1 | 2;
  rails: boolean;
  railHeight: number;
  visuals: boolean;
  entranceSteps: boolean;
  entryDrop: number;
  entryCount: number;
  entryTread: number;
  entryMargin: number;
  entryLanding: number;
  autoTerraces: boolean;
  terraceRail: 0 | 1 | 2;
  postSpacing: number;
  infillSpacing: number;
  levelsJSON: string;
  terracesJSON: string;
  openings: LrgxOpening[];
  interiorWalls?: LrgxInteriorWall[];
  rooms?: LrgxRoomZone[];
}

export function createRectangleOutline(widthCm: number, lengthCm: number): LrgxPoint2D[] {
  const hw = widthCm * 0.5;
  const hl = lengthCm * 0.5;
  return [
    { x: -hw, y: -hl, z: 0 },
    { x: hw, y: -hl, z: 0 },
    { x: hw, y: hl, z: 0 },
    { x: -hw, y: hl, z: 0 },
  ];
}

export function createLShapeOutline(
  widthCm = 600,
  depthCm = 500,
  wingWidthCm = 300,
  wingDepthCm = 250
): LrgxPoint2D[] {
  return [
    { x: 0, y: 0, z: 0 },
    { x: widthCm, y: 0, z: 0 },
    { x: widthCm, y: wingDepthCm, z: 0 },
    { x: wingWidthCm, y: wingDepthCm, z: 0 },
    { x: wingWidthCm, y: depthCm, z: 0 },
    { x: 0, y: depthCm, z: 0 },
  ];
}

export function createUShapeOutline(
  widthCm = 600,
  depthCm = 500,
  wingWidthCm = 180,
  courtyardDepthCm = 220
): LrgxPoint2D[] {
  return [
    { x: 0, y: 0, z: 0 },
    { x: widthCm, y: 0, z: 0 },
    { x: widthCm, y: depthCm, z: 0 },
    { x: widthCm - wingWidthCm, y: depthCm, z: 0 },
    { x: widthCm - wingWidthCm, y: depthCm - courtyardDepthCm, z: 0 },
    { x: wingWidthCm, y: depthCm - courtyardDepthCm, z: 0 },
    { x: wingWidthCm, y: depthCm, z: 0 },
    { x: 0, y: depthCm, z: 0 },
  ];
}

export function createDefaultLrgxSettings(overrides: Partial<LrgxSettings> = {}): LrgxSettings {
  return {
    schema: 3,
    units: 'cm',
    outline: createRectangleOutline(500, 400),
    wallHeight: 270,
    wallThickness: 20,
    stories: 1,
    floors: true,
    floorThickness: 15,
    addCeilings: false,
    ceilingThickness: 2,
    roof: 2,
    pitch: 30,
    overhang: 30,
    roofThickness: 15,
    ridge90: false,
    addChimney: false,
    chimneySize: 40,
    chimneyHeight: 100,
    chimneyX: 70,
    chimneyY: 60,
    skirting: false,
    skirtingHeight: 10,
    crown: false,
    crownHeight: 12,
    trimDepth: 2,
    stairs: false,
    stairWall: 0,
    stairWidth: 100,
    stairRun: 420,
    stairSteps: 16,
    stairOffset: 100,
    stairKind: 1,
    landingDepth: 110,
    stairGap: 10,
    turnSide: 1,
    rails: true,
    railHeight: 90,
    visuals: true,
    entranceSteps: false,
    entryDrop: 45,
    entryCount: 3,
    entryTread: 30,
    entryMargin: 40,
    entryLanding: 90,
    autoTerraces: false,
    terraceRail: 1,
    postSpacing: 120,
    infillSpacing: 12,
    levelsJSON: '',
    terracesJSON: '',
    openings: [],
    interiorWalls: [],
    rooms: [],
    ...overrides,
  };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HallwayConfig, createHallwayModule } from '../types/hallway';

export interface HallwayPresetMeta {
  id: string;
  label: string;
  description: string;
  config: HallwayConfig;
}

export const INITIAL_HALLWAY_CONFIG: HallwayConfig = {
  kind: 'hallway',
  projectId: 'hallway-default-01',
  wallLengthCm: 230,
  roomHeightCm: 265,
  layoutShape: 'Straight',
  globalDoorStyle: 'Flat',
  globalHandle: 'LinearBar',
  globalMaterial: 'OakWood',
  modulesA: [
    createHallwayModule('TallCloset', {
      id: 'hrw_init_closet',
      widthCm: 80,
      heightCm: 230,
      depthCm: 38,
      doorCount: 2,
      doorStyle: 'Flat',
      handle: 'LinearBar',
      material: 'OakWood',
    }),
    createHallwayModule('BenchWithCoatRack', {
      id: 'hrw_init_bench',
      widthCm: 90,
      heightCm: 230,
      depthCm: 38,
      benchHeightCm: 45,
      doorCount: 2,
      doorStyle: 'Flat',
      handle: 'LinearBar',
      material: 'OakWood',
      hasSlattedBack: true,
      hasBenchCushion: true,
      cushionColor: 'AnthraciteFabric',
    }),
    createHallwayModule('MirrorPanel', {
      id: 'hrw_init_mirror',
      widthCm: 60,
      heightCm: 230,
      depthCm: 38,
      doorCount: 0,
      handle: 'LinearBar',
      material: 'OakWood',
      hasMirror: true,
      drawerCount: 1,
    }),
  ],
  modulesB: [],
};

export const HALLWAY_PRESETS: HallwayPresetMeta[] = [
  {
    id: 'modern-slatted-bench',
    label: 'Korridor Modern me Brinjë & Stol (230 cm)',
    description: 'Dollap palltosh + stol me jastëk & brinjë + pasqyrë e plotë me sirtar',
    config: INITIAL_HALLWAY_CONFIG,
  },
  {
    id: 'compact-entrance',
    label: 'Hyrje Kompakte me Pasqyrë & Këpucë (160 cm)',
    description: 'Dollap këpucësh 80 cm + panel me brinjë 40 cm + pasqyrë 40 cm (thellësi 34 cm)',
    config: {
      kind: 'hallway',
      projectId: 'hallway-compact-01',
      wallLengthCm: 160,
      roomHeightCm: 260,
      layoutShape: 'Straight',
      globalDoorStyle: 'Flat',
      globalHandle: 'ProfileIncaso',
      globalMaterial: 'CashmereBeige',
      modulesA: [
        createHallwayModule('ShoeCabinet', {
          id: 'hrw_cmp_shoes',
          widthCm: 80,
          heightCm: 220,
          depthCm: 34,
          doorCount: 2,
          doorStyle: 'Flat',
          handle: 'ProfileIncaso',
          material: 'CashmereBeige',
        }),
        createHallwayModule('SlattedCoatPanel', {
          id: 'hrw_cmp_slats',
          widthCm: 40,
          heightCm: 220,
          depthCm: 34,
          doorCount: 0,
          material: 'OakWood',
          hookCount: 3,
        }),
        createHallwayModule('MirrorPanel', {
          id: 'hrw_cmp_mirror',
          widthCm: 40,
          heightCm: 220,
          depthCm: 34,
          doorCount: 0,
          material: 'CashmereBeige',
          handle: 'ProfileIncaso',
        }),
      ],
      modulesB: [],
    },
  },
  {
    id: 'family-full-storage',
    label: 'Korridor Familjar me TopBox (280 cm)',
    description: 'Dy dollapë të lartë me TopBox + stol 100 cm me jastëk lëkure konjak',
    config: {
      kind: 'hallway',
      projectId: 'hallway-family-01',
      wallLengthCm: 280,
      roomHeightCm: 270,
      layoutShape: 'Straight',
      globalDoorStyle: 'Shaker',
      globalHandle: 'LinearBar',
      globalMaterial: 'MatteAnthracite',
      modulesA: [
        createHallwayModule('TopBridge', {
          id: 'hrw_fam_tb1',
          widthCm: 90,
          heightCm: 255,
          depthCm: 45,
          topBoxCm: 40,
          doorCount: 2,
          doorStyle: 'Shaker',
          handle: 'LinearBar',
          material: 'MatteAnthracite',
        }),
        createHallwayModule('BenchWithCoatRack', {
          id: 'hrw_fam_bench',
          widthCm: 100,
          heightCm: 255,
          depthCm: 45,
          topBoxCm: 40,
          doorCount: 2,
          doorStyle: 'Shaker',
          handle: 'LinearBar',
          material: 'OakWood',
          cushionColor: 'CognacLeather',
        }),
        createHallwayModule('TopBridge', {
          id: 'hrw_fam_tb2',
          widthCm: 90,
          heightCm: 255,
          depthCm: 45,
          topBoxCm: 40,
          doorCount: 2,
          doorStyle: 'Mirror',
          handle: 'LinearBar',
          material: 'MatteAnthracite',
        }),
      ],
      modulesB: [],
    },
  },
  {
    id: 'l-shape-hallway',
    label: 'Korridor në Formë L (160 × 120 cm)',
    description: 'Krahu A me stol & pasqyrë + Krahu B i lidhur në kënd me dollap të lartë & këpucë',
    config: {
      kind: 'hallway',
      projectId: 'hallway-lshape-01',
      wallLengthCm: 160,
      roomHeightCm: 265,
      layoutShape: 'LShape',
      globalDoorStyle: 'Flat',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [
        createHallwayModule('BenchWithCoatRack', {
          id: 'hrw_ls_bench',
          widthCm: 100,
          heightCm: 230,
          depthCm: 38,
          doorCount: 2,
          material: 'OakWood',
        }),
        createHallwayModule('MirrorPanel', {
          id: 'hrw_ls_mirror',
          widthCm: 60,
          heightCm: 230,
          depthCm: 38,
          material: 'OakWood',
        }),
      ],
      modulesB: [
        createHallwayModule('TallCloset', {
          id: 'hrw_ls_b_closet',
          widthCm: 60,
          heightCm: 230,
          depthCm: 38,
          doorCount: 1,
          material: 'CashmereBeige',
        }),
        createHallwayModule('ShoeCabinet', {
          id: 'hrw_ls_b_shoes',
          widthCm: 60,
          heightCm: 230,
          depthCm: 38,
          doorCount: 2,
          material: 'CashmereBeige',
        }),
      ],
    },
  },
];

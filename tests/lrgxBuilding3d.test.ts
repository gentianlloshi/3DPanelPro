/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-2: Teste për gjeneratorin 3D `buildLrgxBuildingGroup` dhe skemat e zgjeruara MCP.
 */

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createDefaultLrgxSettings, createRectangleOutline } from '../src/types/lrgx';
import { buildLrgxBuildingGroup } from '../src/components/lrgx/buildLrgxBuilding';
import { validateActionParams } from '../server/mcp/protocol';
import { disposeThreeSubtree } from '../src/utils/webglUtils';

describe('LRGX 3D Builder (`buildLrgxBuildingGroup`)', () => {
  it('ndërton një godinë 2-katëshe me çati Gable, oxhak, shkallë InstancedMesh, plinta dhe hapje', () => {
    const settings = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 700),
      stories: 2,
      wallHeight: 270,
      wallThickness: 20,
      floors: true,
      floorThickness: 15,
      addCeilings: true,
      roof: 4,
      pitch: 30,
      overhang: 30,
      addChimney: true,
      chimneyX: 70,
      chimneyY: 60,
      skirting: true,
      crown: true,
      stairs: true,
      stairWall: 0,
      stairWidth: 100,
      stairRun: 300,
      stairSteps: 16,
      stairOffset: 100,
      rails: true,
      openings: [
        {
          id: 'door_1',
          wallIndex: 1,
          level: 1,
          type: 'Door',
          centerPercent: 50,
          width: 100,
          height: 210,
          sillHeight: 0,
          doorOpenPercent: 30,
          hinge: 1,
        },
        {
          id: 'win_1',
          wallIndex: 2,
          level: 0,
          type: 'Window',
          centerPercent: 50,
          width: 140,
          height: 120,
          sillHeight: 90,
          doorOpenPercent: 0,
        },
      ],
    });

    const group = buildLrgxBuildingGroup(settings);
    expect(group.name).toBe('LRGX_Building');
    expect(group.userData.validation.valid).toBe(true);

    const names = new Set<string>();
    group.traverse((obj) => {
      if (obj.name) names.add(obj.name);
    });

    expect(names.has('LRGX_Floor_L0')).toBe(true);
    expect(names.has('LRGX_Floor_L1')).toBe(true);
    expect(names.has('LRGX_Ceiling_L0')).toBe(true);
    expect(names.has('LRGX_Wall_L0_W0')).toBe(true);
    expect(names.has('LRGX_Wall_L1_W3')).toBe(true);
    expect(names.has('LRGX_StairSteps')).toBe(true);
    expect(names.has('LRGX_StairRisers')).toBe(true);
    expect(names.has('LRGX_Roof_Panel_1')).toBe(true);
    expect(names.has('LRGX_Roof_Panel_2')).toBe(true);
    expect(names.has('LRGX_GableEnds')).toBe(true);
    expect(names.has('LRGX_Chimney')).toBe(true);
    expect(names.has('win_1_Glass')).toBe(true);
    expect(names.has('door_1_Leaf')).toBe(true);

    const stepsMesh = group.getObjectByName('LRGX_StairSteps') as THREE.InstancedMesh;
    expect(stepsMesh.isInstancedMesh).toBe(true);
    expect(stepsMesh.count).toBe(16);

    disposeThreeSubtree(group);
  });

  it('ndërton çatinë Hip (4 ujëra, roof = 5) me LRGX_Roof_Hip_1..4', () => {
    const settings = createDefaultLrgxSettings({
      outline: createRectangleOutline(700, 500),
      roof: 5,
      pitch: 30,
      overhang: 30,
    });
    const group = buildLrgxBuildingGroup(settings);
    const names = new Set<string>();
    group.traverse((obj) => {
      if (obj.name) names.add(obj.name);
    });
    expect(names.has('LRGX_Roof_Hip_1')).toBe(true);
    expect(names.has('LRGX_Roof_Hip_2')).toBe(true);
    expect(names.has('LRGX_Roof_Hip_3')).toBe(true);
    expect(names.has('LRGX_Roof_Hip_4')).toBe(true);
    disposeThreeSubtree(group);
  });

  it('kthen grup bosh me validation.valid = false kur konfigurimi është i pavlefshëm', () => {
    const bad = createDefaultLrgxSettings({ outline: [{ x: 0, y: 0 }, { x: 100, y: 0 }] });
    const group = buildLrgxBuildingGroup(bad);
    expect(group.children).toHaveLength(0);
    expect(group.userData.validation.valid).toBe(false);
  });
});

describe('MCP Building Schemas Extended for LRGX', () => {
  it('pranon points & rectangle te building_set_outline dhe parametrat LRGX te building_update_params', () => {
    const outlineOk = validateActionParams('building_set_outline', {
      rectangle: { widthCm: 800, lengthCm: 700 },
      lrgxEnabled: true,
    });
    expect(outlineOk.ok).toBe(true);

    const polyOk = validateActionParams('building_set_outline', {
      points: [
        { x: 0, y: 0 },
        { x: 600, y: 0 },
        { x: 600, y: 500 },
        { x: 0, y: 500 },
      ],
    });
    expect(polyOk.ok).toBe(true);

    const paramsOk = validateActionParams('building_update_params', {
      stories: 2,
      roof: 4,
      pitch: 32,
      addChimney: true,
      stairs: true,
      stairOffset: 100,
      skirting: true,
      crown: true,
    });
    expect(paramsOk.ok).toBe(true);

    const openOk = validateActionParams('building_manage_opening', {
      operation: 'add',
      target: 'lrgx',
      wallIndex: 1,
      level: 0,
      lrgxType: 'Window',
      centerPercent: 50,
      widthCm: 120,
      heightCm: 110,
      sillHeightCm: 90,
    });
    expect(openOk.ok).toBe(true);
  });
});

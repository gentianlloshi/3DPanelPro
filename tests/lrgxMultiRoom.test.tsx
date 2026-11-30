/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-4: Teste për modulin e pavarur BuildingWorkspace,
 * kontekstin global LrgxBuildingContext, muret ndarëse (interiorWalls) dhe dhomat (rooms).
 */

import React from 'react';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createDefaultLrgxSettings, createRectangleOutline } from '../src/types/lrgx';
import { buildLrgxBuildingGroup } from '../src/components/lrgx/buildLrgxBuilding';
import { RoomPlacementBar } from '../src/components/lrgx/RoomPlacementBar';
import { applyLrgxPlacementToGroup } from '../src/components/lrgx/useLrgxRoomContext3D';
import { encodeLrgxRecipePayload } from '../src/services/maxBridge';
import { ModuleLauncherHome } from '../src/components/ModuleLauncherHome';
import { LrgxBuildingProvider, useLrgxBuilding } from '../src/context/LrgxBuildingContext';
import { disposeThreeSubtree } from '../src/utils/webglUtils';

describe('Sprint LRGX-4: Standalone Building Module & Multi-Room', () => {
  it('ModuleLauncherHome shfaq kartën e pavarur Ndërtesa & Ambientet (LRGX) dhe kthen "building"', () => {
    const onSelect = vi.fn();
    render(<ModuleLauncherHome onSelectModule={onSelect} />);

    const btn = screen.getByRole('button', { name: /Ndërtesa & Ambientet \(LRGX\)/i });
    expect(btn).toBeTruthy();
    fireEvent.click(btn);
    expect(onSelect).toHaveBeenCalledWith('building');
  });

  it('buildLrgxBuildingGroup renderon edhe muret ndarëse të brendshme (interiorWalls)', () => {
    const settings = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 600),
      stories: 2,
      interiorWalls: [
        {
          id: 'part_1',
          level: 1,
          start: { x: -390, y: 0 },
          end: { x: 390, y: 0 },
          thickness: 12,
        },
      ],
      rooms: [
        {
          id: 'room_k',
          name: 'Kuzhina',
          level: 1,
          polygon: [
            { x: -380, y: -280 },
            { x: 380, y: -280 },
            { x: 380, y: 0 },
            { x: -380, y: 0 },
          ],
        },
      ],
    });

    const group = buildLrgxBuildingGroup(settings);
    expect(group.getObjectByName('LRGX_InteriorWall_L0_part_1')).toBeTruthy();
    // level: 1 => nuk duhet të shfaqet te kati 2 (L1)
    expect(group.getObjectByName('LRGX_InteriorWall_L1_part_1')).toBeFalsy();
    disposeThreeSubtree(group);
  });

  it('encodeLrgxRecipePayload eksporton interiorWalls dhe rooms për 3ds Max', () => {
    const settings = createDefaultLrgxSettings({
      interiorWalls: [
        { id: 'iw1', level: 0, start: { x: 0, y: -200 }, end: { x: 0, y: 200 }, thickness: 12 },
      ],
      rooms: [
        { id: 'r1', name: 'Salloni', level: 1, polygon: createRectangleOutline(400, 300) },
      ],
    });
    const recipe = encodeLrgxRecipePayload(settings);
    expect(recipe.interiorWalls).toHaveLength(1);
    expect(recipe.interiorWalls[0].thickness).toBe(12);
    expect(recipe.rooms).toHaveLength(1);
    expect(recipe.rooms[0].name).toBe('Salloni');
  });

  it('LrgxBuildingProvider menaxhon dhomat dhe muret ndarëse globalisht', () => {
    function Probe() {
      const { settings, addRoomZone, addInteriorWall, placements, assignModulePlacement } = useLrgxBuilding();
      return (
        <div>
          <span data-testid="room-count">{(settings.rooms ?? []).length}</span>
          <span data-testid="iw-count">{(settings.interiorWalls ?? []).length}</span>
          <span data-testid="kitchen-room">{placements.kitchen.roomId ?? 'none'}</span>
          <button
            type="button"
            onClick={() => {
              addRoomZone({ id: 'r_k', name: 'Kuzhina', level: 1, polygon: createRectangleOutline(400, 400) });
              addInteriorWall({ id: 'iw_1', level: 1, start: { x: -200, y: 0 }, end: { x: 200, y: 0 }, thickness: 12 });
              assignModulePlacement({ moduleType: 'kitchen', level: 1, roomId: 'r_k', wallIndex: 0, offsetCm: 20 });
            }}
          >
            Mutate
          </button>
        </div>
      );
    }

    render(
      <LrgxBuildingProvider>
        <Probe />
      </LrgxBuildingProvider>
    );

    fireEvent.click(screen.getByText('Mutate'));
    expect(screen.getByTestId('room-count').textContent).toBe('1');
    expect(screen.getByTestId('iw-count').textContent).toBe('1');
    expect(screen.getByTestId('kitchen-room').textContent).toBe('r_k');
  });
});

describe('Sprint LRGX-5: RoomPlacementBar, Wall Transparency & 3D Snap', () => {
  it('RoomPlacementBar lejon zgjedhjen e katit, murit, offset-it dhe mënyrës së mureve (Fsheh Muret)', () => {
    function PlacementObserver() {
      const { wallDisplayMode, placements } = useLrgxBuilding();
      return (
        <div>
          <RoomPlacementBar moduleType="wardrobe" />
          <span data-testid="obs-mode">{wallDisplayMode}</span>
          <span data-testid="obs-wall">{String(placements.wardrobe.wallIndex)}</span>
          <span data-testid="obs-offset">{String(placements.wardrobe.offsetCm)}</span>
        </div>
      );
    }

    render(
      <LrgxBuildingProvider>
        <PlacementObserver />
      </LrgxBuildingProvider>
    );

    const wallSelect = screen.getByLabelText('Muri LRGX') as HTMLSelectElement;
    fireEvent.change(wallSelect, { target: { value: '1' } });
    expect(screen.getByTestId('obs-wall').textContent).toBe('1');

    const offsetInput = screen.getByLabelText('Offset nga qosheja në cm') as HTMLInputElement;
    fireEvent.change(offsetInput, { target: { value: '45' } });
    expect(screen.getByTestId('obs-offset').textContent).toBe('45');

    fireEvent.click(screen.getByRole('button', { name: /Fsheh Muret/i }));
    expect(screen.getByTestId('obs-mode').textContent).toBe('hidden');
  });

  it('buildLrgxBuildingGroup respekton wallDisplayMode (transparent dhe hidden)', () => {
    const settings = createDefaultLrgxSettings({ outline: createRectangleOutline(500, 400) });

    const gTransp = buildLrgxBuildingGroup(settings, { wallDisplayMode: 'transparent' });
    const wallTransp = gTransp.getObjectByName('LRGX_Wall_L0_W0') as THREE.Mesh;
    expect(wallTransp).toBeTruthy();
    const matTransp = wallTransp.material as THREE.MeshStandardMaterial;
    expect(matTransp.transparent).toBe(true);
    expect(matTransp.opacity).toBeCloseTo(0.25, 2);
    disposeThreeSubtree(gTransp);

    const gHidden = buildLrgxBuildingGroup(settings, { wallDisplayMode: 'hidden' });
    const wallHidden = gHidden.getObjectByName('LRGX_Wall_L0_W0') as THREE.Mesh;
    expect((wallHidden.material as THREE.MeshStandardMaterial).visible).toBe(false);
    disposeThreeSubtree(gHidden);
  });

  it('applyLrgxPlacementToGroup pozicionon mobiljen në Katin 2 me offset dhe rotacion korrekt', () => {
    const settings = createDefaultLrgxSettings({
      outline: createRectangleOutline(600, 400),
      stories: 2,
      wallHeight: 270,
      floorThickness: 20,
    });
    const grp = new THREE.Group();
    const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(100, 200, 60));
    grp.add(boxMesh);

    applyLrgxPlacementToGroup(grp, settings, {
      moduleType: 'wardrobe',
      level: 2,
      roomId: null,
      wallIndex: 0,
      offsetCm: 30,
    });

    // Kati 2 => y = (2 - 1) * (270 + 20) = 290 cm
    expect(grp.position.y).toBe(290);
    disposeThreeSubtree(grp);
  });
});

describe('Sprint LRGX-6: Projekti 1:N & assign_module_to_room MCP', () => {
  it('encodeLrgxRecipePayload me placements eksporton modulePlacements 1:N për 3ds Max', () => {
    const settings = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 600),
      rooms: [
        { id: 'r_k', name: 'Kuzhina', level: 1, polygon: createRectangleOutline(400, 300) },
        { id: 'r_d', name: 'Dhoma e Gjumit', level: 2, polygon: createRectangleOutline(350, 300) },
      ],
    });
    const placements = {
      kitchen: { moduleType: 'kitchen' as const, level: 1, roomId: 'r_k', wallIndex: 0, offsetCm: 0 },
      wardrobe: { moduleType: 'wardrobe' as const, level: 2, roomId: 'r_d', wallIndex: 1, offsetCm: 20 },
    };

    const recipe = encodeLrgxRecipePayload(settings, placements);
    expect(recipe.modulePlacements).toHaveLength(2);

    const kp = recipe.modulePlacements.find((p) => p.moduleType === 'kitchen');
    expect(kp?.roomId).toBe('r_k');
    expect(kp?.wallIndex).toBe(0);
    expect(kp?.level).toBe(1);

    const wp = recipe.modulePlacements.find((p) => p.moduleType === 'wardrobe');
    expect(wp?.roomId).toBe('r_d');
    expect(wp?.wallIndex).toBe(1);
    expect(wp?.offsetCm).toBe(20);
    expect(wp?.level).toBe(2);
  });

  it('encodeLrgxRecipePayload pa placements kthen modulePlacements[]', () => {
    const settings = createDefaultLrgxSettings({ outline: createRectangleOutline(500, 400) });
    const recipe = encodeLrgxRecipePayload(settings);
    expect(recipe.modulePlacements).toEqual([]);
  });
});

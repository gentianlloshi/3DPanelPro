/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-3: Teste për Wall Snapping (`lrgxWallSnap.ts`),
 * urën `encodeLrgxRecipePayload` dhe UI-në `BuildingGeneratorPanel`.
 */

import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { createDefaultLrgxSettings, createRectangleOutline } from '../src/types/lrgx';
import { extractLrgxWallSnapZones, snapFurnitureToLrgxWall } from '../src/services/lrgxWallSnap';
import { encodeLrgxRecipePayload } from '../src/services/maxBridge';
import { BuildingGeneratorPanel } from '../src/components/lrgx/BuildingGeneratorPanel';

describe('LRGX Wall Snapping (`lrgxWallSnap.ts`)', () => {
  it('ekspozon muret e brendshme dhe ndan intervalet e lira duke shmangur dyert', () => {
    const settings = createDefaultLrgxSettings({
      outline: createRectangleOutline(500, 400),
      wallThickness: 20,
      openings: [
        {
          id: 'd1',
          wallIndex: 0,
          level: 0,
          type: 'Door',
          centerPercent: 50,
          width: 100,
          height: 210,
          sillHeight: 0,
          doorOpenPercent: 0,
        },
      ],
    });

    const zones = extractLrgxWallSnapZones(settings, 0);
    expect(zones).toHaveLength(4);
    // Muri 0 i brendshëm ka gjatësi 500 - 20 = 480 cm. Dera 100cm + 5cm margin në çdo anë -> 2 intervale të lira
    expect(zones[0].lengthCm).toBeCloseTo(480, 2);
    expect(zones[0].usableIntervals).toHaveLength(2);
    // Muri 1 nuk ka hapje -> 1 interval i lirë i plotë 380 cm
    expect(zones[1].usableIntervals).toHaveLength(1);
    expect(zones[1].usableIntervals[0].lengthCm).toBeCloseTo(380, 2);
  });

  it('ngjit mobiljen te muri më i afërt dhe sinjalizon blockedByOpening kur bllokon derën', () => {
    const settings = createDefaultLrgxSettings({
      outline: createRectangleOutline(500, 400),
      wallThickness: 20,
      openings: [
        {
          id: 'd1',
          wallIndex: 0,
          level: 0,
          type: 'Door',
          centerPercent: 50,
          width: 100,
          height: 210,
          sillHeight: 0,
          doorOpenPercent: 0,
        },
      ],
    });
    const zones = extractLrgxWallSnapZones(settings, 0);

    // Pranë qendrës së murit 0 (y = -190) ku ndodhet dera
    const hitDoor = snapFurnitureToLrgxWall({ x: 0, y: -175 }, 80, 60, zones);
    expect(hitDoor.snapped).toBe(true);
    expect(hitDoor.wallIndex).toBe(0);
    expect(hitDoor.blockedByOpening).toBe(true);
    expect(hitDoor.y).toBeCloseTo(-160, 2); // -190 + depth/2 (30)

    // Pranë murit 1 (x = 240, y = 0) pa hapje
    const hitClear = snapFurnitureToLrgxWall({ x: 225, y: 0 }, 80, 60, zones);
    expect(hitClear.snapped).toBe(true);
    expect(hitClear.wallIndex).toBe(1);
    expect(hitClear.blockedByOpening).toBe(false);
    expect(hitClear.x).toBeCloseTo(210, 2); // 240 - 30

    // Shumë larg çdo muri
    const tooFar = snapFurnitureToLrgxWall({ x: 0, y: 0 }, 80, 60, zones, 50);
    expect(tooFar.snapped).toBe(false);
  });
});

describe('LRGX 3ds Max Recipe Bridge (`encodeLrgxRecipePayload`)', () => {
  it('kodifikon recetën me schema 3, indekse 1-based dhe njësi cm', () => {
    const settings = createDefaultLrgxSettings({
      stairWall: 2,
      openings: [
        {
          id: 'op1',
          wallIndex: 0,
          level: 1,
          type: 'Door',
          centerPercent: 50,
          width: 90,
          height: 210,
          sillHeight: 0,
          doorOpenPercent: 20,
          hinge: 2,
        },
      ],
    });
    const recipe = encodeLrgxRecipePayload(settings);
    expect(recipe.schema).toBe(3);
    expect(recipe.engine_version).toBe('0.6');
    expect(recipe.units).toBe('cm');
    expect(recipe.params.stairWall).toBe(3); // 0-based 2 -> 1-based 3
    expect(recipe.openings[0].wall).toBe(1); // 0-based 0 -> 1-based 1
    expect(recipe.openings[0].kind).toBe(1); // Door -> 1
    expect(recipe.openings[0].swing).toBe(20);
  });

  it('kalon në schema 4 kur përdoren veçoritë 0.6 (Hip roof = 5 ose SlidingDoor)', () => {
    const settings = createDefaultLrgxSettings({ roof: 5 });
    const recipe = encodeLrgxRecipePayload(settings);
    expect(recipe.schema).toBe(4);
  });
});

describe('BuildingGeneratorPanel UI', () => {
  it('renderon 6 seksionet, presetin Vilë 2K dhe editorin 2D', () => {
    const onChangeSettings = vi.fn();
    const onToggleEnabled = vi.fn();
    const settings = createDefaultLrgxSettings();

    render(
      <BuildingGeneratorPanel
        isOpen={true}
        onClose={() => {}}
        settings={settings}
        enabled={false}
        onToggleEnabled={onToggleEnabled}
        onChangeSettings={onChangeSettings}
      />
    );

    expect(screen.getByTestId('lrgx-building-panel')).toBeTruthy();
    expect(screen.getByText(/1\. Plani Bazë/i)).toBeTruthy();
    expect(screen.getByText(/4\. Çatia & Oxhaku/i)).toBeTruthy();
    expect(screen.getByText(/6\. Shkallët/i)).toBeTruthy();

    fireEvent.click(screen.getByText('Vilë 2K'));
    expect(onChangeSettings).toHaveBeenCalledTimes(1);
    expect(onToggleEnabled).toHaveBeenCalledWith(true);
  });
});

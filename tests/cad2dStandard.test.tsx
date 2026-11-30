/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import React from 'react';
import {
  CAD_2D_STANDARD,
  TV_FURNITURE_2D_BLUEPRINT,
  computeDoorSwingArcPath,
  computeNonClippingSvgHeight,
  computeUniformShelfPositions,
  getCadHdfThicknessCm,
} from '../src/services/cad2dStandard';
import { RULES_CONFIG } from '../src/types/kitchen';
import { WardrobeConfig, createWardrobeModule } from '../src/types/wardrobe';
import { WardrobeSchematicView } from '../src/components/wardrobe/WardrobeSchematicView';
import { ModularItem } from '../src/types/kitchen';
import { SchematicView } from '../src/components/SchematicView';
import { SideSectionView } from '../src/components/SideSectionView';
import { LinkageDoorInput } from '../src/types/linkageDoor';
import { LinkageDoorSchematicView } from '../src/components/linkageDoor/LinkageDoorSchematicView';

const { jsPdfCalls, jsPdfConstructorMock, resetJsPdfCalls } = vi.hoisted(() => {
  const calls = {
    setFillColor: [] as number[][],
    rect: [] as unknown[][],
    line: [] as unknown[][],
    addImage: [] as unknown[][],
    save: [] as unknown[][],
  };

  const reset = () => {
    Object.values(calls).forEach((arr) => {
      arr.length = 0;
    });
  };

  const ctor = vi.fn().mockImplementation(function MockJsPDF() {
    const instance: any = {
      setFillColor: vi.fn((...args: number[]) => {
        calls.setFillColor.push(args);
        return instance;
      }),
      setDrawColor: vi.fn(() => instance),
      setTextColor: vi.fn(() => instance),
      setLineWidth: vi.fn(() => instance),
      setLineCap: vi.fn(() => instance),
      setLineJoin: vi.fn(() => instance),
      setLineDashPattern: vi.fn(() => instance),
      setFont: vi.fn(() => instance),
      setFontSize: vi.fn(() => instance),
      rect: vi.fn((...args: unknown[]) => {
        calls.rect.push(args);
        return instance;
      }),
      roundedRect: vi.fn(() => instance),
      line: vi.fn((...args: unknown[]) => {
        calls.line.push(args);
        return instance;
      }),
      circle: vi.fn(() => instance),
      ellipse: vi.fn(() => instance),
      moveTo: vi.fn(() => instance),
      lineTo: vi.fn(() => instance),
      curveTo: vi.fn(() => instance),
      close: vi.fn(() => instance),
      fillStroke: vi.fn(() => instance),
      stroke: vi.fn(() => instance),
      fill: vi.fn(() => instance),
      text: vi.fn(() => instance),
      addImage: vi.fn((...args: unknown[]) => {
        calls.addImage.push(args);
        return instance;
      }),
      saveGraphicsState: vi.fn(() => instance),
      restoreGraphicsState: vi.fn(() => instance),
      setGState: vi.fn(() => instance),
      save: vi.fn((...args: unknown[]) => {
        calls.save.push(args);
        return Promise.resolve();
      }),
    };
    return instance;
  });

  return {
    jsPdfCalls: calls,
    jsPdfConstructorMock: ctor,
    resetJsPdfCalls: reset,
  };
});

vi.mock('jspdf', () => ({
  jsPDF: jsPdfConstructorMock,
  GState: vi.fn().mockImplementation(function MockGState(opts: unknown) {
    return opts;
  }),
}));

describe('CAD_2D_STANDARD & Blueprint Kontrata Unike (përfshirë Mobilje TV)', () => {
  it('defines canonical architectural constants and non-clipping viewport height formulas', () => {
    expect(CAD_2D_STANDARD.dimensions.boardThicknessCm).toBe(1.8);
    expect(CAD_2D_STANDARD.dimensions.hdfThicknessCm).toBe(0.4);
    expect(getCadHdfThicknessCm('kitchen')).toBe(RULES_CONFIG.backThicknessCm);
    expect(getCadHdfThicknessCm('kitchen')).toBe(0.3);
    expect(getCadHdfThicknessCm('wardrobe')).toBe(0.4);
    expect(getCadHdfThicknessCm('hallway')).toBe(0.4);
    expect(CAD_2D_STANDARD.dimensions.doorSwingDeg).toBe(90);
    expect(CAD_2D_STANDARD.mandatoryParityLayers.front.length).toBeGreaterThanOrEqual(4);
    expect(CAD_2D_STANDARD.mandatoryParityLayers.top.length).toBeGreaterThanOrEqual(5);
    expect(CAD_2D_STANDARD.mandatoryParityLayers.side.length).toBeGreaterThanOrEqual(5);

    const dims = computeNonClippingSvgHeight({
      maxVerticalCm: 270,
      scale: 2.1,
      armCount: 2,
    });
    expect(dims.bandHeightPx).toBeGreaterThanOrEqual(270 * 2.1 + 54 + 92);
    expect(dims.totalHeightPx).toBeGreaterThanOrEqual(dims.bandHeightPx * 2);

    const shelves = computeUniformShelfPositions(100, 200, 3);
    expect(shelves).toEqual([125, 150, 175]);

    const swing = computeDoorSwingArcPath({
      hingeX: 10,
      frontY: 80,
      leafW: 50,
      isLeftDoor: true,
    });
    expect(swing.openLine).toEqual({ x1: 10, y1: 80, x2: 10, y2: 130 });
    expect(swing.arcPath).toContain('A 50 50 0 0 1 10 130');
  });

  it('provides the mandatory Mobilje TV 3-view blueprint specification', () => {
    expect(TV_FURNITURE_2D_BLUEPRINT.moduleKey).toBe('tv_furniture');
    expect(TV_FURNITURE_2D_BLUEPRINT.defaultsCm.consoleDepthCm).toBe(45);
    expect(TV_FURNITURE_2D_BLUEPRINT.defaultsCm.upperCabinetDepthCm).toBe(35);
    expect(TV_FURNITURE_2D_BLUEPRINT.viewRequirements.front.length).toBeGreaterThanOrEqual(3);
    expect(TV_FURNITURE_2D_BLUEPRINT.viewRequirements.top.length).toBeGreaterThanOrEqual(3);
    expect(TV_FURNITURE_2D_BLUEPRINT.viewRequirements.side.length).toBeGreaterThanOrEqual(3);
  });
});

describe('WardrobeSchematicView — Standardi Unik CAD 2D (Planimetri & Prerje Anësore)', () => {
  it('renders detailed Top Plan (rods, 90° swings, sliding rails, legend) and non-clipped Side Section with module selector', () => {
    const hingedCloset = createWardrobeModule('HangLong', {
      widthCm: 100,
      depthCm: 60,
      heightCm: 270,
      plinthCm: 8,
      topBoxCm: 50,
      doorSystem: 'Hinged',
      doorCount: 2,
      verticalDividers: 1,
    });
    const tvTower = createWardrobeModule('TvTower', {
      widthCm: 120,
      depthCm: 55,
      heightCm: 240,
      plinthCm: 8,
      topBoxCm: 0,
      doorSystem: 'Open',
      doorCount: 0,
    });
    const slidingMod = createWardrobeModule('Mixed', {
      widthCm: 160,
      depthCm: 65,
      heightCm: 250,
      plinthCm: 8,
      topBoxCm: 0,
      doorSystem: 'Sliding',
      doorCount: 2,
      verticalDividers: 1,
    });

    const config: WardrobeConfig = {
      kind: 'wardrobe',
      wallLengthCm: 380,
      roomHeightCm: 275,
      layoutShape: 'Straight',
      globalDoorSystem: 'Hinged',
      globalDoorStyle: 'Flat',
      globalHandle: 'LinearBar',
      globalMaterial: 'OakWood',
      modulesA: [hingedCloset, tvTower, slidingMod],
      modulesB: [],
      modulesC: [],
    };

    const onSelect = vi.fn();
    const { container } = render(
      <WardrobeSchematicView
        config={config}
        selectedId={hingedCloset.id}
        onSelectModule={onSelect}
      />
    );

    // 1. Pamja nga Lart (Top Plan)
    fireEvent.click(screen.getByRole('button', { name: /Pamja nga Lart/ }));
    expect(screen.getByTestId('wardrobe-top-view')).toBeTruthy();
    expect(screen.getAllByTestId('wardrobe-top-hanging-rod').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByTestId('top-sliding-rails')).toBeTruthy();
    expect(screen.getByTestId('cad-legend-strip')).toBeTruthy();
    expect(container.querySelectorAll('path').length).toBeGreaterThanOrEqual(2);

    // 2. Pamja Anësore (Side Section) — moduli 270 cm me TopBox 50 cm & pa prerje y < 0
    fireEvent.click(screen.getByRole('button', { name: /Pamja Anësore/ }));
    expect(screen.getByTestId('wardrobe-side-section-A')).toBeTruthy();
    expect(screen.getByTestId('wardrobe-side-selector-A')).toBeTruthy();
    expect(screen.getAllByTestId('wardrobe-side-hanging-rod-section').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('wardrobe-side-topbox-section')).toBeTruthy();

    const svg = container.querySelector('svg')!;
    const rects = Array.from(svg.querySelectorAll('rect'));
    for (const r of rects) {
      const yAttr = r.getAttribute('y');
      if (yAttr !== null && !r.closest('[transform]')) {
        expect(Number(yAttr)).toBeGreaterThanOrEqual(0);
      }
    }

    // Kliko modulin e dytë (TvTower) përmes selector chips në Pamjen Anësore
    const tvChip = screen.getByRole('button', { name: /Zgjidh modulin #2 · 120×55/ });
    fireEvent.click(tvChip);
    expect(onSelect).toHaveBeenCalledWith(tvTower.id);
  });
});

describe('Kitchen SchematicView & SideSectionView — Standardi Unik CAD 2D', () => {
  const sampleModules: ModularItem[] = [
    {
      id: 'k1',
      baseType: 'StandardDoors',
      widthCm: 80,
      depthCm: 56,
      heightCm: 82,
      wallType: 'StandardDoor',
      wallHeightCm: 72,
      wallDepthCm: 35,
      doorStyle: 'Flat',
      handle: 'LinearBar',
      hasLedStrip: true,
      material: 'OakWood',
    },
    {
      id: 'k2',
      baseType: 'DrawerPack',
      widthCm: 60,
      depthCm: 56,
      heightCm: 82,
      drawerCount: 3,
      wallType: 'None',
      wallHeightCm: 72,
      wallDepthCm: 35,
      doorStyle: 'Flat',
      handle: 'LinearBar',
      hasLedStrip: false,
      material: 'OakWood',
    },
    {
      id: 'k3',
      baseType: 'SinkUnit',
      widthCm: 80,
      depthCm: 56,
      heightCm: 82,
      wallType: 'StandardDoor',
      wallHeightCm: 72,
      wallDepthCm: 35,
      doorStyle: 'Flat',
      handle: 'LinearBar',
      hasLedStrip: true,
      material: 'OakWood',
    },
    {
      id: 'k4',
      baseType: 'BaseSpiceCabinet',
      widthCm: 30,
      depthCm: 56,
      heightCm: 82,
      wallType: 'None',
      wallHeightCm: 72,
      wallDepthCm: 35,
      doorStyle: 'Flat',
      handle: 'LinearBar',
      hasLedStrip: false,
      material: 'OakWood',
    },
  ];

  it('renders Kitchen Top View with 90° door swing arcs, drawer pull-out footprints, and CadLegendStrip', () => {
    const { container } = render(
      <SchematicView
        modules={sampleModules}
        selectedId="k1"
        onSelectModule={() => {}}
        wallLengthCm={280}
        plinthHeightCm={10}
        worktopThicknessCm={3.8}
        globalHandle="LinearBar"
        globalDoorStyle="Flat"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Pamja nga Lart/ }));
    expect(screen.getByTestId('kitchen-top-view')).toBeTruthy();
    expect(screen.getByTestId('cad-legend-strip')).toBeTruthy();
    expect(screen.getByText(/Hapja e kanatave 90°/)).toBeTruthy();
    expect(screen.getByText(/Sirtarë \/ Erëzues \/ Kosh Pull-out/)).toBeTruthy();
    // Double doors on k1 + k3 -> at least 4 swing arc paths
    expect(container.querySelectorAll('path').length).toBeGreaterThanOrEqual(4);
  });

  it('renders 2D LED strip visualization with pale yellow lines based on hasLedStrip in Front and Top views', () => {
    render(
      <SchematicView
        modules={sampleModules}
        selectedId="k1"
        onSelectModule={() => {}}
        wallLengthCm={280}
        plinthHeightCm={10}
        worktopThicknessCm={3.8}
        globalHandle="LinearBar"
        globalDoorStyle="Flat"
      />
    );

    // Front View: k1 and k3 have hasLedStrip: true, k2 and k4 have false
    expect(screen.getByTestId('led-strip-front-k1')).toBeTruthy();
    expect(screen.getByTestId('led-strip-front-k3')).toBeTruthy();
    expect(screen.queryByTestId('led-strip-front-k2')).toBeNull();
    expect(screen.queryByTestId('led-strip-front-k4')).toBeNull();

    const k1FrontLed = screen.getByTestId('led-strip-front-k1');
    const lines = k1FrontLed.querySelectorAll('line');
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines[0].getAttribute('stroke')).toBe('#fef08a');

    // Switch to Top View
    fireEvent.click(screen.getByRole('button', { name: /Pamja nga Lart/ }));
    expect(screen.getByTestId('top-led-strip-k1')).toBeTruthy();
    expect(screen.getByTestId('top-led-strip-k3')).toBeTruthy();
    expect(screen.queryByTestId('top-led-strip-k2')).toBeNull();
    expect(screen.queryByTestId('top-led-strip-k4')).toBeNull();

    const k1TopLed = screen.getByTestId('top-led-strip-k1');
    const topLines = k1TopLed.querySelectorAll('line');
    expect(topLines[0].getAttribute('stroke')).toBe('#fef08a');
    expect(screen.getByText(/Shiritat LED \(vija e verdhë e zbehtë\)/)).toBeTruthy();
  });

  it('renders Kitchen SideSectionView with interactive arm module selector and sink/spice cross-sections', () => {
    const onSelect = vi.fn();
    render(
      <SideSectionView
        selectedModule={sampleModules[2]}
        modulesA={sampleModules}
        selectedId="k3"
        onSelectModule={onSelect}
        plinthHeightCm={10}
        worktopThicknessCm={3.8}
        globalHandle="LinearBar"
      />
    );

    expect(screen.getByTestId('kitchen-side-section-A')).toBeTruthy();
    expect(screen.getByTestId('kitchen-side-selector-A')).toBeTruthy();
    expect(screen.getByTestId('kitchen-side-sink-section')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Zgjidh modulin #4 · 30×56/ }));
    expect(onSelect).toHaveBeenCalledWith('k4');
  });
});

describe('LinkageDoorSchematicView — Pamja e 4-të Prerje Tërthore (Section) & White-Mode PDF', () => {
  const linkageInput: LinkageDoorInput = {
    L_clear: 2500,
    H_opening: 2700,
    isPocketMode: true,
    D_pocket: 700,
    hideFullyInPocket: true,
    panelCountMode: 'AUTO',
    hasCoverDoor: true,
    hasFloorStrip: true,
    openRatio: 0,
    coverDoorRatio: 1,
  };

  beforeEach(() => {
    resetJsPdfCalls();
  });

  it('switches to Prerje Tërthore (Section) showing 50mm recessed ceiling track, 8mm glass stiles, 12mm wheels and exports White-Mode PDF', async () => {
    const { container } = render(<LinkageDoorSchematicView input={linkageInput} />);

    fireEvent.click(screen.getByRole('button', { name: /Prerje Tërthore/ }));
    expect(screen.getByTestId('linkage-section-group')).toBeTruthy();
    expect(screen.getByTestId('cad-legend-strip')).toBeTruthy();

    const text = container.textContent || '';
    expect(text).toContain('PRERJE TËRTHORE KONSTRUKTIVE');
    expect(text).toContain('50mm Recess');
    expect(text).toContain('H_opening = 2700 mm');
    expect(text).toContain('Thellësia e Shinave: 4 × 46 mm = 184 mm');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eksporto skicën 2D në PDF' }));
    });

    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(jsPdfCalls.setFillColor).toContainEqual([255, 255, 255]);
    expect(String(jsPdfCalls.save[0][0])).toMatch(
      /^3DPanel_LinkageDoor_2D_section_\d{4}-\d{2}-\d{2}\.pdf$/
    );
  });
});

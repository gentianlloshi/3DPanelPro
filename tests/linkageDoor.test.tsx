/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import React from 'react';
import {
  LinkageDoorInput,
  SYSTEM_CONSTANTS,
} from '../src/types/linkageDoor';
import {
  solveLinkageSystem,
  generateLinkageBom,
  exportLinkageBomToCsv,
  generateMaxScriptEmitter,
  generateCSharpModelCode,
  buildSolvedLinkageSpec,
  exportSolvedLinkageSpecJson,
} from '../src/services/linkageDoorSolver';
import { ModuleLauncherHome } from '../src/components/ModuleLauncherHome';
import { LinkageDoorSchematicView } from '../src/components/linkageDoor/LinkageDoorSchematicView';
import { LinkageDoorWorkspace } from '../src/components/linkageDoor/LinkageDoorWorkspace';

const {
  autoTableCalls,
  autoTableMock,
  jsPdfCalls,
  jsPdfConstructorMock,
  resetJsPdfCalls,
} = vi.hoisted(() => {
  const autoTables: Array<{ head?: unknown[]; body?: unknown[] }> = [];
  const autoTableFn = vi.fn((doc: any, opts: any) => {
    autoTables.push({ head: opts?.head, body: opts?.body });
    doc.lastAutoTable = { finalY: (opts?.startY ?? 30) + 40 };
  });

  const calls = {
    setFillColor: [] as number[][],
    setDrawColor: [] as number[][],
    setTextColor: [] as number[][],
    rect: [] as unknown[][],
    roundedRect: [] as unknown[][],
    line: [] as unknown[][],
    circle: [] as unknown[][],
    ellipse: [] as unknown[][],
    moveTo: [] as unknown[][],
    lineTo: [] as unknown[][],
    curveTo: [] as unknown[][],
    text: [] as unknown[][],
    addImage: [] as unknown[][],
    save: [] as unknown[][],
    ctorOpts: [] as unknown[],
  };

  const reset = () => {
    Object.values(calls).forEach((arr) => {
      arr.length = 0;
    });
    autoTables.length = 0;
    autoTableFn.mockClear();
  };

  const ctor = vi.fn().mockImplementation(function MockJsPDF(opts?: unknown) {
    calls.ctorOpts.push(opts);
    const instance: any = {
      lastAutoTable: { finalY: 40 },
      setFillColor: vi.fn((...args: number[]) => {
        calls.setFillColor.push(args);
        return instance;
      }),
      setDrawColor: vi.fn((...args: number[]) => {
        calls.setDrawColor.push(args);
        return instance;
      }),
      setTextColor: vi.fn((...args: number[]) => {
        calls.setTextColor.push(args);
        return instance;
      }),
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
      roundedRect: vi.fn((...args: unknown[]) => {
        calls.roundedRect.push(args);
        return instance;
      }),
      line: vi.fn((...args: unknown[]) => {
        calls.line.push(args);
        return instance;
      }),
      circle: vi.fn((...args: unknown[]) => {
        calls.circle.push(args);
        return instance;
      }),
      ellipse: vi.fn((...args: unknown[]) => {
        calls.ellipse.push(args);
        return instance;
      }),
      moveTo: vi.fn((...args: unknown[]) => {
        calls.moveTo.push(args);
        return instance;
      }),
      lineTo: vi.fn((...args: unknown[]) => {
        calls.lineTo.push(args);
        return instance;
      }),
      curveTo: vi.fn((...args: unknown[]) => {
        calls.curveTo.push(args);
        return instance;
      }),
      close: vi.fn(() => instance),
      fill: vi.fn(() => instance),
      stroke: vi.fn(() => instance),
      fillStroke: vi.fn(() => instance),
      text: vi.fn((...args: unknown[]) => {
        calls.text.push(args);
        return instance;
      }),
      addImage: vi.fn((...args: unknown[]) => {
        calls.addImage.push(args);
        return instance;
      }),
      addPage: vi.fn(() => instance),
      getNumberOfPages: vi.fn(() => 1),
      setPage: vi.fn(() => instance),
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
    autoTableCalls: autoTables,
    autoTableMock: autoTableFn,
    jsPdfCalls: calls,
    jsPdfConstructorMock: ctor,
    resetJsPdfCalls: reset,
  };
});

vi.mock('jspdf-autotable', () => ({
  default: autoTableMock,
}));

vi.mock('jspdf', () => ({
  jsPDF: jsPdfConstructorMock,
  GState: vi.fn().mockImplementation(function MockGState(opts: unknown) {
    return opts;
  }),
}));

vi.mock('../src/components/linkageDoor/LinkageDoorThreeView', () => ({
  LinkageDoorThreeView: () => <div data-testid="mock-linkage-3d-view">Mock 3D View</div>,
}));

describe('Linkage Pocket Door — Engineering & Mathematical Solver', () => {
  const baseInput: LinkageDoorInput = {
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

  it('correctly selects N = 4 and W_p = 645mm for user showcase kitchen (L_clear=2500, D_pocket=700)', () => {
    // Structural and pocket fit bounds:
    // L_req = 2500 + 30 - 10 = 2520 mm
    // maxPocketFit = 700 - 25 = 675 mm
    // N=2 -> W_p = (2520 + 20) / 2 = 1270 mm (> 1050 mm, exceeds maxPanelWidth)
    // N=3 -> W_p = (2520 + 40) / 3 = 853.33 mm (> 675 mm, exceeds pocket depth with hideFullyInPocket=true)
    // N=4 -> W_p = (2520 + 60) / 4 = 645 mm (<= 675 mm, fits 100% inside pocket!)
    const solution = solveLinkageSystem(baseInput);

    expect(solution.N).toBe(4);
    expect(solution.panelWidth).toBe(645);
    expect(solution.protrusion).toBe(0);
    expect(solution.warning).toBeNull();
    expect(solution.trackPitch).toBe(46);
    expect(solution.damperCount).toBe(8); // 2 * N
    expect(solution.canCloseCoverDoor).toBe(false); // openRatio is 0.0
  });

  it('selects N = 3 when hideFullyInPocket is false, allowing protrusion', () => {
    const inputWithProtrusion: LinkageDoorInput = {
      ...baseInput,
      hideFullyInPocket: false,
    };

    const solution = solveLinkageSystem(inputWithProtrusion);

    expect(solution.N).toBe(3);
    expect(solution.panelWidth).toBe(853.3);
    // maxPocketFit = 675, protrusion = 853.3 - 675 = 178.3 mm
    expect(solution.protrusion).toBe(178.3);
    expect(solution.warning).toContain('178mm jashtë xhepit');
  });

  it('respects forced panelCountMode (e.g. forced N = 2, 3, or 4)', () => {
    const forced3 = solveLinkageSystem({ ...baseInput, panelCountMode: 3 });
    expect(forced3.N).toBe(3);
    expect(forced3.panelWidth).toBe(853.3);

    const forced2 = solveLinkageSystem({ ...baseInput, panelCountMode: 2 });
    expect(forced2.N).toBe(2);
    expect(forced2.panelWidth).toBe(1270);
  });

  it('calculates exact kinematics across closed, half, and fully open states', () => {
    // 1. Closed state (openRatio = 0.0)
    const closed = solveLinkageSystem({ ...baseInput, openRatio: 0.0 });
    expect(closed.kinematics).toHaveLength(4);
    // N=4: xNClosed = 700 - 30 = 670 mm
    // Panel 4: 670 + 0 * (645 - 20) = 670 mm
    // Panel 1: 670 + 3 * (645 - 20) = 670 + 1875 = 2545 mm
    expect(closed.kinematics[3].xCurrent).toBe(670);
    expect(closed.kinematics[0].xCurrent).toBe(2545);
    expect(closed.kinematics[0].zOffset).toBe(0);
    expect(closed.kinematics[1].zOffset).toBe(46);
    expect(closed.kinematics[2].zOffset).toBe(92);
    expect(closed.kinematics[3].zOffset).toBe(138);

    // 2. Open state (openRatio = 1.0)
    const open = solveLinkageSystem({ ...baseInput, openRatio: 1.0 });
    // All panels line up at back buffer = 25 mm
    expect(open.kinematics[0].xCurrent).toBe(25);
    expect(open.kinematics[1].xCurrent).toBe(25);
    expect(open.kinematics[2].xCurrent).toBe(25);
    expect(open.kinematics[3].xCurrent).toBe(25);

    // 3. Half open (openRatio = 0.5)
    const half = solveLinkageSystem({ ...baseInput, openRatio: 0.5 });
    // Panel 1: 2545 + 0.5 * (25 - 2545) = 1285 mm
    expect(half.kinematics[0].xCurrent).toBe(1285);
  });

  it('enforces anti-collision safety guard: cover door can close ONLY when openRatio >= 0.99 and protrusion == 0', () => {
    // Closed sliding panels -> cover door cannot close
    const closed = solveLinkageSystem({ ...baseInput, openRatio: 0.0 });
    expect(closed.canCloseCoverDoor).toBe(false);

    // Half-open -> cover door cannot close
    const half = solveLinkageSystem({ ...baseInput, openRatio: 0.5 });
    expect(half.canCloseCoverDoor).toBe(false);

    // Fully open with 0 protrusion -> cover door CAN close safely!
    const fullyOpen = solveLinkageSystem({ ...baseInput, openRatio: 1.0 });
    expect(fullyOpen.canCloseCoverDoor).toBe(true);

    // Fully open BUT with protrusion > 0 -> cover door CANNOT close
    const fullyOpenWithProtrusion = solveLinkageSystem({
      ...baseInput,
      panelCountMode: 3,
      openRatio: 1.0,
    });
    expect(fullyOpenWithProtrusion.protrusion).toBeGreaterThan(0);
    expect(fullyOpenWithProtrusion.canCloseCoverDoor).toBe(false);
  });

  it('computes glass dimensions, panel weights, and cavity widths', () => {
    const solution = solveLinkageSystem(baseInput);
    // H_opening = 2700, bottomGap = 12, top clearance = 5 -> H_p = 2683 mm
    expect(solution.panelHeight).toBe(2683);
    // glassW = 645 - 2 * 20 + 16 = 621 mm
    expect(solution.glassW).toBe(621);
    // glassH = 2683 - 2 * 20 + 16 = 2659 mm
    expect(solution.glassH).toBe(2659);
    // Panel weight ~ 40-45 kg
    expect(solution.panelWeightKg).toBeGreaterThan(35);
    expect(solution.panelWeightKg).toBeLessThan(50);
  });
});

describe('Linkage Pocket Door — BOM and Code Generation', () => {
  const input: LinkageDoorInput = {
    L_clear: 2500,
    H_opening: 2700,
    isPocketMode: true,
    D_pocket: 700,
    hideFullyInPocket: true,
    panelCountMode: 'AUTO',
    hasCoverDoor: true,
    hasFloorStrip: true,
    openRatio: 0.0,
    coverDoorRatio: 1.0,
  };

  it('generates complete Bill of Materials (BOM) with 6063-T5 aluminum profiles and hardware', () => {
    const solution = solveLinkageSystem(input);
    const bom = generateLinkageBom(input, solution);

    expect(bom.length).toBeGreaterThan(6);

    const stiles = bom.find((b) => b.id === 'prof_vert')!;
    expect(stiles.quantity).toBe(solution.N * 2);
    expect(stiles.material).toContain('6063-T5');

    const rails = bom.find((b) => b.id === 'prof_horiz')!;
    expect(rails.quantity).toBe(solution.N * 2);

    const glass = bom.find((b) => b.id === 'glass_panels')!;
    expect(glass.quantity).toBe(solution.N);
    expect(glass.dimensionsMm).toContain('8 mm');

    const dampers = bom.find((b) => b.id === 'dampers')!;
    expect(dampers.quantity).toBe(solution.N * 2);

    const wheels = bom.find((b) => b.id === 'anti_sway_wheels')!;
    expect(wheels.quantity).toBe(solution.N * 2);

    const pivotCover = bom.find((b) => b.id === 'cover_door_hardware');
    expect(pivotCover).toBeDefined();
  });

  it('generates valid MaxScript rig code with Float_Script and openRatio controller', () => {
    const solution = solveLinkageSystem(input);
    const msCode = generateMaxScriptEmitter(input, solution);

    expect(msCode).toContain('LinkageSystem_Ctrl');
    expect(msCode).toContain('float_script()');
    expect(msCode).toContain('LinkageControls');
    expect(msCode).toContain('openRatio');
    expect(msCode).toContain('LinkageSystem_Panel_');
    expect(msCode).toContain('LinkageSystem_TopTrack');
    expect(msCode).toContain('LinkageSystem_PocketCabinet');
  });

  it('builds canonical SolvedLinkageSpec JSON and generates C# consumer without duplicated solver formulas', () => {
    const solution = solveLinkageSystem(input);
    const bom = generateLinkageBom(input, solution);
    const spec = buildSolvedLinkageSpec(input, solution, bom, '2026-11-18T12:00:00.000Z');
    const jsonText = exportSolvedLinkageSpecJson(input, solution, bom, '2026-11-18T12:00:00.000Z');
    const parsed = JSON.parse(jsonText);

    expect(spec.schema).toBe('3dpanel.linkage.spec.v1');
    expect(spec.units).toBe('mm');
    expect(parsed.constants.frameDepth).toBe(40);
    expect(parsed.solution.N).toBe(solution.N);
    expect(parsed.solution.panelWidth).toBe(solution.panelWidth);
    expect(parsed.bom.length).toBe(bom.length);

    const csCode = generateCSharpModelCode(input, solution, bom);

    expect(csCode).toContain('namespace Panel3D.Core.Doors');
    expect(csCode).toContain('public sealed class SolvedLinkageSpec');
    expect(csCode).toContain('public sealed class LinkageDoorInput');
    expect(csCode).toContain('public static class LinkageDoorSpecLoader');
    expect(csCode).toContain('FromJson(string json)');
    expect(csCode).toContain('3dpanel.linkage.spec.v1');
    expect(csCode).toContain('"trackPitch": 46');
    expect(csCode).not.toContain('public static LinkageDoorSolution Solve');
  });
});

describe('ModuleLauncherHome — Dyer me Xhep Integration', () => {
  it('renders 4 module launcher options including Dyer me Xhep and fires onSelectModule', () => {
    const onSelect = vi.fn();
    render(<ModuleLauncherHome onSelectModule={onSelect} />);

    const doorBtn = screen.getByRole('button', { name: /Dyer me Xhep/ });
    expect(doorBtn).toBeTruthy();
    expect(screen.getByText('Linkage Pocket Door 2D / 3D')).toBeTruthy();

    fireEvent.click(doorBtn);
    expect(onSelect).toHaveBeenCalledWith('linkageDoor');
  });
});

describe('LinkageDoorSchematicView — 2D CAD Blueprint & Elevation Proportion', () => {
  const testInput: LinkageDoorInput = {
    L_clear: 2500,
    H_opening: 2700,
    isPocketMode: true,
    D_pocket: 700,
    hideFullyInPocket: true,
    panelCountMode: 'AUTO',
    hasCoverDoor: true,
    hasFloorStrip: true,
    openRatio: 0.0,
    coverDoorRatio: 1.0,
  };

  it('renders Elevation view with full H_opening = 2700mm, ceiling and floor benchmarks without clipping', () => {
    const { container } = render(<LinkageDoorSchematicView input={testInput} />);

    // Switch to Ballore (Elevation) view
    const elevationBtn = screen.getByRole('button', { name: /Ballore/ });
    fireEvent.click(elevationBtn);

    const text = container.textContent || '';

    // Verify unclipped vertical height callouts
    expect(text).toContain('Lartësia H_opening = 2700 mm');
    expect(text).toContain('TAVANI (+2700 mm)');
    expect(text).toContain('DYSHEMEJA (±0.00 mm)');
    expect(text).toContain('H_p = 2683 mm');

    // Verify panel dimension and total span
    expect(text).toContain('645 × 2683 mm');
    expect(text).toContain('Gjatësia Totale e Shinës = 3200 mm');
  });

  it('switches between Kombinuar, Planimetri (Top), and Ballore (Elevation) modes cleanly', () => {
    const { container } = render(<LinkageDoorSchematicView input={testInput} />);

    // Combined mode shows both Plan and Elevation
    expect(container.textContent).toContain('PLAN VIEW');
    expect(container.textContent).toContain('FRONT ELEVATION');

    // Switch to Plan mode
    fireEvent.click(screen.getByRole('button', { name: /Planimetri/ }));
    expect(container.textContent).toContain('PLAN VIEW');
    expect(container.textContent).not.toContain('FRONT ELEVATION');

    // Switch to Elevation mode
    fireEvent.click(screen.getByRole('button', { name: /Ballore/ }));
    expect(container.textContent).not.toContain('PLAN VIEW');
    expect(container.textContent).toContain('FRONT ELEVATION');
  });

  it('keeps total track horizontal length invariant while scaling vertical height proportionally when H_opening changes', () => {
    const { rerender } = render(
      <LinkageDoorSchematicView input={{ ...testInput, H_opening: 2200 }} />
    );

    const group2200 = screen.getByTestId('linkage-elevation-group');
    const width2200 = Number(group2200.getAttribute('data-draw-width'));
    const height2200 = Number(group2200.getAttribute('data-draw-height'));

    rerender(<LinkageDoorSchematicView input={{ ...testInput, H_opening: 2700 }} />);
    const group2700 = screen.getByTestId('linkage-elevation-group');
    const width2700 = Number(group2700.getAttribute('data-draw-width'));
    const height2700 = Number(group2700.getAttribute('data-draw-height'));

    rerender(<LinkageDoorSchematicView input={{ ...testInput, H_opening: 3200 }} />);
    const group3200 = screen.getByTestId('linkage-elevation-group');
    const width3200 = Number(group3200.getAttribute('data-draw-width'));
    const height3200 = Number(group3200.getAttribute('data-draw-height'));

    // Total track horizontal width stays completely invariant across H_opening changes
    expect(width2200).toBe(width2700);
    expect(width2700).toBe(width3200);

    // Floor-to-ceiling height scales proportionally with H_opening
    expect(height2700).toBeGreaterThan(height2200);
    expect(height3200).toBeGreaterThan(height2700);
    expect(height2700 / height2200).toBeCloseTo(2700 / 2200, 2);
    expect(height3200 / height2700).toBeCloseTo(3200 / 2700, 2);
  });
});

describe('Linkage Pocket Door — White Mode 2D Vector PDF & BOM PDF Export', () => {
  const testInput: LinkageDoorInput = {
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

  beforeEach(() => {
    resetJsPdfCalls();
  });

  it('exports pure vector White Mode PDF directly from LinkageDoorSchematicView', async () => {
    render(<LinkageDoorSchematicView input={testInput} />);

    // Default combined mode export
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eksporto skicën 2D në PDF' }));
    });

    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(jsPdfCalls.setFillColor).toContainEqual([255, 255, 255]);
    expect(jsPdfCalls.line.length).toBeGreaterThan(5);
    expect(jsPdfCalls.rect.length).toBeGreaterThan(4);
    expect(String(jsPdfCalls.save[0][0])).toMatch(
      /^3DPanel_LinkageDoor_2D_combined_\d{4}-\d{2}-\d{2}\.pdf$/
    );

    // Switch to Ballore (Elevation) and export again
    resetJsPdfCalls();
    fireEvent.click(screen.getByRole('button', { name: /Ballore/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eksporto skicën 2D në PDF' }));
    });

    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(String(jsPdfCalls.save[0][0])).toMatch(
      /^3DPanel_LinkageDoor_2D_elevation_\d{4}-\d{2}-\d{2}\.pdf$/
    );
  });

  it('exports 2D PDF from LinkageDoorWorkspace header in both 3D (offscreen) and 2D modes', async () => {
    render(<LinkageDoorWorkspace />);

    // 1. Starts in 3D mode -> clicking "Pamja 2D PDF" renders schematic offscreen and exports vector PDF
    const workspacePdfBtn = screen.getByRole('button', { name: /Pamja 2D PDF/ });
    await act(async () => {
      fireEvent.click(workspacePdfBtn);
    });

    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(String(jsPdfCalls.save[0][0])).toMatch(
      /^3DPanel_LinkageDoor_2D_combined_\d{4}-\d{2}-\d{2}\.pdf$/
    );

    // 2. Switch to Skica 2D and click "Pamja 2D PDF"
    fireEvent.click(screen.getByRole('button', { name: /Skica 2D/ }));
    resetJsPdfCalls();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Pamja 2D PDF/ }));
    });

    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
  });

  it('exports BOM to formatted landscape A4 vector PDF via jsPDF + autoTable in LinkageDoorWorkspace BOM modal and generates valid CSV', async () => {
    const solution = solveLinkageSystem(testInput);
    const bomItems = generateLinkageBom(testInput, solution);
    const csv = exportLinkageBomToCsv(testInput, solution, bomItems);
    expect(csv).toContain('Linkage Pocket Door (6063-T5)');
    expect(csv).toContain('Profil Vertikal Alumini');

    resetJsPdfCalls();
    render(<LinkageDoorWorkspace />);

    fireEvent.click(screen.getByRole('button', { name: /Eksporto BOM/ }));
    const downloadPdfBtn = await screen.findByRole('button', { name: 'Shkarko BOM në PDF' });

    await act(async () => {
      fireEvent.click(downloadPdfBtn);
    });

    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });

    expect(jsPdfCalls.ctorOpts[0]).toMatchObject({ format: 'a4', orientation: 'landscape' });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(String(jsPdfCalls.save[0][0])).toMatch(
      /^3DPanel_LinkageDoor_BOM_\d{4}-\d{2}-\d{2}\.pdf$/
    );

    const renderedTexts = jsPdfCalls.text.map((c) => String(c[0])).join(' | ');
    expect(renderedTexts).toContain('Linkage Pocket Door');
    expect(renderedTexts).toContain('2500 mm');
    expect(autoTableMock).toHaveBeenCalled();
    const tableSerialized = JSON.stringify(autoTableCalls);
    expect(tableSerialized).toContain('Profil Vertikal Alumini');
  });

  it('keeps quick preset labels synchronized with solver panel counts (Sallon 3200mm -> 4 Kanate, Kompakt 1800mm -> 3 Kanate)', () => {
    render(<LinkageDoorWorkspace />);

    const sallonBtn = screen.getByRole('button', { name: /Sallon 3200mm/ });
    expect(sallonBtn.textContent).toContain('4 Kanate');
    fireEvent.click(sallonBtn);
    expect(screen.getByText('4 kanate')).toBeTruthy();

    const kompaktBtn = screen.getByRole('button', { name: /Kompakt 1800mm/ });
    expect(kompaktBtn.textContent).toContain('3 Kanate');
    fireEvent.click(kompaktBtn);
    expect(screen.getByText('3 kanate')).toBeTruthy();
  });

  it('allows switching between C# Consumer and SolvedLinkageSpec JSON inside the C# Engine modal', () => {
    render(<LinkageDoorWorkspace />);

    fireEvent.click(screen.getByRole('button', { name: /C# Engine/ }));
    expect(screen.getByText(/LinkageDoorSpecLoader/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'JSON (SolvedLinkageSpec)' }));
    const pre = screen.getByText(/"schema": "3dpanel.linkage.spec.v1"/);
    expect(pre.textContent).toContain('"units": "mm"');
    expect(pre.textContent).toContain('"trackPitch": 46');
  });
});



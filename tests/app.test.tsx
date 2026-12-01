import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react';
import { BottomActionToolbar } from '../src/components/BottomActionToolbar';
import { NumberField } from '../src/components/NumberField';
import { BomModal } from '../src/components/BomModal';
import { ModuleInspector, checkSinkCooktopErgonomics } from '../src/components/ModuleInspector';
import {
  SchematicView,
  computeSchematicElevationHeightCm,
  computeSchematicViewportScale,
} from '../src/components/SchematicView';
import { computeKitchenHandleBox } from '../src/components/ThreePerspectiveView';
import { summarizePreviewHandles } from '../src/components/PreviewMode3D';
import { REFERENCE_SCENARIOS } from '../src/config/referenceScenarios';
import { ModuleLauncherHome } from '../src/components/ModuleLauncherHome';
import App from '../src/App';
import { generateBom, generateBomFromConfig } from '../src/services/bomCalculator';
import { export2dSvgToPdf } from '../src/services/pdfExport';
import {
  KITCHEN_CUSTOM_PRESETS_KEY,
  loadCustomKitchenPresets,
} from '../src/services/projectStorage';
import {
  getEffectiveHandleOrientation,
  getDrawerFrontLayouts,
} from '../src/types/kitchen';

const { autoTableCalls, autoTableMock, jsPdfCalls, jsPdfConstructorMock, resetJsPdfCalls } = vi.hoisted(() => {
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

const toolbar = (onBuild: () => void) =>
  render(<BottomActionToolbar totalRunLengthCm={280} baseModulesCount={4} wallModulesCount={4} edgeBanding2mmM={10} worktopAreaM2={2} onBuildIn3dsMax={onBuild} onOpenBom={() => {}} isBuilding={false} />);

describe('build shortcut', () => {
  it('plain Enter does NOT build, Ctrl+Enter does', () => {
    const build = vi.fn(); toolbar(build);
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(build).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    expect(build).toHaveBeenCalledTimes(1);
  });
  it('does not build while a modal dialog is open', () => {
    const build = vi.fn(); toolbar(build);
    const d = document.createElement('div'); d.setAttribute('aria-modal', 'true'); document.body.appendChild(d);
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    expect(build).not.toHaveBeenCalled(); d.remove();
  });
});

describe('NumberField', () => {
  it('lets the user clear the field, applies valid values live, clamps on blur', () => {
    const commit = vi.fn();
    const { rerender } = render(<NumberField ariaLabel="w" value={60} min={15} max={120} onCommit={commit} />);
    const input = screen.getByLabelText('w') as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');            // not forced to a number while typing
    expect(commit).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '75' } });
    expect(commit).toHaveBeenLastCalledWith(75);
    fireEvent.change(input, { target: { value: '999' } });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    fireEvent.blur(input);
    expect(commit).toHaveBeenLastCalledWith(120); // clamped
    rerender(<NumberField ariaLabel="w" value={120} min={15} max={120} onCommit={commit} />);
    expect(input.value).toBe('120');
  });
  it('reverts an empty draft on blur', () => {
    const commit = vi.fn();
    render(<NumberField ariaLabel="w" value={60} min={15} max={120} onCommit={commit} />);
    const input = screen.getByLabelText('w') as HTMLInputElement;
    fireEvent.focus(input); fireEvent.change(input, { target: { value: '' } }); fireEvent.blur(input);
    expect(input.value).toBe('60'); expect(commit).not.toHaveBeenCalled();
  });
});

describe('BomModal dialog', () => {
  it('has dialog semantics, closes on Escape and on backdrop click', () => {
    const onClose = vi.fn();
    const bom = generateBom([], 10, 3.8);
    const { container } = render(<BomModal isOpen onClose={onClose} bom={bom} />);
    const dlg = screen.getByRole('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.mouseDown(container.firstElementChild as Element);
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('App undo/redo', () => {
  it('delete module -> Anulo restores it; Ctrl+Z / Ctrl+Y work', async () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Kuzhina/ }));
    const count = () => screen.getAllByRole('button').filter(b => /^Moduli \d+:/.test(b.getAttribute('aria-label') || '')).length;
    expect(count()).toBe(4);
    fireEvent.click(screen.getAllByLabelText('Fshi modulin')[0]);
    expect(count()).toBe(3);
    // toast offers an undo action
    fireEvent.click(screen.getByRole('button', { name: 'Anulo' }));
    expect(count()).toBe(4);
    // keyboard: delete again, undo with Ctrl+Z, redo with Ctrl+Y
    act(() => { vi.advanceTimersByTime(600); });
    fireEvent.click(screen.getAllByLabelText('Fshi modulin')[0]);
    expect(count()).toBe(3);
    act(() => { vi.advanceTimersByTime(600); });
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(count()).toBe(4);
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true });
    expect(count()).toBe(3);
    vi.useRealTimers();
  });
  it('new toast is not hidden early by the previous toast timer', () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Kuzhina/ }));
    fireEvent.click(screen.getAllByLabelText('Dupliko modulin')[0]);   // toast #1 at t=0
    act(() => { vi.advanceTimersByTime(3000); });
    fireEvent.click(screen.getAllByLabelText('Dupliko modulin')[0]);   // toast #2 at t=3s
    act(() => { vi.advanceTimersByTime(2000); });                       // t=5s: old timer would have fired at 4s
    expect(screen.getAllByText(/Moduli u duplikua/).length).toBeGreaterThan(0);
    vi.useRealTimers();
  });
});

describe('ModuleInspector material category filter', () => {
  const sampleModule = REFERENCE_SCENARIOS[0].config.modulesA[0];
  const sampleIsland = REFERENCE_SCENARIOS.find((s) => s.id === 'K02')!.config.islands![0];

  it('filters module CabinetMaterial options by Wood, Matte, Gloss, and All categories', () => {
    const onUpdateModule = vi.fn();
    render(
      <ModuleInspector
        module={sampleModule}
        moduleIndex={0}
        totalModules={1}
        onUpdateModule={onUpdateModule}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );

    const allBtn = screen.getByRole('button', { name: 'Të gjitha (18)' });
    const woodBtn = screen.getByRole('button', { name: 'Dru (5)' });
    const matteBtn = screen.getByRole('button', { name: 'Mat (10)' });
    const glossBtn = screen.getByRole('button', { name: 'Shkëlqim (3)' });

    expect(allBtn.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Antracit Mat')).toBeTruthy();
    expect(screen.getByText('Lisi Natyral')).toBeTruthy();
    expect(screen.getByText('E Bardhë me Shkëlqim')).toBeTruthy();

    fireEvent.click(woodBtn);
    expect(woodBtn.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Lisi Natyral')).toBeTruthy();
    expect(screen.getByText('Arre Canaletto')).toBeTruthy();
    expect(screen.queryByText('Antracit Mat')).toBeNull();
    expect(screen.queryByText('E Bardhë me Shkëlqim')).toBeNull();

    fireEvent.click(matteBtn);
    expect(screen.getByText('Antracit Mat')).toBeTruthy();
    expect(screen.getByText('Kashmir / Bezhë Mat')).toBeTruthy();
    expect(screen.getByText('Jeshile Pylli Mat')).toBeTruthy();
    expect(screen.queryByText('Lisi Natyral')).toBeNull();

    fireEvent.click(glossBtn);
    expect(screen.getByText('E Bardhë me Shkëlqim')).toBeTruthy();
    expect(screen.queryByText('Antracit Mat')).toBeNull();

    fireEvent.click(screen.getByText('E Bardhë me Shkëlqim'));
    expect(onUpdateModule).toHaveBeenCalledWith({ material: 'GlossWhite' });

    fireEvent.click(allBtn);
    expect(screen.getByText('Antracit Mat')).toBeTruthy();
  });

  it('filters island CabinetMaterial options by category when an island is selected', () => {
    const onUpdateIsland = vi.fn();
    render(
      <ModuleInspector
        module={sampleModule}
        selectedIsland={sampleIsland}
        moduleIndex={0}
        totalModules={1}
        onUpdateModule={() => {}}
        onUpdateIsland={onUpdateIsland}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Dru (5)' }));
    expect(screen.getByText('Lisi Natyral')).toBeTruthy();
    expect(screen.queryByText('Antracit Mat')).toBeNull();

    fireEvent.click(screen.getByText('Lisi Natyral'));
    expect(onUpdateIsland).toHaveBeenCalledWith(sampleIsland.id, { material: 'OakWood' });
  });

  it('lets the user select independent carcass material on modules and islands and apply globally', () => {
    const onUpdateModule = vi.fn();
    const onApplyCarcassMaterialToAll = vi.fn();
    const { rerender } = render(
      <ModuleInspector
        module={sampleModule}
        moduleIndex={0}
        totalModules={1}
        globalCarcassMaterial="White"
        onUpdateModule={onUpdateModule}
        onApplyCarcassMaterialToAll={onApplyCarcassMaterialToAll}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );

    const carcassSection = screen.getByTestId('carcass-material-section');
    expect(carcassSection.textContent).toContain('MATERIALI I KARKASËS');
    expect(carcassSection.textContent).toContain('Melaminë e Bardhë');

    fireEvent.click(within(carcassSection).getByText('Melaminë Gri e Çelët'));
    expect(onUpdateModule).toHaveBeenCalledWith({ carcassMaterial: 'LightGrey' });

    fireEvent.click(within(carcassSection).getByText('Melaminë Antracit'));
    expect(onUpdateModule).toHaveBeenCalledWith({ carcassMaterial: 'MatteAnthracite' });

    fireEvent.click(screen.getByRole('button', { name: 'Zbato karkasën në të gjithë' }));
    expect(onApplyCarcassMaterialToAll).toHaveBeenCalledWith('White');

    const onUpdateIsland = vi.fn();
    rerender(
      <ModuleInspector
        module={sampleModule}
        selectedIsland={sampleIsland}
        moduleIndex={0}
        totalModules={1}
        globalCarcassMaterial="White"
        onUpdateModule={() => {}}
        onUpdateIsland={onUpdateIsland}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );

    fireEvent.click(screen.getByText('Melaminë Kashmir'));
    expect(onUpdateIsland).toHaveBeenCalledWith(sampleIsland.id, { carcassMaterial: 'CashmereBeige' });
  });
});

describe('PDF export for BOM and 2D views', () => {
  it('exports current BOM report to pure vector A4 Landscape PDF via jsPDF + autoTable from BomModal', async () => {
    resetJsPdfCalls();

    const k01Config = REFERENCE_SCENARIOS[0].config;
    const bom = generateBomFromConfig(k01Config);
    render(<BomModal isOpen onClose={() => {}} bom={bom} />);

    const pdfBtn = screen.getByRole('button', { name: 'Shkarko BOM në PDF' });
    await act(async () => {
      fireEvent.click(pdfBtn);
    });

    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });

    expect(jsPdfCalls.ctorOpts[0]).toMatchObject({ format: 'a4', orientation: 'landscape' });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(autoTableMock).toHaveBeenCalled();
    expect(autoTableCalls.length).toBeGreaterThanOrEqual(2);
    const renderedTexts = jsPdfCalls.text.map((call) => String(call[0])).join(' | ');
    expect(renderedTexts).toContain('Lista e Prerjes');
    expect(renderedTexts).toContain('420 cm');
    expect(String(jsPdfCalls.save[0][0])).toMatch(
      /^3DPanel_Kuzhina_BOM_\d{4}-\d{2}-\d{2}\.pdf$/
    );
  });

  it('exports 2D Front, Top, and Side Section views to pure vector PDF and hides top-bar 2D PDF export in 3D view', async () => {
    const k01Config = REFERENCE_SCENARIOS[0].config;
    render(
      <SchematicView
        modules={k01Config.modulesA}
        selectedId={k01Config.modulesA[0].id}
        onSelectModule={() => {}}
        wallLengthCm={k01Config.wallLengthCm}
        plinthHeightCm={k01Config.plinthHeightCm}
        worktopThicknessCm={k01Config.worktopThicknessCm}
        globalHandle={k01Config.globalHandle}
        globalDoorStyle={k01Config.globalDoorStyle}
      />
    );

    // 1. Front 2D view
    jsPdfConstructorMock.mockClear();
    resetJsPdfCalls();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eksporto pamjen 2D në PDF' }));
    });
    expect(jsPdfConstructorMock).toHaveBeenCalledWith(
      expect.objectContaining({ orientation: 'landscape', unit: 'mm', format: 'a4' })
    );
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(jsPdfCalls.line.length).toBeGreaterThan(10);
    expect(jsPdfCalls.rect.length).toBeGreaterThan(5);
    expect(jsPdfCalls.text.length).toBeGreaterThan(5);
    expect(jsPdfCalls.save).toHaveLength(1);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_2D_front_\d{4}-\d{2}-\d{2}\.pdf$/);

    // 2. Top 2D view
    fireEvent.click(screen.getByRole('button', { name: /Pamja nga Lart/ }));
    resetJsPdfCalls();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eksporto pamjen 2D në PDF' }));
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(jsPdfCalls.save).toHaveLength(1);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_2D_top_\d{4}-\d{2}-\d{2}\.pdf$/);

    // 3. Side Section 2D view
    fireEvent.click(screen.getByRole('button', { name: /Pamja Anësore/ }));
    resetJsPdfCalls();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Eksporto prerjen 2D në PDF' }));
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(jsPdfCalls.save).toHaveLength(1);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_2D_side_\d{4}-\d{2}-\d{2}\.pdf$/);

    // 4. 3D view should not show the top-bar 2D PDF export button
    fireEvent.click(screen.getByRole('button', { name: /Pamja 3D/ }));
    expect(screen.queryByRole('button', { name: 'Eksporto pamjen 2D në PDF' })).toBeNull();
  });

  it('renders SVG paths, shapes, white-mode CAD print colors, door material tints, and rotated text as pure PDF vectors', async () => {
    resetJsPdfCalls();

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 600 400');
    svg.innerHTML = `
      <rect width="100%" height="100%" fill="#09090b" />
      <rect x="20" y="20" width="200" height="300" fill="#111827" data-print-fill="#e7cba4" stroke="#334155" />
      <rect x="24" y="250" width="190" height="30" fill="#1e3a8a" stroke="#93c5fd" />
      <rect x="24" y="210" width="190" height="30" fill="#1e293b" stroke="#60a5fa" />
      <line x1="25" y1="60" x2="215" y2="60" stroke="#fbbf24" stroke-width="2" />
      <path d="M 300 100 L 360 100 Q 380 120 360 140 Z" fill="none" stroke="#38bdf8" stroke-width="1.5" />
      <g transform="translate(10, 200) rotate(-90)">
        <text x="0" y="0" fill="#e4e4e7" text-anchor="middle">60 cm</text>
      </g>
      <text x="120" y="15" fill="#e4e4e7">▼ +82.0 cm · Kuzhina ë ç</text>
    `;

    await export2dSvgToPdf(svg, {
      viewKind: 'front',
      viewTitle: 'Kuzhina Modulare — Pamja Ballore',
      widthPx: 600,
      heightPx: 400,
    });

    // Zero raster image embeds
    expect(jsPdfCalls.addImage).toHaveLength(0);

    // White background (255, 255, 255) & crisp black/dark strokes (#0f172a -> 15, 23, 42)
    expect(jsPdfCalls.setFillColor).toContainEqual([255, 255, 255]);
    expect(jsPdfCalls.setDrawColor).toContainEqual([15, 23, 42]);

    // Door material data-print-fill (#e7cba4 -> 231, 203, 164) preserved
    expect(jsPdfCalls.setFillColor).toContainEqual([231, 203, 164]);

    // Dark-blue drawer (#1e3a8a) converted to light printable tint (#eff6ff -> 239, 246, 255) with #1d4ed8 stroke
    expect(jsPdfCalls.setFillColor).toContainEqual([239, 246, 255]);
    expect(jsPdfCalls.setDrawColor).toContainEqual([29, 78, 216]);

    // Dark-slate converted to #f1f5f9 (241, 245, 249), never leaving #09090b (9,9,11) or #1e3a8a (30,58,138)
    expect(jsPdfCalls.setFillColor).toContainEqual([241, 245, 249]);
    expect(jsPdfCalls.setFillColor).not.toContainEqual([9, 9, 11]);
    expect(jsPdfCalls.setFillColor).not.toContainEqual([30, 58, 138]);

    // SVG <path> vectorized via moveTo/lineTo/curveTo
    expect(jsPdfCalls.moveTo.length).toBeGreaterThanOrEqual(1);
    expect(jsPdfCalls.lineTo.length).toBeGreaterThanOrEqual(1);
    expect(jsPdfCalls.curveTo.length).toBeGreaterThanOrEqual(1);

    // Text preserved as native PDF text, WinAnsi sanitized, and rotated label carries +90 angle
    const texts = jsPdfCalls.text.map((call) => call[0]);
    expect(texts).toContain('> +82.0 cm · Kuzhina ë ç');
    const rotatedCall = jsPdfCalls.text.find((call) => call[0] === '60 cm');
    expect(rotatedCall).toBeTruthy();
    expect((rotatedCall?.[3] as { angle?: number })?.angle).toBeCloseTo(90, 1);
  });

  it('exports white-mode vector 2D PDF from BottomActionToolbar both in 2D view and when switched to 3D view', async () => {
    localStorage.removeItem('3dpanel.project.v2');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Kuzhina/ }));

    // 1. Export directly from BottomActionToolbar while in Front 2D view
    resetJsPdfCalls();
    const bottomPdfBtn = screen.getByRole('button', { name: /Pamja 2D PDF/ });
    await act(async () => {
      fireEvent.click(bottomPdfBtn);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(jsPdfCalls.save).toHaveLength(1);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_2D_front_\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(jsPdfCalls.line.length).toBeGreaterThan(20);
    expect(jsPdfCalls.rect.length).toBeGreaterThan(10);

    // 2. Switch to 3D Perspective view and click BottomActionToolbar 2D PDF button — still exports Front 2D vector schematic
    fireEvent.click(screen.getByRole('button', { name: /Pamja 3D/ }));
    resetJsPdfCalls();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Pamja 2D PDF/ }));
    });
    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_2D_front_\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(jsPdfCalls.line.length).toBeGreaterThan(20);
    expect(jsPdfCalls.setFillColor).toContainEqual([255, 255, 255]);
  });

  it('exports white-mode vector 2D PDF from bottom footer in Wardrobe and Hallway workspaces, both in 2D and 3D views', async () => {
    localStorage.removeItem('3dpanel.project.v2');
    localStorage.removeItem('3dpanel.wardrobe.v1');
    localStorage.removeItem('3dpanel.hallway.v1');
    render(<App />);

    // 1. Navigate to Wardrobe ("Dollap Dhome Gjumi")
    fireEvent.click(screen.getByRole('button', { name: /Dollap/ }));
    expect(await screen.findByText(/Gjerësia Totale:/i)).toBeTruthy();

    // Export 2D PDF from bottom footer in Front view
    resetJsPdfCalls();
    const wardrobeBottomPdfBtn = screen.getByRole('button', { name: /Pamja 2D PDF/ });
    await act(async () => {
      fireEvent.click(wardrobeBottomPdfBtn);
    });
    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_Dollap_2D_front_\d{4}-\d{2}-\d{2}\.pdf$/);

    // Switch Wardrobe to 3D view and export 2D PDF from bottom footer
    fireEvent.click(screen.getByRole('button', { name: 'Pamja 3D' }));
    resetJsPdfCalls();
    await act(async () => {
      fireEvent.click(wardrobeBottomPdfBtn);
    });
    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_Dollap_2D_front_\d{4}-\d{2}-\d{2}\.pdf$/);

    // 2. Return to Home and enter Hallway ("Garderobë Korridori")
    fireEvent.click(screen.getByRole('button', { name: 'Kthehu në Home' }));
    fireEvent.click(screen.getByRole('button', { name: /Garderobë Korridori/ }));
    expect(await screen.findByText('Garderobë v1')).toBeTruthy();

    // Export 2D PDF from bottom footer in Hallway Front view
    resetJsPdfCalls();
    const hallwayBottomPdfBtn = screen.getByRole('button', { name: /Pamja 2D PDF/ });
    await act(async () => {
      fireEvent.click(hallwayBottomPdfBtn);
    });
    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_Garderobe_2D_front_\d{4}-\d{2}-\d{2}\.pdf$/);

    // Switch Hallway to 3D view and export 2D PDF from bottom footer
    fireEvent.click(screen.getByRole('tab', { name: 'Skena 3D' }));
    resetJsPdfCalls();
    await act(async () => {
      fireEvent.click(hallwayBottomPdfBtn);
    });
    await waitFor(() => {
      expect(jsPdfCalls.save).toHaveLength(1);
    });
    expect(jsPdfCalls.addImage).toHaveLength(0);
    expect(String(jsPdfCalls.save[0][0])).toMatch(/^3DPanel_Garderobe_2D_front_\d{4}-\d{2}-\d{2}\.pdf$/);
  });
});

describe('ModuleInspector ergonomics checker (sink-to-cooktop >= 60 cm)', () => {
  const k01Modules = REFERENCE_SCENARIOS.find((s) => s.id === 'K01')!.config.modulesA;
  const sinkMod = k01Modules.find((m) => m.baseType === 'SinkUnit')!;
  const hobMod = k01Modules.find((m) => m.baseType === 'CooktopUnit')!;
  const drawerMod = k01Modules.find((m) => m.baseType === 'DrawerPack')!;

  it('shows warning alert when sink and cooktop are less than 60 cm apart', () => {
    // K01 has SinkUnit immediately adjacent to CooktopUnit (0 cm gap)
    expect(checkSinkCooktopErgonomics({ modulesA: k01Modules })).toEqual({
      hasBoth: true,
      minDistanceCm: 0,
      isTooClose: true,
    });

    const { rerender } = render(
      <ModuleInspector
        module={sinkMod}
        modulesA={k01Modules}
        layoutShape="Straight"
        moduleIndex={2}
        totalModules={k01Modules.length}
        onUpdateModule={() => {}}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Paralajmërim Ergonomik (< 60 cm)');
    expect(alert.textContent).toContain('0 cm');

    // Separate by a 45 cm drawer -> still < 60 cm
    rerender(
      <ModuleInspector
        module={sinkMod}
        modulesA={[sinkMod, { ...drawerMod, widthCm: 45 }, hobMod]}
        layoutShape="Straight"
        moduleIndex={0}
        totalModules={3}
        onUpdateModule={() => {}}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );
    expect(screen.getByRole('alert').textContent).toContain('45 cm');

    // Separate by a 60 cm drawer -> >= 60 cm (warning disappears, OK status shown)
    rerender(
      <ModuleInspector
        module={sinkMod}
        modulesA={[sinkMod, { ...drawerMod, widthCm: 60 }, hobMod]}
        layoutShape="Straight"
        moduleIndex={0}
        totalModules={3}
        onUpdateModule={() => {}}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('60 cm');
  });
});

describe('2D Front and Side views for LShape and UShape multi-arm layouts', () => {
  it('renders both Krahu A and Krahu B in 2D Front and 2D Side views for LShape (K03)', () => {
    const k03 = REFERENCE_SCENARIOS.find((s) => s.id === 'K03')!.config;
    const onSelectModule = vi.fn();
    const { container } = render(
      <SchematicView
        modules={k03.modulesA}
        modulesB={k03.modulesB}
        modulesC={k03.modulesC}
        layoutShape={k03.layoutShape}
        selectedId={k03.modulesA[0].id}
        onSelectModule={onSelectModule}
        wallLengthCm={k03.wallLengthCm}
        plinthHeightCm={k03.plinthHeightCm}
        worktopThicknessCm={k03.worktopThicknessCm}
        ceilingHeightCm={k03.ceilingHeightCm}
        topBoxEnabled={k03.topBoxEnabled}
        globalHandle={k03.globalHandle}
        globalDoorStyle={k03.globalDoorStyle}
      />
    );

    const frontSvg = container.querySelector('svg.block')!;
    expect(frontSvg.textContent).toContain('KRAHU A (Kryesor)');
    expect(frontSvg.textContent).toContain('KRAHU B (Anësor)');
    expect(frontSvg.textContent).toContain('QOSHE (meeting)');
    expect(frontSvg.textContent).toContain('B#1');
    expect(frontSvg.textContent).toContain('B#2');

    const frontHeight = Number(frontSvg.getAttribute('height'));
    expect(frontHeight).toBeGreaterThan(1500);

    // Switch to 2D Side Section view
    fireEvent.click(screen.getByRole('button', { name: /Pamja Anësore/ }));
    const sideSvg = container.querySelector('svg.block')!;
    expect(sideSvg.textContent).toContain('PRERJA ANËSORE · KRAHU A (Kryesor)');
    expect(sideSvg.textContent).toContain('PRERJA ANËSORE · KRAHU B (Anësor)');
    expect(sideSvg.textContent).not.toContain('KRAHU C');
  });

  it('renders all three arms (A, B, C) in 2D Front and 2D Side views for UShape (K05)', () => {
    const k05 = REFERENCE_SCENARIOS.find((s) => s.id === 'K05')!.config;
    const { container } = render(
      <SchematicView
        modules={k05.modulesA}
        modulesB={k05.modulesB}
        modulesC={k05.modulesC}
        layoutShape={k05.layoutShape}
        selectedId={k05.modulesA[0].id}
        onSelectModule={() => {}}
        wallLengthCm={k05.wallLengthCm}
        plinthHeightCm={k05.plinthHeightCm}
        worktopThicknessCm={k05.worktopThicknessCm}
        ceilingHeightCm={k05.ceilingHeightCm}
        globalHandle={k05.globalHandle}
        globalDoorStyle={k05.globalDoorStyle}
      />
    );

    const frontSvg = container.querySelector('svg.block')!;
    expect(frontSvg.textContent).toContain('KRAHU A (Kryesor)');
    expect(frontSvg.textContent).toContain('KRAHU B (Majtas)');
    expect(frontSvg.textContent).toContain('KRAHU C (Djathtas)');
    expect(frontSvg.textContent).toContain('QOSHE (leMans)');
    expect(frontSvg.textContent).toContain('QOSHE (blind)');

    const frontHeight = Number(frontSvg.getAttribute('height'));
    expect(frontHeight).toBeGreaterThan(2400);

    // Switch to 2D Side Section view
    fireEvent.click(screen.getByRole('button', { name: /Pamja Anësore/ }));
    const sideSvg = container.querySelector('svg.block')!;
    expect(sideSvg.textContent).toContain('PRERJA ANËSORE · KRAHU A (Kryesor)');
    expect(sideSvg.textContent).toContain('PRERJA ANËSORE · KRAHU B (Majtas)');
    expect(sideSvg.textContent).toContain('PRERJA ANËSORE · KRAHU C (Djathtas)');
  });
});

describe('Home module launcher and multi-module navigation', () => {
  it('starts on Home with 3 module buttons (Kuzhina, Dollap, Garderobë Korridori) and allows returning to Home', async () => {
    render(<App />);

    // Home renders all 3 module selection buttons
    const kitchenBtn = screen.getByRole('button', { name: /Kuzhina/ });
    const wardrobeBtn = screen.getByRole('button', { name: /Dollap/ });
    const hallwayBtn = screen.getByRole('button', { name: /Garderobë Korridori/ });
    expect(kitchenBtn).toBeTruthy();
    expect(wardrobeBtn).toBeTruthy();
    expect(hallwayBtn).toBeTruthy();

    // Open Kitchen and return to Home
    fireEvent.click(kitchenBtn);
    expect(screen.getByRole('button', { name: 'Kthehu në Home' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Pamja Ballore/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kthehu në Home' }));
    expect(screen.getByRole('button', { name: /Dollap/ })).toBeTruthy();

    // Open Wardrobe (Dollap) and return to Home
    fireEvent.click(screen.getByRole('button', { name: /Dollap/ }));
    expect(await screen.findByText('Dollap v2')).toBeTruthy();
    expect(screen.getByText('HAPËSIRAT (BAYS) & BRENDËSIA')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kthehu në Home' }));
    expect(screen.getByRole('button', { name: /Garderobë Korridori/ })).toBeTruthy();

    // Open Hallway Furniture (Garderobë Korridori) and return to Home
    fireEvent.click(screen.getByRole('button', { name: /Garderobë Korridori/ }));
    expect(await screen.findByText('Garderobë v1')).toBeTruthy();
    expect(screen.getByText('SEKUENCA E GARDEROBËS SË KORRIDORIT')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kthehu në Home' }));
    expect(screen.getByRole('button', { name: /Kuzhina/ })).toBeTruthy();
  });

  it('renders balanced 3x2 launcher with all 5 modules + 6th Projekti i Unifikuar (1:N) card and handles all clicks', () => {
    const onSelectModule = vi.fn();
    const onOpenProjectManager = vi.fn();

    render(
      <ModuleLauncherHome
        onSelectModule={onSelectModule}
        onOpenProjectManager={onOpenProjectManager}
      />
    );

    expect(screen.getByText(/3DPanel v\d+\.\d+\.\d+ · Studio & Prodhim/)).toBeTruthy();
    expect(screen.getByText('Zgjidhni modulin me të cilin dëshironi të punoni')).toBeTruthy();

    const expectedModules: Array<{ cta: RegExp; id: string }> = [
      { cta: /Hap Kuzhinën/, id: 'kitchen' },
      { cta: /Hap Dollapin/, id: 'wardrobe' },
      { cta: /Hap Garderobën/, id: 'hallway' },
      { cta: /Hap Mobilje TV/, id: 'tvFurniture' },
      { cta: /Hap Dyer me Xhep/, id: 'linkageDoor' },
    ];

    expectedModules.forEach(({ cta, id }) => {
      const btn = screen.getByRole('button', { name: cta });
      expect(btn).toBeTruthy();
      fireEvent.click(btn);
      expect(onSelectModule).toHaveBeenLastCalledWith(id);
    });
    expect(onSelectModule).toHaveBeenCalledTimes(5);

    // 6th card: Projekti i Unifikuar (1:N) + header access
    expect(screen.getByText('1:N · IndexedDB · BUILD_PROJECT')).toBeTruthy();
    expect(screen.getByText('Gati · Multi-Dhomë')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Hap Projektin/ }));
    expect(onOpenProjectManager).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Projekti i Unifikuar \(1:N\)/i }));
    expect(onOpenProjectManager).toHaveBeenCalledTimes(2);
  });
});

describe('BomModal Assembly Instructions 3D visual preview', () => {
  it('opens a 3D isometric SVG preview for the selected module and supports explode toggle & module switching', () => {
    const k01 = REFERENCE_SCENARIOS.find((s) => s.id === 'K01')!.config;
    const bom = generateBomFromConfig(k01);
    const drawerMod = k01.modulesA[1]; // DrawerPack (#2)

    render(<BomModal isOpen onClose={() => {}} bom={bom} selectedModuleId={drawerMod.id} />);

    const assemblyBtn = screen.getByRole('button', { name: 'Assembly Instructions' });
    expect(assemblyBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(assemblyBtn);
    expect(assemblyBtn.getAttribute('aria-pressed')).toBe('true');

    // Verify 3D isometric SVG preview rendered with polygons for the selected module
    const svgPreview = screen.getByRole('img', { name: /Pamja 3D e montimit/ });
    expect(svgPreview).toBeTruthy();
    expect(svgPreview.querySelectorAll('polygon').length).toBeGreaterThanOrEqual(6);

    // Selected module should be pre-selected in the selector
    const select = screen.getByLabelText('Moduli i Zgjedhur:') as HTMLSelectElement;
    expect(select.value).toBe(drawerMod.id);

    // Toggle explode <-> assemble
    expect(screen.getByText('55%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mblidh' }));
    expect(screen.getByText('0%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Shpërnda' }));
    expect(screen.getByText('55%')).toBeTruthy();

    // Switch to another module (#1 TallOvenTower)
    fireEvent.change(select, { target: { value: k01.modulesA[0].id } });
    expect(select.value).toBe(k01.modulesA[0].id);
  });
});

describe('ModuleInspector Cabinet Lighting toggle and status UI', () => {
  it('toggles hasLedStrip via Cabinet Lighting switch and displays status for standard and tall display modules', () => {
    const k01 = REFERENCE_SCENARIOS.find((s) => s.id === 'K01')!.config;
    const baseMod = { ...k01.modulesA[1], hasLedStrip: false };
    const onUpdateModule = vi.fn();

    const { rerender } = render(
      <ModuleInspector
        module={baseMod}
        moduleIndex={1}
        totalModules={k01.modulesA.length}
        onUpdateModule={onUpdateModule}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );

    const toggle = screen.getByRole('switch', { name: 'Cabinet Lighting' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByTestId('inspector-led-status').textContent).toContain('LED Joaktiv');
    expect(screen.getByText('Joaktiv (Off)')).toBeTruthy();

    fireEvent.click(toggle);
    expect(onUpdateModule).toHaveBeenCalledWith({ hasLedStrip: true });

    // Re-render with hasLedStrip enabled
    rerender(
      <ModuleInspector
        module={{ ...baseMod, hasLedStrip: true }}
        moduleIndex={1}
        totalModules={k01.modulesA.length}
        onUpdateModule={onUpdateModule}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );

    expect(screen.getByRole('switch', { name: 'Cabinet Lighting' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('inspector-led-status').textContent).toContain('LED Aktiv');
    expect(screen.getByText('Aktiv (On)')).toBeTruthy();

    fireEvent.click(screen.getByRole('switch', { name: 'Cabinet Lighting' }));
    expect(onUpdateModule).toHaveBeenCalledWith({ hasLedStrip: false });

    // Also works for TallDisplay (where wallType is 'None')
    const k06TallDisplay = REFERENCE_SCENARIOS.find((s) => s.id === 'K06')!.config.modulesA.find(
      (m) => m.baseType === 'TallDisplay'
    )!;
    rerender(
      <ModuleInspector
        module={k06TallDisplay}
        moduleIndex={0}
        totalModules={4}
        onUpdateModule={onUpdateModule}
        onDuplicateModule={() => {}}
        onDeleteModule={() => {}}
      />
    );
    expect(screen.getByRole('switch', { name: 'Cabinet Lighting' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(/Shirit LED i integruar në rafte \/ vitrinë/)).toBeTruthy();
  });

  it('updates UI status in App timeline and inspector when Cabinet Lighting is toggled', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Kuzhina/ }));

    // Initial selected module (#1 mod_1_sink) starts with hasLedStrip: true, and all 4 initial modules have LED on
    const toggle = screen.getByRole('switch', { name: 'Cabinet Lighting' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('inspector-led-status').textContent).toContain('LED Aktiv');
    expect(screen.getAllByTitle('Cabinet Lighting: Aktiv').length).toBe(4);

    // Toggle OFF
    fireEvent.click(toggle);
    expect(screen.getByRole('switch', { name: 'Cabinet Lighting' }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByTestId('inspector-led-status').textContent).toContain('LED Joaktiv');
    expect(screen.getAllByTitle('Cabinet Lighting: Aktiv').length).toBe(3);

    // Toggle back ON
    fireEvent.click(screen.getByRole('switch', { name: 'Cabinet Lighting' }));
    expect(screen.getByRole('switch', { name: 'Cabinet Lighting' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('inspector-led-status').textContent).toContain('LED Aktiv');
    expect(screen.getAllByTitle('Cabinet Lighting: Aktiv').length).toBe(4);
  });
});

describe('Kitchen SchematicView door styles and handle types', () => {
  it('renders Shaker/Slatted overlays and Knob/FingerPull handles in 2D Front view', () => {
    const k01 = REFERENCE_SCENARIOS.find((s) => s.id === 'K01')!.config;
    const knobShakerModules = k01.modulesA.map((m) => ({
      ...m,
      handle: 'Knob' as const,
      doorStyle: 'Shaker' as const,
    }));
    const { container, rerender } = render(
      <SchematicView
        modules={knobShakerModules}
        selectedId={k01.modulesA[0].id}
        onSelectModule={() => {}}
        wallLengthCm={k01.wallLengthCm}
        plinthHeightCm={k01.plinthHeightCm}
        worktopThicknessCm={k01.worktopThicknessCm}
        globalHandle="Knob"
        globalDoorStyle="Shaker"
      />
    );

    const svg = container.querySelector('svg.block')!;
    expect(svg.querySelectorAll('circle').length).toBeGreaterThanOrEqual(3);
    const shakerRects = svg.querySelectorAll('rect').length;

    const fingerSlattedModules = k01.modulesA.map((m) => ({
      ...m,
      handle: 'FingerPull' as const,
      doorStyle: 'Slatted' as const,
    }));
    rerender(
      <SchematicView
        modules={fingerSlattedModules}
        selectedId={k01.modulesA[0].id}
        onSelectModule={() => {}}
        wallLengthCm={k01.wallLengthCm}
        plinthHeightCm={k01.plinthHeightCm}
        worktopThicknessCm={k01.worktopThicknessCm}
        globalHandle="FingerPull"
        globalDoorStyle="Slatted"
      />
    );

    const svgSlatted = container.querySelector('svg.block')!;
    expect(svgSlatted.querySelectorAll('line').length).toBeGreaterThan(20);
    expect(shakerRects).toBeGreaterThan(10);
  });
});

describe('Kitchen presets and custom user presets', () => {
  it('highlights selected K01–K08 preset and supports saving, loading, and deleting Custom Presets', () => {
    localStorage.removeItem('3dpanel.project.v2');
    localStorage.removeItem(KITCHEN_CUSTOM_PRESETS_KEY);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Kuzhina/ }));

    // Open Presets dropdown and select K01
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    const k01Btn = screen.getByRole('button', { name: /K01 — Rresht i Drejtë/ });
    fireEvent.click(k01Btn);

    // Re-open dropdown and verify K01 is marked active ("Zgjedhur")
    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    expect(
      screen.getByRole('button', { name: /K01 — Rresht i Drejtë/ }).getAttribute('aria-pressed')
    ).toBe('true');
    expect(screen.getByText('Zgjedhur')).toBeTruthy();

    // Save custom Kitchen preset
    const customInput = screen.getByLabelText('Emri i presetit custom të kuzhinës');
    fireEvent.change(customInput, { target: { value: 'Kuzhina ime Custom 420' } });
    fireEvent.submit(customInput.closest('form')!);

    expect(loadCustomKitchenPresets()).toHaveLength(1);
    expect(loadCustomKitchenPresets()[0].title).toBe('Kuzhina ime Custom 420');
    expect(
      screen.getByText('Kuzhina ime Custom 420').closest('button')?.getAttribute('aria-pressed')
    ).toBe('true');

    // Switch to K03 then reload custom preset and delete it
    fireEvent.click(screen.getByText(/K03 — Kuzhinë në L/).closest('button')!);
    expect((screen.getByLabelText('Gjatësia e murit në cm') as HTMLInputElement).value).toBe('300');

    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    fireEvent.click(screen.getByText('Kuzhina ime Custom 420').closest('button')!);
    expect((screen.getByLabelText('Gjatësia e murit në cm') as HTMLInputElement).value).toBe('420');

    fireEvent.click(screen.getByRole('button', { name: /Preset-et/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Fshi presetin Kuzhina ime Custom 420' }));
    expect(loadCustomKitchenPresets()).toHaveLength(0);
  });
});

describe('Gola Profiles & Inner Drawers UI (ModuleInspector, SchematicView, BomModal)', () => {
  const k01 = REFERENCE_SCENARIOS.find((s) => s.id === 'K01')!.config;

  it('allows configuring Gola variant, finish, runMode, end caps, and Inner Drawers in ModuleInspector', () => {
    const stdModule = {
      ...k01.modulesA[4],
      baseType: 'StandardDoors' as const,
      widthCm: 60,
      handle: 'GolaProfile' as const,
      innerDrawerCount: 2 as const,
    };
    const onUpdateModule = vi.fn();

    const { rerender } = render(
      <ModuleInspector
        module={stdModule}
        moduleIndex={0}
        totalModules={1}
        globalHandle="GolaProfile"
        onUpdateModule={onUpdateModule}
        onDeleteModule={() => {}}
        onDuplicateModule={() => {}}
      />
    );

    expect(screen.getByText('Konfigurimi Gola')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Varianti i profilit Gola'), {
      target: { value: 'gla_u6' },
    });
    expect(onUpdateModule).toHaveBeenCalledWith({
      golaConfig: expect.objectContaining({ variant: 'gla_u6' }),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Stop Inside (-36mm)' }));
    expect(onUpdateModule).toHaveBeenCalledWith({
      golaConfig: expect.objectContaining({ runMode: 'stop_inside' }),
    });

    fireEvent.click(screen.getByLabelText('Tapë Majtas'));
    expect(onUpdateModule).toHaveBeenCalledWith({
      golaConfig: expect.objectContaining({ hasLeftEndCap: true }),
    });

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(onUpdateModule).toHaveBeenCalledWith({ innerDrawerCount: 3 });

    // Real-time BOM panel should reflect inner drawer component rows
    expect(screen.getByText('Front Sirtari i Brendshëm')).toBeTruthy();

    // DrawerPack caps inner drawer choices to 0 and 1
    rerender(
      <ModuleInspector
        module={{ ...stdModule, baseType: 'DrawerPack', innerDrawerCount: 1 }}
        moduleIndex={0}
        totalModules={1}
        globalHandle="GolaProfile"
        onUpdateModule={onUpdateModule}
        onDeleteModule={() => {}}
        onDuplicateModule={() => {}}
      />
    );
    const group = screen.getByRole('group', { name: 'Numri i sirtarëve të brendshëm' });
    expect(group.querySelectorAll('button')).toHaveLength(2);

    // CornerBase shows unsupported notice for inner drawers
    rerender(
      <ModuleInspector
        module={{ ...stdModule, baseType: 'CornerBase', cornerVariant: 'meeting', innerDrawerCount: 0 }}
        moduleIndex={0}
        totalModules={1}
        globalHandle="GolaProfile"
        onUpdateModule={onUpdateModule}
        onDeleteModule={() => {}}
        onDuplicateModule={() => {}}
      />
    );
    expect(screen.getByText(/Sirtarët e brendshëm nuk janë të disponueshëm/)).toBeTruthy();
  });

  it('renders dynamic drawer counts, Gola channel overlays, and inner drawer dashed overlays in SchematicView', () => {
    const baseMod = {
      ...k01.modulesA[1],
      baseType: 'DrawerPack' as const,
      drawerCount: 4 as const,
      widthCm: 80,
      handle: 'GolaProfile' as const,
      golaConfig: {
        variant: 'gla_u6' as const,
        finish: 'alu_black' as const,
        runMode: 'stop_inside' as const,
        hasLeftEndCap: true,
        hasRightEndCap: true,
      },
      innerDrawerCount: 1 as const,
    };
    const stdMod = {
      ...k01.modulesA[4],
      baseType: 'StandardDoors' as const,
      widthCm: 60,
      handle: 'GolaProfile' as const,
      innerDrawerCount: 2 as const,
    };

    const { container } = render(
      <SchematicView
        modules={[baseMod, stdMod]}
        selectedId={baseMod.id}
        onSelectModule={() => {}}
        wallLengthCm={140}
        plinthHeightCm={10}
        worktopThicknessCm={3.8}
        globalHandle="GolaProfile"
        globalDoorStyle="Flat"
      />
    );

    expect(container.querySelectorAll('.gola-channel-overlay')).toHaveLength(2);
    expect(container.querySelectorAll('.inner-drawers-overlay')).toHaveLength(2);
    expect(screen.getByText('+1 Sirt. Br.')).toBeTruthy();
    expect(screen.getByText('+2 Sirt. Br.')).toBeTruthy();
  });

  it('displays Gola meters KPI in BomModal when golaMeters > 0', () => {
    const bom = generateBomFromConfig({
      ...k01,
      globalHandle: 'GolaProfile',
      modulesA: k01.modulesA.map((m) => ({ ...m, handle: 'GolaProfile' as const })),
    });
    expect((bom.golaMeters ?? 0)).toBeGreaterThan(0);

    render(<BomModal isOpen={true} bom={bom} onClose={() => {}} />);
    expect(screen.getByText(`Gola: ${bom.golaMeters} m`)).toBeTruthy();
  });
});

describe('Kitchen Handle Bounds (K01-K08 & All Handle Types)', () => {
  const handleTypes = ['ProfileIncaso', 'LinearBar', 'FingerPull', 'Knob', 'GolaProfile'] as const;

  const assertInsidePanel = (
    box: { cx: number; cy: number; w: number; h: number } | null,
    panelCenterX: number,
    panelCenterY: number,
    panelW: number,
    panelH: number
  ) => {
    expect(box).not.toBeNull();
    if (!box) return;
    const left = box.cx - box.w / 2;
    const right = box.cx + box.w / 2;
    const bottom = box.cy - box.h / 2;
    const top = box.cy + box.h / 2;
    expect(left).toBeGreaterThanOrEqual(panelCenterX - panelW / 2 - 1e-6);
    expect(right).toBeLessThanOrEqual(panelCenterX + panelW / 2 + 1e-6);
    expect(bottom).toBeGreaterThanOrEqual(panelCenterY - panelH / 2 - 1e-6);
    expect(top).toBeLessThanOrEqual(panelCenterY + panelH / 2 + 1e-6);
  };

  it('clamps all handle types strictly inside base, wall, fridge, pantry, and drawer panels', () => {
    for (const handleType of handleTypes) {
      // Base single door (carcass 72cm, plinth 10cm -> door [10.2, 81.8], centerY 46)
      assertInsidePanel(
        computeKitchenHandleBox({
          handleType,
          orientation: handleType === 'GolaProfile' ? 'horizontal' : 'vertical',
          x: 56.5,
          y: 68,
          panelW: 59.6,
          panelH: 71.6,
          panelCenterX: 30,
          panelCenterY: 46,
        }),
        30,
        46,
        59.6,
        71.6
      );

      // Upper wall door (wallBot 145.8, wallH 72 -> door [146.0, 217.6], centerY 181.8)
      assertInsidePanel(
        computeKitchenHandleBox({
          handleType,
          orientation: handleType === 'GolaProfile' ? 'horizontal' : 'vertical',
          x: handleType === 'GolaProfile' ? 30 : 56.5,
          y: handleType === 'GolaProfile' ? 145.8 + 1.1 : 145.8 + 14,
          panelW: 59.6,
          panelH: 71.6,
          panelCenterX: 30,
          panelCenterY: 181.8,
        }),
        30,
        181.8,
        59.6,
        71.6
      );

      // TallFridge upper door (freezerTop 82, fridgeH 110 -> door [82.2, 191.8], centerY 137)
      assertInsidePanel(
        computeKitchenHandleBox({
          handleType,
          orientation: 'vertical',
          x: 56.5,
          y: 82 + 110 * 0.35,
          panelW: 59.6,
          panelH: 109.6,
          panelCenterX: 30,
          panelCenterY: 82 + 55,
        }),
        30,
        82 + 55,
        59.6,
        109.6
      );

      // TallPantry full door (plinth 10, tallH 208 -> door [10.2, 217.8], centerY 114)
      assertInsidePanel(
        computeKitchenHandleBox({
          handleType,
          orientation: 'vertical',
          x: 57,
          y: 10 + 208 * 0.48,
          panelW: 59.6,
          panelH: 207.6,
          panelCenterX: 30,
          panelCenterY: 114,
        }),
        30,
        114,
        59.6,
        207.6
      );

      // Shallow top drawer in DrawerPack (panelW 59.6, panelH 15.6)
      assertInsidePanel(
        computeKitchenHandleBox({
          handleType,
          orientation: 'horizontal',
          x: 30,
          y: 74,
          panelW: 59.6,
          panelH: 15.6,
          panelCenterX: 30,
          panelCenterY: 74,
        }),
        30,
        74,
        59.6,
        15.6
      );
    }
  });

  it('keeps handles inside door panels across all kitchen presets K01-K08', () => {
    const k01ToK08 = REFERENCE_SCENARIOS.filter((s) => /^K0[1-8]$/.test(s.id));
    expect(k01ToK08).toHaveLength(8);

    for (const preset of k01ToK08) {
      const cfg = preset.config;
      const plinth = cfg.plinthHeightCm;
      const carcassH = 72;
      const doorH = carcassH - 0.4;
      const wallBot = plinth + carcassH + cfg.worktopThicknessCm + 60;
      const allMods = [...cfg.modulesA, ...(cfg.modulesB ?? []), ...(cfg.modulesC ?? [])];

      for (const mod of allMods) {
        const modHandle = mod.handle ?? cfg.globalHandle;
        if (modHandle === 'None') continue;

        const isTall =
          mod.baseType === 'TallOvenTower' ||
          mod.baseType === 'TallFridge' ||
          mod.baseType === 'TallPantry' ||
          mod.baseType === 'TallDisplay';
        const isFiller = mod.baseType === 'WallFiller' || mod.baseType === 'EndPanel';

        if (!isTall && !isFiller && mod.baseType !== 'OpenShelfBase') {
          const panelW =
            mod.widthCm >= 80 && mod.baseType !== 'DishwasherPanel' && mod.baseType !== 'CornerBase'
              ? mod.widthCm / 2 - 0.3
              : mod.widthCm - 0.4;
          const doorCenterY = plinth + carcassH / 2;
          assertInsidePanel(
            computeKitchenHandleBox({
              handleType: modHandle,
              orientation:
                mod.baseType === 'DishwasherPanel' || mod.baseType === 'DrawerPack' || modHandle === 'GolaProfile'
                  ? 'horizontal'
                  : 'vertical',
              x: panelW / 2,
              y: plinth + carcassH - 14,
              panelW,
              panelH: doorH,
              panelCenterX: panelW / 2,
              panelCenterY: doorCenterY,
            }),
            panelW / 2,
            doorCenterY,
            panelW,
            doorH
          );
        } else if (mod.baseType === 'TallPantry') {
          const tallH = 207.8;
          assertInsidePanel(
            computeKitchenHandleBox({
              handleType: modHandle,
              orientation: 'vertical',
              x: mod.widthCm - 3,
              y: plinth + tallH * 0.48,
              panelW: mod.widthCm - 0.4,
              panelH: tallH - 0.4,
              panelCenterX: mod.widthCm / 2,
              panelCenterY: plinth + tallH / 2,
            }),
            mod.widthCm / 2,
            plinth + tallH / 2,
            mod.widthCm - 0.4,
            tallH - 0.4
          );
        } else if (mod.baseType === 'TallFridge') {
          const freezerTopCm = plinth + 72;
          const fridgeH = (mod.fridgeNicheCm ?? 178) - 72;
          assertInsidePanel(
            computeKitchenHandleBox({
              handleType: modHandle,
              orientation: 'vertical',
              x: mod.widthCm - 3.5,
              y: freezerTopCm + fridgeH * 0.35,
              panelW: mod.widthCm - 0.4,
              panelH: fridgeH - 0.4,
              panelCenterX: mod.widthCm / 2,
              panelCenterY: freezerTopCm + fridgeH / 2,
            }),
            mod.widthCm / 2,
            freezerTopCm + fridgeH / 2,
            mod.widthCm - 0.4,
            fridgeH - 0.4
          );
        }

        if (
          !isTall &&
          !isFiller &&
          mod.wallType !== 'None' &&
          mod.wallType !== 'OpenShelfWall' &&
          mod.wallType !== 'HoodIntegrated'
        ) {
          const wallDoorCenterY = wallBot + 36;
          assertInsidePanel(
            computeKitchenHandleBox({
              handleType: modHandle,
              orientation: modHandle === 'GolaProfile' || mod.wallType === 'LiftUp' ? 'horizontal' : 'vertical',
              x: mod.widthCm - 3.5,
              y: modHandle === 'GolaProfile' ? wallBot + 1.1 : wallBot + 14,
              panelW: mod.widthCm - 0.4,
              panelH: 71.6,
              panelCenterX: mod.widthCm / 2,
              panelCenterY: wallDoorCenterY,
            }),
            mod.widthCm / 2,
            wallDoorCenterY,
            mod.widthCm - 0.4,
            71.6
          );
        }
      }

      // 2D SchematicView renders cleanly for every preset without runtime errors
      const { unmount, container } = render(
        <SchematicView
          modules={cfg.modulesA}
          selectedId={cfg.modulesA[0]?.id ?? null}
          onSelectModule={() => {}}
          wallLengthCm={cfg.wallLengthCm}
          plinthHeightCm={cfg.plinthHeightCm}
          worktopThicknessCm={cfg.worktopThicknessCm}
          globalHandle={cfg.globalHandle}
          globalDoorStyle={cfg.globalDoorStyle}
          layoutShape={cfg.layoutShape}
          modulesB={cfg.modulesB}
          modulesC={cfg.modulesC}
          islands={cfg.islands}
        />
      );
      expect(container.querySelector('svg')).not.toBeNull();
      unmount();
    }
  });
});

describe('SchematicView Preview Mode 3D (Handle Inspection)', () => {
  it('switches to Preview Mode in SchematicView, shows handle check status, and toggles controls', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    render(
      <SchematicView
        modules={k01.modulesA}
        selectedId={k01.modulesA[0]?.id ?? null}
        onSelectModule={() => {}}
        wallLengthCm={k01.wallLengthCm}
        plinthHeightCm={k01.plinthHeightCm}
        worktopThicknessCm={k01.worktopThicknessCm}
        globalHandle={k01.globalHandle}
        globalDoorStyle={k01.globalDoorStyle}
      />
    );

    const previewBtn = screen.getByRole('button', { name: /Preview Mode/ });
    fireEvent.click(previewBtn);

    expect(previewBtn.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('preview-mode-3d')).toBeTruthy();
    expect(screen.getByText(/0 dalje jashtë kanateve/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Eksporto pamjen 2D në PDF' })).toBeNull();

    // Camera preset buttons & transparent panel toggle
    const frontCamBtn = screen.getByRole('button', { name: 'Ballore' });
    fireEvent.click(frontCamBtn);
    expect(frontCamBtn.getAttribute('aria-pressed')).toBe('true');

    const closeHandlesBtn = screen.getByRole('button', { name: 'Afër Dorezave' });
    fireEvent.click(closeHandlesBtn);
    expect(closeHandlesBtn.getAttribute('aria-pressed')).toBe('true');

    const toggleGhostBtn = screen.getByRole('button', { name: /Panele Transparente/ });
    expect(toggleGhostBtn.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(toggleGhostBtn);
    expect(screen.getByRole('button', { name: 'Panele Solide' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('verifies zero out-of-bounds handles in PreviewMode3D summary across all K01-K08 presets', () => {
    const presets = REFERENCE_SCENARIOS.filter((s) => /^K0[1-8]$/.test(s.id));
    expect(presets).toHaveLength(8);

    for (const preset of presets) {
      const cfg = preset.config;
      const summary = summarizePreviewHandles({
        layoutShape: cfg.layoutShape,
        modulesA: cfg.modulesA,
        modulesB: cfg.modulesB,
        modulesC: cfg.modulesC,
        plinthHeightCm: cfg.plinthHeightCm,
        worktopThicknessCm: cfg.worktopThicknessCm,
        globalHandle: cfg.globalHandle,
      });
      if (cfg.globalHandle === 'None') {
        expect(summary.totalHandles).toBeGreaterThanOrEqual(0);
      } else {
        expect(summary.totalHandles).toBeGreaterThan(0);
      }
      expect(summary.outOfBoundsCount).toBe(0);
    }
  });

  it('verifies J-Pull, FingerPull, GolaProfile, LinearBar, and Knob orientations, DrawerPack Gola reveals, and CooktopUnit channel', () => {
    // 1. Handle orientations: J-Pull & FingerPull are horizontal on doors/drawers/wall/dishwasher, vertical on tall columns
    for (const h of ['ProfileIncaso', 'FingerPull'] as const) {
      expect(getEffectiveHandleOrientation(h, 'base_door')).toBe('horizontal');
      expect(getEffectiveHandleOrientation(h, 'drawer')).toBe('horizontal');
      expect(getEffectiveHandleOrientation(h, 'wall_door')).toBe('horizontal');
      expect(getEffectiveHandleOrientation(h, 'dishwasher')).toBe('horizontal');
      expect(getEffectiveHandleOrientation(h, 'lift_up')).toBe('horizontal');
      expect(getEffectiveHandleOrientation(h, 'tall_door')).toBe('vertical');
    }
    expect(getEffectiveHandleOrientation('LinearBar', 'base_door')).toBe('vertical');
    expect(getEffectiveHandleOrientation('LinearBar', 'drawer')).toBe('horizontal');

    // 2. Horizontal J-Pull snaps to top lip on base door and bottom lip on wall door
    const baseJPull = computeKitchenHandleBox({
      handleType: 'ProfileIncaso',
      orientation: 'horizontal',
      x: 30,
      y: 80.9,
      panelW: 59.6,
      panelH: 71.6,
      panelCenterX: 30,
      panelCenterY: 46,
    })!;
    expect(baseJPull.w).toBeGreaterThan(baseJPull.h);
    expect(baseJPull.cy + baseJPull.h / 2).toBeCloseTo(46 + 71.6 / 2 - 0.3, 2);

    const wallJPull = computeKitchenHandleBox({
      handleType: 'ProfileIncaso',
      orientation: 'horizontal',
      x: 30,
      y: 146.8,
      panelW: 59.6,
      panelH: 71.6,
      panelCenterX: 30,
      panelCenterY: 181.8,
    })!;
    expect(wallJPull.w).toBeGreaterThan(wallJPull.h);
    expect(wallJPull.cy - wallJPull.h / 2).toBeCloseTo(181.8 - 71.6 / 2 + 0.3, 2);

    // 3. DrawerPack Gola layouts preserve 2.5cm top & 2.4cm intermediate reveals
    const golaDrawers = getDrawerFrontLayouts(10, 72, 3, 'GolaProfile');
    expect(golaDrawers).toHaveLength(3);
    expect(82 - golaDrawers[0].topEdgeCm).toBeCloseTo(2.5, 2);
    expect(golaDrawers[0].bottomEdgeCm - golaDrawers[1].topEdgeCm).toBeCloseTo(2.4, 2);
    expect(golaDrawers[1].bottomEdgeCm - golaDrawers[2].topEdgeCm).toBeCloseTo(0.4, 2);

    // 4. CooktopUnit renders Gola channel overlay in SchematicView
    const k01 = REFERENCE_SCENARIOS[0].config;
    const cooktopMod = {
      ...k01.modulesA[1],
      baseType: 'CooktopUnit' as const,
      wallType: 'HoodIntegrated' as const,
      handle: 'GolaProfile' as const,
    };
    const { container } = render(
      <SchematicView
        modules={[cooktopMod]}
        selectedId={cooktopMod.id}
        onSelectModule={() => {}}
        wallLengthCm={cooktopMod.widthCm}
        plinthHeightCm={10}
        worktopThicknessCm={3.8}
        globalHandle="GolaProfile"
        globalDoorStyle="Flat"
      />
    );
    expect(container.querySelectorAll('.gola-channel-overlay')).toHaveLength(1);

    // 5. All K01-K08 presets have 0 out-of-bounds handles across all handle types
    const presets = REFERENCE_SCENARIOS.filter((s) => /^K0[1-8]$/.test(s.id));
    for (const handle of ['ProfileIncaso', 'FingerPull', 'GolaProfile', 'LinearBar', 'Knob'] as const) {
      for (const preset of presets) {
        const cfg = preset.config;
        const override = (list: typeof cfg.modulesA = []) => list.map((m) => ({ ...m, handle }));
        const summary = summarizePreviewHandles({
          layoutShape: cfg.layoutShape,
          modulesA: override(cfg.modulesA),
          modulesB: override(cfg.modulesB),
          modulesC: override(cfg.modulesC),
          plinthHeightCm: cfg.plinthHeightCm,
          worktopThicknessCm: cfg.worktopThicknessCm,
          globalHandle: handle,
        });
        expect(summary.outOfBoundsCount).toBe(0);
      }
    }
  });
});

describe('Door/Drawer Hide & Open Toggles (Module-level & Global)', () => {
  it('supports per-module and global Fshih kanatën / Hap kanatën in ModuleInspector and PreviewMode3D', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    const mod = { ...k01.modulesA[1], baseType: 'StandardDoors' as const };
    const onUpdateModule = vi.fn();
    const onToggleGlobalHidden = vi.fn();
    const onToggleGlobalOpen = vi.fn();

    const { rerender } = render(
      <ModuleInspector
        module={mod}
        moduleIndex={1}
        totalModules={4}
        globalHandle="ProfileIncaso"
        globalDoorsHidden={false}
        globalDoorsOpen={false}
        onUpdateModule={onUpdateModule}
        onToggleGlobalDoorsHidden={onToggleGlobalHidden}
        onToggleGlobalDoorsOpen={onToggleGlobalOpen}
        onDeleteModule={() => {}}
        onDuplicateModule={() => {}}
      />
    );

    expect(screen.getByText('VIZUALIZIMI I KANATAVE')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Fshih kanatën' }));
    expect(onUpdateModule).toHaveBeenCalledWith({ doorsHidden: true });

    fireEvent.click(screen.getByRole('button', { name: 'Hap kanatën' }));
    expect(onUpdateModule).toHaveBeenCalledWith({ doorsOpen: true });

    fireEvent.click(screen.getByRole('button', { name: 'Fshih të gjitha' }));
    expect(onToggleGlobalHidden).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole('button', { name: 'Hap të gjitha' }));
    expect(onToggleGlobalOpen).toHaveBeenCalledWith(true);

    // When module has override hidden=true, Hap kanatën is disabled & Rivendos (Global) appears
    rerender(
      <ModuleInspector
        module={{ ...mod, doorsHidden: true }}
        moduleIndex={1}
        totalModules={4}
        globalHandle="ProfileIncaso"
        globalDoorsHidden={false}
        globalDoorsOpen={false}
        onUpdateModule={onUpdateModule}
        onToggleGlobalDoorsHidden={onToggleGlobalHidden}
        onToggleGlobalDoorsOpen={onToggleGlobalOpen}
        onDeleteModule={() => {}}
        onDuplicateModule={() => {}}
      />
    );

    expect((screen.getByRole('button', { name: 'Hap kanatën' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Rivendos (Global)' }));
    expect(onUpdateModule).toHaveBeenCalledWith({ doorsHidden: undefined, doorsOpen: undefined });
  });

  it('toggles Fshih Kanatat and Kanatat Hapur globally and per-module inside App and SchematicView', () => {
    localStorage.removeItem('3dpanel.project.v2');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Kuzhina/ }));

    // Global buttons in SchematicView toolbar
    const globalHideBtn = screen.getByRole('button', { name: 'Fshih Dyert' });
    const globalOpenBtn = screen.getByRole('button', { name: 'Kanatat Hapur' });

    expect(globalHideBtn.getAttribute('aria-pressed')).toBe('false');
    expect(globalOpenBtn.getAttribute('aria-pressed')).toBe('false');

    // Open all doors globally from toolbar
    fireEvent.click(globalOpenBtn);
    expect(screen.getByRole('button', { name: 'Mbyll Kanatat' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Kanatat hapur' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Mbyll të gjitha' }).getAttribute('aria-pressed')).toBe('true');

    // Hide all doors globally from ModuleInspector
    fireEvent.click(screen.getByRole('button', { name: 'Fshih të gjitha' }));
    expect(screen.getByRole('button', { name: 'Shfaq Dyert' }).getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByRole('button', { name: 'Kanatat Hapur' }) as HTMLButtonElement).disabled).toBe(true);

    // Show all again, then hide only selected module
    fireEvent.click(screen.getByRole('button', { name: 'Shfaq të gjitha' }));
    expect(screen.getByRole('button', { name: 'Fshih kanatën' }).getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Fshih kanatën' }));
    expect(screen.getByRole('button', { name: 'Kanata e fshehur' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Rivendos (Global)' })).toBeTruthy();

    // Switch to Preview Mode and verify controls & transparent outline classes exist there too
    fireEvent.click(screen.getByRole('button', { name: /Preview Mode/ }));
    const previewRoot = screen.getByTestId('preview-mode-3d');
    expect(previewRoot).toBeTruthy();
    expect(previewRoot.getAttribute('data-ghost-panels')).toBe('true');
    expect(previewRoot.className).toContain('preview-stage-transparent');
    expect(screen.getByRole('button', { name: 'Fshih Dyert' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mbyll Kanatat' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Panele Transparente ✓' }));
    expect(previewRoot.getAttribute('data-ghost-panels')).toBe('false');
    expect(previewRoot.className).not.toContain('preview-stage-transparent');
  });

  it('toggles collapsible ModuleTimeline and Inspector panels for better space utilization', () => {
    localStorage.removeItem('3dpanel.project.v2');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Kuzhina/ }));

    // Inspector is open by default and can be collapsed/expanded
    expect(screen.getByText(/Inspektori i Modulit/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Fshih Inspektorin' }));
    expect(screen.queryByText(/Inspektori i Modulit/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Shfaq Inspektorin' }));
    expect(screen.getByText(/Inspektori i Modulit/i)).toBeTruthy();

    // ModuleTimeline ribbon is expanded by default and can be collapsed to compact chips
    const collapseBtn = screen.getByRole('button', { name: 'Palos shiritin e moduleve' });
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(collapseBtn);
    const expandBtn = screen.getByRole('button', { name: 'Zgjero shiritin e moduleve' });
    expect(expandBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(expandBtn);
    expect(screen.getByRole('button', { name: 'Palos shiritin e moduleve' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('shows ambient lighting intensity slider and Edged Faces toggle in SchematicView 3D & Preview modes', () => {
    const k01Config = REFERENCE_SCENARIOS[0].config;
    render(
      <SchematicView
        modules={k01Config.modulesA}
        selectedId={k01Config.modulesA[0].id}
        onSelectModule={() => {}}
        wallLengthCm={k01Config.wallLengthCm}
        plinthHeightCm={k01Config.plinthHeightCm}
        worktopThicknessCm={k01Config.worktopThicknessCm}
        globalHandle={k01Config.globalHandle}
        globalDoorStyle={k01Config.globalDoorStyle}
      />
    );

    // Hidden in 2D front view
    expect(screen.queryByLabelText('Intensiteti i dritës së ambientit')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edged Faces' })).toBeNull();

    // Visible in 3D Perspective mode
    fireEvent.click(screen.getByRole('button', { name: /Pamja 3D/ }));
    const ambientSlider = screen.getByLabelText('Intensiteti i dritës së ambientit') as HTMLInputElement;
    const edgedBtn = screen.getByRole('button', { name: 'Edged Faces' });
    expect(ambientSlider.value).toBe('1.05');
    expect(screen.getByText('105%')).toBeTruthy();
    expect(edgedBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.change(ambientSlider, { target: { value: '1.85' } });
    expect(ambientSlider.value).toBe('1.85');
    expect(screen.getByText('185%')).toBeTruthy();

    fireEvent.click(edgedBtn);
    expect(edgedBtn.getAttribute('aria-pressed')).toBe('true');

    // State persists when switching to Preview Mode 3D
    fireEvent.click(screen.getByRole('button', { name: /Preview Mode/ }));
    expect((screen.getByLabelText('Intensiteti i dritës së ambientit') as HTMLInputElement).value).toBe('1.85');
    expect(screen.getByRole('button', { name: 'Edged Faces' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Edged Faces' }));
    expect(screen.getByRole('button', { name: 'Edged Faces' }).getAttribute('aria-pressed')).toBe('false');
  });
});

describe('SchematicView 2D Ceiling-Based Viewport Scale (2700mm)', () => {
  it('computes elevation height based on ceilingHeightCm (270cm / 2700mm) rather than cabinet height', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    const baseOnly = k01.modulesA.map((m) => ({ ...m, baseType: 'StandardDoors' as const, wallType: 'None' as const }));

    // Even when modules are only 82cm base cabinets, elevation height uses ceilingHeightCm = 270cm
    expect(
      computeSchematicElevationHeightCm({
        ceilingHeightCm: 270,
        modules: baseOnly,
        worktopThicknessCm: 3.8,
      })
    ).toBe(270);

    // Works for lower ceilings too (220cm) instead of hardcoding 250cm
    expect(
      computeSchematicElevationHeightCm({
        ceilingHeightCm: 220,
        modules: baseOnly,
        worktopThicknessCm: 3.8,
      })
    ).toBe(220);

    // Scales up if tall ceiling (320cm)
    expect(
      computeSchematicElevationHeightCm({
        ceilingHeightCm: 320,
        modules: k01.modulesA,
        worktopThicknessCm: 3.8,
      })
    ).toBe(320);
  });

  it('computes proportional viewport scale from ceilingHeightCm band height and container size', () => {
    // 270cm floor-to-ceiling band at 3.2 px/cm + 136px vertical padding = 1000px
    const bandHeightPx = 270 * 3.2 + 136;
    const svgWidthPx = 360 * 3.2 + 220; // 1372px

    const desktopFit = computeSchematicViewportScale({
      viewportWidthPx: 920,
      viewportHeightPx: 540,
      svgWidthPx,
      bandHeightPx,
      baselineScale: 3.2,
    });

    // Vertical constraint governs: (540 - 32) / 1000 = 0.508
    expect(desktopFit.fitRatio).toBeCloseTo(0.508, 3);
    expect(desktopFit.effectiveScalePxPerCm).toBeCloseTo(3.2 * 0.508, 3);
    expect(bandHeightPx * desktopFit.fitRatio).toBeLessThanOrEqual(540 - 32 + 0.5);

    // Taller ceiling (320cm) shrinks fitRatio proportionally so entire floor-to-ceiling stays visible
    const tallerFit = computeSchematicViewportScale({
      viewportWidthPx: 920,
      viewportHeightPx: 540,
      svgWidthPx,
      bandHeightPx: 320 * 3.2 + 136,
      baselineScale: 3.2,
    });
    expect(tallerFit.fitRatio).toBeLessThan(desktopFit.fitRatio);

    // Zero container dimensions (JSDOM / offscreen export) fall back cleanly to 1.0
    const fallback = computeSchematicViewportScale({
      viewportWidthPx: 0,
      viewportHeightPx: 0,
      svgWidthPx,
      bandHeightPx,
      baselineScale: 3.2,
    });
    expect(fallback.fitRatio).toBe(1);
    expect(fallback.effectiveScalePxPerCm).toBe(3.2);
  });

  it('renders full 270cm (2700mm) floor-to-ceiling elevation proportionally inside SchematicView 2D', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    const { container, rerender } = render(
      <SchematicView
        modules={k01.modulesA}
        selectedId={k01.modulesA[0]?.id ?? null}
        onSelectModule={() => {}}
        wallLengthCm={k01.wallLengthCm}
        plinthHeightCm={k01.plinthHeightCm}
        worktopThicknessCm={k01.worktopThicknessCm}
        ceilingHeightCm={270}
        globalHandle={k01.globalHandle}
        globalDoorStyle={k01.globalDoorStyle}
      />
    );

    const svg270 = container.querySelector('svg.block')!;
    expect(svg270.getAttribute('data-ceiling-height-cm')).toBe('270');
    expect(svg270.textContent).toContain('Tavani +270 cm');
    expect(svg270.textContent).toContain('H = 270 cm (2700 mm)');
    expect(Number(svg270.getAttribute('height'))).toBe(270 * 3.2 + 68 * 2);

    // Re-rendering with 220cm adjusts the elevation height proportionally to ceilingHeightCm
    rerender(
      <SchematicView
        modules={k01.modulesA}
        selectedId={k01.modulesA[0]?.id ?? null}
        onSelectModule={() => {}}
        wallLengthCm={k01.wallLengthCm}
        plinthHeightCm={k01.plinthHeightCm}
        worktopThicknessCm={k01.worktopThicknessCm}
        ceilingHeightCm={220}
        globalHandle={k01.globalHandle}
        globalDoorStyle={k01.globalDoorStyle}
      />
    );
    const svg220 = container.querySelector('svg.block')!;
    expect(svg220.getAttribute('data-ceiling-height-cm')).toBe('220');
    expect(Number(svg220.getAttribute('height'))).toBe(220 * 3.2 + 68 * 2);
  });

  it('renders tall modules completely inside the floor-to-ceiling coordinate system without truncation', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    const tallModules = k01.modulesA.map((m, idx) =>
      idx === 0 ? { ...m, heightCm: 235 } : m
    );

    expect(
      computeSchematicElevationHeightCm({
        ceilingHeightCm: 270,
        modules: tallModules,
        worktopThicknessCm: k01.worktopThicknessCm,
      })
    ).toBe(270);

    const { container } = render(
      <SchematicView
        modules={tallModules}
        selectedId={tallModules[0]?.id ?? null}
        onSelectModule={() => {}}
        wallLengthCm={k01.wallLengthCm}
        plinthHeightCm={15}
        worktopThicknessCm={k01.worktopThicknessCm}
        ceilingHeightCm={270}
        topBoxEnabled={true}
        globalHandle={k01.globalHandle}
        globalDoorStyle={k01.globalDoorStyle}
      />
    );

    const svg = container.querySelector('svg.block')!;
    const svgHeight = Number(svg.getAttribute('height'));
    expect(svgHeight).toBe(270 * 3.2 + 68 * 2);

    // Tall module with custom heightCm = 235 and plinthHeightCm = 15 has carcass height = (235 - 15) * 3.2 = 704px
    const expectedCarcassHeight = (235 - 15) * 3.2;
    const expectedCarcassY = 68 + (270 - 235) * 3.2; // ceilingY + clearance down to tall top
    const rects = Array.from(svg.querySelectorAll('rect'));
    const tallRect = rects.find(
      (r) =>
        Math.abs(Number(r.getAttribute('height')) - expectedCarcassHeight) < 0.05 &&
        Math.abs(Number(r.getAttribute('y')) - expectedCarcassY) < 0.05
    );
    expect(tallRect).toBeTruthy();
    // Ensure tall top stays below/inside SVG top margin (y >= 0) and bottom meets plinth top cleanly
    expect(Number(tallRect!.getAttribute('y'))).toBeGreaterThanOrEqual(68);
    expect(
      Number(tallRect!.getAttribute('y')) + Number(tallRect!.getAttribute('height'))
    ).toBeCloseTo(68 + (270 - 15) * 3.2, 2);
  });
});

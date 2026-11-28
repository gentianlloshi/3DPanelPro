import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import App from '../src/App';
import { ModuleInspector } from '../src/components/ModuleInspector';
import { stretchKitchenRun, autoFillKitchenRun, getModuleWidthBounds } from '../src/services/kitchenAutoFill';
import { validateKitchenReport } from '../src/services/kitchenValidation';
import { generatePartSpecs } from '../src/services/partSpecGenerator';
import { kitchenPartSpecsToCuttableParts, computeCutListRevisionHash } from '../src/services/cutListAdapter';
import {
  getDefaultWidthMode,
  getEffectiveWidthMode,
  type ModularItem,
  type BaseModuleType,
} from '../src/types/kitchen';

function makeMod(overrides: Partial<ModularItem> & { baseType: BaseModuleType; id: string; widthCm: number }): ModularItem {
  return {
    depthCm: 56,
    heightCm: 82,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'ProfileIncaso',
    hasLedStrip: true,
    ...overrides,
  };
}

describe('Sprint 3A (v2.8.0): CabinetRun Stretch (Auto vs Fixed) & Auto-Fill', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('1. Ruajtja e përputhshmërisë prapa: modulet pa widthMode trajtohen Fixed dhe getDefaultWidthMode ndan saktë Auto/Fixed', () => {
    const legacyMod = makeMod({ id: 'leg_1', baseType: 'StandardDoors', widthCm: 60 });
    expect(getEffectiveWidthMode(legacyMod)).toBe('Fixed');

    expect(getDefaultWidthMode('StandardDoors')).toBe('Auto');
    expect(getDefaultWidthMode('DrawerPack')).toBe('Auto');
    expect(getDefaultWidthMode('OpenShelfBase')).toBe('Auto');
    expect(getDefaultWidthMode('WallFiller')).toBe('Auto');

    expect(getDefaultWidthMode('CooktopUnit')).toBe('Fixed');
    expect(getDefaultWidthMode('SinkUnit')).toBe('Fixed');
    expect(getDefaultWidthMode('DishwasherPanel')).toBe('Fixed');
    expect(getDefaultWidthMode('TallFridge')).toBe('Fixed');
    expect(getDefaultWidthMode('TallOvenTower')).toBe('Fixed');
    expect(getDefaultWidthMode('BaseDiagonalCorner')).toBe('Fixed');
    expect(getDefaultWidthMode('BaseCornerBiFold')).toBe('Fixed');
    expect(getDefaultWidthMode('DustbinCabinet')).toBe('Fixed');
  });

  it('2. Stretch rritës lë modulet Fixed të paprekura dhe shpërndan diferencën vetëm te modulet Auto', () => {
    const modules: ModularItem[] = [
      makeMod({ id: 'm1', baseType: 'SinkUnit', widthCm: 80, widthMode: 'Fixed' }),
      makeMod({ id: 'm2', baseType: 'StandardDoors', widthCm: 60, widthMode: 'Auto' }),
      makeMod({ id: 'm3', baseType: 'DrawerPack', widthCm: 60, widthMode: 'Auto' }),
      makeMod({ id: 'm4', baseType: 'CooktopUnit', widthCm: 60, widthMode: 'Fixed' }),
    ];

    const res = stretchKitchenRun({ modules, targetWallLengthCm: 300, armId: 'A' });
    expect(res.ok).toBe(true);
    expect(res.resultingLengthCm).toBe(300);
    expect(res.residualGapCm).toBe(0);
    expect(res.modules.find((m) => m.id === 'm1')?.widthCm).toBe(80);
    expect(res.modules.find((m) => m.id === 'm4')?.widthCm).toBe(60);
    expect(res.modules.find((m) => m.id === 'm2')?.widthCm).toBe(80);
    expect(res.modules.find((m) => m.id === 'm3')?.widthCm).toBe(80);
  });

  it('3. Stretch zvogëlues respekton strikt kufijtë minWidthCm / maxWidthCm të secilit modul', () => {
    const modules: ModularItem[] = [
      makeMod({ id: 'm1', baseType: 'SinkUnit', widthCm: 80, widthMode: 'Fixed' }),
      makeMod({ id: 'm2', baseType: 'StandardDoors', widthCm: 60, widthMode: 'Auto' }),
      makeMod({ id: 'm3', baseType: 'OpenShelfBase', widthCm: 50, widthMode: 'Auto' }),
    ];

    // Min = 80 (Sink) + 30 (Doors min) + 20 (OpenShelf min) = 130
    const res = stretchKitchenRun({ modules, targetWallLengthCm: 130, armId: 'A' });
    expect(res.ok).toBe(true);
    expect(res.resultingLengthCm).toBe(130);
    const doors = res.modules.find((m) => m.id === 'm2')!;
    const open = res.modules.find((m) => m.id === 'm3')!;
    expect(doors.widthCm).toBeGreaterThanOrEqual(getModuleWidthBounds('StandardDoors').minWidthCm);
    expect(open.widthCm).toBeGreaterThanOrEqual(getModuleWidthBounds('OpenShelfBase').minWidthCm);
    expect(doors.widthCm).toBe(30);
    expect(open.widthCm).toBe(20);
  });

  it('4. Shton automatikisht WallFiller për mbetjet 0.5–15 cm dhe sugjeron BaseSpiceCabinet për 15–30 cm', () => {
    const modules: ModularItem[] = [
      makeMod({ id: 'm1', baseType: 'SinkUnit', widthCm: 80, widthMode: 'Fixed' }),
      makeMod({ id: 'm2', baseType: 'OpenShelfBase', widthCm: 30, widthMode: 'Auto' }),
    ];

    // OpenShelfBase max = 60 -> 80 + 60 = 140; mbeten 10 cm -> WallFiller 10 cm
    const withFiller = stretchKitchenRun({ modules, targetWallLengthCm: 150, armId: 'A' });
    expect(withFiller.ok).toBe(true);
    expect(withFiller.fillerAddedOrUpdated).toBe(true);
    expect(withFiller.resultingLengthCm).toBe(150);
    const filler = withFiller.modules.find((m) => m.baseType === 'WallFiller');
    expect(filler?.widthCm).toBe(10);

    // Mbetja 25 cm (15–30 cm) -> sugjeron BaseSpiceCabinet
    const withSuggestion = stretchKitchenRun({ modules, targetWallLengthCm: 165, armId: 'A' });
    expect(withSuggestion.ok).toBe(true);
    expect(withSuggestion.suggestions.some((s) => s.includes('BaseSpiceCabinet'))).toBe(true);
  });

  it('5. Refuzon me gabim bllokues në shqip kur muri është më i ngushtë se minimumi Fixed + min Auto', () => {
    const modules: ModularItem[] = [
      makeMod({ id: 'm1', baseType: 'SinkUnit', widthCm: 80, widthMode: 'Fixed' }),
      makeMod({ id: 'm2', baseType: 'CooktopUnit', widthCm: 60, widthMode: 'Fixed' }),
      makeMod({ id: 'm3', baseType: 'StandardDoors', widthCm: 60, widthMode: 'Auto' }),
    ];

    const res = stretchKitchenRun({ modules, targetWallLengthCm: 150, armId: 'A' });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/më i vogël se minimumi fizik/i);
    expect(res.modules.map((m) => m.widthCm)).toEqual([80, 60, 60]);
  });

  it('6. autoFillKitchenRun garanton ergonominë ≥ 60 cm, mbush murin ekzaktësisht dhe kalon validateKitchenReport', () => {
    for (const wallLen of [180, 199, 240, 268, 277, 300, 360]) {
      const fill = autoFillKitchenRun({
        wallLengthCm: wallLen,
        includeSink: true,
        includeCooktop: true,
        includeFridge: wallLen >= 240,
      });

      expect(fill.ok).toBe(true);
      expect(fill.resultingLengthCm).toBe(wallLen);
      expect(fill.ergonomicsDistanceCm).not.toBeNull();
      expect(fill.ergonomicsDistanceCm!).toBeGreaterThanOrEqual(60);

      const report = validateKitchenReport({
        layoutShape: 'Straight',
        modulesA: fill.modules,
        modulesB: [],
        modulesC: [],
        islands: [],
        globalHandle: 'ProfileIncaso',
        globalDoorStyle: 'Flat',
        plinthHeightCm: 10,
        worktopThicknessCm: 3.8,
        wallLengthCm: wallLen,
      });
      expect(report.valid).toBe(true);
      expect(report.errors).toHaveLength(0);
    }
  });

  it('7. autoFillKitchenRun refuzon murin shumë të ngushtë për pajisjet dhe distancën ergonomike 60 cm', () => {
    const tooShort = autoFillKitchenRun({
      wallLengthCm: 150,
      includeSink: true,
      includeCooktop: true,
      includeFridge: false,
    });
    expect(tooShort.ok).toBe(false);
    expect(tooShort.error).toMatch(/ergonomike/i);
  });

  it('8. Stretch dhe Auto-Fill ndryshojnë computeCutListRevisionHash për invalidimin e Nesting-ut', () => {
    const initial: ModularItem[] = [
      makeMod({ id: 'm1', baseType: 'SinkUnit', widthCm: 80, widthMode: 'Fixed' }),
      makeMod({ id: 'm2', baseType: 'StandardDoors', widthCm: 60, widthMode: 'Auto' }),
      makeMod({ id: 'm3', baseType: 'CooktopUnit', widthCm: 60, widthMode: 'Fixed' }),
    ];

    const specsBefore = generatePartSpecs({
      layoutShape: 'Straight',
      modulesA: initial,
      modulesB: [],
      modulesC: [],
      globalHandle: 'ProfileIncaso',
      globalDoorStyle: 'Flat',
      plinthHeightCm: 10,
      worktopThicknessCm: 3.8,
      wallLengthCm: 200,
    });
    const hashBefore = computeCutListRevisionHash(kitchenPartSpecsToCuttableParts(specsBefore));

    const stretched = stretchKitchenRun({ modules: initial, targetWallLengthCm: 230, armId: 'A' });
    expect(stretched.ok).toBe(true);

    const specsAfter = generatePartSpecs({
      layoutShape: 'Straight',
      modulesA: stretched.modules,
      modulesB: [],
      modulesC: [],
      globalHandle: 'ProfileIncaso',
      globalDoorStyle: 'Flat',
      plinthHeightCm: 10,
      worktopThicknessCm: 3.8,
      wallLengthCm: 230,
    });
    const hashAfter = computeCutListRevisionHash(kitchenPartSpecsToCuttableParts(specsAfter));
    expect(hashAfter).not.toBe(hashBefore);
  });

  it('9. ModuleInspector ekspozon toggle [Fiks (Fixed) / Automatik (Auto)] dhe përditëson widthMode', () => {
    const onUpdateModule = vi.fn();
    const mod = makeMod({ id: 'mod_insp', baseType: 'StandardDoors', widthCm: 60 });

    render(
      <ModuleInspector
        module={mod}
        modulesA={[mod]}
        moduleIndex={0}
        totalModules={1}
        onUpdateModule={onUpdateModule}
        onDuplicateModule={vi.fn()}
        onDeleteModule={vi.fn()}
      />
    );

    const fixedBtn = screen.getByRole('button', { name: 'Fiks (Fixed)' });
    const autoBtn = screen.getByRole('button', { name: 'Automatik (Auto)' });
    expect(fixedBtn.getAttribute('aria-pressed')).toBe('true');
    expect(autoBtn.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(autoBtn);
    expect(onUpdateModule).toHaveBeenCalledWith({ widthMode: 'Auto' });
  });

  it('10. App.tsx UI: Stretch dhe Auto-Fill integrohen në ModuleTimeline dhe zhbëhen secili me 1 hap të vetëm Undo', () => {
    render(<App />);

    // Hyr në workspace-in e Kuzhinës
    fireEvent.click(screen.getByRole('button', { name: /Konfigurator aktiv 2D \/ 3D Kuzhina/i }));

    // Zgjidh modulin #4 (Dyer Standarde 60 cm) dhe kaloje në Auto
    const mod4Btn = screen.getByRole('button', { name: /Moduli 4: Dyer Standarde, 60 cm/i });
    fireEvent.click(mod4Btn);
    fireEvent.click(screen.getByRole('button', { name: 'Automatik (Auto)' }));

    // Hap modalin Puthit me Murin (Stretch) dhe ndrysho gjatësinë në 310 cm
    fireEvent.click(screen.getByRole('button', { name: /Puthit me Murin \(Stretch\)/i }));
    const targetInput = screen.getByLabelText(/Gjatësia e synuar e murit \(cm\)/i) as HTMLInputElement;
    fireEvent.change(targetInput, { target: { value: '310' } });
    fireEvent.click(screen.getByRole('button', { name: /Apliko Stretch/i }));

    // Dyer Standarde (Auto) u rrit nga 60 -> 110 cm (80 + 60 + 60 + 110 = 310 cm)
    expect(screen.getByRole('button', { name: /Moduli 4: Dyer Standarde, 110 cm/i })).toBeTruthy();

    // 1 hap i vetëm Undo rikthen të gjithë rreshtin te 60 cm
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(screen.getByRole('button', { name: /Moduli 4: Dyer Standarde, 60 cm/i })).toBeTruthy();

    // Tani testo Plotëso Automatikisht (Auto-Fill) me 240 cm + Frigorifer
    fireEvent.click(screen.getByRole('button', { name: /Plotëso Automatikisht/i }));
    const autoInput = screen.getByLabelText(/Gjatësia e murit \(cm\)/i) as HTMLInputElement;
    fireEvent.change(autoInput, { target: { value: '240' } });
    fireEvent.click(screen.getByLabelText(/Përfshi Frigorifer/i));
    fireEvent.click(screen.getByRole('button', { name: /Apliko Plotësimin/i }));

    // Duhet të shfaqet Kolona e Frigoriferit (TallFridge 60 cm)
    expect(screen.getByRole('button', { name: /Moduli 1: Frigorifer Incaso/i })).toBeTruthy();

    // 1 hap i vetëm Undo rikthen rreshtin fillestar (SinkUnit 80 cm si Moduli 1)
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(screen.getByRole('button', { name: /Moduli 1: Modul Lavamani, 80 cm/i })).toBeTruthy();
  });
});

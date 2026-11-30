import { describe, it, expect } from 'vitest';
import {
  computeCurvedArcLengthMm,
  computeFlutedLamellaCount,
  generateCurvedPanelCutParts,
  validateCurvedRadius,
} from '../src/services/curvedPanelEngine';
import { generatePartSpecs } from '../src/services/partSpecGenerator';
import { kitchenPartSpecsToCuttableParts } from '../src/services/cutListAdapter';
import { runSheetNesting } from '../src/services/sheetNestingEngine';
import { buildKitchenConfigV2 } from '../src/services/kitchenBuildRequest';
import { generateBomFromConfig } from '../src/services/bomCalculator';
import { validateHiddenBacksplashNiche } from '../src/services/kitchenValidation';
import {
  GENERIC_HARDWARE_REGISTRY,
  resolveHardwareDisplayName,
} from '../src/config/hardwareRegistry';
import {
  CURVED_STANDARDS,
  FLUTED_STANDARDS,
  NICHE_BACKSPLASH_STANDARDS,
  type ModularItem,
} from '../src/types/kitchen';

function makeBaseMod(overrides: Partial<ModularItem> = {}): ModularItem {
  return {
    id: 'm_v3_1',
    baseType: 'StandardDoors',
    widthCm: 60,
    heightCm: 82,
    depthCm: 56,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    handle: 'LinearBar',
    hasLedStrip: false,
    ...overrides,
  };
}

describe('v3.0.0 Workshop Specs — Curved, Fluted 22mm, Niche 75cm & Generic Hardware', () => {
  it('1. rules.json exposes FLUTED_STANDARDS, CURVED_STANDARDS, and NICHE_BACKSPLASH_STANDARDS', () => {
    expect(FLUTED_STANDARDS).toEqual({
      thicknessMm: 22,
      pitchMm: 20,
      maxDepthMm: 8,
      hingeSafeMarginMm: 45,
    });
    expect(CURVED_STANDARDS).toEqual({
      defaultMethod: 'kerf_mdf_18',
      minRadiusCm: 15,
      maxRadiusCm: 50,
    });
    expect(NICHE_BACKSPLASH_STANDARDS).toEqual({
      depthCm: 15,
      outletBandHeightCm: 18,
    });
  });

  it('2. computeCurvedArcLengthMm(300) computes ~457 mm along neutral axis and validates radius', () => {
    const arcMm = computeCurvedArcLengthMm(300, 90);
    expect(arcMm).toBeCloseTo((Math.PI * 291) / 2, 1);
    expect(Math.round(arcMm)).toBe(457);

    expect(validateCurvedRadius(30, 56)).toBeNull();
    expect(validateCurvedRadius(12, 56)).not.toBeNull();
    expect(validateCurvedRadius(40, 35)).not.toBeNull();
  });

  it('3. generateCurvedPanelCutParts supports kerf_mdf_18 (1 flat 18mm + CNC tag) and flex_mdf_2x8 (2x8mm + 3 ribs)', () => {
    const kerfParts = generateCurvedPanelCutParts({
      moduleId: 'c1',
      moduleLabel: 'Curved Corner',
      heightMm: 720,
      radiusMm: 300,
      method: 'kerf_mdf_18',
      materialKey: 'MatteAnthracite',
    });
    expect(kerfParts).toHaveLength(1);
    expect(kerfParts[0].thicknessMm).toBe(18);
    expect(kerfParts[0].widthMm).toBe(457);
    expect(kerfParts[0].partName).toContain('[CNC: KERF 90°]');

    const flexParts = generateCurvedPanelCutParts({
      moduleId: 'c2',
      moduleLabel: 'Curved Corner',
      heightMm: 720,
      radiusMm: 300,
      method: 'flex_mdf_2x8',
      materialKey: 'MatteAnthracite',
    });
    expect(flexParts).toHaveLength(3);
    expect(flexParts[0].thicknessMm).toBe(8);
    expect(flexParts[1].thicknessMm).toBe(8);
    expect(flexParts[2].thicknessMm).toBe(18);
    expect(flexParts[2].quantity).toBe(3);
  });

  it('4. computeFlutedLamellaCount follows 1 + floor((A - b) / 20)', () => {
    expect(computeFlutedLamellaCount(600, 8, 20)).toBe(1 + Math.floor((600 - 8) / 20));
    expect(computeFlutedLamellaCount(600, 8, 20)).toBe(30);
  });

  it('5. generatePartSpecs upgrades Fluted doors to 22mm MDF and adds 45mm hinge safe margin note', () => {
    const mod = makeBaseMod({ doorStyle: 'Fluted' });
    const parts = generatePartSpecs({
      layoutShape: 'Straight',
      wallLengthCm: 240,
      modulesA: [mod],
      modulesB: [],
      modulesC: [],
      islands: [],
      globalDoorStyle: 'Flat',
      globalHandle: 'LinearBar',
      worktopMaterial: 'stone',
      worktopThicknessCm: 3.8,
      plinthHeightCm: 10,
      ceilingHeightCm: 260,
    });

    const baseDoor = parts.find((p) => p.id === `p_${mod.id}_doors`);
    expect(baseDoor).toBeDefined();
    expect(baseDoor?.thicknessMm).toBe(22);
    expect(baseDoor?.notes).toContain('45mm');
  });

  it('6. validateHiddenBacksplashNiche requires worktopDepth >= 75 cm and offers Auto-Fix', () => {
    const nicheMod = makeBaseMod({ hasHiddenBacksplashNiche: true });
    const issue = validateHiddenBacksplashNiche([nicheMod], 59.8);
    expect(issue).not.toBeNull();
    expect(issue?.code).toBe('NICHE_REQUIRES_DEEP_WORKTOP');
    expect(issue?.targetWorktopDepthCm).toBe(75);
    expect(issue?.fixLabel).toContain('75 cm');

    expect(validateHiddenBacksplashNiche([nicheMod], 75)).toBeNull();
  });

  it('7. GENERIC_HARDWARE_REGISTRY resolves generic labels and optional vendorSkuMap overrides', () => {
    expect(Object.keys(GENERIC_HARDWARE_REGISTRY)).toHaveLength(12);
    expect(resolveHardwareDisplayName('HW_STAY_LIFT_COMPACT')).toContain('Stay-Lift');
    expect(
      resolveHardwareDisplayName('HW_STAY_LIFT_COMPACT', {
        HW_STAY_LIFT_COMPACT: 'BLUM-HK-XS-2025',
      })
    ).toContain('[BLUM-HK-XS-2025]');
  });

  it('8. Nesting separates MDF 22mm Fluted fronts from 18mm sheets and tags [CNC: FLUTED 22mm]', () => {
    const flutedMod = makeBaseMod({
      id: 'fluted_1',
      doorStyle: 'Fluted',
      material: 'MatteAnthracite',
      carcassMaterial: 'MatteAnthracite',
    });
    const config = {
      layoutShape: 'Straight' as const,
      wallLengthCm: 240,
      modulesA: [flutedMod],
      modulesB: [],
      modulesC: [],
      islands: [],
      globalDoorStyle: 'Flat' as const,
      globalHandle: 'LinearBar' as const,
      worktopMaterial: 'stone' as const,
      worktopThicknessCm: 3.8,
      plinthHeightCm: 10,
      ceilingHeightCm: 260,
    };
    const specs = generatePartSpecs(config);
    const cutParts = kitchenPartSpecsToCuttableParts(specs);
    const flutedDoorPart = cutParts.find((p) => p.id === `p_${flutedMod.id}_doors`);
    expect(flutedDoorPart?.thicknessMm).toBe(22);
    expect(flutedDoorPart?.cncOperation).toBe('[CNC: FLUTED 22mm]');

    const nesting = runSheetNesting(cutParts, {
      sheetLengthMm: 2800,
      sheetWidthMm: 2070,
      trimMarginMm: 10,
      sawKerfMm: 4,
      respectGrain: true,
    });
    const thicknesses = new Set(nesting.sheets.map((s) => s.thicknessMm));
    expect(thicknesses.has(22)).toBe(true);
    expect(thicknesses.has(18)).toBe(true);
  });

  it('9. buildKitchenConfigV2 outputs doorThicknessMm: 22 for Fluted and BOM emits generic hardware', () => {
    const mod = makeBaseMod({
      doorStyle: 'Fluted',
      interiorMechanism: 'magic_corner',
      hasHiddenBacksplashNiche: true,
    });
    const config = {
      layoutShape: 'Straight' as const,
      wallLengthCm: 240,
      modulesA: [mod],
      modulesB: [],
      modulesC: [],
      islands: [],
      globalDoorStyle: 'Flat' as const,
      globalHandle: 'LinearBar' as const,
      worktopMaterial: 'stone' as const,
      worktopThicknessCm: 3.8,
      plinthHeightCm: 10,
      ceilingHeightCm: 260,
    };

    const v2 = buildKitchenConfigV2(config);
    const serialized = v2.runs.A[0] as { finish: { doorThicknessMm: number } };
    expect(serialized.finish.doorThicknessMm).toBe(22);

    const bom = generateBomFromConfig(config);
    expect(bom.hardwareList.some((h) => h.name.includes('Magic Corner'))).toBe(true);
    expect(bom.hardwareList.some((h) => h.name.includes('Stay-Lift'))).toBe(true);
  });
});

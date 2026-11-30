import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { generateBacksplashPanels, buildBacksplashMeshes } from '../src/services/backsplashEngine';
import { generatePartSpecs } from '../src/services/partSpecGenerator';
import { validateCornerClearance, validateKitchenReport } from '../src/services/kitchenValidation';
import type { ModularItem } from '../src/types/kitchen';

function makeBlindCornerModule(overrides: Partial<ModularItem> = {}): ModularItem {
  return {
    id: 'm_blind_1',
    baseType: 'BaseBlindCorner',
    widthCm: 105,
    heightCm: 82,
    depthCm: 56,
    wallType: 'StandardDoor',
    wallHeightCm: 72,
    wallDepthCm: 35,
    hasLedStrip: false,
    blindSide: 'left',
    blindWidthCm: 60,
    fillerWidthCm: 4,
    handle: 'LinearBar',
    ...overrides,
  };
}

describe('Kitchen L-Shape Backsplash & Corner Door Mechanisms (v2.12.0)', () => {
  it('1. generateBacksplashPanels creates hermetic 90° L-Shape corner with 0 gap and 0 overlap', () => {
    const panels = generateBacksplashPanels({
      layoutShape: 'LShape',
      wallALengthCm: 300,
      wallBLengthCm: 240,
      countertopTopYCm: 85.8,
      wallBottomYCm: 145.8,
      thicknessCm: 1.2,
    });

    expect(panels).toHaveLength(2);
    const [panelA, panelB] = panels;

    expect(panelA.runKey).toBe('A');
    expect(panelA.lengthCm).toBe(300);
    expect(panelA.boundingBox.min.x).toBe(0);
    expect(panelA.boundingBox.max.x).toBe(300);
    expect(panelA.boundingBox.min.z).toBe(0);
    expect(panelA.boundingBox.max.z).toBe(1.2);

    expect(panelB.runKey).toBe('B');
    // Arm B starts flush at Z = 1.2 (inside face of Backsplash A)
    expect(panelB.boundingBox.min.z).toBeCloseTo(1.2, 5);
    expect(panelB.boundingBox.max.z).toBeCloseTo(240, 5);
    expect(panelB.lengthCm).toBeCloseTo(240 - 1.2, 5);
    expect(panelB.boundingBox.max.x).toBe(300);
    expect(panelB.boundingBox.min.x).toBeCloseTo(300 - 1.2, 5);

    // Zero gap at corner: B.min.z === A.max.z
    expect(panelB.boundingBox.min.z - panelA.boundingBox.max.z).toBeCloseTo(0, 5);
  });

  it('2. Backsplash height spans exact clearance (60cm standard) or to_ceiling', () => {
    const stdPanels = generateBacksplashPanels({
      layoutShape: 'Straight',
      wallALengthCm: 240,
      countertopTopYCm: 85.8,
      wallBottomYCm: 145.8,
      backsplashMode: 'standard',
    });
    expect(stdPanels[0].heightCm).toBeCloseTo(60, 5);

    const ceilPanels = generateBacksplashPanels({
      layoutShape: 'Straight',
      wallALengthCm: 240,
      countertopTopYCm: 85.8,
      ceilingHeightCm: 260,
      backsplashMode: 'to_ceiling',
    });
    expect(ceilPanels[0].heightCm).toBeCloseTo(260 - 85.8, 5);
  });

  it('3. buildBacksplashMeshes constructs Three.js group for U-Shape with 3 hermetic panels', () => {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const group = buildBacksplashMeshes(
      {
        layoutShape: 'UShape',
        wallALengthCm: 360,
        wallBLengthCm: 200,
        wallCLengthCm: 220,
      },
      mat,
      false
    );

    expect(group.name).toBe('BacksplashContinuousGroup');
    expect(group.children).toHaveLength(3);
    expect(group.children[0].userData.role).toBe('backsplash');
    expect(group.children[1].userData.runKey).toBe('B');
    expect(group.children[2].userData.runKey).toBe('C');
    mat.dispose();
  });

  it('4. generatePartSpecs exports BaseBlindCorner blind_panel & blind_filler with canOpen=false and 0 hinge_cup operations', () => {
    const mod = makeBlindCornerModule();
    const parts = generatePartSpecs({
      layoutShape: 'Straight',
      wallLengthCm: 300,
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

    const blindPanel = parts.find((p) => p.id === `p_${mod.id}_blind_panel`);
    const blindFiller = parts.find((p) => p.id === `p_${mod.id}_blind_filler`);
    const activeDoor = parts.find((p) => p.id === `p_${mod.id}_doors`);

    expect(blindPanel).toBeDefined();
    expect(blindPanel?.role).toBe('blind_filler');
    expect(blindPanel?.canOpen).toBe(false);
    expect(blindPanel?.isOperable).toBe(false);
    expect(blindPanel?.operations).toEqual([]);

    expect(blindFiller).toBeDefined();
    expect(blindFiller?.role).toBe('blind_filler');
    expect(blindFiller?.canOpen).toBe(false);
    expect(blindFiller?.isOperable).toBe(false);
    expect(blindFiller?.operations).toEqual([]);

    expect(activeDoor).toBeDefined();
    expect(activeDoor?.canOpen).toBe(true);
    expect(activeDoor?.isOperable).toBe(true);
    expect(activeDoor?.operations.some((op) => op.kind === 'hinge_cup')).toBe(true);
  });

  it('5. validateCornerClearance warns when fillerWidthCm < 5cm (50mm) with protruding handle', () => {
    const narrowSpacer = makeBlindCornerModule({ fillerWidthCm: 4, handle: 'LinearBar' });
    const issue = validateCornerClearance(narrowSpacer);
    expect(issue).not.toBeNull();
    expect(issue?.code).toBe('DISTANCIER_QOSHE_PAMJAFTUESHEM');

    const okSpacer = makeBlindCornerModule({ fillerWidthCm: 5, handle: 'LinearBar' });
    expect(validateCornerClearance(okSpacer)).toBeNull();

    const golaSpacer = makeBlindCornerModule({ fillerWidthCm: 4, handle: 'GolaProfile' });
    expect(validateCornerClearance(golaSpacer)).toBeNull();
  });

  it('6. validateKitchenReport includes corner clearance warning without failing validity', () => {
    const mod = makeBlindCornerModule({ fillerWidthCm: 3.5, handle: 'LinearBar' });
    const modB: ModularItem = {
      id: 'm_b_1',
      baseType: 'StandardDoors',
      widthCm: 60,
      heightCm: 82,
      depthCm: 56,
      wallType: 'StandardDoor',
      wallHeightCm: 72,
      wallDepthCm: 35,
      hasLedStrip: false,
      handle: 'LinearBar',
    };
    const report = validateKitchenReport({
      layoutShape: 'LShape',
      wallLengthCm: 300,
      modulesA: [mod],
      modulesB: [modB],
      modulesC: [],
      islands: [],
      ceilingHeightCm: 260,
      plinthHeightCm: 10,
      worktopThicknessCm: 3.8,
      globalHandle: 'LinearBar',
      globalDoorStyle: 'Flat',
      worktopMaterial: 'stone',
    });

    expect(report.valid).toBe(true);
    expect(report.warnings.some((w) => w.message.includes('Distancieri i qoshes'))).toBe(true);
  });
});

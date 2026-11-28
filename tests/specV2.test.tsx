import { describe, it, expect } from 'vitest';
import { REFERENCE_SCENARIOS } from '../src/config/referenceScenarios';
import { buildKitchenConfigV2 } from '../src/services/kitchenBuildRequest';
import { validateKitchenReport, validateKitchenV2 } from '../src/services/kitchenValidation';
import { generatePartSpecs, checkNoPartOverlaps } from '../src/services/partSpecGenerator';
import { generateBomFromConfig } from '../src/services/bomCalculator';
import {
  BRIDGE_SCHEMA_REQ,
  BRIDGE_SCHEMA_RES,
  EXPECTED_ORIGIN,
  createLocalDispatcher,
} from '../src/services/maxBridge';
import { CATALOG_CONFIG, KITCHEN_PRODUCTION_STANDARDS } from '../src/types/kitchen';

describe('Validator V-01..V-14 & Appendix B (TV)', () => {
  const k01 = REFERENCE_SCENARIOS.find((s) => s.id === 'K01')!.config;

  it('rejects wrong schema or catalogVersion with SCHEMA_MISMATCH (V-01)', () => {
    const validV2 = buildKitchenConfigV2(k01);
    const wrongSchema = validateKitchenV2({ ...validV2, schema: '3dpanel.kitchen.v1' });
    expect(wrongSchema.valid).toBe(false);
    expect(wrongSchema.errors[0].code).toBe('SCHEMA_MISMATCH');

    const wrongCatalog = validateKitchenV2({ ...validV2, catalogVersion: '1999.01.0' });
    expect(wrongCatalog.valid).toBe(false);
    expect(wrongCatalog.errors[0].code).toBe('SCHEMA_MISMATCH');
  });

  it('rejects unknown typeId with UNKNOWN_TYPE and zero silent defaults (V-02)', () => {
    const validV2 = buildKitchenConfigV2(k01);
    const mutated = {
      ...validV2,
      runs: {
        ...validV2.runs,
        A: [{ ...validV2.runs.A[0], typeId: 'UNKNOWN_FANTASY_CABINET' }],
      },
    };
    const report = validateKitchenV2(mutated);
    expect(report.valid).toBe(false);
    expect(report.errors[0].code).toBe('UNKNOWN_TYPE');
    expect(report.errors[0].rule).toBe('V-02');
  });

  it('rejects ceiling overrun with EXCEEDS_CEILING and warns on tight TOPBOX gap (V-07)', () => {
    const overCeiling = validateKitchenReport({
      ...k01,
      ceilingHeightCm: 215,
    });
    expect(overCeiling.valid).toBe(false);
    expect(overCeiling.errors.some((e) => e.rule === 'V-07' && e.code === 'EXCEEDS_CEILING')).toBe(true);

    const tightTopBox = validateKitchenReport({
      ...k01,
      ceilingHeightCm: 230,
      topBoxEnabled: true,
    });
    expect(tightTopBox.warnings.some((w) => w.rule === 'V-07')).toBe(true);
  });

  it('enforces island walkway clearance error < 75cm and warning < 90cm (V-10)', () => {
    const k02 = REFERENCE_SCENARIOS.find((s) => s.id === 'K02')!.config;
    const tooNarrow = validateKitchenReport({
      ...k02,
      islands: [{ ...k02.islands![0], walkwayClearanceCm: 70 }],
    });
    expect(tooNarrow.valid).toBe(false);
    expect(tooNarrow.errors.some((e) => e.rule === 'V-10' && e.code === 'OUT_OF_RANGE')).toBe(true);

    const tightWarn = validateKitchenReport({
      ...k02,
      islands: [{ ...k02.islands![0], walkwayClearanceCm: 85 }],
    });
    expect(tightWarn.valid).toBe(true);
    expect(tightWarn.warnings.some((w) => w.rule === 'V-10')).toBe(true);
  });

  it('rejects sink or hob modules narrower than 60cm with WIDTH_NOT_ALLOWED (V-11)', () => {
    const narrowSink = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m) => (m.baseType === 'SinkUnit' ? { ...m, widthCm: 45 } : m)),
    });
    expect(narrowSink.valid).toBe(false);
    expect(narrowSink.errors.some((e) => e.rule === 'V-11' && e.code === 'WIDTH_NOT_ALLOWED')).toBe(true);

    const narrowHob = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m) => (m.baseType === 'CooktopUnit' ? { ...m, widthCm: 50 } : m)),
    });
    expect(narrowHob.valid).toBe(false);
    expect(narrowHob.errors.some((e) => e.rule === 'V-11' && e.code === 'WIDTH_NOT_ALLOWED')).toBe(true);
  });

  it('validates fixture slots for TallFridge & projectId ownership (V-08, V-12)', () => {
    const badFridge = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m) =>
        m.baseType === 'TallFridge' ? { ...m, isFreestandingFridge: true, widthCm: 50 } : m
      ),
    });
    expect(badFridge.valid).toBe(false);
    expect(badFridge.errors.some((e) => e.rule === 'V-08' && e.code === 'FIXTURE_SLOT_INVALID')).toBe(true);

    const wrongProject = validateKitchenReport(
      { ...k01, projectId: 'proj-a' },
      { expectedProjectId: 'proj-b' }
    );
    expect(wrongProject.valid).toBe(false);
    expect(wrongProject.errors.some((e) => e.rule === 'V-12' && e.code === 'PROJECT_NOT_OWNED')).toBe(true);
  });

  it('validates blind corner clearances, dustbin/spice/corner widths, and diagonal Gola warning (V-03, V-04, V-08)', () => {
    const badBlindZone = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m, idx) =>
        idx === 0
          ? { ...m, baseType: 'BaseBlindCorner' as const, widthCm: 105, blindWidthCm: 50, fillerWidthCm: 4 }
          : m
      ),
    });
    expect(badBlindZone.valid).toBe(false);
    expect(badBlindZone.errors.some((e) => e.rule === 'V-03' && e.path.includes('blindWidthCm'))).toBe(true);

    const badDustbinW = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m, idx) =>
        idx === 0 ? { ...m, baseType: 'DustbinCabinet' as const, widthCm: 55 } : m
      ),
    });
    expect(badDustbinW.valid).toBe(false);
    expect(badDustbinW.errors.some((e) => e.rule === 'V-04' && e.code === 'WIDTH_NOT_ALLOWED')).toBe(true);

    const badSpiceW = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m, idx) =>
        idx === 0 ? { ...m, baseType: 'BaseSpiceCabinet' as const, widthCm: 40 } : m
      ),
    });
    expect(badSpiceW.valid).toBe(false);
    expect(badSpiceW.errors.some((e) => e.rule === 'V-04' && e.code === 'WIDTH_NOT_ALLOWED')).toBe(true);

    const diagGola = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m, idx) =>
        idx === 0
          ? { ...m, baseType: 'BaseDiagonalCorner' as const, widthCm: 90, handle: 'GolaProfile' as const }
          : m
      ),
    });
    expect(diagGola.warnings.some((w) => w.rule === 'V-08' && w.code === 'FIXTURE_SLOT_INVALID')).toBe(true);

    const badBiFoldW = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m, idx) =>
        idx === 0 ? { ...m, baseType: 'BaseCornerBiFold' as const, widthCm: 110 } : m
      ),
    });
    expect(badBiFoldW.valid).toBe(false);
    expect(badBiFoldW.errors.some((e) => e.rule === 'V-04' && e.code === 'WIDTH_NOT_ALLOWED')).toBe(true);

    const nanBlind = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m, idx) =>
        idx === 0
          ? { ...m, baseType: 'BaseBlindCorner' as const, widthCm: 105, blindWidthCm: Number.NaN, fillerWidthCm: -2 }
          : m
      ),
    });
    expect(nanBlind.valid).toBe(false);
    expect(nanBlind.errors.some((e) => e.path.includes('blindWidthCm'))).toBe(true);
    expect(nanBlind.errors.some((e) => e.path.includes('fillerWidthCm'))).toBe(true);
  });
});

describe('Bridge v2 Contract & Dispatcher (TK)', () => {
  const sessionProjectId = '11111111-1111-4111-8111-111111111111';
  const k01 = REFERENCE_SCENARIOS.find((s) => s.id === 'K01')!.config;
  const v2Payload = buildKitchenConfigV2({ ...k01, projectId: sessionProjectId });

  it('handles HELLO, VALIDATE_KITCHEN, BUILD_KITCHEN, EXPORT_BOM, and error states cleanly', () => {
    const dispatch = createLocalDispatcher(sessionProjectId);

    const hello = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-hello',
      action: 'HELLO',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: {},
    });
    expect(hello.schema).toBe(BRIDGE_SCHEMA_RES);
    expect(hello.state).toBe('DONE');
    expect(hello.result?.catalogVersion).toBe(CATALOG_CONFIG.catalogVersion);

    const validateOk = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-val-ok',
      action: 'VALIDATE_KITCHEN',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: v2Payload,
    });
    expect(validateOk.state).toBe('DONE');

    const buildOk = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-build-1',
      action: 'BUILD_KITCHEN',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: v2Payload,
    });
    expect(buildOk.state).toBe('DONE');
    expect(buildOk.result?.rootGuid).toBe(sessionProjectId);

    // Idempotency: repeat requestId returns identical response
    const buildRepeat = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-build-1',
      action: 'BUILD_KITCHEN',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: v2Payload,
    });
    expect(buildRepeat).toBe(buildOk);

    // EXPORT_BOM never builds a 3D scene
    const exportRes = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-export',
      action: 'EXPORT_BOM',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: v2Payload,
    });
    expect(exportRes.state).toBe('DONE');
    expect(exportRes.result?.sceneBuilt).toBe(false);

    // Security & rejection codes
    const badOrigin = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-origin',
      action: 'HELLO',
      sentAt: new Date().toISOString(),
      origin: 'evil.example.com',
      payload: {},
    });
    expect(badOrigin.state).toBe('REJECTED');
    expect(badOrigin.error?.code).toBe('ORIGIN_REJECTED');

    const unknownAction = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-unk',
      action: 'NUKE_SCENE',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: {},
    });
    expect(unknownAction.state).toBe('REJECTED');
    expect(unknownAction.error?.code).toBe('UNKNOWN_ACTION');

    const wrongOwner = dispatch({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-owner',
      action: 'BUILD_KITCHEN',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: { ...v2Payload, projectId: 'other-project-id' },
    });
    expect(wrongOwner.state).toBe('REJECTED');
    expect(wrongOwner.error?.code).toBe('PROJECT_NOT_OWNED');
  });
});

describe('Reference Scenarios K01..K08, PartSpec Geometry (TG) & BOM (TB)', () => {
  it.each(REFERENCE_SCENARIOS)('scenario $id validates, passes v2 schema, has zero part overlaps, and valid BOM', (scenario) => {
    const validation = validateKitchenReport(scenario.config);
    expect(validation.errors).toEqual([]);
    expect(validation.valid).toBe(true);

    const v2 = buildKitchenConfigV2(scenario.config);
    expect(validateKitchenV2(v2).valid).toBe(true);
    expect(v2.globals.worktop.depth).toBe(59.8);
    expect(KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm).toBe(59.8);

    const parts = generatePartSpecs(scenario.config);
    expect(parts.length).toBeGreaterThan(0);
    expect(checkNoPartOverlaps(parts)).toEqual([]);

    // D-03: Straight-run worktop depth must be 59.8 cm (598 mm)
    const runWorktops = parts.filter((p) => p.role === 'worktop' && !p.moduleId.includes('isl'));
    for (const wt of runWorktops) {
      expect(wt.widthMm).toBe(598);
    }

    // Principle A5: Fixtures (OVEN60, FRIDGE, HOB, SINK, HOOD, LED, etc.) never enter cuttingList
    const bom = generateBomFromConfig(scenario.config);
    expect(bom.cuttingList.length).toBe(parts.length);
    const fixtureIdsInCutting = bom.cuttingList.filter((c) =>
      ['OVEN60', 'COMPACT45', 'FRIDGE', 'HOB', 'SINK', 'HOOD', 'DISHWASHER', 'LED'].includes(c.role ?? '')
    );
    expect(fixtureIdsInCutting).toEqual([]);
    expect((bom.fixtures ?? []).length).toBeGreaterThan(0);
  });

  it('produces scenario-specific parts for K02 (waterfall), K03 (TOPBOX), and K06 (cornice & glass)', () => {
    const k02Bom = generateBomFromConfig(REFERENCE_SCENARIOS.find((s) => s.id === 'K02')!.config);
    expect(k02Bom.cuttingList.some((c) => c.role === 'waterfall_leg')).toBe(true);

    const k03Bom = generateBomFromConfig(REFERENCE_SCENARIOS.find((s) => s.id === 'K03')!.config);
    expect(k03Bom.cuttingList.some((c) => c.id.includes('topbox') && c.role === 'top')).toBe(true);

    const k06Bom = generateBomFromConfig(REFERENCE_SCENARIOS.find((s) => s.id === 'K06')!.config);
    expect(k06Bom.cuttingList.some((c) => c.role === 'cornice')).toBe(true);
    expect((k06Bom.glassAreaM2 ?? 0)).toBeGreaterThan(0);
    expect((k06Bom.corniceMeters ?? 0)).toBeGreaterThan(0);
  });
});

describe('Gola Profiles & Inner Drawers (§4.5, §4.6)', () => {
  const k01 = REFERENCE_SCENARIOS.find((s) => s.id === 'K01')!.config;

  it('generates CNC Gola cutter notch for through mode, omits it for stop_inside (-36mm), and tracks end caps & golaMeters', () => {
    const throughConfig = {
      ...k01,
      globalHandle: 'GolaProfile' as const,
      globalGolaConfig: {
        variant: 'gla_l6' as const,
        finish: 'alu_black' as const,
        runMode: 'through' as const,
        hasLeftEndCap: true,
        hasRightEndCap: true,
      },
      modulesA: k01.modulesA.map((m) =>
        m.id === 'k01_m2_drawers'
          ? {
              ...m,
              baseType: 'DrawerPack' as const,
              widthCm: 80,
              drawerCount: 3 as const,
              handle: 'GolaProfile' as const,
              golaConfig: {
                variant: 'gla_u6' as const,
                finish: 'alu_black' as const,
                runMode: 'through' as const,
                hasLeftEndCap: true,
                hasRightEndCap: true,
              },
            }
          : { ...m, handle: 'GolaProfile' as const }
      ),
    };

    const partsThrough = generatePartSpecs(throughConfig);
    expect(checkNoPartOverlaps(partsThrough)).toEqual([]);
    const drawerSidesThrough = partsThrough.find((p) => p.id === 'p_k01_m2_drawers_sides');
    expect(drawerSidesThrough?.operations.some((o) => o.label.includes('Freze Gola Cutter'))).toBe(true);

    const bomThrough = generateBomFromConfig(throughConfig);
    expect((bomThrough.golaMeters ?? 0)).toBeGreaterThan(0);
    expect(bomThrough.hardwareList.some((h) => h.name.includes('Tapë Fundore Gola Majtas'))).toBe(true);
    expect(bomThrough.hardwareList.some((h) => h.name.includes('Tapë Fundore Gola Djathtas'))).toBe(true);
    // Single DrawerPack (80cm, 2 tracks) -> 1.6m vs stop_inside -> (80 - 3.6) * 2 / 100 = 1.53m
    const singleThroughBom = generateBomFromConfig({
      ...throughConfig,
      modulesA: [throughConfig.modulesA.find((m) => m.id === 'k01_m2_drawers')!],
    });
    expect(singleThroughBom.golaMeters).toBe(1.6);

    const singleStopInsideConfig = {
      ...throughConfig,
      modulesA: [
        {
          ...throughConfig.modulesA.find((m) => m.id === 'k01_m2_drawers')!,
          golaConfig: {
            variant: 'gla_u6' as const,
            finish: 'alu_silver' as const,
            runMode: 'stop_inside' as const,
            hasLeftEndCap: false,
            hasRightEndCap: false,
          },
        },
      ],
    };
    const partsStop = generatePartSpecs(singleStopInsideConfig);
    const drawerSidesStop = partsStop.find((p) => p.id === 'p_k01_m2_drawers_sides');
    expect(drawerSidesStop?.operations.some((o) => o.label.includes('Freze Gola Cutter'))).toBe(false);

    const bomStop = generateBomFromConfig(singleStopInsideConfig);
    // (80 - 3.6) * 2 / 100 = 1.528 -> 1.53m
    expect(bomStop.golaMeters).toBe(1.53);

    const v2 = buildKitchenConfigV2(throughConfig);
    expect(v2.globals.front.gola?.variant).toBe('gla_l6');
    const v2Mod = v2.runs.A.find((r) => r.id === 'k01_m2_drawers');
    expect((v2Mod?.finish as { gola?: { variant?: string } } | undefined)?.gola?.variant).toBe('gla_u6');
  });

  it('warns on diagonal CornerBase with GolaProfile (V-08)', () => {
    const diagGola = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m) =>
        m.id === 'k01_m5_doors'
          ? {
              ...m,
              baseType: 'CornerBase' as const,
              cornerVariant: 'diagonal' as const,
              widthCm: 90,
              handle: 'GolaProfile' as const,
            }
          : m
      ),
    });
    expect(diagGola.warnings.some((w) => w.rule === 'V-08' && w.code === 'FIXTURE_SLOT_INVALID')).toBe(true);
  });

  it('generates recessed inner drawers for StandardDoors & TallPantry with 25mm hinge spacers and zero part overlaps', () => {
    const innerConfig = {
      ...k01,
      modulesA: k01.modulesA.map((m) =>
        m.id === 'k01_m5_doors'
          ? {
              ...m,
              baseType: 'StandardDoors' as const,
              widthCm: 60,
              innerDrawerCount: 2 as const,
              drawerSystem: 'metal' as const,
            }
          : m.id === 'k01_m1_oven'
            ? {
                ...m,
                baseType: 'TallPantry' as const,
                widthCm: 60,
                heightCm: 217.8,
                wallType: 'None' as const,
                innerDrawerCount: 3 as const,
              }
            : m
      ),
    };

    const report = validateKitchenReport(innerConfig);
    expect(report.errors).toEqual([]);

    const parts = generatePartSpecs(innerConfig);
    expect(checkNoPartOverlaps(parts)).toEqual([]);

    // StandardDoors 60cm -> innerW = 600 - 36 = 564; hinge clearance -96 => 468mm
    const stdInnerFront = parts.find((p) => p.id === 'p_k01_m5_doors_inner_drawer_fronts');
    expect(stdInnerFront).toBeDefined();
    expect(stdInnerFront?.quantity).toBe(2);
    expect(stdInnerFront?.widthMm).toBe(468);

    const tallInnerFront = parts.find((p) => p.id === 'p_k01_m1_oven_inner_drawer_fronts');
    expect(tallInnerFront?.quantity).toBe(3);
    expect(tallInnerFront?.widthMm).toBe(468);

    const bom = generateBomFromConfig(innerConfig);
    const spacers = bom.hardwareList.find((h) => h.name === 'Distantier Menteshash 25mm');
    // 2 inner drawers * 2 + 3 inner drawers * 2 = 10 spacers
    expect(spacers?.quantity).toBe(10);
    expect(bom.hardwareList.some((h) => h.name === 'Profil Alumini Front Sirtari i Brendshëm')).toBe(true);

    const v2 = buildKitchenConfigV2(innerConfig);
    const v2Std = v2.runs.A.find((r) => r.id === 'k01_m5_doors');
    expect((v2Std?.params as { innerDrawerCount?: number } | undefined)?.innerDrawerCount).toBe(2);
  });

  it('enforces inner drawer limits for DrawerPack (max 1, -60mm), unsupported modules (V-08), and min width 30cm (V-03)', () => {
    const dpOkConfig = {
      ...k01,
      modulesA: k01.modulesA.map((m) =>
        m.id === 'k01_m2_drawers'
          ? {
              ...m,
              baseType: 'DrawerPack' as const,
              widthCm: 80,
              innerDrawerCount: 1 as const,
            }
          : m
      ),
    };
    const dpParts = generatePartSpecs(dpOkConfig);
    expect(checkNoPartOverlaps(dpParts)).toEqual([]);
    const dpInnerFront = dpParts.find((p) => p.id === 'p_k01_m2_drawers_inner_drawer_fronts');
    // 800 - 36 - 60 = 704mm
    expect(dpInnerFront?.widthMm).toBe(704);
    const dpBom = generateBomFromConfig(dpOkConfig);
    expect(dpBom.hardwareList.some((h) => h.name === 'Distantier Menteshash 25mm')).toBe(false);

    const dpTooMany = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m) =>
        m.id === 'k01_m2_drawers' ? { ...m, baseType: 'DrawerPack' as const, widthCm: 80, innerDrawerCount: 2 as const } : m
      ),
    });
    expect(dpTooMany.valid).toBe(false);
    expect(dpTooMany.errors.some((e) => e.rule === 'V-03' && e.code === 'OUT_OF_RANGE')).toBe(true);

    const sinkInvalid = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m) =>
        m.baseType === 'SinkUnit' ? { ...m, innerDrawerCount: 1 as const } : m
      ),
    });
    expect(sinkInvalid.valid).toBe(false);
    expect(sinkInvalid.errors.some((e) => e.rule === 'V-08' && e.code === 'FIXTURE_SLOT_INVALID')).toBe(true);

    const tooNarrow = validateKitchenReport({
      ...k01,
      modulesA: k01.modulesA.map((m) =>
        m.id === 'k01_m5_doors' ? { ...m, baseType: 'StandardDoors' as const, widthCm: 25, innerDrawerCount: 1 as const } : m
      ),
    });
    expect(tooNarrow.valid).toBe(false);
    expect(tooNarrow.errors.some((e) => e.rule === 'V-03' && e.path.includes('width'))).toBe(true);
  });

  it('enforces strict bridge security: origin rejection, payload size limits, ownership, and wardrobe/hallway config validation', () => {
    const sessionProjectId = '22222222-2222-4222-8222-222222222222';
    const dispatcher = createLocalDispatcher(sessionProjectId);

    // 1. Missing or invalid origin -> ORIGIN_REJECTED
    const noOrigin = dispatcher({
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-no-orig',
      action: 'HELLO',
      sentAt: new Date().toISOString(),
      payload: {},
    });
    expect(noOrigin.state).toBe('REJECTED');
    expect(noOrigin.error?.code).toBe('ORIGIN_REJECTED');

    // 2. Payload too large (> 1MB) -> PAYLOAD_TOO_LARGE
    const hugePayload = {
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-huge',
      action: 'BUILD_KITCHEN',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: { data: 'x'.repeat(1024 * 1024 + 10) },
    };
    const hugeRes = dispatcher(hugePayload);
    expect(hugeRes.state).toBe('FAILED');
    expect(hugeRes.error?.code).toBe('PAYLOAD_TOO_LARGE');

    // 3. BUILD_HALLWAY project ownership check -> PROJECT_NOT_OWNED
    const hallwayPayload = {
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-hrw-owner',
      action: 'BUILD_HALLWAY',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: {
        projectId: '33333333-3333-4333-8333-333333333333',
        config: { kind: 'hallway', layoutShape: 'Straight', modulesA: [] },
        objects: [],
      },
    };
    const hrwOwnerRes = dispatcher(hallwayPayload);
    expect(hrwOwnerRes.state).toBe('REJECTED');
    expect(hrwOwnerRes.error?.code).toBe('PROJECT_NOT_OWNED');

    // 4. BUILD_WARDROBE invalid config -> FAILED (OUT_OF_RANGE)
    const badWardrobePayload = {
      schema: BRIDGE_SCHEMA_REQ,
      requestId: 'req-wrd-bad',
      action: 'BUILD_WARDROBE',
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: {
        projectId: sessionProjectId,
        config: { kind: 'wardrobe', layoutShape: 'Straight', modulesA: [] },
        objects: [],
      },
    };
    const wrdBadRes = dispatcher(badWardrobePayload);
    expect(wrdBadRes.state).toBe('FAILED');
    expect(wrdBadRes.error?.code).toBe('OUT_OF_RANGE');
  });
});



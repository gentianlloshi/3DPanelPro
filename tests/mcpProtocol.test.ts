import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BRIDGE_ACTIONS,
  BRIDGE_ACTION_SPECS,
  MCP_DEFAULT_TIMEOUT_MS,
  MCP_MAX_MESSAGE_BYTES,
  MCP_RECONNECT_INTERVAL_MS,
  MCP_SCHEMA,
  MCP_WS_DEFAULT_PORT,
  MCP_WS_HOST,
  PendingRequestRegistry,
  createRequest,
  errorResponse,
  isBridgeAction,
  okResponse,
  parseWireMessage,
  resolveTimeoutMs,
  responseToToolResult,
  serializeMessage,
  toolFail,
  toolOk,
  validateActionParams,
} from '../server/mcp/protocol';

describe('3dpanel-mcp protocol — konstantet dhe regjistri i veprimeve', () => {
  it('lidhet vetëm me loopback IPv4 në portin 3945 me timeout 10000 ms', () => {
    expect(MCP_WS_HOST).toBe('127.0.0.1');
    expect(MCP_WS_DEFAULT_PORT).toBe(3945);
    expect(MCP_DEFAULT_TIMEOUT_MS).toBe(10_000);
    expect(MCP_RECONNECT_INTERVAL_MS).toBe(2_000);
  });

  it('regjistron 20 veprime: 5 scene, 4 cabinetry, 3 production, 3 quoting, 5 building', () => {
    expect(BRIDGE_ACTIONS).toHaveLength(20);
    const count = (g: string) => BRIDGE_ACTIONS.filter((a) => BRIDGE_ACTION_SPECS[a].group === g).length;
    expect([count('scene'), count('cabinetry'), count('production'), count('quoting'), count('building')]).toEqual([
      5, 4, 3, 3, 5,
    ]);
  });

  it('çdo veprim ka timeout pozitiv; operacionet e rënda kanë 30000 ms', () => {
    for (const a of BRIDGE_ACTIONS) expect(BRIDGE_ACTION_SPECS[a].timeoutMs).toBeGreaterThan(0);
    expect(resolveTimeoutMs('get_scene_state')).toBe(10_000);
    expect(resolveTimeoutMs('run_2d_nesting')).toBe(30_000);
    expect(resolveTimeoutMs('sync_to_3dsmax')).toBe(30_000);
    expect(resolveTimeoutMs('get_scene_state', 2_500)).toBe(2_500);
  });

  it('shënon saktë veprimet që ndryshojnë gjendjen', () => {
    expect(BRIDGE_ACTION_SPECS.get_scene_state.mutates).toBe(false);
    expect(BRIDGE_ACTION_SPECS.capture_viewport.mutates).toBe(false);
    expect(BRIDGE_ACTION_SPECS.undo.mutates).toBe(true);
    expect(BRIDGE_ACTION_SPECS.cabinet_add.mutates).toBe(true);
    expect(isBridgeAction('undo')).toBe(true);
    expect(isBridgeAction('toString')).toBe(false);
  });

  it('veprimet e arkitekturës (LRGX) janë regjistruar me skema të finalizuara (Sprint 3)', () => {
    for (const a of ['building_set_outline', 'building_update_params', 'building_manage_opening', 'building_manage_room', 'assign_module_to_room'] as const) {
      expect(BRIDGE_ACTION_SPECS[a].group).toBe('building');
      expect(BRIDGE_ACTION_SPECS[a].refined).toBe(true);
    }
    expect(
      validateActionParams('assign_module_to_room', {
        moduleType: 'kitchen',
        wallIndex: 2,
        level: 1,
        offsetCm: 50,
      }).ok
    ).toBe(true);
    expect(validateActionParams('building_set_outline', { layoutShape: 'LShape', wallLengthCm: 340 }).ok).toBe(true);
    expect(validateActionParams('building_update_params', { ceilingHeightCm: 265, worktopDepthCm: 75 }).ok).toBe(true);
    expect(
      validateActionParams('building_manage_opening', {
        operation: 'add',
        kind: 'window',
        wall: 'A',
        offsetCm: 90,
        widthCm: 120,
        heightCm: 110,
        sillHeightCm: 100,
      }).ok
    ).toBe(true);
  });
});

describe('3dpanel-mcp protocol — validimi i parametrave', () => {
  it('capture_viewport plotëson parazgjedhjet 1280x720 JPEG 0.85 me kamerën e ruajtur', () => {
    const r = validateActionParams('capture_viewport', {});
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toMatchObject({
        width: 1280,
        height: 720,
        format: 'jpeg',
        quality: 0.85,
        hideHelpers: true,
        keepCamera: false,
        transparentBackground: false,
      });
    }
  });

  it('pranon preset kamere dhe pozicion/target eksplicit', () => {
    for (const cameraPreset of ['iso', 'front', 'top', 'inside']) {
      expect(validateActionParams('capture_viewport', { cameraPreset }).ok).toBe(true);
    }
    expect(
      validateActionParams('capture_viewport', { cameraPosition: [200, 150, 300], cameraTarget: [0, 90, 0] }).ok
    ).toBe(true);
  });

  it('refuzon preset të panjohur, rezolucion jashtë kufijve dhe çelësa të panjohur', () => {
    const bad = [{ cameraPreset: 'back' }, { width: 100 }, { width: 5000 }, { format: 'gif' }, { foo: 1 }];
    for (const params of bad) {
      const r = validateActionParams('capture_viewport', params);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('clear_project kërkon confirm: true', () => {
    expect(validateActionParams('clear_project', {}).ok).toBe(false);
    expect(validateActionParams('clear_project', { confirm: false }).ok).toBe(false);
    expect(validateActionParams('clear_project', { confirm: true }).ok).toBe(true);
  });

  it('undo/redo kanë 1 hap si parazgjedhje dhe kufi 20', () => {
    const r = validateActionParams('undo', undefined);
    expect(r.ok && r.value).toEqual({ steps: 1 });
    expect(validateActionParams('redo', { steps: 21 }).ok).toBe(false);
  });

  it('Sprint 1: cabinet_* kanë skema të finalizuara dhe validojnë parametrat', () => {
    for (const a of ['cabinet_add', 'cabinet_update', 'cabinet_delete', 'cabinet_list_presets'] as const) {
      expect(BRIDGE_ACTION_SPECS[a].refined).toBe(true);
    }
    const addOk = validateActionParams('cabinet_add', { baseType: 'DrawerPack', widthCm: 80 });
    expect(addOk.ok).toBe(true);
    if (addOk.ok) expect(addOk.value).toMatchObject({ run: 'A', baseType: 'DrawerPack', widthCm: 80 });

    expect(validateActionParams('cabinet_add', {}).ok).toBe(false);
    expect(validateActionParams('cabinet_update', { id: 'm1', style: 'Fluted', curvedRadiusCm: 30 }).ok).toBe(true);
    expect(validateActionParams('cabinet_update', { id: 'm1', curvedRadiusCm: 5 }).ok).toBe(false);
    expect(validateActionParams('cabinet_delete', { id: 'm1' }).ok).toBe(true);
    expect(validateActionParams('cabinet_list_presets', {}).ok).toBe(true);
  });

  it('Sprint 2: production & quoting kanë skema të finalizuara dhe validojnë parametrat', () => {
    for (const a of [
      'run_2d_nesting',
      'get_cutlist_bom',
      'export_dxf_or_labels',
      'calculate_quote',
      'sync_to_3dsmax',
      'export_glb',
    ] as const) {
      expect(BRIDGE_ACTION_SPECS[a].refined).toBe(true);
    }
    expect(validateActionParams('run_2d_nesting', {}).ok).toBe(true);
    expect(validateActionParams('run_2d_nesting', { sheetLengthMm: 2800, sheetWidthMm: 2070 }).ok).toBe(true);
    expect(validateActionParams('get_cutlist_bom', { includeParts: false }).ok).toBe(true);
    expect(validateActionParams('export_dxf_or_labels', { kind: 'labels_summary' }).ok).toBe(true);
    expect(validateActionParams('calculate_quote', {}).ok).toBe(true);
    expect(validateActionParams('sync_to_3dsmax', { action: 'BUILD_KITCHEN' }).ok).toBe(true);
    expect(validateActionParams('export_glb', {}).ok).toBe(true);
  });
});

describe('3dpanel-mcp protocol — mesazhet në tel', () => {
  it('kërkesa e krijuar kalon rrugën serializim -> parsim', () => {
    const req = createRequest('get_scene_state', { detail: 'summary' });
    expect(req.schema).toBe(MCP_SCHEMA);
    const parsed = parseWireMessage(serializeMessage(req));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value).toMatchObject({ type: 'request', requestId: req.requestId, action: 'get_scene_state' });
  });

  it('çdo kërkesë ka requestId unik', () => {
    const ids = new Set(Array.from({ length: 50 }, () => createRequest('undo', {}).requestId));
    expect(ids.size).toBe(50);
  });

  it('klasifikon saktë gabimet e parsimit', () => {
    const code = (raw: string) => {
      const r = parseWireMessage(raw);
      return r.ok ? 'OK' : r.error.code;
    };
    expect(code('{nuk është json')).toBe('SCHEMA_MISMATCH');
    expect(code(JSON.stringify({ schema: '3dpanel.msg.v2', type: 'request' }))).toBe('SCHEMA_MISMATCH');
    const req = createRequest('undo', {});
    expect(code(JSON.stringify({ ...req, action: 'format_disk' }))).toBe('UNKNOWN_ACTION');
    expect(code(JSON.stringify({ ...req, requestId: 'jo-uuid' }))).toBe('SCHEMA_MISMATCH');
    expect(code('x'.repeat(MCP_MAX_MESSAGE_BYTES + 1))).toBe('PAYLOAD_TOO_LARGE');
  });

  it('përgjigja me ok=false pa error refuzohet, me error pranohet', () => {
    const id = createRequest('undo', {}).requestId;
    const bad = { schema: MCP_SCHEMA, type: 'response', requestId: id, ok: false };
    expect(parseWireMessage(JSON.stringify(bad)).ok).toBe(false);
    const good = errorResponse(id, 'APP_ERROR', 'dështoi');
    expect(parseWireMessage(serializeMessage(good)).ok).toBe(true);
  });
});

describe('3dpanel-mcp protocol — PendingRequestRegistry', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('zgjidh vetëm kërkesën me requestId të njëjtë', async () => {
    const reg = new PendingRequestRegistry();
    const a = createRequest('get_scene_state', {});
    const b = createRequest('undo', {});
    const pa = reg.track(a.requestId, a.action);
    const pb = reg.track(b.requestId, b.action);
    expect(reg.size).toBe(2);

    expect(reg.settle(okResponse(b.requestId, { undone: 1 }))).toBe(true);
    const rb = await pb;
    expect(rb.ok).toBe(true);
    expect(rb.data).toEqual({ undone: 1 });
    expect(reg.size).toBe(1);
    expect(reg.has(a.requestId)).toBe(true);

    reg.settle(okResponse(a.requestId, 'ok'));
    expect((await pa).data).toBe('ok');
    expect(reg.size).toBe(0);
  });

  it('skadon me TIMEOUT pas 10000 ms dhe injoron përgjigjen e vonuar', async () => {
    const reg = new PendingRequestRegistry();
    const req = createRequest('get_scene_state', {});
    const p = reg.track(req.requestId, req.action);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(reg.size).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    const res = await p;
    expect(res.ok).toBe(false);
    expect(res.error?.code).toBe('TIMEOUT');
    expect(reg.settle(okResponse(req.requestId))).toBe(false);
  });

  it('përdor timeout 30000 ms për run_2d_nesting', async () => {
    const reg = new PendingRequestRegistry();
    const req = createRequest('run_2d_nesting', {});
    const p = reg.track(req.requestId, req.action);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(reg.size).toBe(1);
    await vi.advanceTimersByTimeAsync(20_000);
    expect((await p).error?.code).toBe('TIMEOUT');
  });

  it('refuzon requestId të dyfishtë dhe ID të panjohura', () => {
    const reg = new PendingRequestRegistry();
    const req = createRequest('undo', {});
    void reg.track(req.requestId, req.action);
    expect(() => reg.track(req.requestId, req.action)).toThrow(/dyfishtë/);
    expect(reg.settle(okResponse(createRequest('undo', {}).requestId))).toBe(false);
  });

  it('failAll dështon të gjitha kërkesat e hapura menjëherë', async () => {
    const reg = new PendingRequestRegistry();
    const ps = [createRequest('undo', {}), createRequest('redo', {})].map((r) => reg.track(r.requestId, r.action));
    expect(reg.failAll('CLIENT_NOT_CONNECTED', 'Klienti u shkëput.')).toBe(2);
    for (const r of await Promise.all(ps)) expect(r.error?.code).toBe('CLIENT_NOT_CONNECTED');
    expect(reg.size).toBe(0);
  });
});

describe('3dpanel-mcp protocol — ToolResult', () => {
  it('kthen { ok, data } ose { ok:false, error, code }', () => {
    expect(toolOk({ n: 1 })).toEqual({ ok: true, data: { n: 1 } });
    expect(toolFail('NOT_IMPLEMENTED_YET', 'Nuk është gati.')).toEqual({
      ok: false,
      error: 'Nuk është gati.',
      code: 'NOT_IMPLEMENTED_YET',
      details: undefined,
    });
    const id = createRequest('undo', {}).requestId;
    expect(responseToToolResult(okResponse(id, 5))).toEqual({ ok: true, data: 5 });
    const failed = responseToToolResult(errorResponse(id, 'TIMEOUT', 'skadoi'));
    expect(failed).toMatchObject({ ok: false, code: 'TIMEOUT', error: 'skadoi' });
  });
});

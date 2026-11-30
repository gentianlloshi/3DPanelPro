import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import WebSocket from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Test end-to-end i serverit MCP si proces stdio real (si agjenti), me shfletues të simuluar.
 * Mbulon: regjistrin e mjeteve, mungesën e klientit, Origin, korrelacionin, imazhin dhe shkëputjen.
 */

const PORT = 39461;
const ROOT = path.resolve(import.meta.dirname, '..');
const WS_URL = `ws://127.0.0.1:${PORT}`;

type ToolReply = Awaited<ReturnType<Client['callTool']>>;
const textOf = (r: ToolReply) => {
  const block = (r.content as Array<{ type: string; text?: string }>).find((c) => c.type === 'text');
  return JSON.parse(block?.text ?? '{}') as { ok: boolean; data?: unknown; code?: string; error?: string };
};

let client: Client;
let app: WebSocket | undefined;
const received: Array<{ action: string; params: Record<string, unknown>; requestId: string }> = [];
let responder: (action: string) => { delayMs: number; data: unknown } = () => ({ delayMs: 0, data: {} });

function connectApp(origin = 'http://localhost:3000'): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL, { origin });
    ws.once('error', reject);
    ws.once('open', () => {
      ws.on('message', (raw) => {
        const m = JSON.parse(raw.toString());
        if (m.type !== 'request') return;
        received.push({ action: m.action, params: m.params, requestId: m.requestId });
        const { delayMs, data } = responder(m.action);
        setTimeout(
          () => ws.send(JSON.stringify({ schema: '3dpanel.mcp.v1', type: 'response', requestId: m.requestId, ok: true, data })),
          delayMs
        );
      });
      ws.send(
        JSON.stringify({
          schema: '3dpanel.mcp.v1',
          type: 'hello',
          clientId: randomUUID(),
          appVersion: 'test',
          activeModule: 'kitchen',
          actions: [],
        })
      );
      resolve(ws);
    });
  });
}

const waitFor = async (cond: () => Promise<boolean>, ms = 3000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await cond()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('waitFor: kushti nuk u plotësua');
};

describe('3dpanel-mcp — stdio real + shfletues i simuluar', () => {
  beforeAll(async () => {
    client = new Client({ name: 'vitest-agent', version: '0.0.1' });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ['node_modules/tsx/dist/cli.mjs', 'server/mcp/index.ts'],
        cwd: ROOT,
        env: { ...(process.env as Record<string, string>), MCP_WS_PORT: String(PORT) },
        stderr: 'pipe',
      })
    );
  }, 30_000);

  afterAll(async () => {
    app?.terminate();
    await client?.close();
  });

  it('regjistron mjetet kryesore pa ndotur stdout-in', async () => {
    const names = (await client.listTools()).tools.map((t) => t.name);
    for (const n of ['get_scene_state', 'capture_viewport', 'undo', 'redo', 'clear_project', 'cabinet_add', 'run_2d_nesting', 'calculate_quote', 'building_set_outline']) {
      expect(names).toContain(n);
    }
  });

  it('pa shfletues kthen menjëherë CLIENT_NOT_CONNECTED (jo pas 10 s)', async () => {
    const t0 = Date.now();
    const r = await client.callTool({ name: 'get_scene_state', arguments: {} });
    expect(r.isError).toBe(true);
    expect(textOf(r).code).toBe('CLIENT_NOT_CONNECTED');
    expect(Date.now() - t0).toBeLessThan(3000);
  });

  it('refuzon argumente të pavlefshme para se të arrijnë te shfletuesi', async () => {
    const r = await client.callTool({ name: 'capture_viewport', arguments: { width: 99999 } });
    expect(r.isError).toBe(true);
    expect(received).toHaveLength(0);
  });

  it('refuzon lidhjen me Origin të huaj dhe pranon localhost', async () => {
    await expect(connectApp('https://evil.example')).rejects.toThrow(/403/);
    app = await connectApp();
    await waitFor(async () => (textOf(await client.callTool({ name: 'get_bridge_status', arguments: {} })).data as { connected: boolean }).connected);
  });

  it('korrelon dy kërkesa njëkohësisht të përgjigjura jashtë radhe', async () => {
    responder = (action) =>
      action === 'get_scene_state'
        ? { delayMs: 200, data: { modules: 6 } }
        : { delayMs: 10, data: { imageBase64: 'AAAA', mimeType: 'image/jpeg', width: 1280, height: 720, format: 'jpeg' } };
    received.length = 0;
    const [scene, shot] = await Promise.all([
      client.callTool({ name: 'get_scene_state', arguments: {} }),
      client.callTool({ name: 'capture_viewport', arguments: { cameraPreset: 'iso' } }),
    ]);
    expect(textOf(scene).data).toEqual({ modules: 6 });
    const types = (shot.content as Array<{ type: string }>).map((c) => c.type);
    expect(types).toContain('image');
    expect(received.map((r) => r.action).sort()).toEqual(['capture_viewport', 'get_scene_state']);
    expect(new Set(received.map((r) => r.requestId)).size).toBe(2);
    // parazgjedhjet e skemës arrijnë te shfletuesi
    const capture = received.find((r) => r.action === 'capture_viewport')!;
    expect(capture.params).toMatchObject({ cameraPreset: 'iso', width: 1280, height: 720, format: 'jpeg', quality: 0.85, keepCamera: false });
  });

  it('emri i vjetër "camera" refuzohet nga skema strikte', async () => {
    const r = await client.callTool({ name: 'capture_viewport', arguments: { camera: 'iso' } });
    expect(r.isError).toBe(true);
  });

  it('shkëputja në mes të kërkesës dështon menjëherë, jo pas timeout-it', async () => {
    responder = () => ({ delayMs: 5000, data: {} });
    const t0 = Date.now();
    const pending = client.callTool({ name: 'get_scene_state', arguments: {} });
    setTimeout(() => app?.terminate(), 150);
    const r = await pending;
    expect(textOf(r).code).toBe('CLIENT_NOT_CONNECTED');
    expect(Date.now() - t0).toBeLessThan(3000);
  });
});

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint 0 / Detyra 0.3 — Testet e serverit MCP (`server/mcp/index.ts` & `wsBridge.ts`).
 */

import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import {
  BRIDGE_ACTIONS,
  MCP_SCHEMA,
  errorResponse,
  okResponse,
  parseWireMessage,
  serializeMessage,
} from '../server/mcp/protocol';
import { WsBridge } from '../server/mcp/wsBridge';
import { createMcpServer, responseToMcpToolResult } from '../server/mcp/index';

describe('Sprint 0.3 — 3dpanel-mcp server & WsBridge', () => {
  let bridge: WsBridge | null = null;

  afterEach(async () => {
    if (bridge) {
      await bridge.stop();
      bridge = null;
    }
  });

  it('createMcpServer krijon instancën pa gabime me WsBridge', () => {
    bridge = new WsBridge({ log: () => {} });
    const server = createMcpServer(bridge);
    expect(server).toBeDefined();
    expect(BRIDGE_ACTIONS).toHaveLength(20);
  });

  it('responseToMcpToolResult kthen isError=true kur BridgeResponse dështon', () => {
    const res = errorResponse('11111111-1111-4111-8111-111111111111', 'CLIENT_NOT_CONNECTED', 'Jo i lidhur');
    const mcpRes = responseToMcpToolResult('get_scene_state', res);
    expect(mcpRes.isError).toBe(true);
    expect(mcpRes.content[0].type).toBe('text');
    expect((mcpRes.content[0] as { text: string }).text).toContain('CLIENT_NOT_CONNECTED');
  });

  it('responseToMcpToolResult kthen bllok image + text për capture_viewport', () => {
    const res = okResponse(
      '11111111-1111-4111-8111-111111111111',
      { imageBase64: 'AAAABBBB', mimeType: 'image/jpeg', width: 1280, height: 720, format: 'jpeg' },
      12
    );
    const mcpRes = responseToMcpToolResult('capture_viewport', res);
    expect(mcpRes.isError).toBeUndefined();
    expect(mcpRes.content).toHaveLength(2);
    expect(mcpRes.content[0]).toEqual({ type: 'image', data: 'AAAABBBB', mimeType: 'image/jpeg' });
    expect(mcpRes.content[1].type).toBe('text');
  });

  it('WsBridge komunikon end-to-end mbi WebSocket real (hello -> request -> response)', async () => {
    bridge = new WsBridge({ log: () => {} });
    const port = await bridge.start(0);

    const client = new WebSocket(`ws://127.0.0.1:${port}`);
    await new Promise<void>((resolve, reject) => {
      client.once('open', () => resolve());
      client.once('error', reject);
    });

    const helloAckPromise = new Promise<void>((resolve) => {
      client.on('message', (raw) => {
        const parsed = parseWireMessage(raw.toString());
        if (!parsed.ok) return;
        const msg = parsed.value;
        if (msg.type === 'hello_ack') {
          resolve();
        } else if (msg.type === 'request') {
          client.send(serializeMessage(okResponse(msg.requestId, { activeModule: 'kitchen', count: 3 })));
        }
      });
    });

    client.send(
      serializeMessage({
        schema: MCP_SCHEMA,
        type: 'hello',
        clientId: '11111111-1111-4111-8111-111111111111',
        appVersion: '3.0.0',
        activeModule: 'kitchen',
        actions: ['get_scene_state'],
      })
    );

    await helloAckPromise;
    expect(bridge.status.connected).toBe(true);
    expect(bridge.status.activeModule).toBe('kitchen');

    const res = await bridge.request('get_scene_state', { detail: 'summary' });
    expect(res.ok).toBe(true);
    expect(res.data).toEqual({ activeModule: 'kitchen', count: 3 });

    client.close();
  });
});

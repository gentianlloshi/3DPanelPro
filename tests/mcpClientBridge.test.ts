/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MCP Sprint 0.2 — Testet e mcpClientBridge.ts
 *
 * WebSocket simulohet me një mock të thjeshtë (pa `ws` server real).
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { McpClientBridge, type McpConnectionStatus } from '../src/bridge/mcpClientBridge';
import {
  MCP_SCHEMA,
  createRequest,
  errorResponse,
  okResponse,
  serializeMessage,
  type BridgeHello,
  type BridgeResponse,
} from '../server/mcp/protocol';

// ---------------------------------------------------------------------------
// Mock WebSocket
// ---------------------------------------------------------------------------

type WsEventMap = {
  open: Event;
  message: MessageEvent<string>;
  close: CloseEvent;
  error: Event;
};

class MockWebSocket extends EventTarget {
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState: number = MockWebSocket.OPEN;
  sent: string[] = [];

  // Metoda të ekspozuara për testet
  _trigger<K extends keyof WsEventMap>(type: K, init?: EventInit & { data?: string }): void {
    if (type === 'message') {
      this.dispatchEvent(Object.assign(new Event('message'), { data: init?.data ?? '' }));
    } else {
      this.dispatchEvent(new Event(type, init));
    }
  }

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.readyState = MockWebSocket.CLOSED;
    this._trigger('close');
  }

  // Setter-ët e nevojshëm nga McpClientBridge
  set onopen(fn: ((ev: Event) => void) | null) { if (fn) this.addEventListener('open', fn as EventListener); }
  set onmessage(fn: ((ev: MessageEvent<string>) => void) | null) {
    if (fn) this.addEventListener('message', fn as EventListener);
  }
  set onerror(fn: ((ev: Event) => void) | null) { if (fn) this.addEventListener('error', fn as EventListener); }
  set onclose(fn: ((ev: CloseEvent) => void) | null) { if (fn) this.addEventListener('close', fn as EventListener); }
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let mockWs: MockWebSocket;

beforeEach(() => {
  vi.useFakeTimers();
  mockWs = new MockWebSocket();
  // Zëvendëso WebSocket globale me mock-un (përfshirë konstantet statike OPEN/CLOSED)
  const MockWsCtor = Object.assign(
    vi.fn(function () { return mockWs; }),
    { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 }
  );
  vi.stubGlobal('WebSocket', MockWsCtor);

  // sessionStorage mock (nuk ekziston në JSDOM me vitest)
  if (typeof sessionStorage === 'undefined') {
    const store: Record<string, string> = {};
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
    });
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------
// Helper: simulo hello_ack nga serveri
// ---------------------------------------------------------------------------

function simulateHelloAck(ws: MockWebSocket): void {
  const ack = serializeMessage({
    schema: MCP_SCHEMA,
    type: 'hello_ack',
    serverVersion: '0.1.0',
    defaultTimeoutMs: 10_000,
  });
  ws._trigger('open');
  ws._trigger('message', { data: ack });
}

// ---------------------------------------------------------------------------
// Testet
// ---------------------------------------------------------------------------

describe('McpClientBridge', () => {

  it('fillon me status "disconnected"', () => {
    const bridge = new McpClientBridge();
    expect(bridge.getStatus()).toBe('disconnected');
  });

  it('kalon në "connecting" kur thirret connect()', () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    expect(bridge.getStatus()).toBe('connecting');
  });

  it('kalon në "connected" pasi merr hello_ack', () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);
    expect(bridge.getStatus()).toBe('connected');
  });

  it('dërgon BridgeHello pas lidhjes', () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    mockWs._trigger('open');
    expect(mockWs.sent).toHaveLength(1);
    const hello = JSON.parse(mockWs.sent[0]) as BridgeHello;
    expect(hello.type).toBe('hello');
    expect(hello.schema).toBe(MCP_SCHEMA);
    expect(hello.activeModule).toBe('kitchen');
    expect(Array.isArray(hello.actions)).toBe(true);
    expect(hello.actions.length).toBeGreaterThan(0);
  });

  it('call() kthen CLIENT_NOT_CONNECTED kur jo i lidhur', async () => {
    const bridge = new McpClientBridge();
    const result = await bridge.call('get_scene_state', {});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('CLIENT_NOT_CONNECTED');
    }
  });

  it('call() dërgon kërkesën dhe kthen përgjigjen nga serveri', async () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    const callPromise = bridge.call('get_scene_state', { detail: 'summary' });

    // Merrni requestId nga kërkesa e dërguar (mesazhi i 2-të: hello + req)
    expect(mockWs.sent).toHaveLength(2);
    const req = JSON.parse(mockWs.sent[1]) as { requestId: string; action: string };
    expect(req.action).toBe('get_scene_state');

    // Simulo përgjigjen nga serveri
    const response = okResponse(req.requestId, { modules: 3 });
    mockWs._trigger('message', { data: serializeMessage(response) });

    const result = await callPromise;
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect((result.data as { modules: number }).modules).toBe(3);
    }
  });

  it('call() kthen TIMEOUT kur serveri nuk përgjigjet', async () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    // Skematë e get_scene_state ka timeout 10_000 ms
    const callPromise = bridge.call('get_scene_state', {});
    vi.advanceTimersByTime(11_000);
    const result = await callPromise;
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('TIMEOUT');
    }
    bridge.destroy();
  });

  it('kalon në "disconnected" kur WebSocket mbyllet', () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);
    expect(bridge.getStatus()).toBe('connected');

    mockWs._trigger('close');
    expect(bridge.getStatus()).toBe('disconnected');
    bridge.destroy();
  });

  it('tenton rilidhjen automatike pas shkëputjes', () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    const wsConstructor = vi.mocked(globalThis.WebSocket as typeof WebSocket);
    const callsBefore = wsConstructor.mock.calls.length;

    mockWs._trigger('close');
    vi.advanceTimersByTime(2_500); // > MCP_RECONNECT_INTERVAL_MS (2000)

    expect(wsConstructor.mock.calls.length).toBeGreaterThan(callsBefore);
    bridge.destroy();
  });

  it('subscribeStatus njofton dëgjuesit', () => {
    const bridge = new McpClientBridge();
    const statuses: McpConnectionStatus[] = [];
    bridge.subscribeStatus((s) => statuses.push(s));

    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    expect(statuses).toContain('connecting');
    expect(statuses).toContain('connected');
    bridge.destroy();
  });

  it('destroy() dështon kërkesat e hapura', async () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    const callPromise = bridge.call('get_scene_state', {});
    bridge.destroy();

    const result = await callPromise;
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('CLIENT_NOT_CONNECTED');
    }
  });

  it('mesazhet e pavlefshme nga serveri injorohen pa krash', () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    expect(() => {
      mockWs._trigger('message', { data: 'jo-json!!!' });
      mockWs._trigger('message', { data: JSON.stringify({ schema: 'tjetër', type: 'x' }) });
    }).not.toThrow();

    expect(bridge.getStatus()).toBe('connected');
    bridge.destroy();
  });

  it('call() me veprim prodhimi dërgon clear_project vetëm me confirm: true', async () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    const callPromise = bridge.call('clear_project', { confirm: true });
    expect(mockWs.sent).toHaveLength(2);
    const req = JSON.parse(mockWs.sent[1]) as { requestId: string; params: { confirm: true } };
    expect(req.params.confirm).toBe(true);

    const resp = okResponse(req.requestId, { cleared: true });
    mockWs._trigger('message', { data: serializeMessage(resp) });
    const result = await callPromise;
    expect(result.ok).toBe(true);
    bridge.destroy();
  });

  it('registry nuk ka kërkesa të hapura pas settle()', async () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    expect(bridge.registry.size).toBe(0);
    const callPromise = bridge.call('get_scene_state', {});
    expect(bridge.registry.size).toBe(1);

    const req = JSON.parse(mockWs.sent[1]) as { requestId: string };
    const resp = okResponse(req.requestId, null);
    mockWs._trigger('message', { data: serializeMessage(resp) });

    await callPromise;
    expect(bridge.registry.size).toBe(0);
    bridge.destroy();
  });

  it('call() me përgjigje gabimi kthen ok:false', async () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    const callPromise = bridge.call('cabinet_add', { baseType: 'StandardDoors' });
    const req = JSON.parse(mockWs.sent[1]) as { requestId: string };
    const errResp = errorResponse(req.requestId, 'NOT_IMPLEMENTED_YET', 'Sprint 3');
    mockWs._trigger('message', { data: serializeMessage(errResp) });

    const result = await callPromise;
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('NOT_IMPLEMENTED_YET');
      expect(result.error).toContain('Sprint 3');
    }
    bridge.destroy();
  });

  it('kërkesa nga serveri pa handler kthen NOT_IMPLEMENTED_YET', async () => {
    const bridge = new McpClientBridge();
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    const req = createRequest('building_set_outline', {});
    mockWs._trigger('message', { data: serializeMessage(req) });
    await Promise.resolve();

    expect(mockWs.sent).toHaveLength(2);
    const resp = JSON.parse(mockWs.sent[1]) as BridgeResponse;
    expect(resp.requestId).toBe(req.requestId);
    expect(resp.ok).toBe(false);
    expect(resp.error?.code).toBe('NOT_IMPLEMENTED_YET');
    bridge.destroy();
  });

  it('kërkesa nga serveri me handler të regjistruar kthen okResponse', async () => {
    const bridge = new McpClientBridge();
    bridge.registerHandler('get_scene_state', async (params) => ({
      detail: params.detail ?? 'summary',
      moduleCount: 5,
    }));
    bridge.connect('kitchen');
    simulateHelloAck(mockWs);

    const req = createRequest('get_scene_state', { detail: 'full' });
    mockWs._trigger('message', { data: serializeMessage(req) });
    await Promise.resolve();
    await Promise.resolve();

    expect(mockWs.sent).toHaveLength(2);
    const resp = JSON.parse(mockWs.sent[1]) as BridgeResponse;
    expect(resp.requestId).toBe(req.requestId);
    expect(resp.ok).toBe(true);
    expect(resp.data).toEqual({ detail: 'full', moduleCount: 5 });
    bridge.destroy();
  });
});

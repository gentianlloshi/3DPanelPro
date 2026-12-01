/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MCP Sprint 0.2 — Ura WebSocket e klientit (anën e shfletuesit).
 *
 * Lidhet me serverin MCP `server/mcp/wsBridge.ts` nëpërmjet WebSocket
 * ws://127.0.0.1:3945 dhe ekspozon:
 *   - `getMcpBridge()` — singletonin global (për App.tsx)
 *   - `useMcpBridge()`  — hook-un React (për komponentët)
 *
 * Skema e mesazheve: `3dpanel.mcp.v1` (siç konfigurohet në protocol.ts).
 * Mbahet PLOTËSISHT e ndarë nga ura e vjetër `src/services/maxBridge.ts`
 * (skema `3dpanel.msg.v2`, WebView postMessage) — të dyja bashkëjetojnë.
 */

import { useEffect, useRef, useState } from 'react';
import {
  BRIDGE_ACTIONS,
  MCP_RECONNECT_INTERVAL_MS,
  MCP_SCHEMA,
  MCP_WS_DEFAULT_PORT,
  MCP_WS_HOST,
  PendingRequestRegistry,
  createRequest,
  errorResponse,
  okResponse,
  parseWireMessage,
  responseToToolResult,
  serializeMessage,
  type ActionParams,
  type BridgeAction,
  type BridgeHello,
  type BridgeRequest,
  type ToolResult,
} from '../../server/mcp/protocol';

// ---------------------------------------------------------------------------
// Tipi publik i gjendjes së lidhjes
// ---------------------------------------------------------------------------

export type McpConnectionStatus = 'disconnected' | 'connecting' | 'connected';

// ---------------------------------------------------------------------------
// McpClientBridge — klasa kryesore (singleton)
// ---------------------------------------------------------------------------

/** @internal Versioni i aplikacionit dërguar te serveri MCP me `hello`. */
const APP_VERSION = '3.1.0';

/** @internal clientId i qëndrueshëm për gjithë sesionin e tab-it. */
const SESSION_CLIENT_ID: string = (() => {
  const key = '__3dpanel_mcp_client_id__';
  if (typeof sessionStorage === 'undefined') {
    return crypto.randomUUID();
  }
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
  }
  return id;
})();

type StatusListener = (status: McpConnectionStatus) => void;
export type McpActionHandler<A extends BridgeAction = BridgeAction> = (
  params: ActionParams<A>
) => Promise<unknown> | unknown;

export type ViewportCapturer = (
  params: ActionParams<'capture_viewport'>
) => Promise<{ imageBase64: string; mimeType: string; format: string; width: number; height: number }>;

export class McpClientBridge {
  private ws: WebSocket | null = null;
  private status: McpConnectionStatus = 'disconnected';
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;
  private activeModule = 'unknown';
  private viewportCapturer: ViewportCapturer | null = null;

  readonly registry = new PendingRequestRegistry();
  private readonly statusListeners = new Set<StatusListener>();
  private readonly handlers = new Map<BridgeAction, McpActionHandler>();

  // ---------------------------------------------------------------------------
  // Kontrolli i ciklit të jetës
  // ---------------------------------------------------------------------------

  /** Fillo lidhjen automatike (riprovon çdo MCP_RECONNECT_INTERVAL_MS ms). */
  connect(initialActiveModule?: string): void {
    if (initialActiveModule) this.activeModule = initialActiveModule;
    this.destroyed = false;
    this._tryConnect();
  }

  /** Ndalo plotësisht: mbyll WebSocket dhe pastro timerin e rilidhjes. */
  destroy(): void {
    this.destroyed = true;
    this._clearReconnect();
    this.registry.failAll('CLIENT_NOT_CONNECTED', 'Ura MCP u shkatërrua.');
    this._closeWs();
  }

  /** Përditëso modulin aktiv (dërgon hello të ri nëse jemi lidhur). */
  setActiveModule(mod: string): void {
    if (this.activeModule === mod) return;
    this.activeModule = mod;
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.status === 'connected') {
      this._sendHello(this.ws);
    }
  }

  /** Regjistron një trajtues (handler) për kërkesat që vijnë nga serveri MCP. */
  registerHandler<A extends BridgeAction>(action: A, handler: McpActionHandler<A>): () => void {
    this.handlers.set(action, handler as McpActionHandler);
    return () => {
      if (this.handlers.get(action) === handler) {
        this.handlers.delete(action);
      }
    };
  }

  /** Regjistron një kapës aktiv të viewport-it 3D (p.sh. nga ThreePerspectiveView). */
  setViewportCapturer(capturer: ViewportCapturer): () => void {
    this.viewportCapturer = capturer;
    return () => {
      if (this.viewportCapturer === capturer) {
        this.viewportCapturer = null;
      }
    };
  }

  getViewportCapturer(): ViewportCapturer | null {
    return this.viewportCapturer;
  }

  // ---------------------------------------------------------------------------
  // Thirrja e veprimeve
  // ---------------------------------------------------------------------------

  /**
   * Thërritet veprim te 3DPanel dhe pret përgjigjen.
   * Nuk hedh kurrë — kthen `{ ok: false, ... }` nëse ka gabim.
   */
  async call<A extends BridgeAction>(action: A, params: ActionParams<A>): Promise<ToolResult> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.status !== 'connected') {
      return { ok: false, error: '3DPanel nuk është i lidhur me serverin MCP.', code: 'CLIENT_NOT_CONNECTED' };
    }
    const req = createRequest(action, params);
    const waiting = this.registry.track(req.requestId, action);
    try {
      this.ws.send(serializeMessage(req));
    } catch (err) {
      // Nëse dërgimi dështon, zgjidh menjëherë
      this.registry.settle({
        schema: MCP_SCHEMA,
        type: 'response',
        requestId: req.requestId,
        ok: false,
        error: { code: 'INTERNAL_ERROR', message: String(err) },
      });
    }
    const response = await waiting;
    return responseToToolResult(response);
  }

  // ---------------------------------------------------------------------------
  // Abonimet e statusit (për hook-un React)
  // ---------------------------------------------------------------------------

  subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    // Dërgoji statusin aktual menjëherë
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  getStatus(): McpConnectionStatus {
    return this.status;
  }

  // ---------------------------------------------------------------------------
  // Implementimi i brendshëm
  // ---------------------------------------------------------------------------

  private _setStatus(s: McpConnectionStatus): void {
    if (this.status === s) return;
    this.status = s;
    for (const l of this.statusListeners) l(s);
  }

  private _tryConnect(): void {
    if (this.destroyed) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return;

    this._closeWs();
    this._setStatus('connecting');

    const url = `ws://${MCP_WS_HOST}:${MCP_WS_DEFAULT_PORT}`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      // URL e pavlefshme — riprovoj pas intervalit
      this._scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this._sendHello(ws);
    };

    ws.onmessage = (ev: MessageEvent<string>) => {
      if (this.ws !== ws) return;
      this._onMessage(ev.data);
    };

    ws.onerror = () => {
      // onerror pasohet gjithmonë nga onclose — nuk duhet trajtim i veçantë
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.registry.failAll('CLIENT_NOT_CONNECTED', '3DPanel u shkëput nga serveri MCP.');
      this._setStatus('disconnected');
      this._scheduleReconnect();
    };
  }

  private _sendHello(ws: WebSocket): void {
    const hello: BridgeHello = {
      schema: MCP_SCHEMA,
      type: 'hello',
      clientId: SESSION_CLIENT_ID,
      appVersion: APP_VERSION,
      activeModule: this.activeModule,
      actions: BRIDGE_ACTIONS,
    };
    try {
      ws.send(serializeMessage(hello));
    } catch {
      ws.close();
    }
  }

  private _onMessage(raw: string): void {
    const parsed = parseWireMessage(raw);
    if (!parsed.ok) return; // mesazh i pavlefshëm — injorohet

    const msg = parsed.value;
    switch (msg.type) {
      case 'hello_ack':
        // Serveri pranoi hello-në — tani jemi plotësisht të lidhur
        this._setStatus('connected');
        break;
      case 'response':
        this.registry.settle(msg);
        break;
      case 'request':
        void this._handleIncomingRequest(msg);
        break;
      case 'progress':
        // e ardhshme Sprint 1 — nuk kemi UI progresi tani
        break;
      default:
        break;
    }
  }

  private async _handleIncomingRequest(req: BridgeRequest): Promise<void> {
    const startedAt = Date.now();
    const handler = this.handlers.get(req.action);
    if (!handler) {
      this._sendSafe(
        errorResponse(
          req.requestId,
          'NOT_IMPLEMENTED_YET',
          `Veprimi '${req.action}' nuk është i implementuar ende në klient.`
        )
      );
      return;
    }
    try {
      const data = await handler(req.params as never);
      this._sendSafe(okResponse(req.requestId, data, Date.now() - startedAt));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this._sendSafe(errorResponse(req.requestId, 'APP_ERROR', message));
    }
  }

  private _sendSafe(msg: Parameters<typeof serializeMessage>[0]): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(serializeMessage(msg));
    } catch {
      /* injorohet */
    }
  }

  private _closeWs(): void {
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      try { ws.close(); } catch { /* injorohet */ }
    }
  }

  private _scheduleReconnect(): void {
    if (this.destroyed) return;
    this._clearReconnect();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this._tryConnect();
    }, MCP_RECONNECT_INTERVAL_MS);
  }

  private _clearReconnect(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

// ---------------------------------------------------------------------------
// Singleton global (ndahet midis komponentëve pa Context)
// ---------------------------------------------------------------------------

let _singletonBridge: McpClientBridge | null = null;

/** Kthen (ose krijon) singleton-in global të urës MCP. */
export function getMcpBridge(): McpClientBridge {
  if (!_singletonBridge) {
    _singletonBridge = new McpClientBridge();
  }
  return _singletonBridge;
}

// ---------------------------------------------------------------------------
// Hook-u React: useMcpBridge()
// ---------------------------------------------------------------------------

export interface UseMcpBridgeResult {
  /** Thërritet veprim te 3DPanel Studio nëpërmjet MCP. */
  call: McpClientBridge['call'];
  /** Gjendja e lidhjes WebSocket me serverin MCP. */
  status: McpConnectionStatus;
}

/**
 * Hook React që ekspozon urën MCP te komponentët.
 *
 * @example
 * ```tsx
 * const { call, status } = useMcpBridge();
 * // ...
 * const result = await call('capture_viewport', { camera: 'iso' });
 * ```
 */
export function useMcpBridge(): UseMcpBridgeResult {
  const bridge = useRef<McpClientBridge>(getMcpBridge());
  const [status, setStatus] = useState<McpConnectionStatus>(() => bridge.current.getStatus());

  useEffect(() => {
    const unsub = bridge.current.subscribeStatus(setStatus);
    return unsub;
  }, []);

  return {
    call: bridge.current.call.bind(bridge.current),
    status,
  };
}

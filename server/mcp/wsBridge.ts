/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Ura WebSocket në anën e serverit MCP: pranon klientin e shfletuesit (3DPanel Studio),
 * dërgon kërkesat me `requestId` dhe pret përgjigjen përkatëse (shih `PendingRequestRegistry`).
 * Lidhet vetëm me 127.0.0.1 dhe pranon vetëm Origin localhost, që faqet e huaja të mos
 * mund t'i dërgojnë komanda aplikacionit (cross-site WebSocket hijacking).
 */

import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { WebSocket, WebSocketServer } from 'ws';
import {
  MCP_DEFAULT_TIMEOUT_MS,
  MCP_MAX_MESSAGE_BYTES,
  MCP_SCHEMA,
  MCP_WS_DEFAULT_PORT,
  MCP_WS_HOST,
  PendingRequestRegistry,
  createRequest,
  errorResponse,
  parseWireMessage,
  serializeMessage,
  validateActionParams,
  type BridgeAction,
  type BridgeHello,
  type BridgeResponse,
} from './protocol';

export const MCP_SERVER_VERSION = '0.1.0';

const ALLOWED_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export interface WsBridgeOptions {
  /** Për teste: zëvendëson timeout-in e çdo veprimi. */
  timeoutMsOverride?: number;
  log?: (line: string) => void;
}

export interface BridgeStatus {
  connected: boolean;
  clientId?: string;
  appVersion?: string;
  activeModule?: string;
}

export class WsBridge {
  readonly pending = new PendingRequestRegistry();
  private wss?: WebSocketServer;
  private client?: WebSocket;
  private hello?: BridgeHello;
  private readonly log: (line: string) => void;
  private readonly timeoutMsOverride?: number;

  constructor(options: WsBridgeOptions = {}) {
    this.timeoutMsOverride = options.timeoutMsOverride;
    // stdout i rezervuar për protokollin MCP (stdio): logjet shkojnë vetëm në stderr.
    this.log = options.log ?? ((line) => process.stderr.write(`[3dpanel-mcp] ${line}\n`));
  }

  get status(): BridgeStatus {
    const open = this.client?.readyState === WebSocket.OPEN && this.hello !== undefined;
    return {
      connected: open,
      clientId: this.hello?.clientId,
      appVersion: this.hello?.appVersion,
      activeModule: this.hello?.activeModule,
    };
  }

  /** Nis serverin. Kthen portin real (me port 0 sistemi zgjedh një të lirë). */
  start(port: number = MCP_WS_DEFAULT_PORT, host: string = MCP_WS_HOST): Promise<number> {
    return new Promise((resolve, reject) => {
      const wss = new WebSocketServer({
        host,
        port,
        maxPayload: MCP_MAX_MESSAGE_BYTES,
        verifyClient: (info, done) => {
          const ok = !info.origin || ALLOWED_ORIGIN.test(info.origin);
          if (!ok) this.log(`Lidhje e refuzuar nga Origin '${info.origin}'.`);
          done(ok, 403, 'Origin not allowed');
        },
      });
      wss.once('error', (err: NodeJS.ErrnoException) => {
        reject(
          err.code === 'EADDRINUSE'
            ? new Error(`Porti ${port} është i zënë (ndoshta një sesion tjetër MCP). Vendos MCP_WS_PORT.`)
            : err
        );
      });
      wss.once('listening', () => {
        this.wss = wss;
        resolve((wss.address() as AddressInfo).port);
      });
      wss.on('connection', (ws) => this.onConnection(ws));
    });
  }

  /** Dërgon një veprim te 3DPanel dhe pret përgjigjen me të njëjtin requestId. Nuk hedh gabim. */
  async request(action: BridgeAction, params: unknown, timeoutMs?: number): Promise<BridgeResponse> {
    const validated = validateActionParams(action, params);
    if (!validated.ok) {
      return errorResponse(randomUUID(), validated.error.code, validated.error.message, validated.error.details);
    }
    const client = this.client;
    if (!client || client.readyState !== WebSocket.OPEN || !this.hello) {
      return errorResponse(
        randomUUID(),
        'CLIENT_NOT_CONNECTED',
        '3DPanel is not connected. Run `npm run dev` and open http://localhost:3000/?mcp=true in a browser.'
      );
    }
    const req = createRequest(action, validated.value as never);
    const waiting = this.pending.track(req.requestId, action, this.timeoutMsOverride ?? timeoutMs);
    try {
      client.send(serializeMessage(req));
    } catch (err) {
      this.pending.settle(errorResponse(req.requestId, 'INTERNAL_ERROR', String(err)));
    }
    return waiting;
  }

  async stop(): Promise<void> {
    this.pending.failAll('CLIENT_NOT_CONNECTED', 'Serveri MCP po mbyllet.');
    this.client?.terminate();
    this.client = undefined;
    this.hello = undefined;
    const wss = this.wss;
    this.wss = undefined;
    if (wss) await new Promise<void>((resolve) => wss.close(() => resolve()));
  }

  private onConnection(ws: WebSocket): void {
    const previous = this.client;
    if (previous && previous !== ws) {
      this.client = undefined;
      this.pending.failAll('CLIENT_REPLACED', 'A new 3DPanel client connected and replaced this one.');
      previous.close(4000, 'replaced');
    }
    this.client = ws;
    this.hello = undefined;

    ws.on('message', (data) => this.onMessage(ws, data.toString()));
    ws.on('error', (err) => this.log(`Gabim WebSocket: ${err.message}`));
    ws.on('close', () => {
      if (this.client !== ws) return;
      this.client = undefined;
      this.hello = undefined;
      const failed = this.pending.failAll('CLIENT_NOT_CONNECTED', '3DPanel disconnected before answering.');
      this.log(`Klienti u shkëput (${failed} kërkesa të hapura u dështuan).`);
    });
  }

  private onMessage(ws: WebSocket, raw: string): void {
    if (ws !== this.client) return;
    const parsed = parseWireMessage(raw);
    if (!parsed.ok) {
      this.log(`Mesazh i pavlefshëm: ${parsed.error.code} ${parsed.error.message}`);
      return;
    }
    const msg = parsed.value;
    switch (msg.type) {
      case 'hello':
        this.hello = msg;
        ws.send(
          serializeMessage({
            schema: MCP_SCHEMA,
            type: 'hello_ack',
            serverVersion: MCP_SERVER_VERSION,
            defaultTimeoutMs: MCP_DEFAULT_TIMEOUT_MS,
          })
        );
        this.log(`Klienti u lidh: ${msg.appVersion} (${msg.activeModule}).`);
        break;
      case 'response':
        if (!this.pending.settle(msg)) this.log(`Përgjigje e vonuar/e panjohur për ${msg.requestId} u injorua.`);
        break;
      default:
        break; // progress / request / hello_ack: pa veprim në server
    }
  }
}

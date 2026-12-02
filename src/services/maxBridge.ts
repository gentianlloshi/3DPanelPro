/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CATALOG_CONFIG, RULES_CONFIG } from '../types/kitchen';
import { useEffect, useState } from 'react';
import { validateKitchenV2, type BridgeErrorCode } from './kitchenValidation';
import { validateWardrobe } from './wardrobeValidation';
import { validateHallway } from './hallwayValidation';
import { validateTvFurniture } from './tvFurnitureValidation';
import type { LrgxFurnitureModuleType, LrgxModulePlacement, LrgxOpeningType, LrgxSettings } from '../types/lrgx';
import {
  lrgxGableEndWalls,
  lrgxTopSlabData,
  type LrgxGableEndWallSpec,
  type LrgxTopSlabSpec,
} from '../engine/lrgx/lrgxMath';

export const BRIDGE_SCHEMA_REQ = '3dpanel.msg.v2' as const;
export const BRIDGE_SCHEMA_RES = '3dpanel.res.v2' as const;
export const BRIDGE_PROTOCOL = BRIDGE_SCHEMA_REQ;
export const EXPECTED_ORIGIN = '3dpanel.local' as const;

export type BridgeAction =
  | 'HELLO'
  | 'VALIDATE_KITCHEN'
  | 'BUILD_KITCHEN'
  | 'BUILD_WARDROBE'
  | 'BUILD_HALLWAY'
  | 'BUILD_TV_FURNITURE'
  | 'BUILD_LINKAGE_DOOR'
  | 'BUILD_PROJECT'
  | 'EXPORT_BOM'
  | 'CANCEL';
export type BridgeState = 'RECEIVED' | 'ACCEPTED' | 'BUILDING' | 'DONE' | 'FAILED' | 'REJECTED';

export interface BridgeRequestEnvelope {
  schema: typeof BRIDGE_SCHEMA_REQ;
  requestId: string;
  action: BridgeAction;
  sentAt: string;
  origin?: string;
  payload: unknown;
}

export interface BridgeResponseEnvelope {
  schema: typeof BRIDGE_SCHEMA_RES;
  requestId: string;
  state: BridgeState;
  progress?: number;
  result?: {
    moduleCount?: number;
    partCount?: number;
    rootGuid?: string;
    warnings?: string[];
    [key: string]: unknown;
  };
  error?: {
    code: BridgeErrorCode;
    message: string;
    path?: string;
    details?: unknown;
  };
  payload?: unknown;
}

interface WebViewTransport {
  postMessage: (message: unknown) => void;
  addEventListener: (event: string, handler: (e: { data: unknown }) => void) => void;
}

declare global {
  interface Window {
    chrome?: { webview?: WebViewTransport };
  }
}

type HostConnectionStatus = 'disconnected' | 'connecting' | 'connected';

class LocalMaxHostTransport implements WebViewTransport {
  private socket: WebSocket | null = null;
  private handshakeRequestId: string | null = null;
  private handshakeTimer: ReturnType<typeof setTimeout> | null = null;
  private status: HostConnectionStatus = 'disconnected';
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<(event: { data: unknown }) => void>();
  private readonly statusListeners = new Set<(status: HostConnectionStatus) => void>();

  connect(): void {
    if (import.meta.env.MODE === 'test' ||
        typeof window === 'undefined' ||
        !['http://localhost:3000', 'http://127.0.0.1:3000'].includes(window.location.origin) ||
        typeof WebSocket === 'undefined' || this.socket?.readyState === WebSocket.OPEN ||
        this.socket?.readyState === WebSocket.CONNECTING) return;
    this.setStatus('connecting');
    let socket: WebSocket;
    try {
      socket = new WebSocket('ws://127.0.0.1:8766/bridge');
    } catch {
      this.setStatus('disconnected');
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      const requestId = crypto.randomUUID();
      this.handshakeRequestId = requestId;
      this.handshakeTimer = setTimeout(() => socket.close(), 5000);
      socket.send(JSON.stringify({
        schema: BRIDGE_SCHEMA_REQ,
        requestId,
        action: 'HELLO',
        sentAt: new Date().toISOString(),
        origin: EXPECTED_ORIGIN,
        payload: {},
      } satisfies BridgeRequestEnvelope));
    };
    socket.onmessage = (message) => {
      if (this.socket !== socket || typeof message.data !== 'string') return;
      try {
        const data = JSON.parse(message.data) as unknown;
        if (this.handshakeRequestId) {
          const response = data as Partial<BridgeResponseEnvelope> | null;
          if (response?.requestId !== this.handshakeRequestId) return;
          this.handshakeRequestId = null;
          if (this.handshakeTimer !== null) clearTimeout(this.handshakeTimer);
          this.handshakeTimer = null;
          if (
            response.schema !== BRIDGE_SCHEMA_RES ||
            response.state !== 'DONE' ||
            typeof response.result?.hostVersion !== 'string' ||
            response.result.maxVersion !== '3ds Max 2024'
          ) {
            socket.close();
            return;
          }
          this.setStatus('connected');
          return;
        }
        this.listeners.forEach((listener) => listener({ data }));
      } catch {
        socket.close();
      }
    };
    socket.onerror = () => {
      // The close event handles reconnecting and status updates.
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.handshakeRequestId = null;
      if (this.handshakeTimer !== null) clearTimeout(this.handshakeTimer);
      this.handshakeTimer = null;
      this.setStatus('disconnected');
      this.scheduleReconnect();
    };
  }

  postMessage(message: unknown): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN || !this.isConnected()) {
      this.connect();
      throw new Error('3ds Max host WebSocket is not connected.');
    }
    this.socket.send(JSON.stringify(message));
  }

  addEventListener(event: string, handler: (event: { data: unknown }) => void): void {
    if (event === 'message') this.listeners.add(handler);
  }

  subscribeStatus(listener: (status: HostConnectionStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => this.statusListeners.delete(listener);
  }

  isConnected(): boolean {
    return this.status === 'connected';
  }

  private setStatus(status: HostConnectionStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.statusListeners.forEach((listener) => listener(status));
  }

  private scheduleReconnect(): void {
    if (typeof WebSocket === 'undefined' || this.reconnectTimer !== null) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 2000);
  }
}

let localMaxHostTransport: LocalMaxHostTransport | null = null;

function getLocalMaxHostTransport(): LocalMaxHostTransport {
  if (!localMaxHostTransport) localMaxHostTransport = new LocalMaxHostTransport();
  return localMaxHostTransport;
}

export function useMaxHostConnection(): boolean {
  const [connected, setConnected] = useState(
    () => typeof window !== 'undefined' && !!window.chrome?.webview?.postMessage
  );
  useEffect(() => {
    const transport = getLocalMaxHostTransport();
    const update = () => setConnected(
      !!window.chrome?.webview?.postMessage || transport.isConnected()
    );
    const unsubscribe = transport.subscribeStatus(update);
    transport.connect();
    update();
    return unsubscribe;
  }, []);
  return connected;
}

export interface BridgeLogEntry {
  id: string;
  timestamp: string;
  action: string;
  state?: BridgeState;
  requestId?: string;
  payload: unknown;
  direction: 'outgoing' | 'incoming';
}

export class BridgeError extends Error {
  constructor(public code: string, message: string, public path?: string) {
    super(message);
  }
}

type PendingRequest = {
  action: BridgeAction;
  resolve: (result: BridgeResponseEnvelope) => void;
  reject: (error: BridgeError) => void;
  timer: ReturnType<typeof setTimeout>;
  onState?: (state: BridgeState, progress?: number) => void;
};

type BridgeListener = (entry: BridgeLogEntry) => void;
const listeners = new Set<BridgeListener>();

export function subscribeToBridge(listener: BridgeListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function logBridge(
  action: string,
  payload: unknown,
  direction: BridgeLogEntry['direction'],
  state?: BridgeState,
  requestId?: string
) {
  const entry: BridgeLogEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toLocaleTimeString('sq-AL', { hour12: false }),
    action,
    state,
    requestId,
    payload,
    direction,
  };
  listeners.forEach((fn) => fn(entry));
}

const VALID_ACTIONS = new Set<BridgeAction>([
  'HELLO',
  'VALIDATE_KITCHEN',
  'BUILD_KITCHEN',
  'BUILD_WARDROBE',
  'BUILD_HALLWAY',
  'BUILD_TV_FURNITURE',
  'BUILD_LINKAGE_DOOR',
  'BUILD_PROJECT',
  'EXPORT_BOM',
  'CANCEL',
]);

/**
 * Dispatcher reference implementation (also used for DEMO / Contract testing TK):
 * - Enforces origin check, action switch, schema check, idempotency, and FIFO order.
 */
export function createLocalDispatcher(sessionProjectId?: string) {
  const seenRequests = new Map<string, BridgeResponseEnvelope>();

  return function dispatch(rawMsg: unknown): BridgeResponseEnvelope {
    const msg = rawMsg as Partial<BridgeRequestEnvelope> | null;
    const requestId = typeof msg?.requestId === 'string' ? msg.requestId : crypto.randomUUID();

    if (!msg?.origin || msg.origin !== EXPECTED_ORIGIN) {
      return {
        schema: BRIDGE_SCHEMA_RES,
        requestId,
        state: 'REJECTED',
        error: {
          code: 'ORIGIN_REJECTED',
          message: `Origjina '${String(msg?.origin ?? '')}' u refuzua ose mungon.`,
          path: 'origin',
        },
      };
    }

    if (msg?.schema !== BRIDGE_SCHEMA_REQ) {
      return {
        schema: BRIDGE_SCHEMA_RES,
        requestId,
        state: 'REJECTED',
        error: { code: 'SCHEMA_MISMATCH', message: 'Skema e mesazhit duhet të jetë 3dpanel.msg.v2.', path: 'schema' },
      };
    }

    if (!msg.action || !VALID_ACTIONS.has(msg.action)) {
      return {
        schema: BRIDGE_SCHEMA_RES,
        requestId,
        state: 'REJECTED',
        error: { code: 'UNKNOWN_ACTION', message: `Veprimi '${String(msg.action)}' nuk njihet.`, path: 'action' },
      };
    }

    const serializedPayload = JSON.stringify(msg.payload);
    if (serializedPayload && serializedPayload.length > RULES_CONFIG.limits.maxPayloadBytes) {
      return {
        schema: BRIDGE_SCHEMA_RES,
        requestId,
        state: 'FAILED',
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Madhësia e payload-it kalon kufirin 1 MB.',
          path: 'payload',
        },
      };
    }

    // Idempotency: same requestId does not rebuild twice
    if (seenRequests.has(requestId)) {
      return seenRequests.get(requestId)!;
    }

    let response: BridgeResponseEnvelope;

    switch (msg.action) {
      case 'HELLO': {
        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'DONE',
          progress: 100,
          result: {
            hostVersion: '2.0.0-demo',
            catalogVersion: CATALOG_CONFIG.catalogVersion,
            supportedTypes: Object.keys(CATALOG_CONFIG.modules),
            supportedVerticals: ['kitchen', 'wardrobe', 'hallway', 'tvFurniture', 'linkageDoor'],
            supportsUnifiedProject: true,
            coordinateMapping: '(xMm, -zMm, yMm)',
            actions: Array.from(VALID_ACTIONS),
            units: 'cm/mm',
            maxVersion: '3ds Max 2024 (Demo)',
          },
        };
        break;
      }

      case 'BUILD_LINKAGE_DOOR': {
        const p = msg.payload as { projectId?: string; solution?: any; input?: any } | null;
        if (sessionProjectId && p?.projectId && p.projectId !== sessionProjectId) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'REJECTED',
            error: {
              code: 'PROJECT_NOT_OWNED',
              message: 'Ky projectId nuk i përket sesionit aktiv.',
              path: 'payload.projectId',
            },
          };
          break;
        }
        if (!p || !p.solution) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: 'SCHEMA_MISMATCH',
              message: 'Payload BUILD_LINKAGE_DOOR nuk përmban solution (SolvedLinkageSpec).',
              path: 'payload',
            },
          };
          break;
        }
        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'DONE',
          progress: 100,
          result: {
            rootGuid: p.projectId ?? sessionProjectId ?? requestId,
            moduleCount: p.solution.N ?? 4,
            partCount: p.solution.damperCount ? p.solution.damperCount * 2 + 6 : 16,
            trackLengthMm: p.solution.totalTrackLength,
          },
        };
        break;
      }

      case 'VALIDATE_KITCHEN': {
        const report = validateKitchenV2(msg.payload);
        if (!report.valid) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: report.errors[0].code,
              message: report.errors[0].message,
              path: report.errors[0].path,
              details: report.errors,
            },
          };
        } else {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'DONE',
            progress: 100,
            result: {
              warnings: report.warnings.map((w) => w.message),
            },
          };
        }
        break;
      }

      case 'BUILD_KITCHEN': {
        const p = msg.payload as { projectId?: string } | null;
        if (sessionProjectId && p?.projectId && p.projectId !== sessionProjectId) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'REJECTED',
            error: {
              code: 'PROJECT_NOT_OWNED',
              message: 'Ky projectId nuk i përket sesionit aktiv.',
              path: 'payload.projectId',
            },
          };
          break;
        }
        const report = validateKitchenV2(msg.payload);
        if (!report.valid) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: report.errors[0].code,
              message: report.errors[0].message,
              path: report.errors[0].path,
              details: report.errors,
            },
          };
          break;
        }
        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'DONE',
          progress: 100,
          result: {
            rootGuid: p?.projectId ?? sessionProjectId ?? requestId,
            warnings: report.warnings.map((w) => w.message),
          },
        };
        break;
      }

      case 'BUILD_WARDROBE': {
        const p = msg.payload as {
          projectId?: string;
          objects?: unknown[];
          bomTotalPieceCount?: number;
          config?: any;
        } | null;
        if (sessionProjectId && p?.projectId && p.projectId !== sessionProjectId) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'REJECTED',
            error: {
              code: 'PROJECT_NOT_OWNED',
              message: 'Ky projectId nuk i përket sesionit aktiv.',
              path: 'payload.projectId',
            },
          };
          break;
        }
        if (!p || !p.config || !Array.isArray(p.objects)) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: 'SCHEMA_MISMATCH',
              message: 'Payload BUILD_WARDROBE nuk përmban config ose objects.',
              path: 'payload',
            },
          };
          break;
        }
        const wReport = validateWardrobe(p.config);
        if (!wReport.valid) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: 'OUT_OF_RANGE',
              message: wReport.errors[0] ?? 'Konfigurimi i dollapit është i pavlefshëm.',
              path: 'config',
              details: wReport.errors,
            },
          };
          break;
        }
        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'DONE',
          progress: 100,
          result: {
            rootGuid: p.projectId ?? sessionProjectId ?? requestId,
            moduleCount:
              (p.config.modulesA?.length ?? 0) +
              (p.config.modulesB?.length ?? 0) +
              (p.config.modulesC?.length ?? 0),
            partCount: p.bomTotalPieceCount ?? p.objects.length,
          },
        };
        break;
      }

      case 'BUILD_HALLWAY': {
        const p = msg.payload as {
          projectId?: string;
          objects?: unknown[];
          bomTotalPieceCount?: number;
          config?: any;
        } | null;
        if (sessionProjectId && p?.projectId && p.projectId !== sessionProjectId) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'REJECTED',
            error: {
              code: 'PROJECT_NOT_OWNED',
              message: 'Ky projectId nuk i përket sesionit aktiv.',
              path: 'payload.projectId',
            },
          };
          break;
        }
        if (!p || !p.config || !Array.isArray(p.objects)) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: 'SCHEMA_MISMATCH',
              message: 'Payload BUILD_HALLWAY nuk përmban config ose objects.',
              path: 'payload',
            },
          };
          break;
        }
        const hReport = validateHallway(p.config);
        if (!hReport.valid) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: 'OUT_OF_RANGE',
              message: hReport.errors[0] ?? 'Konfigurimi i korridorit është i pavlefshëm.',
              path: 'config',
              details: hReport.errors,
            },
          };
          break;
        }
        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'DONE',
          progress: 100,
          result: {
            rootGuid: p.projectId ?? sessionProjectId ?? requestId,
            moduleCount: (p.config.modulesA?.length ?? 0) + (p.config.modulesB?.length ?? 0),
            partCount: p.bomTotalPieceCount ?? p.objects.length,
          },
        };
        break;
      }

      case 'BUILD_TV_FURNITURE': {
        const p = msg.payload as {
          projectId?: string;
          objects?: unknown[];
          bomTotalPieceCount?: number;
          config?: any;
        } | null;
        if (sessionProjectId && p?.projectId && p.projectId !== sessionProjectId) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'REJECTED',
            error: {
              code: 'PROJECT_NOT_OWNED',
              message: 'Ky projectId nuk i përket sesionit aktiv.',
              path: 'payload.projectId',
            },
          };
          break;
        }
        if (!p || !p.config || !Array.isArray(p.objects)) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: 'SCHEMA_MISMATCH',
              message: 'Payload BUILD_TV_FURNITURE nuk përmban config ose objects.',
              path: 'payload',
            },
          };
          break;
        }
        const tvReport = validateTvFurniture(p.config);
        if (!tvReport.valid) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: 'OUT_OF_RANGE',
              message: tvReport.errors[0] ?? 'Konfigurimi i mobiljes TV është i pavlefshëm.',
              path: 'config',
              details: tvReport.errors,
            },
          };
          break;
        }
        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'DONE',
          progress: 100,
          result: {
            rootGuid: p.projectId ?? sessionProjectId ?? requestId,
            moduleCount:
              (p.config.lowboardBays?.length ?? 0) +
              (p.config.hasUpperCabinets ? (p.config.upperBays?.length ?? 0) : 0),
            partCount: p.bomTotalPieceCount ?? p.objects.length,
          },
        };
        break;
      }

      case 'BUILD_PROJECT': {
        const p = msg.payload as {
          schema?: string;
          projectId?: string;
          projectName?: string;
          units?: string;
          axisMapping?: string;
          determinant?: number;
          entries?: Array<{
            instanceId?: string;
            label?: string;
            vertical?: string;
            maxTransform?: {
              xMm?: number;
              yMm?: number;
              zMm?: number;
              rotationZDeg?: number;
              determinant?: number;
            };
            moduleCount?: number;
            partCount?: number;
            verticalPayload?: Record<string, any>;
          }>;
        } | null;

        if (sessionProjectId && p?.projectId && p.projectId !== sessionProjectId) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'REJECTED',
            error: {
              code: 'PROJECT_NOT_OWNED',
              message: 'Ky projectId nuk i përket sesionit aktiv.',
              path: 'payload.projectId',
            },
          };
          break;
        }

        if (
          !p ||
          p.schema !== '3dpanel.project.build.v1' ||
          p.units !== 'mm' ||
          p.determinant !== 1 ||
          !Array.isArray(p.entries) ||
          p.entries.length === 0
        ) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: {
              code: 'SCHEMA_MISMATCH',
              message:
                'Payload BUILD_PROJECT duhet të ketë skemën 3dpanel.project.build.v1, units="mm", determinant=1 dhe të paktën një modul.',
              path: 'payload',
            },
          };
          break;
        }

        let totalModules = 0;
        let totalParts = 0;
        let entryFailure: { code: BridgeErrorCode; message: string; path: string } | null = null;

        for (let i = 0; i < p.entries.length; i++) {
          const entry = p.entries[i];
          const mt = entry?.maxTransform;
          if (
            !entry ||
            !mt ||
            typeof mt.xMm !== 'number' ||
            !Number.isFinite(mt.xMm) ||
            typeof mt.yMm !== 'number' ||
            !Number.isFinite(mt.yMm) ||
            typeof mt.zMm !== 'number' ||
            !Number.isFinite(mt.zMm) ||
            mt.determinant !== 1 ||
            (mt.rotationZDeg !== 0 &&
              mt.rotationZDeg !== 90 &&
              mt.rotationZDeg !== 180 &&
              mt.rotationZDeg !== 270)
          ) {
            entryFailure = {
              code: 'OUT_OF_RANGE',
              message: `Pozicionimi maxTransform (Z-up) te moduli #${i + 1} është i pavlefshëm.`,
              path: `payload.entries[${i}].maxTransform`,
            };
            break;
          }

          if (entry.vertical === 'kitchen' && entry.verticalPayload) {
            const kReport = validateKitchenV2(entry.verticalPayload);
            if (!kReport.valid) {
              entryFailure = {
                code: kReport.errors[0].code,
                message: kReport.errors[0].message,
                path: `payload.entries[${i}]`,
              };
              break;
            }
          } else if (entry.vertical === 'wardrobe' && entry.verticalPayload?.config) {
            const wReport = validateWardrobe(entry.verticalPayload.config);
            if (!wReport.valid) {
              entryFailure = {
                code: 'OUT_OF_RANGE',
                message: wReport.errors[0] ?? 'Konfigurimi i dollapit është i pavlefshëm.',
                path: `payload.entries[${i}]`,
              };
              break;
            }
          } else if (entry.vertical === 'hallway' && entry.verticalPayload?.config) {
            const hReport = validateHallway(entry.verticalPayload.config);
            if (!hReport.valid) {
              entryFailure = {
                code: 'OUT_OF_RANGE',
                message: hReport.errors[0] ?? 'Konfigurimi i korridorit është i pavlefshëm.',
                path: `payload.entries[${i}]`,
              };
              break;
            }
          } else if (entry.vertical === 'tvFurniture' && entry.verticalPayload?.config) {
            const tvReport = validateTvFurniture(entry.verticalPayload.config);
            if (!tvReport.valid) {
              entryFailure = {
                code: 'OUT_OF_RANGE',
                message: tvReport.errors[0] ?? 'Konfigurimi i mobiljes TV është i pavlefshëm.',
                path: `payload.entries[${i}]`,
              };
              break;
            }
          }

          totalModules += entry.moduleCount ?? 1;
          totalParts += entry.partCount ?? 0;
        }

        if (entryFailure) {
          response = {
            schema: BRIDGE_SCHEMA_RES,
            requestId,
            state: 'FAILED',
            error: entryFailure,
          };
          break;
        }

        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'DONE',
          progress: 100,
          result: {
            rootGuid: p.projectId ?? sessionProjectId ?? requestId,
            projectName: p.projectName ?? 'Projekt i Unifikuar',
            units: 'mm',
            determinant: 1,
            axisMapping: p.axisMapping ?? '(xMm, -zMm, yMm)',
            verticalCount: p.entries.length,
            moduleCount: totalModules,
            partCount: totalParts,
          },
        };
        break;
      }

      case 'EXPORT_BOM': {
        // EXPORT_BOM NEVER builds a 3D scene!
        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'DONE',
          progress: 100,
          result: {
            sceneBuilt: false,
            exportFormat: 'CSV/XLSX',
          },
        };
        break;
      }

      case 'CANCEL': {
        response = {
          schema: BRIDGE_SCHEMA_RES,
          requestId,
          state: 'FAILED',
          error: { code: 'CANCELLED', message: 'Kërkesa u ndërpre nga përdoruesi.' },
        };
        break;
      }
    }

    seenRequests.set(requestId, response);
    return response;
  };
}

export function createMaxBridge(
  getTransport: () => WebViewTransport | undefined,
  timeoutMs = RULES_CONFIG.limits.bridgeTimeoutMs
) {
  const pending = new Map<string, PendingRequest>();
  const attached = new WeakSet<WebViewTransport>();

  function receive(event: { data: unknown }) {
    const data = event.data as Partial<BridgeResponseEnvelope> | null;
    logBridge('HOST_RESPONSE', data, 'incoming', data?.state, data?.requestId);

    if (!data || data.schema !== BRIDGE_SCHEMA_RES || typeof data.requestId !== 'string') return;
    const request = pending.get(data.requestId);
    if (!request) return;

    if (data.state === 'RECEIVED' || data.state === 'ACCEPTED' || data.state === 'BUILDING') {
      request.onState?.(data.state, data.progress);
      return;
    }

    if (data.state !== 'DONE' && data.state !== 'FAILED' && data.state !== 'REJECTED') return;

    clearTimeout(request.timer);
    pending.delete(data.requestId);

    if (data.state === 'DONE') {
      request.resolve(data as BridgeResponseEnvelope);
    } else {
      const code = data.error?.code ?? 'MAXSCRIPT_ERROR';
      const msg = data.error?.message ?? 'Hosti refuzoi ose dështoi kërkesën.';
      request.reject(new BridgeError(code, msg, data.error?.path));
    }
  }

  async function send(
    action: BridgeAction,
    payload: unknown,
    onState?: (state: BridgeState, progress?: number) => void,
    requestIdOverride?: string
  ): Promise<BridgeResponseEnvelope> {
    if (!VALID_ACTIONS.has(action)) {
      throw new BridgeError('UNKNOWN_ACTION', `Veprimi '${action}' nuk mbështetet nga kontrata v2.`);
    }

    const transport = getTransport();
    const requestId = requestIdOverride ?? crypto.randomUUID();
    const envelope: BridgeRequestEnvelope = {
      schema: BRIDGE_SCHEMA_REQ,
      requestId,
      action,
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload,
    };

    if (!transport) {
      logBridge(action, envelope, 'outgoing', undefined, requestId);
      throw new BridgeError(
        'HOST_UNAVAILABLE',
        '3ds Max nuk është i lidhur (Gjendje DEMO). Hapni panelin në Max ose kontrolloni urën lokale në portën 8766.'
      );
    }

    if (!attached.has(transport)) {
      transport.addEventListener('message', receive);
      attached.add(transport);
    }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(requestId);
        reject(
          new BridgeError(
            'TIMEOUT',
            'Pa përgjigje nga 3ds Max pas 30 sekondash. Kontrolloni skenën para se ta ridërgoni.'
          )
        );
      }, timeoutMs);

      pending.set(requestId, { action, resolve, reject, timer, onState });

      try {
        logBridge(action, envelope, 'outgoing', undefined, requestId);
        transport.postMessage(envelope);
      } catch {
        clearTimeout(timer);
        pending.delete(requestId);
        reject(new BridgeError('SEND_FAILED', 'Kërkesa nuk u dërgua te 3ds Max.'));
      }
    });
  }

  return send;
}

export const sendTo3dsMax = createMaxBridge(() => {
  if (typeof window === 'undefined') return undefined;
  const webView = window.chrome?.webview;
  if (webView?.postMessage) return webView;
  const localTransport = getLocalMaxHostTransport();
  localTransport.connect();
  return localTransport.isConnected() ? localTransport : undefined;
});

const LRGX_OPENING_KIND_MAP: Record<LrgxOpeningType, 1 | 2 | 3 | 4> = {
  Door: 1,
  Window: 2,
  SlidingDoor: 3,
  Arch: 4,
};

export interface LrgxMaxScriptRecipePayload {
  schema: 3 | 4;
  engine_version: '0.6';
  units: 'cm';
  outline: Array<{ x: number; y: number; z: number }>;
  params: Record<string, unknown>;
  openings: Array<{
    id: string;
    wall: number;
    level: number;
    kind: 1 | 2 | 3 | 4;
    centerPercent: number;
    width: number;
    height: number;
    sill: number;
    swing: number;
    hinge: 1 | 2;
    panels: number;
    archRise: number;
    archSegments: number;
    entrance: boolean;
  }>;
  interiorWalls: Array<{
    id: string;
    level: number;
    start: { x: number; y: number; z: number };
    end: { x: number; y: number; z: number };
    thickness: number;
    height: number;
  }>;
  rooms: Array<{
    id: string;
    name: string;
    level: number;
    polygon: Array<{ x: number; y: number; z: number }>;
  }>;
  /** Timpanët trekëndorë të çatisë Gable (`roof === 4`) në koordinata `cm` (Z-up) */
  gableEndWalls: LrgxGableEndWallSpec[];
  /** Pllaka e sipërme (`LRGX_TopSlab`) kur çatia mungon (`roof === 1`) ose kur mbulimi i sipërm mungon */
  topSlab: LrgxTopSlabSpec | null;
  /** Vendosjet 1:N të moduleve të mobiljeve (kitchen, wardrobe, hallway, tvFurniture, linkageDoor) */
  modulePlacements: Array<{
    moduleType: LrgxFurnitureModuleType;
    level: number;
    roomId: string | null;
    wallIndex: number | null;
    offsetCm: number;
  }>;
}

/**
 * Kodifikon gjendjen LRGX 0.6 në recetën e saktë JSON Schema v3/v4 për `Room_Generator_Next_0_6.ms`
 * (indekse 1-based për muret `wall` & `stairWall`, dhe njësitë në cm).
 * Përfshin `gableEndWalls`, `topSlab`, të gjitha fushat Schema v4 në `params` dhe `modulePlacements` (`1:N`).
 */
export function encodeLrgxRecipePayload(
  settings: LrgxSettings,
  placements?: Partial<Record<LrgxFurnitureModuleType, LrgxModulePlacement>>
): LrgxMaxScriptRecipePayload {
  const isV4 =
    settings.roof === 5 ||
    settings.stairKind > 1 ||
    settings.entranceSteps ||
    settings.autoTerraces ||
    settings.levelsJSON !== '' ||
    settings.terracesJSON !== '' ||
    settings.openings.some((o) => o.type === 'SlidingDoor' || o.type === 'Arch');

  const gableEndWalls = lrgxGableEndWalls(settings);
  const topSlab = lrgxTopSlabData(settings);

  return {
    schema: isV4 ? 4 : 3,
    engine_version: '0.6',
    units: 'cm',
    outline: settings.outline.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 })),
    params: {
      wallHeight: settings.wallHeight,
      wallThickness: settings.wallThickness,
      stories: settings.stories,
      floors: settings.floors,
      floorThickness: settings.floorThickness,
      ceilings: settings.addCeilings,
      ceilingThickness: settings.ceilingThickness,
      roof: settings.roof,
      pitch: settings.pitch,
      overhang: settings.overhang,
      roofThickness: settings.roofThickness,
      ridge90: settings.ridge90,
      chimney: settings.addChimney,
      chimneySize: settings.chimneySize,
      chimneyHeight: settings.chimneyHeight,
      chimneyX: settings.chimneyX,
      chimneyY: settings.chimneyY,
      skirting: settings.skirting,
      skirtingHeight: settings.skirtingHeight,
      crown: settings.crown,
      crownHeight: settings.crownHeight,
      trimDepth: settings.trimDepth,
      stairs: settings.stairs,
      stairWall: settings.stairWall + 1,
      stairWidth: settings.stairWidth,
      stairRun: settings.stairRun,
      stairSteps: settings.stairSteps,
      stairOffset: settings.stairOffset,
      stairKind: settings.stairKind,
      landingDepth: settings.landingDepth,
      stairGap: settings.stairGap,
      turnSide: settings.turnSide,
      rails: settings.rails,
      railHeight: settings.railHeight,
      visuals: settings.visuals,
      // Fushat e plota Schema v4 (LRGX 0.6)
      entranceSteps: settings.entranceSteps,
      entryDrop: settings.entryDrop,
      entryCount: settings.entryCount,
      entryTread: settings.entryTread,
      entryMargin: settings.entryMargin,
      entryLanding: settings.entryLanding,
      autoTerraces: settings.autoTerraces,
      terraceRail: settings.terraceRail,
      postSpacing: settings.postSpacing,
      infillSpacing: settings.infillSpacing,
      levelsJSON: settings.levelsJSON,
      terracesJSON: settings.terracesJSON,
    },
    openings: settings.openings.map((op) => ({
      id: op.id,
      wall: op.wallIndex + 1,
      level: op.level ?? 0,
      kind: LRGX_OPENING_KIND_MAP[op.type],
      centerPercent: op.centerPercent,
      width: op.width,
      height: op.height,
      sill: op.sillHeight,
      swing: op.doorOpenPercent,
      hinge: op.hinge ?? 1,
      panels: op.panels ?? 2,
      archRise: op.archRise ?? 30,
      archSegments: op.archSegments ?? 16,
      entrance: op.entrance ?? false,
    })),
    interiorWalls: (settings.interiorWalls ?? []).map((iw) => ({
      id: iw.id,
      level: iw.level,
      start: { x: iw.start.x, y: iw.start.y, z: iw.start.z ?? 0 },
      end: { x: iw.end.x, y: iw.end.y, z: iw.end.z ?? 0 },
      thickness: iw.thickness,
      height: iw.height ?? settings.wallHeight,
    })),
    rooms: (settings.rooms ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      level: r.level,
      polygon: r.polygon.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 })),
    })),
    gableEndWalls,
    topSlab,
    modulePlacements: placements
      ? (Object.values(placements) as LrgxModulePlacement[]).map((pl) => ({
          moduleType: pl.moduleType,
          level: pl.level,
          roomId: pl.roomId,
          wallIndex: pl.wallIndex,
          offsetCm: pl.offsetCm,
        }))
      : [],
  };
}

/**
 * Gjeneron skriptin komplementar MaxScript (në njësi `cm`, Z-up) për ndërtimin
 * e timpanëve trekëndorë Gable (`LRGX_GableEnds_1..2` si `Editable_Poly` trekëndor me trashësi muri)
 * dhe pllakës së sipërme (`LRGX_TopSlab`) në 3ds Max sipas `encodeLrgxRecipePayload`.
 */
export function generateLrgxMaxScriptEmitter(
  settings: LrgxSettings,
  placements?: Partial<Record<LrgxFurnitureModuleType, LrgxModulePlacement>>
): string {
  const recipe = encodeLrgxRecipePayload(settings, placements);
  const lines: string[] = [
    '--------------------------------------------------------------------------------',
    '-- 3DPanel LRGX 0.6 Building Structural Supplement (3ds Max, units = cm, Z-up)',
    `-- Schema: v${recipe.schema}, Roof=${settings.roof}, Stories=${settings.stories}`,
    '--------------------------------------------------------------------------------',
    '(',
    '    delete ($LRGX_GableEnds* as array)',
    '    delete ($LRGX_TopSlab* as array)',
  ];

  if (recipe.gableEndWalls.length > 0) {
    lines.push('    -- Timpanet trekendore Gable (Editable_Poly me Shell = wallThickness)');
    recipe.gableEndWalls.forEach((g, idx) => {
      const [v1, v2, v3] = g.vertices;
      const varName = `gableMesh_${idx + 1}`;
      lines.push(
        `    local ${varName} = mesh name:"${g.name}" \\`,
        `        vertices:#([${v1.x}, ${v1.y}, ${v1.z}], [${v2.x}, ${v2.y}, ${v2.z}], [${v3.x}, ${v3.y}, ${v3.z}]) \\`,
        `        faces:#([1, 2, 3])`,
        `    convertToPoly ${varName}`,
        `    addModifier ${varName} (Shell innerAmount:${Math.round((g.thicknessCm * 0.5) * 100) / 100} outerAmount:${Math.round((g.thicknessCm * 0.5) * 100) / 100})`,
        `    ${varName}.wirecolor = (color 225 225 230)`
      );
    });
  } else {
    lines.push('    -- Asnje timpan Gable per kete konfigurim catie');
  }

  if (recipe.topSlab && recipe.topSlab.contour.length >= 3) {
    const slab = recipe.topSlab;
    lines.push(
      '    -- Pllaka e siperme (LRGX_TopSlab)',
      '    local topSlabShape = splineShape name:"LRGX_TopSlab"',
      '    addNewSpline topSlabShape'
    );
    slab.contour.forEach((pt) => {
      lines.push(`    addKnot topSlabShape 1 #corner #line [${pt.x}, ${pt.y}, ${slab.zBottomCm}]`);
    });
    lines.push(
      '    close topSlabShape 1',
      '    updateShape topSlabShape',
      `    addModifier topSlabShape (Extrude amount:${slab.thicknessCm} capStart:true capEnd:true)`,
      '    convertToPoly topSlabShape',
      '    topSlabShape.wirecolor = (color 190 195 200)'
    );
  } else {
    lines.push('    -- Pllaka e siperme mbulohet nga tavani ose catia e rrafshet');
  }

  lines.push(')');
  return lines.join('\n');
}


/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Protokolli i urës 3dpanel-mcp <-> 3DPanel Studio (JSON mbi WebSocket).
 *
 * Skedar i PASTËR (vetëm `zod` + JS standard, pa `ws`, pa Node API, pa DOM):
 * importohet si nga serveri MCP (Node) ashtu edhe nga shfletuesi (`src/bridge/mcpClientBridge.ts`).
 *
 * Rregulla: çdo kërkesë ka `requestId` (UUID) dhe serveri e mban të hapur thirrjen e mjetit
 * deri sa të vijë përgjigja me të njëjtin `requestId` ose të skadojë timeout-i (parazgjedhja 10000 ms).
 * Konventa e emërtimit përputhet me `src/services/maxBridge.ts` (`requestId`, `schema`).
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Konstante
// ---------------------------------------------------------------------------

export const MCP_SCHEMA = '3dpanel.mcp.v1' as const;
/** Vetëm loopback IPv4. `localhost` mund të zgjidhet në ::1 në Windows. */
export const MCP_WS_HOST = '127.0.0.1' as const;
export const MCP_WS_DEFAULT_PORT = 3945;
export const MCP_DEFAULT_TIMEOUT_MS = 10_000;
/** Klienti i shfletuesit riprovon lidhjen çdo kaq ms kur serveri MCP nuk është aktiv. */
export const MCP_RECONNECT_INTERVAL_MS = 2_000;
/** Kufi për një mesazh të vetëm (p.sh. imazh Base64). */
export const MCP_MAX_MESSAGE_BYTES = 16 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Skemat e parametrave
// ---------------------------------------------------------------------------

export const CameraPresetSchema = z.enum(['iso', 'front', 'top', 'inside']);

export const CaptureViewportParamsSchema = z.strictObject({
  /** Preset i kamerës ('iso' | 'front' | 'top' | 'inside'); pa të, përdoret kamera aktuale. */
  cameraPreset: CameraPresetSchema.optional(),
  /** Pozicion eksplicit [x, y, z] i kamerës në cm. */
  cameraPosition: z.array(z.number()).length(3).optional(),
  /** Target eksplicit [x, y, z] i kamerës në cm. */
  cameraTarget: z.array(z.number()).length(3).optional(),
  width: z.int().min(320).max(2560).default(1280),
  height: z.int().min(240).max(1440).default(720),
  format: z.enum(['jpeg', 'png']).default('jpeg'),
  quality: z.number().min(0.4).max(1).default(0.85),
  transparentBackground: z.boolean().default(false),
  hideHelpers: z.boolean().default(true),
  /** Parazgjedhja: kamera e përdoruesit rikthehet pas fotos. */
  keepCamera: z.boolean().default(false),
});

const NoParams = z.strictObject({});
/** Vendmbajtës deri në Detyrën 0.3, kur skemat lidhen me tipet reale të aplikacionit. */
const PendingParams = z.looseObject({});

export type ActionGroup = 'scene' | 'cabinetry' | 'production' | 'quoting' | 'building';

export interface ActionSpec {
  group: ActionGroup;
  params: z.ZodType;
  timeoutMs: number;
  /** Ndryshon gjendjen e projektit (përdoret për annotations të mjetit MCP). */
  mutates: boolean;
  /** false = skema e parametrave është vendmbajtëse deri në Detyrën 0.3 / Sprintet 1–3. */
  refined: boolean;
}

const T = MCP_DEFAULT_TIMEOUT_MS;

export const BRIDGE_ACTION_SPECS = {
  // Scene & Inspection
  get_scene_state: {
    group: 'scene',
    params: z.strictObject({ detail: z.enum(['summary', 'full']).default('summary') }),
    timeoutMs: T,
    mutates: false,
    refined: true,
  },
  capture_viewport: {
    group: 'scene',
    params: CaptureViewportParamsSchema,
    timeoutMs: 15_000,
    mutates: false,
    refined: true,
  },
  undo: {
    group: 'scene',
    params: z.strictObject({ steps: z.int().min(1).max(20).default(1) }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  redo: {
    group: 'scene',
    params: z.strictObject({ steps: z.int().min(1).max(20).default(1) }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  clear_project: {
    group: 'scene',
    params: z.strictObject({ confirm: z.literal(true) }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  // Cabinetry
  cabinet_add: {
    group: 'cabinetry',
    params: z.strictObject({
      run: z.enum(['A', 'B', 'C']).default('A'),
      baseType: z.string().min(1),
      widthCm: z.number().min(1).max(300).optional(),
      depthCm: z.number().min(1).max(120).optional(),
      heightCm: z.number().min(1).max(300).optional(),
      wallType: z.string().optional(),
      wallHeightCm: z.number().min(20).max(150).optional(),
      wallDepthCm: z.number().min(15).max(60).optional(),
      handle: z.string().optional(),
      material: z.string().optional(),
      hasLedStrip: z.boolean().optional(),
      drawerCount: z.int().min(1).max(6).optional(),
      insertIndex: z.int().min(0).optional(),
    }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  cabinet_update: {
    group: 'cabinetry',
    params: z.strictObject({
      id: z.string().min(1),
      widthCm: z.number().min(1).max(300).optional(),
      depthCm: z.number().min(1).max(120).optional(),
      heightCm: z.number().min(1).max(300).optional(),
      wallType: z.string().optional(),
      wallHeightCm: z.number().min(20).max(150).optional(),
      wallDepthCm: z.number().min(15).max(60).optional(),
      handle: z.string().optional(),
      material: z.string().optional(),
      hasLedStrip: z.boolean().optional(),
      drawerCount: z.int().min(1).max(6).optional(),
      style: z.enum(['Flat', 'Fluted', 'Shaker']).optional(),
      interiorCarcassMaterial: z.string().optional(),
      hasHiddenBacksplashNiche: z.boolean().optional(),
      interiorMechanism: z.string().optional(),
      curvedMethod: z.enum(['kerf_mdf_18', 'flex_mdf_2x8']).optional(),
      curvedRadiusCm: z.number().min(15).max(50).optional(),
    }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  cabinet_delete: {
    group: 'cabinetry',
    params: z.strictObject({ id: z.string().min(1) }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  cabinet_list_presets: { group: 'cabinetry', params: NoParams, timeoutMs: T, mutates: false, refined: true },
  // Production & CNC
  run_2d_nesting: {
    group: 'production',
    params: z.strictObject({
      sheetLengthMm: z.number().min(500).max(5000).optional(),
      sheetWidthMm: z.number().min(500).max(3000).optional(),
      includePlacements: z.boolean().default(false),
    }),
    timeoutMs: 30_000,
    mutates: false,
    refined: true,
  },
  get_cutlist_bom: {
    group: 'production',
    params: z.strictObject({
      includeParts: z.boolean().default(true),
      includeHardware: z.boolean().default(true),
    }),
    timeoutMs: 15_000,
    mutates: false,
    refined: true,
  },
  export_dxf_or_labels: {
    group: 'production',
    params: z.strictObject({
      kind: z.enum(['labels_summary', 'dxf_summary']).default('labels_summary'),
    }),
    timeoutMs: 30_000,
    mutates: false,
    refined: true,
  },
  // Quoting & Bridge
  calculate_quote: {
    group: 'quoting',
    params: z.strictObject({
      includeBreakdown: z.boolean().default(true),
    }),
    timeoutMs: T,
    mutates: false,
    refined: true,
  },
  sync_to_3dsmax: {
    group: 'quoting',
    params: z.strictObject({
      action: z.enum(['BUILD_KITCHEN', 'EXPORT_BOM']).default('BUILD_KITCHEN'),
    }),
    timeoutMs: 30_000,
    mutates: false,
    refined: true,
  },
  export_glb: {
    group: 'quoting',
    params: z.strictObject({
      includeMetadata: z.boolean().default(true),
    }),
    timeoutMs: 30_000,
    mutates: false,
    refined: true,
  },
  // Arkitektura (LRGX) — Sprint 3
  building_set_outline: {
    group: 'building',
    params: z.strictObject({
      layoutShape: z.enum(['Straight', 'LShape', 'UShape']).optional(),
      wallLengthCm: z.number().min(100).max(1200).optional(),
      cornerAB: z.enum(['blind', 'meeting', 'diagonal', 'leMans']).optional(),
      cornerAC: z.enum(['blind', 'meeting', 'diagonal', 'leMans']).optional(),
      points: z
        .array(
          z.strictObject({
            x: z.number(),
            y: z.number(),
            z: z.number().optional(),
          })
        )
        .min(3)
        .max(256)
        .optional(),
      rectangle: z
        .strictObject({
          widthCm: z.number().min(100).max(5000),
          lengthCm: z.number().min(100).max(5000),
        })
        .optional(),
      lrgxEnabled: z.boolean().optional(),
    }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  building_update_params: {
    group: 'building',
    params: z.strictObject({
      ceilingHeightCm: z.number().min(200).max(400).optional(),
      plinthHeightCm: z.number().min(6).max(20).optional(),
      worktopDepthCm: z.number().min(55).max(90).optional(),
      worktopThicknessCm: z.number().min(1.2).max(6).optional(),
      backsplashMode: z.enum(['to_wall', 'to_ceiling']).optional(),
      topBoxEnabled: z.boolean().optional(),
      corniceEnabled: z.boolean().optional(),
      lrgxEnabled: z.boolean().optional(),
      wallHeight: z.number().min(100).max(1000).optional(),
      wallThickness: z.number().min(5).max(100).optional(),
      stories: z.number().int().min(1).max(20).optional(),
      floors: z.boolean().optional(),
      floorThickness: z.number().min(2).max(100).optional(),
      addCeilings: z.boolean().optional(),
      ceilingThickness: z.number().min(0.5).max(50).optional(),
      roof: z.number().int().min(1).max(5).optional(),
      pitch: z.number().min(1).max(70).optional(),
      overhang: z.number().min(0).max(200).optional(),
      roofThickness: z.number().min(2).max(100).optional(),
      ridge90: z.boolean().optional(),
      addChimney: z.boolean().optional(),
      chimneySize: z.number().min(10).max(300).optional(),
      chimneyHeight: z.number().min(10).max(500).optional(),
      chimneyX: z.number().min(0).max(100).optional(),
      chimneyY: z.number().min(0).max(100).optional(),
      skirting: z.boolean().optional(),
      skirtingHeight: z.number().min(1).max(50).optional(),
      crown: z.boolean().optional(),
      crownHeight: z.number().min(1).max(50).optional(),
      trimDepth: z.number().min(0.5).max(20).optional(),
      stairs: z.boolean().optional(),
      stairWall: z.number().int().min(0).max(255).optional(),
      stairWidth: z.number().min(40).max(300).optional(),
      stairRun: z.number().min(100).max(1000).optional(),
      stairSteps: z.number().int().min(2).max(80).optional(),
      stairOffset: z.number().min(0).max(1000).optional(),
      rails: z.boolean().optional(),
      railHeight: z.number().min(20).max(200).optional(),
      visuals: z.boolean().optional(),
    }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  building_manage_opening: {
    group: 'building',
    params: z.strictObject({
      operation: z.enum(['add', 'update', 'remove', 'list']).default('list'),
      target: z.enum(['kitchen', 'lrgx']).optional(),
      id: z.string().min(1).optional(),
      kind: z.enum(['window', 'door']).optional(),
      lrgxType: z.enum(['Door', 'Window', 'SlidingDoor', 'Arch']).optional(),
      wall: z.enum(['A', 'B', 'C']).optional(),
      wallIndex: z.number().int().min(0).max(255).optional(),
      level: z.number().int().min(0).max(20).optional(),
      centerPercent: z.number().min(1).max(99).optional(),
      offsetCm: z.number().min(0).max(1200).optional(),
      widthCm: z.number().min(30).max(400).optional(),
      heightCm: z.number().min(40).max(300).optional(),
      sillHeightCm: z.number().min(0).max(200).optional(),
      doorOpenPercent: z.number().min(0).max(100).optional(),
      hinge: z.number().int().min(1).max(2).optional(),
    }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  building_manage_room: {
    group: 'building',
    params: z.strictObject({
      operation: z.enum(['add', 'update', 'remove', 'list']).default('list'),
      target: z.enum(['lrgx']).optional(),
      id: z.string().min(1).optional(),
      name: z.string().min(1).optional(),
      level: z.number().int().min(1).max(20).optional(),
      polygon: z.array(z.strictObject({ x: z.number(), y: z.number() })).min(3).max(256).optional(),
    }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
  assign_module_to_room: {
    group: 'building',
    params: z.strictObject({
      moduleType: z.enum(['kitchen', 'wardrobe', 'hallway', 'tvFurniture', 'linkageDoor']),
      roomId: z.string().nullable().optional(),
      wallIndex: z.number().int().min(0).max(255).nullable().optional(),
      level: z.number().int().min(1).max(20).optional(),
      offsetCm: z.number().min(0).max(2000).optional(),
    }),
    timeoutMs: T,
    mutates: true,
    refined: true,
  },
} as const satisfies Record<string, ActionSpec>;

export type BridgeAction = keyof typeof BRIDGE_ACTION_SPECS;
export const BRIDGE_ACTIONS = Object.keys(BRIDGE_ACTION_SPECS) as [BridgeAction, ...BridgeAction[]];
export type ActionParams<A extends BridgeAction> = z.input<(typeof BRIDGE_ACTION_SPECS)[A]['params']>;

export function isBridgeAction(value: unknown): value is BridgeAction {
  return typeof value === 'string' && Object.hasOwn(BRIDGE_ACTION_SPECS, value);
}

export function resolveTimeoutMs(action: BridgeAction, override?: number): number {
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) return override;
  return BRIDGE_ACTION_SPECS[action].timeoutMs;
}

// ---------------------------------------------------------------------------
// Gabimet dhe zarfet e mesazheve
// ---------------------------------------------------------------------------

export const BRIDGE_ERROR_CODES = [
  'TIMEOUT',
  'CLIENT_NOT_CONNECTED',
  'CLIENT_REPLACED',
  'VALIDATION_ERROR',
  'UNKNOWN_ACTION',
  'SCHEMA_MISMATCH',
  'PAYLOAD_TOO_LARGE',
  'NOT_IMPLEMENTED_YET',
  'NO_ACTIVE_MODULE',
  'VIEWPORT_UNAVAILABLE',
  'APP_ERROR',
  'INTERNAL_ERROR',
] as const;
export type BridgeErrorCode = (typeof BRIDGE_ERROR_CODES)[number];

export const BridgeErrorBodySchema = z.object({
  code: z.enum(BRIDGE_ERROR_CODES),
  message: z.string(),
  details: z.unknown().optional(),
});
export type BridgeErrorBody = z.infer<typeof BridgeErrorBodySchema>;

const schemaField = z.literal(MCP_SCHEMA);

export const BridgeRequestSchema = z.object({
  schema: schemaField,
  type: z.literal('request'),
  requestId: z.uuid(),
  action: z.enum(BRIDGE_ACTIONS),
  sentAt: z.iso.datetime(),
  params: z.unknown(),
});
export type BridgeRequest = z.infer<typeof BridgeRequestSchema>;

export const BridgeResponseSchema = z
  .object({
    schema: schemaField,
    type: z.literal('response'),
    requestId: z.uuid(),
    ok: z.boolean(),
    data: z.unknown().optional(),
    error: BridgeErrorBodySchema.optional(),
    durationMs: z.number().nonnegative().optional(),
  })
  .refine((m) => m.ok || m.error !== undefined, { message: 'Përgjigja me ok=false duhet të ketë error.' });
export type BridgeResponse = z.infer<typeof BridgeResponseSchema>;

export const BridgeProgressSchema = z.object({
  schema: schemaField,
  type: z.literal('progress'),
  requestId: z.uuid(),
  stage: z.string(),
  progress: z.number().min(0).max(100).optional(),
});
export type BridgeProgress = z.infer<typeof BridgeProgressSchema>;

/** Klienti -> serveri, menjëherë pas lidhjes. */
export const BridgeHelloSchema = z.object({
  schema: schemaField,
  type: z.literal('hello'),
  clientId: z.uuid(),
  appVersion: z.string(),
  activeModule: z.string(),
  actions: z.array(z.enum(BRIDGE_ACTIONS)),
});
export type BridgeHello = z.infer<typeof BridgeHelloSchema>;

export const BridgeHelloAckSchema = z.object({
  schema: schemaField,
  type: z.literal('hello_ack'),
  serverVersion: z.string(),
  defaultTimeoutMs: z.number().positive(),
});
export type BridgeHelloAck = z.infer<typeof BridgeHelloAckSchema>;

export const BridgeMessageSchema = z.union([
  BridgeRequestSchema,
  BridgeResponseSchema,
  BridgeProgressSchema,
  BridgeHelloSchema,
  BridgeHelloAckSchema,
]);
export type BridgeMessage = z.infer<typeof BridgeMessageSchema>;

// ---------------------------------------------------------------------------
// Ndërtuesit dhe parsimi
// ---------------------------------------------------------------------------

export function createRequest<A extends BridgeAction>(action: A, params: ActionParams<A>): BridgeRequest {
  return {
    schema: MCP_SCHEMA,
    type: 'request',
    requestId: globalThis.crypto.randomUUID(),
    action,
    sentAt: new Date().toISOString(),
    params,
  };
}

export function okResponse(requestId: string, data?: unknown, durationMs?: number): BridgeResponse {
  return { schema: MCP_SCHEMA, type: 'response', requestId, ok: true, data, durationMs };
}

export function errorResponse(
  requestId: string,
  code: BridgeErrorCode,
  message: string,
  details?: unknown
): BridgeResponse {
  return { schema: MCP_SCHEMA, type: 'response', requestId, ok: false, error: { code, message, details } };
}

function formatIssues(error: z.ZodError): string {
  return error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ');
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: BridgeErrorBody };

/** Validon parametrat e një veprimi dhe kthen vlerat me parazgjedhjet e plotësuara. */
export function validateActionParams(action: BridgeAction, params: unknown): ParseResult<unknown> {
  const result = BRIDGE_ACTION_SPECS[action].params.safeParse(params ?? {});
  if (result.success) return { ok: true, value: result.data };
  return {
    ok: false,
    error: { code: 'VALIDATION_ERROR', message: `${action}: ${formatIssues(result.error)}`, details: result.error.issues },
  };
}

export function serializeMessage(message: BridgeMessage): string {
  const raw = JSON.stringify(message);
  if (new TextEncoder().encode(raw).length > MCP_MAX_MESSAGE_BYTES) {
    throw new Error(`PAYLOAD_TOO_LARGE: mesazhi kalon ${MCP_MAX_MESSAGE_BYTES} bajt.`);
  }
  return raw;
}

export function parseWireMessage(raw: string): ParseResult<BridgeMessage> {
  if (new TextEncoder().encode(raw).length > MCP_MAX_MESSAGE_BYTES) {
    return { ok: false, error: { code: 'PAYLOAD_TOO_LARGE', message: 'Mesazhi kalon kufirin e lejuar.' } };
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: { code: 'SCHEMA_MISMATCH', message: 'Mesazhi nuk është JSON i vlefshëm.' } };
  }
  const candidate = json as { schema?: unknown; action?: unknown } | null;
  if (candidate?.schema !== MCP_SCHEMA) {
    return { ok: false, error: { code: 'SCHEMA_MISMATCH', message: `Skema duhet të jetë '${MCP_SCHEMA}'.` } };
  }
  if (candidate.action !== undefined && !isBridgeAction(candidate.action)) {
    return { ok: false, error: { code: 'UNKNOWN_ACTION', message: `Veprimi '${String(candidate.action)}' nuk njihet.` } };
  }
  const parsed = BridgeMessageSchema.safeParse(json);
  if (!parsed.success) {
    return {
      ok: false,
      error: { code: 'SCHEMA_MISMATCH', message: formatIssues(parsed.error), details: parsed.error.issues },
    };
  }
  return { ok: true, value: parsed.data };
}

// ---------------------------------------------------------------------------
// Regjistri i korrelacionit (serveri pret përgjigjen e saktë para se t'i përgjigjet agjentit)
// ---------------------------------------------------------------------------

interface PendingEntry {
  action: BridgeAction;
  resolve: (response: BridgeResponse) => void;
  timer: ReturnType<typeof setTimeout>;
  startedAt: number;
}

export class PendingRequestRegistry {
  private readonly pending = new Map<string, PendingEntry>();

  get size(): number {
    return this.pending.size;
  }

  has(requestId: string): boolean {
    return this.pending.has(requestId);
  }

  /** Premton përgjigjen për `requestId`. Nuk hedh kurrë: timeout-i zgjidhet si përgjigje TIMEOUT. */
  track(requestId: string, action: BridgeAction, timeoutMs?: number): Promise<BridgeResponse> {
    if (this.pending.has(requestId)) {
      throw new Error(`requestId i dyfishtë: ${requestId}`);
    }
    const ms = resolveTimeoutMs(action, timeoutMs);
    return new Promise<BridgeResponse>((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        resolve(errorResponse(requestId, 'TIMEOUT', `Pa përgjigje nga 3DPanel për '${action}' pas ${ms} ms.`));
      }, ms);
      this.pending.set(requestId, { action, resolve, timer, startedAt: Date.now() });
    });
  }

  /** Zgjidh kërkesën përkatëse. Kthen false për ID të panjohur ose përgjigje të vonuara pas timeout-it. */
  settle(response: BridgeResponse): boolean {
    const entry = this.pending.get(response.requestId);
    if (!entry) return false;
    clearTimeout(entry.timer);
    this.pending.delete(response.requestId);
    entry.resolve({ ...response, durationMs: response.durationMs ?? Date.now() - entry.startedAt });
    return true;
  }

  /** P.sh. kur klienti shkëputet: të gjitha kërkesat e hapura dështojnë menjëherë. */
  failAll(code: BridgeErrorCode, message: string): number {
    const ids = [...this.pending.keys()];
    for (const id of ids) {
      const entry = this.pending.get(id)!;
      clearTimeout(entry.timer);
      this.pending.delete(id);
      entry.resolve(errorResponse(id, code, message));
    }
    return ids.length;
  }
}

// ---------------------------------------------------------------------------
// Rezultati i mjetit për agjentin: { ok, data?, error? }
// ---------------------------------------------------------------------------

export type ToolResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: BridgeErrorCode; details?: unknown };

export function toolOk<T>(data: T): ToolResult<T> {
  return { ok: true, data };
}

export function toolFail(code: BridgeErrorCode, message: string, details?: unknown): ToolResult<never> {
  return { ok: false, error: message, code, details };
}

export function responseToToolResult(response: BridgeResponse): ToolResult {
  if (response.ok) return toolOk(response.data);
  const err = response.error ?? { code: 'INTERNAL_ERROR' as const, message: 'Gabim i panjohur.' };
  return toolFail(err.code, err.message, err.details);
}

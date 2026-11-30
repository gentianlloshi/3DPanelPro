/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint 0 / Detyra 0.3 — Serveri stdio MCP (`3dpanel-mcp`).
 *
 * Ekspozon të 18 veprimet e `BRIDGE_ACTION_SPECS` + `get_bridge_status`
 * si mjete MCP mbi `StdioServerTransport`, dhe ia përcjell thirrjet
 * klientit të shfletuesit (3DPanel Studio) nëpërmjet `WsBridge` (`127.0.0.1:3945`).
 *
 * RREGULL: `stdout` është i rezervuar për protokollin JSON-RPC të MCP.
 * Çdo log duhet të shkojë vetëm në `stderr`.
 */

import { pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  BRIDGE_ACTIONS,
  BRIDGE_ACTION_SPECS,
  MCP_WS_DEFAULT_PORT,
  MCP_WS_HOST,
  responseToToolResult,
  type BridgeAction,
  type BridgeResponse,
} from './protocol';
import { MCP_SERVER_VERSION, WsBridge } from './wsBridge';

const ACTION_DESCRIPTIONS: Record<BridgeAction, string> = {
  get_scene_state: 'Lexon gjendjen aktuale të skenës në 3DPanel Studio (summary ose full).',
  capture_viewport: 'Merr një pamje (screenshot Base64) nga viewport-i 3D i 3DPanel Studio.',
  undo: 'Anulon veprimin e fundit në projekt (Undo).',
  redo: 'Ribën veprimin e anuluar në projekt (Redo).',
  clear_project: 'Pastron projektin aktual (kërkon confirm: true).',
  cabinet_add: 'Shton një modul kabineti në skenën aktive.',
  cabinet_update: 'Përditëson parametrat e një moduli ekzistues.',
  cabinet_delete: 'Fshin një modul nga skena aktive.',
  cabinet_list_presets: 'Liston presetet e disponueshme të kabineteve.',
  run_2d_nesting: 'Ekzekuton algoritmin e Nesting 2D mbi panelet e projektit.',
  get_cutlist_bom: 'Gjeneron listën e prerjes (CutList) dhe BOM-in e projektit.',
  export_dxf_or_labels: 'Eksporton DXF ose etiketat QR të prodhimit.',
  calculate_quote: 'Llogarit preventivin dhe koston totale të projektit.',
  sync_to_3dsmax: 'Sinkronizon skenën me 3ds Max nëpërmjet urës.',
  export_glb: 'Eksporton modelin 3D në formatin GLB.',
  building_set_outline: 'Cakton konturin e dhomës/ndërtesës (Sprint i ardhshëm).',
  building_update_params: 'Përditëson parametrat e dhomës/ndërtesës (Sprint i ardhshëm).',
  building_manage_opening: 'Menaxhon dritaret dhe dyert në mur (Kuzhina / LRGX).',
  building_manage_room: 'Menaxhon dhomat/zonat (RoomZone) në ndërtesën LRGX (add, update, remove, list).',
  assign_module_to_room: 'Cakton një modul mobiljeje (kitchen/wardrobe/hallway/tvFurniture/linkageDoor) në dhomën dhe murin e zgjedhur LRGX (1:N).',
};

type McpContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string };

export interface McpToolCallResult {
  [key: string]: unknown;
  isError?: boolean;
  content: McpContentBlock[];
}

/** Konverton një `BridgeResponse` nga `WsBridge` në rezultatin e mjetit MCP. */
export function responseToMcpToolResult(action: BridgeAction, response: BridgeResponse): McpToolCallResult {
  if (!response.ok) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: JSON.stringify(responseToToolResult(response), null, 2),
        },
      ],
    };
  }

  if (action === 'capture_viewport' && response.data && typeof response.data === 'object') {
    const payload = response.data as {
      imageBase64?: unknown;
      mimeType?: unknown;
      width?: unknown;
      height?: unknown;
      format?: unknown;
    };
    if (typeof payload.imageBase64 === 'string' && typeof payload.mimeType === 'string') {
      const meta = {
        ok: true,
        width: payload.width,
        height: payload.height,
        format: payload.format,
        durationMs: response.durationMs,
      };
      return {
        content: [
          { type: 'image', data: payload.imageBase64, mimeType: payload.mimeType },
          { type: 'text', text: JSON.stringify(meta, null, 2) },
        ],
      };
    }
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(responseToToolResult(response), null, 2),
      },
    ],
  };
}

/** Krijon instancën e `McpServer` dhe regjistron të gjitha mjetet mbi `WsBridge`. */
export function createMcpServer(bridge: WsBridge): McpServer {
  const server = new McpServer({
    name: '3dpanel-mcp',
    version: MCP_SERVER_VERSION,
  });

  server.registerTool(
    'get_bridge_status',
    {
      description: 'Kontrollon nëse 3DPanel Studio në shfletues është i lidhur me serverin MCP.',
      annotations: { readOnlyHint: true },
    },
    async () => ({
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify({ ok: true, data: bridge.status }, null, 2),
        },
      ],
    })
  );

  for (const action of BRIDGE_ACTIONS) {
    const spec = BRIDGE_ACTION_SPECS[action];
    server.registerTool(
      action,
      {
        description: ACTION_DESCRIPTIONS[action],
        inputSchema: spec.params,
        annotations: {
          readOnlyHint: !spec.mutates,
          destructiveHint: action === 'clear_project' || action === 'cabinet_delete',
        },
      },
      async (args: unknown) => {
        const res = await bridge.request(action, args ?? {});
        return responseToMcpToolResult(action, res);
      }
    );
  }

  return server;
}

export async function startMcpStdioServer(): Promise<{ server: McpServer; bridge: WsBridge }> {
  const envPort = Number(process.env.MCP_WS_PORT);
  const port = Number.isFinite(envPort) && envPort > 0 ? envPort : MCP_WS_DEFAULT_PORT;

  const bridge = new WsBridge();
  const actualPort = await bridge.start(port, MCP_WS_HOST);
  process.stderr.write(`[3dpanel-mcp] WsBridge aktiv në ws://${MCP_WS_HOST}:${actualPort}\n`);

  const server = createMcpServer(bridge);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write(`[3dpanel-mcp] Serveri stdio MCP v${MCP_SERVER_VERSION} gati.\n`);

  const shutdown = async () => {
    await bridge.stop();
    process.exit(0);
  };
  process.once('SIGINT', () => { void shutdown(); });
  process.once('SIGTERM', () => { void shutdown(); });

  return { server, bridge };
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  startMcpStdioServer().catch((err) => {
    process.stderr.write(`[3dpanel-mcp] Gabim fatal gjatë nisjes: ${String(err)}\n`);
    process.exit(1);
  });
}

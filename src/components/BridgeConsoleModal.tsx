/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { useDialog } from '../hooks/useDialog';
import {
  BridgeLogEntry,
  BRIDGE_SCHEMA_REQ,
  createLocalDispatcher,
  EXPECTED_ORIGIN,
  subscribeToBridge,
} from '../services/maxBridge';
import { Terminal, X, Copy, Check, ArrowUpRight, ArrowDownLeft, Play } from 'lucide-react';

interface BridgeConsoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  isWebView2Available: boolean;
  projectId?: string;
  v2Payload?: unknown;
}

export const BridgeConsoleModal: React.FC<BridgeConsoleModalProps> = ({
  isOpen,
  onClose,
  isWebView2Available,
  projectId,
  v2Payload,
}) => {
  const [logs, setLogs] = useState<BridgeLogEntry[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToBridge((newEntry) => {
      setLogs((prev) => [newEntry, ...prev]);
    });
    return () => {
      unsubscribe();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const dialogRef = useRef<HTMLDivElement>(null);
  useDialog(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  const handleCopyPayload = (entry: BridgeLogEntry) => {
    navigator.clipboard
      .writeText(JSON.stringify(entry.payload, null, 2))
      .then(() => {
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        setCopiedId(entry.id);
        copyTimerRef.current = setTimeout(() => {
          copyTimerRef.current = null;
          setCopiedId(null);
        }, 2000);
      })
      .catch(() => {
        /* clipboard unavailable */
      });
  };

  const runLocalDemoTest = (action: 'HELLO' | 'VALIDATE_KITCHEN' | 'EXPORT_BOM') => {
    const dispatcher = createLocalDispatcher(projectId);
    const reqId = crypto.randomUUID();
    const req = {
      schema: BRIDGE_SCHEMA_REQ,
      requestId: reqId,
      action,
      sentAt: new Date().toISOString(),
      origin: EXPECTED_ORIGIN,
      payload: action === 'HELLO' ? {} : v2Payload ?? {},
    };
    const res = dispatcher(req);
    const ts = new Date().toLocaleTimeString('sq-AL', { hour12: false });
    setLogs((prev) => [
      {
        id: crypto.randomUUID(),
        timestamp: ts,
        action: `DEMO_RESPONSE (${res.state})`,
        state: res.state,
        requestId: reqId,
        payload: res,
        direction: 'incoming',
      },
      {
        id: crypto.randomUUID(),
        timestamp: ts,
        action,
        requestId: reqId,
        payload: req,
        direction: 'outgoing',
      },
      ...prev,
    ]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bridge-dialog-title"
        tabIndex={-1}
        className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Terminal className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <span id="bridge-dialog-title">3ds Max WebView2 Bridge Monitor (v2)</span>
                <span
                  className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${
                    isWebView2Available
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {isWebView2Available
                    ? typeof window !== 'undefined' && window.chrome?.webview?.postMessage
                      ? 'WebView2 Aktive'
                      : '3ds Max Host Lidhur'
                    : 'Gjendje DEMO (pa host)'}
                </span>
              </div>
              <div className="text-xs text-zinc-400">
                Kontrata: {BRIDGE_SCHEMA_REQ} · FIFO · Idempotencë · 30s Timeout
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => runLocalDemoTest('HELLO')}
              className="flex items-center gap-1 px-2 py-1 text-xs text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 rounded border border-blue-500/30"
              title="Testo handshake HELLO me dispatcher-in v2"
            >
              <Play className="w-3 h-3" />
              <span>HELLO</span>
            </button>
            <button
              onClick={() => runLocalDemoTest('VALIDATE_KITCHEN')}
              className="flex items-center gap-1 px-2 py-1 text-xs text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 rounded border border-emerald-500/30"
              title="Testo VALIDATE_KITCHEN mbi konfigurimin aktiv"
            >
              <Play className="w-3 h-3" />
              <span>VALIDATE</span>
            </button>
            <button
              onClick={() => setLogs([])}
              className="px-2.5 py-1 text-xs text-zinc-400 hover:text-zinc-200 bg-zinc-800 hover:bg-zinc-700 rounded border border-zinc-700 transition-colors"
            >
              Pastro
            </button>
            <button
              onClick={onClose}
              aria-label="Mbyll dritaren"
              title="Mbyll (Esc)"
              className="p-1 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Logs List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs">
          {logs.length === 0 ? (
            <div className="text-center py-12 text-zinc-400">
              Nuk ka mesazhe të dërguara ende. Klikoni &quot;HELLO&quot; ose &quot;VALIDATE&quot; lart për të testuar kontratën v2.
            </div>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className="p-3 bg-zinc-950 border border-zinc-800 rounded-lg space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {entry.direction === 'outgoing' ? (
                      <span className="flex items-center gap-1 text-[11px] text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                        <ArrowUpRight className="w-3 h-3" />
                        <span>OUT: {entry.action}</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        <ArrowDownLeft className="w-3 h-3" />
                        <span>IN: {entry.action}</span>
                      </span>
                    )}
                    <span className="text-[11px] text-zinc-400">{entry.timestamp}</span>
                  </div>

                  <button
                    onClick={() => handleCopyPayload(entry)}
                    className="flex items-center gap-1 px-2 py-0.5 text-[11px] text-zinc-400 hover:text-zinc-200 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded transition-colors"
                  >
                    {copiedId === entry.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === entry.id ? 'U Kopjua' : 'JSON'}</span>
                  </button>
                </div>

                <pre className="p-2.5 bg-zinc-900/90 rounded text-[11px] text-zinc-300 overflow-x-auto max-h-48 border border-zinc-800/80">
                  {JSON.stringify(entry.payload, null, 2)}
                </pre>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-zinc-950 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
          <div>Protokolli: {BRIDGE_SCHEMA_REQ} · Origjina: {EXPECTED_ORIGIN}</div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium rounded-lg"
          >
            Mbyll Monitorin
          </button>
        </div>
      </div>
    </div>
  );
};

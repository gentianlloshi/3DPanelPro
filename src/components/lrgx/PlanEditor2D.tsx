/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-3 — Detyra 3.1: Editori interaktiv 2D SVG (`PlanEditor2D`)
 * për konturin poligonal të ndërtesës, muret W0..Wn-1, hapjet dhe zonën e shkallëve.
 */

import React, { useRef, useState } from 'react';
import type { LrgxPoint2D, LrgxSettings } from '../../types/lrgx';
import { lrgxGetBounds, lrgxOffset, lrgxStairData, lrgxValidatePolygon } from '../../engine/lrgx/lrgxMath';

export interface PlanEditor2DProps {
  settings: LrgxSettings;
  onChangeOutline: (nextOutline: LrgxPoint2D[]) => void;
  selectedWallIndex?: number | null;
  onSelectWall?: (wallIndex: number) => void;
}

const GRID_SNAP_CM = 10;

export const PlanEditor2D: React.FC<PlanEditor2DProps> = ({
  settings,
  onChangeOutline,
  selectedWallIndex = null,
  onSelectWall,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  const bounds = lrgxGetBounds(settings.outline) ?? { minX: -300, maxX: 300, minY: -300, maxY: 300, baseZ: 0 };
  const pad = 120;
  const vbX = bounds.minX - pad;
  const vbY = -(bounds.maxY + pad);
  const vbW = Math.max(400, bounds.maxX - bounds.minX + pad * 2);
  const vbH = Math.max(400, bounds.maxY - bounds.minY + pad * 2);

  const polyCheck = lrgxValidatePolygon(settings.outline);
  let inner: LrgxPoint2D[] = [];
  let outer: LrgxPoint2D[] = [];
  if (polyCheck.ok) {
    try {
      const off = lrgxOffset(settings.outline, settings.wallThickness);
      inner = off.inner;
      outer = off.outer;
    } catch {
      inner = [];
      outer = [];
    }
  }
  const stair = settings.stairs ? lrgxStairData(settings, 0) : null;

  const clientToWorld = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const wx = vbX + ((clientX - rect.left) / rect.width) * vbW;
    const wy = -(vbY + ((clientY - rect.top) / rect.height) * vbH);
    return {
      x: Math.round(wx / GRID_SNAP_CM) * GRID_SNAP_CM,
      y: Math.round(wy / GRID_SNAP_CM) * GRID_SNAP_CM,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIdx === null) return;
    const pt = clientToWorld(e.clientX, e.clientY);
    if (!pt) return;
    const next = settings.outline.map((p, idx) => (idx === draggingIdx ? { ...p, x: pt.x, y: pt.y } : p));
    onChangeOutline(next);
  };

  const toPointsAttr = (pts: LrgxPoint2D[]) => pts.map((p) => `${p.x},${-p.y}`).join(' ');

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/90 p-2 select-none">
      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5 px-1">
        <span>Plani 2D (tërhiq kulmet me snap {GRID_SNAP_CM} cm)</span>
        <span>{settings.outline.length} mure</span>
      </div>
      <svg
        ref={svgRef}
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="w-full h-56 rounded bg-slate-900 cursor-crosshair touch-none"
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDraggingIdx(null)}
        onPointerLeave={() => setDraggingIdx(null)}
      >
        {/* Konturi i jashtëm dhe i brendshëm */}
        {outer.length >= 3 && (
          <polygon points={toPointsAttr(outer)} fill="#1e293b" stroke="#475569" strokeWidth={4} />
        )}
        {inner.length >= 3 && (
          <polygon points={toPointsAttr(inner)} fill="#0f172a" stroke="#64748b" strokeWidth={3} />
        )}

        {/* Zonat e dhomave të brendshme (rooms) */}
        {(settings.rooms ?? []).map((room) => {
          if (room.polygon.length < 3) return null;
          const cx = room.polygon.reduce((s, p) => s + p.x, 0) / room.polygon.length;
          const cy = -room.polygon.reduce((s, p) => s + p.y, 0) / room.polygon.length;
          return (
            <g key={`room-${room.id}`}>
              <polygon
                points={toPointsAttr(room.polygon)}
                fill="rgba(56, 189, 248, 0.10)"
                stroke="#0284c7"
                strokeWidth={2}
                strokeDasharray="6 4"
              />
              <text
                x={cx}
                y={cy}
                fill="#7dd3fc"
                fontSize={22}
                textAnchor="middle"
                dominantBaseline="middle"
                className="pointer-events-none font-sans font-medium"
              >
                {room.name} (K{room.level})
              </text>
            </g>
          );
        })}

        {/* Muret ndarëse të brendshme (interiorWalls) */}
        {(settings.interiorWalls ?? []).map((iw) => (
          <line
            key={`iw-${iw.id}`}
            x1={iw.start.x}
            y1={-iw.start.y}
            x2={iw.end.x}
            y2={-iw.end.y}
            stroke="#cbd5e1"
            strokeWidth={Math.max(4, iw.thickness * 0.6)}
            strokeLinecap="round"
          />
        ))}

        {/* Vrima e shkallëve */}
        {stair && (
          <polygon
            points={toPointsAttr(stair.hole)}
            fill="rgba(245, 158, 11, 0.25)"
            stroke="#f59e0b"
            strokeWidth={4}
            strokeDasharray="10 6"
          />
        )}

        {/* Muret (centerline) të klikueshme */}
        {settings.outline.map((p1, i) => {
          const p2 = settings.outline[(i + 1) % settings.outline.length];
          const isSelected = selectedWallIndex === i;
          const mx = (p1.x + p2.x) * 0.5;
          const my = -(p1.y + p2.y) * 0.5;
          return (
            <g
              key={`wall-${i}`}
              className="cursor-pointer"
              onClick={() => onSelectWall?.(i)}
            >
              <line
                x1={p1.x}
                y1={-p1.y}
                x2={p2.x}
                y2={-p2.y}
                stroke={isSelected ? '#38bdf8' : '#94a3b8'}
                strokeWidth={isSelected ? 8 : 4}
                strokeDasharray="8 6"
              />
              <text
                x={mx}
                y={my - 8}
                fill={isSelected ? '#38bdf8' : '#cbd5e1'}
                fontSize={24}
                textAnchor="middle"
                className="pointer-events-none font-mono"
              >
                W{i}
              </text>
            </g>
          );
        })}

        {/* Hapjet në mure */}
        {settings.openings.map((op) => {
          const n = settings.outline.length;
          if (op.wallIndex < 0 || op.wallIndex >= n) return null;
          const p1 = settings.outline[op.wallIndex];
          const p2 = settings.outline[(op.wallIndex + 1) % n];
          const t = op.centerPercent / 100;
          const cx = p1.x + (p2.x - p1.x) * t;
          const cy = -(p1.y + (p2.y - p1.y) * t);
          return (
            <circle
              key={op.id}
              cx={cx}
              cy={cy}
              r={14}
              fill={op.type === 'Window' ? '#38bdf8' : '#f97316'}
              stroke="#0f172a"
              strokeWidth={3}
            />
          );
        })}

        {/* Kulmet e tërheqshme */}
        {settings.outline.map((pt, idx) => (
          <circle
            key={`knot-${idx}`}
            cx={pt.x}
            cy={-pt.y}
            r={16}
            fill={draggingIdx === idx ? '#38bdf8' : '#e2e8f0'}
            stroke="#0284c7"
            strokeWidth={4}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.stopPropagation();
              setDraggingIdx(idx);
            }}
          />
        ))}
      </svg>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import type { ProjectDocument, ProjectVerticalKind, PlacedModule } from '../../types/projectDocument';

export interface BoundingBox2D {
  id: string;
  vertical: ProjectVerticalKind;
  label: string;
  xMm: number;
  zMm: number;
  widthMm: number;
  depthMm: number;
  rotationDeg: number;
}

export function computeInstanceBoundingBox(vertical: ProjectVerticalKind, config: unknown): { widthMm: number; depthMm: number } {
  let widthMm = 2400;
  let depthMm = 600;

  try {
    if (vertical === 'kitchen' && config && typeof config === 'object') {
      const cfg = config as { wallLengthCm?: number; modulesA?: Array<{ widthCm?: number; depthCm?: number }> };
      if (typeof cfg.wallLengthCm === 'number' && cfg.wallLengthCm > 0) {
        widthMm = cfg.wallLengthCm * 10;
      } else if (Array.isArray(cfg.modulesA)) {
        widthMm = cfg.modulesA.reduce((sum, m) => sum + (m.widthCm ?? 60) * 10, 0);
      }
      depthMm = 650;
    } else if (vertical === 'wardrobe' && config && typeof config === 'object') {
      const cfg = config as { wallLengthCm?: number; depthCm?: number };
      if (typeof cfg.wallLengthCm === 'number' && cfg.wallLengthCm > 0) {
        widthMm = cfg.wallLengthCm * 10;
      }
      if (typeof cfg.depthCm === 'number' && cfg.depthCm > 0) {
        depthMm = cfg.depthCm * 10;
      }
    } else if (vertical === 'hallway' && config && typeof config === 'object') {
      const cfg = config as { wallLengthCm?: number; depthCm?: number };
      if (typeof cfg.wallLengthCm === 'number' && cfg.wallLengthCm > 0) {
        widthMm = cfg.wallLengthCm * 10;
      }
      if (typeof cfg.depthCm === 'number' && cfg.depthCm > 0) {
        depthMm = cfg.depthCm * 10;
      }
    } else if (vertical === 'tvFurniture' && config && typeof config === 'object') {
      const cfg = config as { wallLengthCm?: number; lowboardDepthCm?: number };
      if (typeof cfg.wallLengthCm === 'number' && cfg.wallLengthCm > 0) {
        widthMm = cfg.wallLengthCm * 10;
      }
      if (typeof cfg.lowboardDepthCm === 'number' && cfg.lowboardDepthCm > 0) {
        depthMm = cfg.lowboardDepthCm * 10;
      }
    } else if (vertical === 'linkageDoor' && config && typeof config === 'object') {
      const cfg = config as { L_clear?: number; D_pocket?: number };
      if (typeof cfg.L_clear === 'number' && cfg.L_clear > 0) {
        widthMm = cfg.L_clear;
      }
      if (typeof cfg.D_pocket === 'number' && cfg.D_pocket > 0) {
        depthMm = cfg.D_pocket + 200;
      }
    }
  } catch {
    // fallback defaults
  }

  return { widthMm: Math.max(400, widthMm), depthMm: Math.max(300, depthMm) };
}

export function extractProjectBoxes(doc: ProjectDocument): BoundingBox2D[] {
  const boxes: BoundingBox2D[] = [];
  const addList = (list: PlacedModule<unknown>[] | undefined, vertical: ProjectVerticalKind) => {
    if (!list) return;
    for (const item of list) {
      const dim = computeInstanceBoundingBox(vertical, item.config);
      boxes.push({
        id: item.id,
        vertical,
        label: item.label,
        xMm: item.placement.xMm,
        zMm: item.placement.zMm,
        widthMm: dim.widthMm,
        depthMm: dim.depthMm,
        rotationDeg: item.placement.rotationDeg,
      });
    }
  };

  addList(doc.kitchens, 'kitchen');
  addList(doc.wardrobes, 'wardrobe');
  addList(doc.hallways, 'hallway');
  addList(doc.tvFurnitures, 'tvFurniture');
  addList(doc.linkageDoors, 'linkageDoor');

  return boxes;
}

export function checkBoxesCollision(boxes: BoundingBox2D[]): Array<[string, string]> {
  const collisions: Array<[string, string]> = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const margin = 50;
      const aLeft = a.xMm - margin;
      const aRight = a.xMm + a.widthMm + margin;
      const aTop = a.zMm - margin;
      const aBottom = a.zMm + a.depthMm + margin;

      const bLeft = b.xMm - margin;
      const bRight = b.xMm + b.widthMm + margin;
      const bTop = b.zMm - margin;
      const bBottom = b.zMm + b.depthMm + margin;

      const overlap = aLeft < bRight && aRight > bLeft && aTop < bBottom && aBottom > bTop;
      if (overlap) {
        collisions.push([a.id, b.id]);
      }
    }
  }
  return collisions;
}

interface ProjectScenePlan2DProps {
  document: ProjectDocument;
  onUpdatePlacement?: (vertical: ProjectVerticalKind, placedId: string, xMm: number, zMm: number) => void;
  onAutoAlign?: () => void;
}

const VERTICAL_COLORS: Record<ProjectVerticalKind, { fill: string; stroke: string; text: string }> = {
  kitchen: { fill: 'rgba(30, 58, 138, 0.45)', stroke: '#60a5fa', text: '#93c5fd' },
  wardrobe: { fill: 'rgba(88, 28, 135, 0.45)', stroke: '#c084fc', text: '#e879f9' },
  hallway: { fill: 'rgba(120, 53, 15, 0.45)', stroke: '#fbbf24', text: '#fde047' },
  tvFurniture: { fill: 'rgba(3, 105, 161, 0.45)', stroke: '#38bdf8', text: '#7dd3fc' },
  linkageDoor: { fill: 'rgba(6, 95, 70, 0.45)', stroke: '#34d399', text: '#6ee7b7' },
};

export const ProjectScenePlan2D: React.FC<ProjectScenePlan2DProps> = ({
  document,
  onAutoAlign,
}) => {
  const boxes = useMemo(() => extractProjectBoxes(document), [document]);
  const collisions = useMemo(() => checkBoxesCollision(boxes), [boxes]);
  const collidingIds = useMemo(() => new Set(collisions.flat()), [collisions]);

  const bounds = useMemo(() => {
    if (boxes.length === 0) {
      return { minX: -500, maxX: 5000, minZ: -500, maxZ: 3000 };
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const b of boxes) {
      minX = Math.min(minX, b.xMm - 800);
      maxX = Math.max(maxX, b.xMm + b.widthMm + 800);
      minZ = Math.min(minZ, b.zMm - 800);
      maxZ = Math.max(maxZ, b.zMm + b.depthMm + 800);
    }
    return {
      minX: Math.min(-500, minX),
      maxX: Math.max(6000, maxX),
      minZ: Math.min(-500, minZ),
      maxZ: Math.max(4000, maxZ),
    };
  }, [boxes]);

  const viewWidth = bounds.maxX - bounds.minX;
  const viewHeight = bounds.maxZ - bounds.minZ;

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-zinc-900 border border-zinc-800 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-zinc-200 uppercase tracking-wide">
            Planimetria 2D e Skenës (Top-Down X/Z)
          </span>
          <span className="px-2 py-0.5 text-[10px] rounded bg-zinc-800 text-zinc-400 font-mono">
            Grid: 1m × 1m
          </span>
        </div>
        {onAutoAlign && (
          <button
            type="button"
            onClick={onAutoAlign}
            className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Auto-Rreshto Dhomat
          </button>
        )}
      </div>

      {collidingIds.size > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
          <span>Kujdes: Dy ose më shumë module mbivendosen në hapësirë. Përdorni &apos;Auto-Rreshto Dhomat&apos; ose rregulloni koordinatat X/Z.</span>
        </div>
      )}

      <div className="relative w-full h-48 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden">
        <svg
          viewBox={`${bounds.minX} ${bounds.minZ} ${viewWidth} ${viewHeight}`}
          className="w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <pattern id="grid1m" width="1000" height="1000" patternUnits="userSpaceOnUse">
              <path d="M 1000 0 L 0 0 0 1000" fill="none" stroke="#27272a" strokeWidth="25" />
            </pattern>
          </defs>
          <rect x={bounds.minX} y={bounds.minZ} width={viewWidth} height={viewHeight} fill="url(#grid1m)" />
          <line x1={0} y1={bounds.minZ} x2={0} y2={bounds.maxZ} stroke="#3f3f46" strokeWidth="40" />
          <line x1={bounds.minX} y1={0} x2={bounds.maxX} y2={0} stroke="#3f3f46" strokeWidth="40" />

          {boxes.map((b: BoundingBox2D) => {
            const isColliding = collidingIds.has(b.id);
            const style = VERTICAL_COLORS[b.vertical] || { fill: '#18181b', stroke: '#71717a', text: '#f4f4f5' };
            const strokeColor = isColliding ? '#ef4444' : style.stroke;
            const strokeWidth = isColliding ? 50 : 25;

            return (
              <g key={b.id} transform={`translate(${b.xMm}, ${b.zMm}) rotate(${b.rotationDeg})`}>
                <rect
                  x={0}
                  y={0}
                  width={b.widthMm}
                  height={b.depthMm}
                  rx={40}
                  fill={style.fill}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                />
                <line
                  x1={b.widthMm / 2}
                  y1={0}
                  x2={b.widthMm / 2}
                  y2={-150}
                  stroke={strokeColor}
                  strokeWidth={30}
                />
                <text
                  x={b.widthMm / 2}
                  y={b.depthMm / 2 - 40}
                  fill={style.text}
                  fontSize="120"
                  fontWeight="bold"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  {b.label}
                </text>
                <text
                  x={b.widthMm / 2}
                  y={b.depthMm / 2 + 100}
                  fill="#a1a1aa"
                  fontSize="85"
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  {Math.round(b.widthMm / 10)}cm × {Math.round(b.depthMm / 10)}cm (X:{Math.round(b.xMm)}, Z:{Math.round(b.zMm)})
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import type { PartSpec } from '../types/kitchen';
import type { CuttingPiece } from '../services/bomCalculator';
import { Layers, Maximize2, Minimize2 } from 'lucide-react';

export interface AssemblyModuleGroup {
  key: string;
  moduleId?: string;
  moduleIndex: number;
  moduleName: string;
  parts: PartSpec[];
}

interface ExplodedBox {
  id: string;
  sourcePartId: string;
  partName: string;
  role: string;
  stepNumber: number;
  stepLabel: string;
  dimensionsLabel: string;
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  dx: number;
  dy: number;
  dz: number;
  colors: {
    top: string;
    front: string;
    left: string;
    stroke: string;
  };
}

interface AssemblyPreview3DProps {
  bomCuttingList: CuttingPiece[];
  partSpecs?: PartSpec[];
  selectedModuleId?: string | null;
}

function getRoleStyle(role: string): {
  stepNumber: number;
  stepLabel: string;
  colors: { top: string; front: string; left: string; stroke: string };
} {
  switch (role) {
    case 'bottom':
      return {
        stepNumber: 1,
        stepLabel: 'Montoni fundin me anët e karkasës (Minifix / Tubolar)',
        colors: { top: '#3b82f6', front: '#2563eb', left: '#1d4ed8', stroke: '#93c5fd' },
      };
    case 'side':
    case 'partition':
      return {
        stepNumber: 1,
        stepLabel: 'Vendosni faqet anësore mbi bazë dhe fiksoni me vida/minifix',
        colors: { top: '#475569', front: '#334155', left: '#1e293b', stroke: '#94a3b8' },
      };
    case 'rail':
      return {
        stepNumber: 2,
        stepLabel: 'Lidheni karkasën lart me trarët mbështetës',
        colors: { top: '#38bdf8', front: '#0284c7', left: '#0369a1', stroke: '#7dd3fc' },
      };
    case 'back':
      return {
        stepNumber: 2,
        stepLabel: 'Fusni shpindën HDF 3mm në kanal nga mbrapa',
        colors: { top: '#64748b', front: '#475569', left: '#334155', stroke: '#cbd5e1' },
      };
    case 'shelf':
    case 'glass':
      return {
        stepNumber: 3,
        stepLabel: 'Vendosni raftet e brendshme mbi mbajtëset',
        colors: { top: '#10b981', front: '#059669', left: '#047857', stroke: '#6ee7b7' },
      };
    case 'drawer_front':
    case 'drawer_side':
    case 'drawer_back':
    case 'drawer_bottom':
      return {
        stepNumber: 3,
        stepLabel: 'Montoni shinat dhe kutitë/frontet e sirtarëve',
        colors: { top: '#f59e0b', front: '#d97706', left: '#b45309', stroke: '#fcd34d' },
      };
    case 'worktop':
    case 'waterfall_leg':
    case 'backsplash':
      return {
        stepNumber: 4,
        stepLabel: 'Vendosni dhe fiksoni pllakën e punës',
        colors: { top: '#a8a29e', front: '#78716c', left: '#57534e', stroke: '#e7e5e4' },
      };
    default:
      return {
        stepNumber: 4,
        stepLabel: 'Montoni dyert/frontet, menteshat dhe rregulloni fugat',
        colors: { top: '#8b5cf6', front: '#7c3aed', left: '#6d28d9', stroke: '#c4b5fd' },
      };
  }
}

export function buildAssemblyGroups(
  cuttingList: CuttingPiece[],
  partSpecs?: PartSpec[]
): AssemblyModuleGroup[] {
  if (partSpecs && partSpecs.length > 0) {
    const map = new Map<string, AssemblyModuleGroup>();
    for (const part of partSpecs) {
      // Skip global run-level worktop/plinth/backsplash/cornice so module preview stays focused on the cabinet
      if (
        part.moduleIndex === 0 ||
        part.role === 'worktop' ||
        part.role === 'plinth' ||
        part.role === 'backsplash' ||
        part.role === 'cornice'
      ) {
        continue;
      }
      const key = `${part.moduleId || part.moduleIndex}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          moduleId: part.moduleId,
          moduleIndex: part.moduleIndex,
          moduleName: part.moduleName,
          parts: [],
        });
      }
      map.get(key)!.parts.push(part);
    }
    const groups = Array.from(map.values()).sort((a, b) => a.moduleIndex - b.moduleIndex);
    if (groups.length > 0) return groups;
  }

  // Fallback synthesis from CuttingPiece[] when partSpecs are not provided
  const fallbackMap = new Map<number, AssemblyModuleGroup>();
  for (const item of cuttingList) {
    if (item.moduleIndex === 0) continue;
    if (!fallbackMap.has(item.moduleIndex)) {
      fallbackMap.set(item.moduleIndex, {
        key: `fallback_${item.moduleIndex}`,
        moduleIndex: item.moduleIndex,
        moduleName: item.moduleName,
        parts: [],
      });
    }
    const wCm = Math.max(4, item.widthMm / 10);
    const lCm = Math.max(4, item.lengthMm / 10);
    const tCm = Math.max(0.3, item.thicknessMm / 10);
    fallbackMap.get(item.moduleIndex)!.parts.push({
      id: item.id,
      moduleId: `mod_${item.moduleIndex}`,
      moduleIndex: item.moduleIndex,
      moduleName: item.moduleName,
      partName: item.partName,
      role: (item.role as PartSpec['role']) || 'panel',
      materialId: item.material,
      grain: 'vertical',
      thicknessMm: item.thicknessMm,
      lengthMm: item.lengthMm,
      widthMm: item.widthMm,
      quantity: item.quantity,
      edgeBandsMm: item.edgeBandsMm || { top: 0, bottom: 0, left: 0, right: 0, front: 0, back: 0 },
      boundsCm: { x: 0, y: 0, z: 10, w: wCm, d: tCm, h: lCm },
      operations: [],
      notes: item.notes,
    });
  }
  return Array.from(fallbackMap.values()).sort((a, b) => a.moduleIndex - b.moduleIndex);
}

function expandPartsToExplodedBoxes(parts: PartSpec[]): ExplodedBox[] {
  if (!parts.length) return [];

  const minX = Math.min(...parts.map((p) => p.boundsCm.x));
  const minZ = Math.min(...parts.map((p) => p.boundsCm.z));

  // Estimate module width and depth from parts
  const maxRight = Math.max(...parts.map((p) => p.boundsCm.x + p.boundsCm.w));
  const modW = Math.max(
    maxRight - minX,
    ...parts.map((p) =>
      p.role === 'bottom' || p.role === 'rail' ? p.boundsCm.w + 3.6 : p.boundsCm.w
    ),
    30
  );
  const modD = Math.max(
    ...parts.map((p) => (p.role === 'side' ? p.boundsCm.d : p.widthMm / 10)),
    35
  );

  // Use base y reference from carcass sides/bottom so doors sit cleanly at y = -1.8
  const carcassParts = parts.filter((p) => p.role === 'side' || p.role === 'bottom' || p.role === 'rail');
  const baseY = carcassParts.length
    ? Math.min(...carcassParts.map((p) => p.boundsCm.y))
    : Math.min(...parts.map((p) => p.boundsCm.y));

  const boxes: ExplodedBox[] = [];

  for (const part of parts) {
    const b = part.boundsCm;
    const lx = b.x - minX;
    const ly = b.y - baseY;
    const lz = b.z - minZ;
    const style = getRoleStyle(part.role);
    const dims = `${part.lengthMm}×${part.widthMm}×${part.thicknessMm} mm`;

    if (part.role === 'side' && part.quantity >= 2) {
      // Left and right sides
      boxes.push({
        id: `${part.id}_L`,
        sourcePartId: part.id,
        partName: `${part.partName} (Majtas)`,
        role: part.role,
        ...style,
        dimensionsLabel: dims,
        x: 0,
        y: ly,
        z: lz,
        w: b.w,
        d: b.d,
        h: b.h,
        dx: -16,
        dy: 0,
        dz: 0,
      });
      boxes.push({
        id: `${part.id}_R`,
        sourcePartId: part.id,
        partName: `${part.partName} (Djathtas)`,
        role: part.role,
        ...style,
        dimensionsLabel: dims,
        x: Math.max(b.w, modW - b.w),
        y: ly,
        z: lz,
        w: b.w,
        d: b.d,
        h: b.h,
        dx: 16,
        dy: 0,
        dz: 0,
      });
      continue;
    }

    if (part.role === 'rail' && part.quantity >= 2) {
      // Front & rear top stretchers
      boxes.push({
        id: `${part.id}_F`,
        sourcePartId: part.id,
        partName: `${part.partName} (Para)`,
        role: part.role,
        ...style,
        dimensionsLabel: dims,
        x: lx,
        y: 0,
        z: lz,
        w: b.w,
        d: b.d,
        h: b.h,
        dx: 0,
        dy: -6,
        dz: 14,
      });
      boxes.push({
        id: `${part.id}_B`,
        sourcePartId: part.id,
        partName: `${part.partName} (Pas)`,
        role: part.role,
        ...style,
        dimensionsLabel: dims,
        x: lx,
        y: Math.max(b.d, modD - b.d),
        z: lz,
        w: b.w,
        d: b.d,
        h: b.h,
        dx: 0,
        dy: 6,
        dz: 14,
      });
      continue;
    }

    if (part.role === 'bottom' && part.quantity >= 2) {
      // Bottom & top deck (tall modules)
      boxes.push({
        id: `${part.id}_bot`,
        sourcePartId: part.id,
        partName: `${part.partName} (Poshtë)`,
        role: part.role,
        ...style,
        dimensionsLabel: dims,
        x: lx,
        y: ly,
        z: lz,
        w: b.w,
        d: b.d,
        h: b.h,
        dx: 0,
        dy: 0,
        dz: -10,
      });
      const maxH = Math.max(...parts.map((p) => p.boundsCm.z + p.boundsCm.h - minZ), 72);
      boxes.push({
        id: `${part.id}_top`,
        sourcePartId: part.id,
        partName: `${part.partName} (Sipër)`,
        role: part.role,
        ...style,
        dimensionsLabel: dims,
        x: lx,
        y: ly,
        z: Math.max(0, maxH - b.h),
        w: b.w,
        d: b.d,
        h: b.h,
        dx: 0,
        dy: 0,
        dz: 14,
      });
      continue;
    }

    if ((part.role === 'shelf' || part.role === 'glass') && part.quantity > 1) {
      const spanZ = Math.max(20, b.h > 10 ? b.h : 56);
      for (let i = 0; i < part.quantity; i += 1) {
        const shelfZ = lz + (spanZ / (part.quantity + 1)) * (i + 1);
        boxes.push({
          id: `${part.id}_sh_${i}`,
          sourcePartId: part.id,
          partName: `${part.partName} #${i + 1}`,
          role: part.role,
          ...style,
          dimensionsLabel: dims,
          x: lx,
          y: ly,
          z: shelfZ,
          w: b.w,
          d: b.d,
          h: Math.max(1.2, b.h),
          dx: 0,
          dy: -10,
          dz: (i - (part.quantity - 1) / 2) * 3,
        });
      }
      continue;
    }

    if (part.role === 'drawer_front' && part.quantity >= 1) {
      const gap = 0.4;
      const eachH = (b.h - gap * (part.quantity - 1)) / part.quantity;
      for (let i = 0; i < part.quantity; i += 1) {
        boxes.push({
          id: `${part.id}_df_${i}`,
          sourcePartId: part.id,
          partName: `${part.partName} #${i + 1}`,
          role: part.role,
          ...style,
          dimensionsLabel: dims,
          x: lx,
          y: ly,
          z: lz + i * (eachH + gap),
          w: b.w,
          d: b.d,
          h: eachH,
          dx: 0,
          dy: -24 - i * 2,
          dz: 0,
        });
      }
      continue;
    }

    if (part.role === 'panel' && part.quantity === 2 && part.id.includes('_doors')) {
      const halfW = (b.w - 0.3) / 2;
      boxes.push({
        id: `${part.id}_dL`,
        sourcePartId: part.id,
        partName: `${part.partName} (Majtas)`,
        role: part.role,
        ...style,
        dimensionsLabel: dims,
        x: lx,
        y: ly,
        z: lz,
        w: halfW,
        d: b.d,
        h: b.h,
        dx: -4,
        dy: -24,
        dz: 0,
      });
      boxes.push({
        id: `${part.id}_dR`,
        sourcePartId: part.id,
        partName: `${part.partName} (Djathtas)`,
        role: part.role,
        ...style,
        dimensionsLabel: dims,
        x: lx + halfW + 0.3,
        y: ly,
        z: lz,
        w: halfW,
        d: b.d,
        h: b.h,
        dx: 4,
        dy: -24,
        dz: 0,
      });
      continue;
    }

    // Default single box
    let dx = 0;
    let dy = 0;
    let dz = 0;
    if (part.role === 'back') dy = 20;
    else if (part.role === 'bottom') dz = -10;
    else if (part.role === 'panel') dy = -22;
    else if (part.role === 'drawer_back' || part.role === 'drawer_bottom' || part.role === 'drawer_side') dy = -12;

    boxes.push({
      id: part.id,
      sourcePartId: part.id,
      partName: part.partName,
      role: part.role,
      ...style,
      dimensionsLabel: dims,
      x: lx,
      y: ly,
      z: lz,
      w: Math.max(0.6, b.w),
      d: Math.max(0.6, b.d),
      h: Math.max(0.6, b.h),
      dx,
      dy,
      dz,
    });
  }

  return boxes;
}

const COS30 = Math.cos(Math.PI / 6); // ~0.866
const SIN30 = 0.5;

function isoProject(x: number, y: number, z: number, scale: number, originX: number, originY: number) {
  return {
    sx: originX + (x - y) * COS30 * scale,
    sy: originY - (x + y) * SIN30 * scale - z * scale,
  };
}

export const AssemblyPreview3D: React.FC<AssemblyPreview3DProps> = ({
  bomCuttingList,
  partSpecs,
  selectedModuleId,
}) => {
  const groups = useMemo(() => buildAssemblyGroups(bomCuttingList, partSpecs), [bomCuttingList, partSpecs]);

  const defaultKey = useMemo(() => {
    if (selectedModuleId) {
      const match = groups.find((g) => g.moduleId === selectedModuleId);
      if (match) return match.key;
    }
    return groups[0]?.key ?? '';
  }, [groups, selectedModuleId]);

  const [chosenKey, setChosenKey] = useState<string>('');
  const [explodePct, setExplodePct] = useState<number>(55);
  const [highlightedSourceId, setHighlightedSourceId] = useState<string | null>(null);

  const activeGroup = groups.find((g) => g.key === (chosenKey || defaultKey)) || groups[0] || null;
  const rawBoxes = useMemo(
    () => (activeGroup ? expandPartsToExplodedBoxes(activeGroup.parts) : []),
    [activeGroup]
  );

  const explodeRatio = explodePct / 100;

  // Apply explode offset & compute bounding box for SVG auto-fit
  const { sortedBoxes, viewBox, guideLines } = useMemo(() => {
    const exploded = rawBoxes.map((box) => {
      const ex = box.x + box.dx * explodeRatio;
      const ey = box.y + box.dy * explodeRatio;
      const ez = box.z + box.dz * explodeRatio;
      return {
        ...box,
        ex,
        ey,
        ez,
        // Painter's depth: back (+y) and right (+x) and lower (-z) paint first
        depthOrder: ex + box.w / 2 + (ey + box.d / 2) - (ez + box.h / 2) * 0.45,
      };
    });

    const sorted = [...exploded].sort((a, b) => b.depthOrder - a.depthOrder);

    const scale = 2.6;
    const pts: Array<{ sx: number; sy: number }> = [];
    for (const b of sorted) {
      const corners = [
        [b.ex, b.ey, b.ez],
        [b.ex + b.w, b.ey, b.ez],
        [b.ex, b.ey + b.d, b.ez],
        [b.ex + b.w, b.ey + b.d, b.ez],
        [b.ex, b.ey, b.ez + b.h],
        [b.ex + b.w, b.ey, b.ez + b.h],
        [b.ex, b.ey + b.d, b.ez + b.h],
        [b.ex + b.w, b.ey + b.d, b.ez + b.h],
      ];
      for (const [cx, cy, cz] of corners) {
        pts.push(isoProject(cx, cy, cz, scale, 0, 0));
      }
    }

    const guides = explodeRatio > 0.05
      ? sorted
          .filter((b) => Math.abs(b.dx) + Math.abs(b.dy) + Math.abs(b.dz) > 1)
          .map((b) => {
            const pFrom = isoProject(b.x + b.w / 2, b.y + b.d / 2, b.z + b.h / 2, scale, 0, 0);
            const pTo = isoProject(b.ex + b.w / 2, b.ey + b.d / 2, b.ez + b.h / 2, scale, 0, 0);
            return { id: b.id, x1: pFrom.sx, y1: pFrom.sy, x2: pTo.sx, y2: pTo.sy };
          })
      : [];

    if (!pts.length) {
      return { sortedBoxes: sorted, viewBox: '-220 -220 440 340', guideLines: guides };
    }
    const pad = 28;
    const minSx = Math.min(...pts.map((p) => p.sx)) - pad;
    const maxSx = Math.max(...pts.map((p) => p.sx)) + pad;
    const minSy = Math.min(...pts.map((p) => p.sy)) - pad;
    const maxSy = Math.max(...pts.map((p) => p.sy)) + pad;
    return {
      sortedBoxes: sorted,
      viewBox: `${minSx.toFixed(1)} ${minSy.toFixed(1)} ${Math.max(180, maxSx - minSx).toFixed(1)} ${Math.max(140, maxSy - minSy).toFixed(1)}`,
      guideLines: guides,
    };
  }, [rawBoxes, explodeRatio]);

  if (!activeGroup) {
    return (
      <div className="p-8 text-center text-xs text-zinc-400 border border-zinc-800 rounded-lg bg-zinc-950/60">
        Nuk ka module aktive për të gjeneruar pamjen 3D të montimit. Shtoni të paktën një modul në konfigurim.
      </div>
    );
  }

  const orderedSteps = [...activeGroup.parts].sort((a, b) => {
    const sa = getRoleStyle(a.role).stepNumber;
    const sb = getRoleStyle(b.role).stepNumber;
    return sa - sb;
  });

  return (
    <div className="space-y-4">
      {/* Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-zinc-950 border border-zinc-800 rounded-lg">
        <div className="flex items-center gap-2 flex-wrap">
          <label htmlFor="assembly-module-select" className="text-xs font-medium text-zinc-400">
            Moduli i Zgjedhur:
          </label>
          <select
            id="assembly-module-select"
            value={activeGroup.key}
            onChange={(e) => {
              setChosenKey(e.target.value);
              setHighlightedSourceId(null);
            }}
            className="bg-zinc-900 border border-zinc-700 rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-100 focus:outline-none focus:border-blue-500"
          >
            {groups.map((g) => (
              <option key={g.key} value={g.key}>
                #{g.moduleIndex} — {g.moduleName} ({g.parts.length} pjesë)
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="assembly-explode-range" className="text-xs text-zinc-400 font-mono">
            Hapja 3D: <strong className="text-blue-400">{explodePct}%</strong>
          </label>
          <input
            id="assembly-explode-range"
            type="range"
            min={0}
            max={100}
            step={5}
            value={explodePct}
            onChange={(e) => setExplodePct(Number(e.target.value))}
            className="w-28 accent-blue-500 cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setExplodePct((p) => (p > 0 ? 0 : 55))}
            className="flex items-center gap-1 px-2.5 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-200 transition-colors cursor-pointer"
          >
            {explodePct > 0 ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Mblidh</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-blue-400" />
                <span>Shpërnda</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3D Isometric Visual Preview + Step-by-step Part Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-zinc-950 border border-zinc-800 rounded-lg p-3 flex flex-col">
          <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
            <span className="flex items-center gap-1.5 font-medium text-zinc-200">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Pamja Izometrike 3D e Montimit — #{activeGroup.moduleIndex} {activeGroup.moduleName}</span>
            </span>
            <span className="font-mono text-[11px] text-zinc-500">SVG 3D Projection</span>
          </div>

          <div className="flex-1 min-h-[300px] flex items-center justify-center rounded border border-zinc-800/80 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px] overflow-hidden">
            <svg
              role="img"
              aria-label={`Pamja 3D e montimit për ${activeGroup.moduleName}`}
              viewBox={viewBox}
              className="w-full h-[320px] select-none"
            >
              {/* Exploded alignment guide lines */}
              {guideLines.map((g) => (
                <line
                  key={`guide_${g.id}`}
                  x1={g.x1}
                  y1={g.y1}
                  x2={g.x2}
                  y2={g.y2}
                  stroke="#38bdf8"
                  strokeWidth="0.9"
                  strokeDasharray="3 3"
                  opacity="0.45"
                />
              ))}

              {/* 3D Isometric Cuboids */}
              {sortedBoxes.map((b) => {
                const s = 2.6;
                const p000 = isoProject(b.ex, b.ey, b.ez, s, 0, 0);
                const p100 = isoProject(b.ex + b.w, b.ey, b.ez, s, 0, 0);
                const p010 = isoProject(b.ex, b.ey + b.d, b.ez, s, 0, 0);
                const p001 = isoProject(b.ex, b.ey, b.ez + b.h, s, 0, 0);
                const p101 = isoProject(b.ex + b.w, b.ey, b.ez + b.h, s, 0, 0);
                const p011 = isoProject(b.ex, b.ey + b.d, b.ez + b.h, s, 0, 0);
                const p111 = isoProject(b.ex + b.w, b.ey + b.d, b.ez + b.h, s, 0, 0);

                const isHighlighted = highlightedSourceId === b.sourcePartId;
                const isDimmed = Boolean(highlightedSourceId && !isHighlighted);

                const topPoints = `${p001.sx},${p001.sy} ${p101.sx},${p101.sy} ${p111.sx},${p111.sy} ${p011.sx},${p011.sy}`;
                const frontPoints = `${p000.sx},${p000.sy} ${p100.sx},${p100.sy} ${p101.sx},${p101.sy} ${p001.sx},${p001.sy}`;
                const leftPoints = `${p000.sx},${p000.sy} ${p010.sx},${p010.sy} ${p011.sx},${p011.sy} ${p001.sx},${p001.sy}`;

                return (
                  <g
                    key={b.id}
                    data-part-id={b.sourcePartId}
                    opacity={isDimmed ? 0.28 : 0.96}
                    className="cursor-pointer transition-opacity"
                    onMouseEnter={() => setHighlightedSourceId(b.sourcePartId)}
                    onMouseLeave={() => setHighlightedSourceId(null)}
                    onClick={() =>
                      setHighlightedSourceId((prev) => (prev === b.sourcePartId ? null : b.sourcePartId))
                    }
                  >
                    <polygon
                      points={leftPoints}
                      fill={b.colors.left}
                      stroke={isHighlighted ? '#facc15' : b.colors.stroke}
                      strokeWidth={isHighlighted ? 1.8 : 0.8}
                      strokeLinejoin="round"
                    />
                    <polygon
                      points={frontPoints}
                      fill={b.colors.front}
                      stroke={isHighlighted ? '#facc15' : b.colors.stroke}
                      strokeWidth={isHighlighted ? 1.8 : 0.8}
                      strokeLinejoin="round"
                    />
                    <polygon
                      points={topPoints}
                      fill={b.colors.top}
                      stroke={isHighlighted ? '#facc15' : b.colors.stroke}
                      strokeWidth={isHighlighted ? 1.8 : 0.8}
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Step-by-Step Assembly Sequence */}
        <div className="lg:col-span-5 bg-zinc-950 border border-zinc-800 rounded-lg p-3 flex flex-col">
          <h3 className="text-xs font-semibold text-zinc-200 mb-2">
            Hapat e Montimit & Përbërësit ({orderedSteps.length})
          </h3>
          <div className="space-y-1.5 overflow-y-auto max-h-[320px] pr-1">
            {orderedSteps.map((part) => {
              const meta = getRoleStyle(part.role);
              const isSelected = highlightedSourceId === part.id;
              return (
                <button
                  key={part.id}
                  type="button"
                  onMouseEnter={() => setHighlightedSourceId(part.id)}
                  onMouseLeave={() => setHighlightedSourceId(null)}
                  onClick={() => setHighlightedSourceId((prev) => (prev === part.id ? null : part.id))}
                  className={`w-full text-left p-2 rounded-md border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-zinc-900 border-amber-400/70'
                      : 'bg-zinc-900/50 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: meta.colors.top }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-medium text-zinc-100 truncate">
                        Hapi {meta.stepNumber}: {part.partName}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-blue-400 shrink-0">
                      {part.quantity}×
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-zinc-400">
                    <span className="truncate">{meta.stepLabel}</span>
                    <span className="font-mono shrink-0 text-zinc-300">
                      {part.lengthMm}×{part.widthMm}×{part.thicknessMm}mm
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  CAD_2D_STANDARD,
  Cad2dLegendItemSpec,
  DEFAULT_CABINET_LEGEND_ITEMS,
  computeDoorSwingArcPath,
} from '../../services/cad2dStandard';

interface CadSvgDefsProps {
  worktopWoodMode?: boolean;
  includeLedGlowFilter?: boolean;
}

/**
 * Përkufizime të unifikuara SVG (<defs>) kompatibël me eksportin White-Mode PDF (`svgVectorPdf.ts`).
 */
export const CadSvgDefs: React.FC<CadSvgDefsProps> = ({
  worktopWoodMode = false,
  includeLedGlowFilter = false,
}) => (
  <defs>
    <pattern id="wallBrickHatch" width="16" height="12" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="16" y2="0" stroke="#334155" strokeWidth="0.8" />
      <line x1="0" y1="6" x2="16" y2="6" stroke="#334155" strokeWidth="0.8" />
      <line x1="8" y1="0" x2="8" y2="6" stroke="#334155" strokeWidth="0.8" />
      <line x1="0" y1="6" x2="0" y2="12" stroke="#334155" strokeWidth="0.8" />
      <line x1="16" y1="6" x2="16" y2="12" stroke="#334155" strokeWidth="0.8" />
    </pattern>

    <pattern id="panelHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="8" stroke="#475569" strokeWidth="1" opacity="0.6" />
    </pattern>

    <pattern id="cadHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="8" stroke="#334155" strokeWidth="1" opacity="0.45" />
    </pattern>

    <pattern id="glassHatch" width="12" height="12" patternTransform="rotate(25 0 0)" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="0" y2="12" stroke="#0284c7" strokeWidth="1" opacity="0.35" />
    </pattern>

    <pattern id="quartzHatch" width="6" height="6" patternUnits="userSpaceOnUse">
      <rect width="6" height="6" fill={worktopWoodMode ? '#5c4033' : '#1e293b'} />
      <circle cx="2" cy="2" r="0.8" fill="#94a3b8" opacity="0.6" />
      <circle cx="5" cy="4" r="0.8" fill="#cbd5e1" opacity="0.7" />
    </pattern>

    <pattern id="grid-dots" width="20" height="20" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="0.8" fill="#27272a" />
    </pattern>

    <marker
      id="arrow-cad"
      viewBox="0 0 10 10"
      refX="5"
      refY="5"
      markerWidth="6"
      markerHeight="6"
      orient="auto-start-reverse"
    >
      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#38bdf8" />
    </marker>
    <marker
      id="arrow-green"
      viewBox="0 0 10 10"
      refX="5"
      refY="5"
      markerWidth="6"
      markerHeight="6"
      orient="auto-start-reverse"
    >
      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#10b981" />
    </marker>
    <marker
      id="arrow-amber"
      viewBox="0 0 10 10"
      refX="5"
      refY="5"
      markerWidth="6"
      markerHeight="6"
      orient="auto-start-reverse"
    >
      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#f59e0b" />
    </marker>

    <linearGradient id="ledSideLight" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#fef08a" stopOpacity="0.8" />
      <stop offset="40%" stopColor="#fef08a" stopOpacity="0.35" />
      <stop offset="100%" stopColor="#fef9c3" stopOpacity="0.0" />
    </linearGradient>
    <linearGradient id="ledGradient" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="#fef08a" stopOpacity="0.85" />
      <stop offset="30%" stopColor="#fde047" stopOpacity="0.35" />
      <stop offset="100%" stopColor="#fef9c3" stopOpacity="0.0" />
    </linearGradient>
    <linearGradient id="ovenNicheInterior" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#1e293b" />
      <stop offset="50%" stopColor="#0f172a" />
      <stop offset="100%" stopColor="#090d16" />
    </linearGradient>
    <pattern id="brushedMetal" width="4" height="4" patternUnits="userSpaceOnUse">
      <line x1="0" y1="0" x2="4" y2="4" stroke="#475569" strokeWidth="0.6" opacity="0.5" />
    </pattern>

    {includeLedGlowFilter && (
      <filter id="ledGlow" x="-20%" y="-20%" width="140%" height="180%">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    )}
  </defs>
);

interface CadModuleSelectorChipItem {
  id: string;
  label: string;
}

interface CadModuleSideSelectorProps {
  x: number;
  y: number;
  items: CadModuleSelectorChipItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  chipWidth?: number;
  gap?: number;
  maxPerRow?: number;
  testId?: string;
}

export const CadModuleSideSelector: React.FC<CadModuleSideSelectorProps> = ({
  x,
  y,
  items,
  selectedId,
  onSelect,
  chipWidth = 92,
  gap = 6,
  maxPerRow = 6,
  testId,
}) => {
  if (items.length === 0) return null;
  return (
    <g transform={`translate(${x}, ${y})`} data-testid={testId}>
      {items.map((item, idx) => {
        const col = idx % maxPerRow;
        const row = Math.floor(idx / maxPerRow);
        const cx = col * (chipWidth + gap);
        const cy = row * 20;
        const active = item.id === selectedId;
        return (
          <g
            key={item.id}
            transform={`translate(${cx}, ${cy})`}
            onClick={() => onSelect(item.id)}
            className="cursor-pointer"
            role="button"
            aria-label={`Zgjidh modulin ${item.label}`}
          >
            <rect
              x={0}
              y={-10}
              width={chipWidth}
              height={16}
              rx={3}
              fill={active ? '#0284c7' : '#18181b'}
              data-print-fill={active ? '#dbeafe' : '#f8fafc'}
              stroke={active ? '#38bdf8' : '#3f3f46'}
              strokeWidth={active ? 1.2 : 0.9}
            />
            <text
              x={chipWidth / 2}
              y={1}
              textAnchor="middle"
              fill={active ? '#ffffff' : '#f4f4f5'}
              fontSize="8.5"
              fontFamily="monospace"
            >
              {item.label}
            </text>
          </g>
        );
      })}
    </g>
  );
};

interface CadWallAndFloorDatumProps {
  wallX: number;
  floorY: number;
  ceilingY: number;
  wallThicknessPx?: number;
  lineLeftPadPx?: number;
  lineRightX: number;
  ceilingLabel?: string;
  floorLabel?: string;
  wallSurfaceStroke?: string;
}

export const CadWallAndFloorDatum: React.FC<CadWallAndFloorDatumProps> = ({
  wallX,
  floorY,
  ceilingY,
  wallThicknessPx = 22,
  lineLeftPadPx = 60,
  lineRightX,
  ceilingLabel,
  floorLabel,
  wallSurfaceStroke = '#64748b',
}) => {
  const topY = Math.min(ceilingY - 8, floorY - 40);
  const wallH = Math.max(20, floorY - topY);
  return (
    <g>
      <line
        x1={wallX - lineLeftPadPx}
        y1={ceilingY}
        x2={lineRightX}
        y2={ceilingY}
        stroke={CAD_2D_STANDARD.palette.ceilingStroke}
        strokeDasharray="6 4"
        strokeWidth={1}
      />
      {ceilingLabel && (
        <text x={lineRightX - 8} y={ceilingY - 5} textAnchor="end" fill="#71717a" fontSize="9" fontFamily="monospace">
          {ceilingLabel}
        </text>
      )}
      <line
        x1={wallX - lineLeftPadPx}
        y1={floorY}
        x2={lineRightX}
        y2={floorY}
        stroke={CAD_2D_STANDARD.palette.floorStroke}
        strokeWidth={1.8}
      />
      {floorLabel && (
        <text x={lineRightX - 8} y={floorY - 4} textAnchor="end" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
          {floorLabel}
        </text>
      )}
      <rect
        x={wallX - wallThicknessPx}
        y={topY}
        width={wallThicknessPx}
        height={wallH}
        fill="#1f2937"
        data-print-fill="#f1f5f9"
        stroke="#52525b"
        strokeWidth={1}
      />
      <rect
        x={wallX - wallThicknessPx}
        y={topY}
        width={wallThicknessPx}
        height={wallH}
        fill="url(#wallBrickHatch)"
        opacity={0.55}
      />
      <line x1={wallX} y1={topY} x2={wallX} y2={floorY} stroke={wallSurfaceStroke} strokeWidth={2} />
    </g>
  );
};

interface CadDoorSwingPlanProps {
  x: number;
  y: number;
  leafWidthPx: number;
  thicknessPx: number;
  hingeX: number;
  isLeftDoor: boolean;
  fillColor: string;
  strokeColor?: string;
  arcColor?: string;
  openLeafColor?: string;
  depthSign?: 1 | -1;
  handleBoxPx?: { cx: number; width: number; isRecessed?: boolean } | null;
}

export const CadDoorSwingPlan: React.FC<CadDoorSwingPlanProps> = ({
  x,
  y,
  leafWidthPx,
  thicknessPx,
  hingeX,
  isLeftDoor,
  fillColor,
  strokeColor = '#e4e4e7',
  arcColor = CAD_2D_STANDARD.palette.swingArcStroke,
  openLeafColor = CAD_2D_STANDARD.palette.openLeafStroke,
  depthSign = 1,
  handleBoxPx,
}) => {
  const frontY = depthSign === 1 ? y + thicknessPx : y;
  const swing = computeDoorSwingArcPath({
    hingeX,
    frontY,
    leafW: leafWidthPx,
    isLeftDoor,
    depthSign,
  });
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={Math.max(4, leafWidthPx)}
        height={Math.max(2, thicknessPx)}
        fill={fillColor}
        fillOpacity={0.82}
        stroke={strokeColor}
        strokeWidth={0.9}
      />
      {handleBoxPx && (
        <rect
          x={handleBoxPx.cx - Math.max(1.5, handleBoxPx.width / 2)}
          y={depthSign === 1 ? frontY : frontY - 2.6}
          width={Math.max(3, handleBoxPx.width)}
          height={handleBoxPx.isRecessed ? 1.6 : 2.6}
          rx={0.8}
          fill={CAD_2D_STANDARD.palette.handleAccent}
        />
      )}
      <line
        x1={swing.openLine.x1}
        y1={swing.openLine.y1}
        x2={swing.openLine.x2}
        y2={swing.openLine.y2}
        stroke={openLeafColor}
        strokeWidth={0.9}
        strokeDasharray="3 2"
        opacity={0.75}
      />
      <path
        d={swing.arcPath}
        fill="none"
        stroke={arcColor}
        strokeWidth={1}
        strokeDasharray="4 3"
        opacity={0.78}
      />
    </g>
  );
};

interface CadSlidingRailPlanProps {
  x: number;
  y: number;
  widthPx: number;
  doorCount: number;
  thicknessPx: number;
  fillColor: string;
}

export const CadSlidingRailPlan: React.FC<CadSlidingRailPlanProps> = ({
  x,
  y,
  widthPx,
  doorCount,
  thicknessPx,
  fillColor,
}) => {
  const trackCount = doorCount >= 3 ? 3 : 2;
  const leafCount = Math.max(2, doorCount);
  const trackGap = Math.max(4, thicknessPx + 1.5);
  const leafW = (widthPx + (leafCount - 1) * 4) / leafCount;
  return (
    <g data-testid="top-sliding-rails">
      {Array.from({ length: trackCount }).map((_, ti) => {
        const ty = y + ti * trackGap;
        return (
          <line
            key={`rail-${ti}`}
            x1={x}
            y1={ty}
            x2={x + widthPx}
            y2={ty}
            stroke="#475569"
            strokeWidth={1}
            strokeDasharray="4 2"
          />
        );
      })}
      {Array.from({ length: leafCount }).map((_, li) => {
        const trackIdx = li % trackCount;
        const lx = x + li * ((widthPx - leafW) / Math.max(1, leafCount - 1));
        const ly = y + trackIdx * trackGap - thicknessPx / 2;
        return (
          <g key={`sleaf-${li}`}>
            <rect
              x={lx}
              y={ly}
              width={Math.max(8, leafW)}
              height={Math.max(2.5, thicknessPx)}
              fill={fillColor}
              fillOpacity={0.85}
              stroke="#38bdf8"
              strokeWidth={0.9}
            />
            <text
              x={lx + leafW / 2}
              y={ly + thicknessPx + 8}
              textAnchor="middle"
              fill="#7dd3fc"
              fontSize="8"
              fontFamily="monospace"
            >
              {li % 2 === 0 ? '→' : '←'}
            </text>
          </g>
        );
      })}
    </g>
  );
};

interface CadDrawerBoxPlanProps {
  boxX: number;
  boxY: number;
  boxW: number;
  boxD: number;
  frontX: number;
  frontY: number;
  frontW: number;
  pullOutPx: number;
  accentColor?: string;
}

export const CadDrawerBoxPlan: React.FC<CadDrawerBoxPlanProps> = ({
  boxX,
  boxY,
  boxW,
  boxD,
  frontX,
  frontY,
  frontW,
  pullOutPx,
  accentColor = CAD_2D_STANDARD.palette.drawerAccent,
}) => (
  <g>
    <rect
      x={boxX}
      y={boxY}
      width={Math.max(4, boxW)}
      height={Math.max(4, boxD)}
      fill="none"
      stroke={accentColor}
      strokeWidth={1}
      strokeDasharray="3 2"
    />
    <rect
      x={frontX}
      y={frontY}
      width={Math.max(4, frontW)}
      height={Math.max(6, pullOutPx)}
      fill={accentColor}
      fillOpacity={0.08}
      stroke={accentColor}
      strokeWidth={0.8}
      strokeDasharray="2 3"
    />
  </g>
);

interface CadHangingRodPlanProps {
  x1: number;
  x2: number;
  y: number;
  isPullOutShallow?: boolean;
  testId?: string;
}

export const CadHangingRodPlan: React.FC<CadHangingRodPlanProps> = ({
  x1,
  x2,
  y,
  isPullOutShallow = false,
  testId = 'top-hanging-rod',
}) => {
  const span = Math.max(4, x2 - x1);
  return (
    <g data-testid={testId}>
      <rect x={x1} y={y - 3} width={2.2} height={6} fill="#94a3b8" />
      <rect x={x2 - 2.2} y={y - 3} width={2.2} height={6} fill="#94a3b8" />
      <line
        x1={x1 + 1}
        y1={y}
        x2={x2 - 1}
        y2={y}
        stroke={CAD_2D_STANDARD.palette.hangingRodStroke}
        strokeWidth={2.6}
        strokeDasharray={isPullOutShallow ? '5 2' : undefined}
      />
      {[0.3, 0.5, 0.7].map((frac, hi) => (
        <line
          key={hi}
          x1={x1 + span * frac}
          y1={y - 6}
          x2={x1 + span * frac}
          y2={y + 6}
          stroke={CAD_2D_STANDARD.palette.hangingSilhouetteStroke}
          strokeWidth={0.9}
          opacity={0.7}
        />
      ))}
    </g>
  );
};

interface CadHangingRodSideSectionProps {
  rx: number;
  ry: number;
  hangerHalfPx: number;
  calloutEndX: number;
  label: string;
  testId?: string;
}

export const CadHangingRodSideSection: React.FC<CadHangingRodSideSectionProps> = ({
  rx,
  ry,
  hangerHalfPx,
  calloutEndX,
  label,
  testId = 'side-hanging-rod-section',
}) => (
  <g data-testid={testId}>
    <circle cx={rx} cy={ry} r={3.2} fill="#e2e8f0" stroke="#38bdf8" strokeWidth={1.6} />
    <circle cx={rx} cy={ry} r={1.4} fill="#09090b" />
    <path
      d={`M ${rx} ${ry + 3} L ${rx - hangerHalfPx} ${ry + 18} L ${rx + hangerHalfPx} ${ry + 18} Z`}
      fill="none"
      stroke="#7dd3fc"
      strokeWidth={1.1}
      strokeDasharray="3 2"
    />
    <line x1={rx + 4} y1={ry} x2={calloutEndX} y2={ry} stroke="#38bdf8" strokeWidth={0.8} strokeDasharray="2 2" />
    <text x={calloutEndX + 4} y={ry + 3} fill="#7dd3fc" fontSize="9" fontFamily="monospace">
      {label}
    </text>
  </g>
);

interface CadLegendStripProps {
  x: number;
  y: number;
  items?: Cad2dLegendItemSpec[];
  spacingPx?: number;
}

export const CadLegendStrip: React.FC<CadLegendStripProps> = ({
  x,
  y,
  items = DEFAULT_CABINET_LEGEND_ITEMS,
  spacingPx = 190,
}) => (
  <g transform={`translate(${x}, ${y})`} data-testid="cad-legend-strip">
    {items.map((item, idx) => {
      const ix = idx * spacingPx;
      return (
        <g key={item.id} transform={`translate(${ix}, 0)`}>
          {item.kind === 'line' && (
            <line x1={0} y1={0} x2={22} y2={0} stroke={item.color} strokeWidth={2.5} />
          )}
          {item.kind === 'dashedLine' && (
            <line x1={0} y1={0} x2={22} y2={0} stroke={item.color} strokeWidth={1.4} strokeDasharray="4 3" />
          )}
          {item.kind === 'arc' && (
            <path d="M 4 4 A 10 10 0 0 1 14 -6" fill="none" stroke={item.color} strokeWidth={1.2} strokeDasharray="3 2" />
          )}
          {item.kind === 'dashedRect' && (
            <rect x={4} y={-5} width={14} height={9} fill="none" stroke={item.color} strokeWidth={1} strokeDasharray="2 2" />
          )}
          {item.kind === 'solidRect' && (
            <rect x={8} y={-5} width={5} height={9} fill={item.color} opacity={0.8} />
          )}
          {item.kind === 'circle' && (
            <circle cx={11} cy={0} r={4} fill="none" stroke={item.color} strokeWidth={1.4} />
          )}
          <text x={28} y={3} fill="#a1a1aa" fontSize="9.5" fontFamily="monospace">
            {item.label}
          </text>
        </g>
      );
    })}
  </g>
);

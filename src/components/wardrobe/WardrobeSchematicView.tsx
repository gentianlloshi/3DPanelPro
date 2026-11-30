/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CABINET_MATERIALS } from '../../types/kitchen';
import {
  WARDROBE_MODULE_METAS,
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeConfig,
  WardrobeModule,
  getEffectiveModuleBays,
  getModuleTopBoxTotalCm,
  isWardrobeCompositeKind,
} from '../../types/wardrobe';
import {
  CAD_2D_STANDARD,
  DEFAULT_CABINET_LEGEND_ITEMS,
  computeNonClippingSvgHeight,
  computeUniformShelfPositions,
} from '../../services/cad2dStandard';
import { export2dSvgToPdf } from '../../services/pdfExport';
import { WardrobeThreeView } from './WardrobeThreeView';
import { UnifiedHandlePreview3D } from '../preview/UnifiedHandlePreview3D';
import {
  collectWardrobePanelAndHandleSpecs,
  buildWardrobeGhostCarcass,
} from '../../services/wardrobeHandleHelpers';
import { ErrorBoundary } from '../ErrorBoundary';
import {
  CadDoorSwingPlan,
  CadDrawerBoxPlan,
  CadHangingRodPlan,
  CadHangingRodSideSection,
  CadLegendStrip,
  CadModuleSideSelector,
  CadSlidingRailPlan,
  CadSvgDefs,
  CadWallAndFloorDatum,
} from '../cad/Cad2dPrimitives';
import {
  Eye,
  EyeOff,
  FileDown,
  Layers,
  Box,
  ArrowUpFromLine,
  Scissors,
  Sparkles,
  PanelRightClose,
  PanelRightOpen,
  Grid3x3,
  Sun,
} from 'lucide-react';

interface WardrobeSchematicViewProps {
  config: WardrobeConfig;
  selectedId: string | null;
  onSelectModule: (id: string | null) => void;
  fitPreviewActive?: boolean;
  doorsHidden?: boolean;
  doorsOpen?: boolean;
  onToggleDoorsHidden?: (next: boolean) => void;
  onToggleDoorsOpen?: (next: boolean) => void;
  isInspectorOpen?: boolean;
  onToggleInspector?: () => void;
  export2dPdfRef?: React.MutableRefObject<(() => Promise<void>) | null>;
}

const WARDROBE_TOP_LEGEND = [
  ...DEFAULT_CABINET_LEGEND_ITEMS,
  {
    id: 'sliding',
    kind: 'dashedLine' as const,
    color: '#7dd3fc',
    label: 'Shina rrëshqitëse 2/3-katëshe',
  },
];

export const WardrobeSchematicView: React.FC<WardrobeSchematicViewProps> = ({
  config,
  selectedId,
  onSelectModule,
  fitPreviewActive = false,
  doorsHidden: controlledDoorsHidden,
  doorsOpen: controlledDoorsOpen,
  onToggleDoorsHidden,
  onToggleDoorsOpen,
  isInspectorOpen = true,
  onToggleInspector,
  export2dPdfRef,
}) => {
  const [viewMode, setViewMode] = useState<'front' | 'top' | 'side' | '3d' | 'preview'>('front');
  const wardrobeInspection = useMemo(() => collectWardrobePanelAndHandleSpecs(config), [config]);
  const [xrayInterior, setXrayInterior] = useState(true);
  const [localDoorsHidden, setLocalDoorsHidden] = useState(false);
  const [localDoorsOpen, setLocalDoorsOpen] = useState(false);
  const doorsHidden = controlledDoorsHidden ?? localDoorsHidden;
  const doorsOpen = controlledDoorsOpen ?? localDoorsOpen;
  const handleToggleDoorsHidden = onToggleDoorsHidden ?? setLocalDoorsHidden;
  const handleToggleDoorsOpen = onToggleDoorsOpen ?? setLocalDoorsOpen;
  const [ambientIntensity, setAmbientIntensity] = useState(0.95);
  const [edgedFaces, setEdgedFaces] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pendingExternalExport, setPendingExternalExport] = useState<'front' | null>(null);
  const externalExportPromiseRef = useRef<{
    resolve: () => void;
    reject: (err: unknown) => void;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const scale = CAD_2D_STANDARD.scales.moduleBaselinePxPerCm; // 1 cm -> 2.1 px
  const activeArms: Array<{ arm: 'A' | 'B' | 'C'; title: string; modules: WardrobeModule[] }> = [
    { arm: 'A', title: 'KRAHU A (Kryesor)', modules: config.modulesA },
  ];
  if (config.layoutShape === 'LShape') {
    activeArms.push({ arm: 'B', title: 'KRAHU B (Anësor)', modules: config.modulesB });
  } else if (config.layoutShape === 'UShape') {
    activeArms.push({ arm: 'B', title: 'KRAHU B (Majtas)', modules: config.modulesB });
    activeArms.push({ arm: 'C', title: 'KRAHU C (Djathtas)', modules: config.modulesC });
  }

  const maxRunWidthCm = Math.max(
    config.wallLengthCm,
    ...activeArms.map((a) => a.modules.reduce((s, m) => s + m.widthCm, 0)),
    120
  );
  const maxHeightCm = Math.max(
    config.roomHeightCm,
    ...activeArms.flatMap((a) => a.modules.map((m) => m.heightCm)),
    280
  );
  const maxDepthACm = Math.max(40, ...config.modulesA.map((m) => m.depthCm));
  const sumWidthBCm =
    config.layoutShape === 'LShape' || config.layoutShape === 'UShape'
      ? config.modulesB.reduce((s, m) => s + m.widthCm, 0)
      : 0;
  const sumWidthCCm =
    config.layoutShape === 'UShape'
      ? config.modulesC.reduce((s, m) => s + m.widthCm, 0)
      : 0;

  const frontSvgWidth = Math.max(920, maxRunWidthCm * scale + 180);
  const armBandHeight = maxHeightCm * scale + 120;
  const frontSvgHeight = Math.max(660, activeArms.length * armBandHeight + 40);

  const topSvgWidth = Math.max(980, maxRunWidthCm * scale + 300);
  const topSvgHeight =
    config.layoutShape === 'Straight'
      ? Math.max(480, maxDepthACm * scale + 300)
      : Math.max(760, (maxDepthACm + Math.max(sumWidthBCm, sumWidthCCm)) * scale + 300);

  const sideSvgWidth = 960;
  const sideSvgLayout = computeNonClippingSvgHeight({
    maxVerticalCm: maxHeightCm,
    scale,
    armCount: activeArms.length,
    topHeaderMarginPx: 92,
    bottomRulerAndLegendMarginPx: 92,
    minBandHeightPx: 660,
  });
  const sideArmBandH = sideSvgLayout.bandHeightPx;
  const sideSvgHeight = sideSvgLayout.totalHeightPx;

  const exportSvgForMode = async (targetView: 'front' | 'top' | 'side') => {
    if (!svgRef.current) {
      throw new Error('Pamja 2D nuk u gjet për eksport.');
    }
    const w = targetView === 'front' ? frontSvgWidth : targetView === 'top' ? topSvgWidth : sideSvgWidth;
    const h = targetView === 'front' ? frontSvgHeight : targetView === 'top' ? topSvgHeight : sideSvgHeight;
    await export2dSvgToPdf(svgRef.current, {
      viewKind: targetView,
      viewTitle: `Dollap Dhome Gjumi — ${targetView === 'front' ? 'Pamja Ballore' : targetView === 'top' ? 'Pamja nga Lart' : 'Pamja Anësore'}`,
      subtitle: `Forma: ${config.layoutShape} · Muri: ${config.wallLengthCm} cm · Dhoma: ${config.roomHeightCm} cm`,
      filename: `3DPanel_Dollap_2D_${targetView}_${new Date().toISOString().slice(0, 10)}.pdf`,
      widthPx: w,
      heightPx: h,
    });
  };

  const handleExportPdf = async () => {
    if (!svgRef.current || viewMode === '3d' || viewMode === 'preview') return;
    setIsExportingPdf(true);
    try {
      await exportSvgForMode(viewMode as 'front' | 'top' | 'side');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const exportSvgForModeRef = useRef(exportSvgForMode);
  exportSvgForModeRef.current = exportSvgForMode;

  useEffect(() => {
    return () => {
      if (externalExportPromiseRef.current) {
        externalExportPromiseRef.current.reject(new Error('Eksporti u ndërpre sepse pamja u mbyll.'));
        externalExportPromiseRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingExternalExport) return;
    let cancelled = false;
    const run = async () => {
      try {
        await new Promise((r) => setTimeout(r, 0));
        if (cancelled) return;
        await exportSvgForModeRef.current(pendingExternalExport);
        externalExportPromiseRef.current?.resolve();
      } catch (err) {
        externalExportPromiseRef.current?.reject(err);
      } finally {
        externalExportPromiseRef.current = null;
        if (!cancelled) {
          setPendingExternalExport(null);
          setIsExportingPdf(false);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [pendingExternalExport]);

  useEffect(() => {
    if (!export2dPdfRef) return;
    export2dPdfRef.current = async () => {
      setIsExportingPdf(true);
      if (viewMode !== '3d' && viewMode !== 'preview' && svgRef.current) {
        try {
          await exportSvgForModeRef.current(viewMode as 'front' | 'side' | 'top');
        } finally {
          setIsExportingPdf(false);
        }
        return;
      }
      await new Promise<void>((resolve, reject) => {
        externalExportPromiseRef.current = { resolve, reject };
        setPendingExternalExport('front');
      });
    };
    return () => {
      export2dPdfRef.current = null;
    };
  }, [export2dPdfRef, viewMode]);

  const renderHandleSvg = (
    mod: WardrobeModule,
    keyPrefix: string,
    hx: number,
    hy: number,
    dy: number,
    dh: number,
    isLeftLeaf: boolean
  ) => {
    if (mod.handle === 'None') return null;
    if (mod.handle === 'LinearBar') {
      return (
        <rect
          key={`${keyPrefix}_h`}
          x={hx - 1.5}
          y={hy - 18}
          width={3}
          height={36}
          rx="1"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="0.6"
        />
      );
    }
    if (mod.handle === 'LongVerticalBar') {
      const barH = Math.max(48, dh * 0.56);
      return (
        <rect
          key={`${keyPrefix}_h`}
          x={hx - 1.8}
          y={hy - barH / 2}
          width={3.6}
          height={barH}
          rx="1.2"
          fill="#f1f5f9"
          stroke="#475569"
          strokeWidth="0.7"
        />
      );
    }
    if (mod.handle === 'Knob') {
      return (
        <circle
          key={`${keyPrefix}_h`}
          cx={hx}
          cy={hy}
          r="3.2"
          fill="#e2e8f0"
          stroke="#334155"
          strokeWidth="0.8"
        />
      );
    }
    if (mod.handle === 'RingPull') {
      return (
        <g key={`${keyPrefix}_h`}>
          <circle cx={hx} cy={hy} r="4.5" fill="none" stroke="#eab308" strokeWidth="1.6" />
          <circle cx={hx} cy={hy - 3.5} r="1.3" fill="#eab308" />
        </g>
      );
    }
    if (mod.handle === 'HalfMoon') {
      const r = 6;
      const dPath = isLeftLeaf
        ? `M ${hx} ${hy - r} A ${r} ${r} 0 0 0 ${hx} ${hy + r} Z`
        : `M ${hx} ${hy - r} A ${r} ${r} 0 0 1 ${hx} ${hy + r} Z`;
      return <path key={`${keyPrefix}_h`} d={dPath} fill="#d4d4d8" stroke="#3f3f46" strokeWidth="0.8" />;
    }
    if (mod.handle === 'Butterfly') {
      return (
        <g key={`${keyPrefix}_h`} transform={`translate(${hx},${hy})`}>
          <polygon points="-5,-4 0,0 -5,4" fill="#f9a8d4" stroke="#9d174d" strokeWidth="0.6" />
          <polygon points="5,-4 0,0 5,4" fill="#f9a8d4" stroke="#9d174d" strokeWidth="0.6" />
          <circle cx="0" cy="0" r="1.4" fill="#fdf2f8" />
        </g>
      );
    }
    if (mod.handle === 'ProfileIncaso') {
      return (
        <line
          key={`${keyPrefix}_h`}
          x1={hx}
          y1={dy + 10}
          x2={hx}
          y2={dy + dh - 10}
          stroke="#cbd5e1"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      );
    }
    if (mod.handle === 'GolaProfile') {
      return (
        <rect
          key={`${keyPrefix}_h`}
          x={hx - 1.5}
          y={dy + 1}
          width={3}
          height={dh - 2}
          fill="#1e293b"
          stroke="#38bdf8"
          strokeWidth="0.8"
        />
      );
    }
    return (
      <rect
        key={`${keyPrefix}_h`}
        x={hx - 1.5}
        y={hy - 8}
        width={3}
        height={16}
        rx="1.5"
        fill="#94a3b8"
        stroke="#e2e8f0"
        strokeWidth="0.5"
      />
    );
  };

  const renderInteriorSvg = (mod: WardrobeModule, x0: number, floorY: number) => {
    const plinthPx = mod.plinthCm * scale;
    const topBoxTotalCm = getModuleTopBoxTotalCm(mod);
    const tbPx = topBoxTotalCm * scale;
    const hPx = mod.heightCm * scale;
    const hcPx = Math.max(20, hPx - plinthPx - tbPx);
    const carcassBottomY = floorY - plinthPx;
    const carcassTopY = carcassBottomY - hcPx;
    const tPx = CAD_2D_STANDARD.dimensions.boardThicknessCm * scale;
    const bays = getEffectiveModuleBays(mod);
    const els: React.ReactNode[] = [];
    const ledZones = mod.hasLedStrip ? mod.ledZones ?? ['inside_hanging'] : [];

    let bayCursorX = x0;
    bays.forEach((bay, bIdx) => {
      const bayW = bay.widthCm * scale;
      if (bIdx > 0) {
        els.push(
          <rect
            key={`${mod.id}_vd_${bIdx}`}
            x={bayCursorX - tPx / 2}
            y={carcassTopY + tPx}
            width={tPx}
            height={Math.max(8, carcassBottomY - carcassTopY - 2 * tPx)}
            fill="#475569"
            stroke="#94a3b8"
            strokeWidth={0.9}
          />
        );
      }

      let zCurCm = mod.plinthCm + 1.8;
      bay.zones.forEach((zone, zIdx) => {
        if (zIdx > 0) {
          const sepY = floorY - zCurCm * scale;
          els.push(
            <rect
              key={`${bay.id}_${zone.id}_sep`}
              x={bayCursorX + tPx * 0.5}
              y={sepY - tPx / 2}
              width={Math.max(4, bayW - tPx)}
              height={Math.max(2.2, tPx)}
              fill="#475569"
              stroke="#cbd5e1"
              strokeWidth={0.8}
            />
          );
          zCurCm += 1.8;
        }

        const zoneBottomY = floorY - zCurCm * scale;
        const zoneHeightPx = zone.heightCm * scale;
        const zoneTopY = zoneBottomY - zoneHeightPx;

        if (zone.kind === 'HangLong' || zone.kind === 'HangShort' || zone.kind === 'HangDouble') {
          const rodY = zoneTopY + 5 * scale;
          els.push(
            <g key={`${zone.id}_rod1`}>
              <rect x={bayCursorX + tPx * 0.6} y={rodY - 3.2} width={2.2} height={6.4} fill="#94a3b8" />
              <rect x={bayCursorX + bayW - tPx * 0.6 - 2.2} y={rodY - 3.2} width={2.2} height={6.4} fill="#94a3b8" />
              <line
                x1={bayCursorX + tPx * 0.7}
                y1={rodY}
                x2={bayCursorX + bayW - tPx * 0.7}
                y2={rodY}
                stroke="#38bdf8"
                strokeWidth="2.8"
              />
            </g>
          );
          if (ledZones.includes('inside_hanging')) {
            els.push(
              <line
                key={`${zone.id}_led1`}
                x1={bayCursorX + tPx}
                y1={zoneTopY + 2}
                x2={bayCursorX + bayW - tPx}
                y2={zoneTopY + 2}
                stroke="#fbbf24"
                strokeWidth="2"
              />
            );
          }
          if (zone.kind === 'HangDouble') {
            const rod2Y = zoneBottomY - zoneHeightPx * 0.48;
            els.push(
              <g key={`${zone.id}_rod2`}>
                <rect x={bayCursorX + tPx * 0.6} y={rod2Y - 3.2} width={2.2} height={6.4} fill="#94a3b8" />
                <rect x={bayCursorX + bayW - tPx * 0.6 - 2.2} y={rod2Y - 3.2} width={2.2} height={6.4} fill="#94a3b8" />
                <line
                  x1={bayCursorX + tPx * 0.7}
                  y1={rod2Y}
                  x2={bayCursorX + bayW - tPx * 0.7}
                  y2={rod2Y}
                  stroke="#38bdf8"
                  strokeWidth="2.8"
                />
              </g>
            );
          }
        } else if (zone.kind === 'Shelves' || zone.kind === 'ShoeRack') {
          const count = zone.shelfCount ?? 4;
          const ys = computeUniformShelfPositions(zoneBottomY, zoneTopY, count);
          ys.forEach((sy, s) => {
            els.push(
              <line
                key={`${zone.id}_sh_${s}`}
                x1={bayCursorX + tPx * 0.6}
                y1={sy}
                x2={bayCursorX + bayW - tPx * 0.6}
                y2={sy}
                stroke={zone.kind === 'ShoeRack' ? '#34d399' : '#94a3b8'}
                strokeWidth={Math.max(1.8, tPx * 0.85)}
                strokeDasharray={zone.kind === 'ShoeRack' ? '4 2' : undefined}
              />
            );
            if (ledZones.includes('shelf_edge')) {
              els.push(
                <line
                  key={`${zone.id}_sh_led_${s}`}
                  x1={bayCursorX + tPx + 1}
                  y1={sy + 2}
                  x2={bayCursorX + bayW - tPx - 1}
                  y2={sy + 2}
                  stroke="#fbbf24"
                  strokeWidth="1.2"
                />
              );
            }
          });
        } else if (zone.kind === 'Drawers') {
          const count = zone.drawerCount ?? 4;
          const eachPx = zoneHeightPx / count;
          for (let d = 0; d < count; d += 1) {
            const dy = zoneBottomY - (d + 1) * eachPx;
            els.push(
              <rect
                key={`${zone.id}_dr_${d}`}
                x={bayCursorX + tPx * 0.6}
                y={dy + 2}
                width={Math.max(8, bayW - tPx * 1.2)}
                height={Math.max(4, eachPx - 4)}
                fill={zone.frontType === 'external' ? '#1e3a8a' : '#1e293b'}
                data-print-fill="#fef3c7"
                stroke={zone.frontType === 'external' ? '#93c5fd' : '#fbbf24'}
                strokeWidth="1"
                rx="1"
              />
            );
          }
        }

        zCurCm += zone.heightCm;
      });

      bayCursorX += bayW;
    });

    return els;
  };

  const renderCompositeFront = (
    mod: WardrobeModule,
    x0: number,
    floorY: number,
    matColor: string,
    secColor: string
  ) => {
    const wPx = mod.widthCm * scale;
    const plinthPx = mod.plinthCm * scale;
    const topBoxTotalCm = getModuleTopBoxTotalCm(mod);
    const tbPx = topBoxTotalCm * scale;
    const topY = floorY - mod.heightCm * scale;
    const upperTopY = topY + tbPx;
    const clearCm = mod.composite?.bridgeClearanceCm ?? (mod.presetKind === 'BedBridge' ? 150 : 75);
    const deskY = floorY - clearCm * scale;
    const els: React.ReactNode[] = [];

    const drawUpperCabinet = (cabTopY: number, cabBottomY: number, cols: number) => {
      const cabH = Math.max(24, cabBottomY - cabTopY);
      els.push(
        <rect
          key={`${mod.id}_upcab`}
          x={x0 + 4}
          y={cabTopY}
          width={wPx - 8}
          height={cabH}
          fill={xrayInterior ? '#0f172a' : matColor}
          fillOpacity={xrayInterior ? 0.85 : 0.32}
          stroke="#64748b"
          strokeWidth="1.2"
        />
      );
      if (!xrayInterior && mod.doorSystem !== 'Open') {
        const dw = (wPx - 8) / cols;
        for (let ci = 0; ci < cols; ci += 1) {
          els.push(
            <rect
              key={`${mod.id}_upcab_d_${ci}`}
              x={x0 + 4 + ci * dw + 1}
              y={cabTopY + 1}
              width={Math.max(8, dw - 2)}
              height={cabH - 2}
              fill={mod.doorStyle === 'TwoTone' && ci % 2 === 1 ? secColor : matColor}
              fillOpacity="0.34"
              stroke="#94a3b8"
            />
          );
        }
      }
    };

    if (mod.presetKind === 'BedBridge') {
      drawUpperCabinet(upperTopY, deskY, Math.max(2, Math.round(mod.widthCm / 60)));
      if (mod.composite?.hasUpholsteredPanel !== false) {
        els.push(
          <rect
            key={`${mod.id}_uph`}
            x={x0 + 10}
            y={deskY + 14}
            width={wPx - 20}
            height={Math.max(40, floorY - deskY - 96)}
            fill={mod.composite?.upholsteredColor ?? '#475569'}
            fillOpacity="0.72"
            stroke="#94a3b8"
            rx="4"
          />
        );
      }
      if (mod.composite?.hasBedDrawers !== false) {
        els.push(
          <g key={`${mod.id}_bedbase`}>
            <rect x={x0 + 8} y={floorY - 82} width={wPx - 16} height={24} rx="3" fill="#e2e8f0" fillOpacity="0.82" stroke="#cbd5e1" />
            <rect x={x0 + 6} y={floorY - 58} width={wPx - 12} height={56} fill={secColor} fillOpacity="0.45" stroke="#cbd5e1" />
            <line x1={x0 + wPx / 2} y1={floorY - 58} x2={x0 + wPx / 2} y2={floorY - 2} stroke="#94a3b8" />
          </g>
        );
      }
    } else if (mod.presetKind === 'IntegratedDesk' || mod.presetKind === 'VanityTable') {
      const overheadCm = Math.min(mod.heightCm - topBoxTotalCm - 40, Math.max(clearCm + 92, 170));
      const overheadY = floorY - overheadCm * scale;
      drawUpperCabinet(upperTopY, overheadY, Math.max(2, Math.round(mod.widthCm / 55)));

      els.push(
        <g key={`${mod.id}_desk`}>
          <rect x={x0 + 3} y={deskY} width={wPx - 6} height={6} fill={secColor} fillOpacity="0.85" stroke="#e2e8f0" />
          <rect x={x0 + 4} y={deskY + 6} width={(wPx - 10) / 2} height={22} fill={matColor} fillOpacity="0.45" stroke="#94a3b8" />
          <rect x={x0 + 6 + (wPx - 10) / 2} y={deskY + 6} width={(wPx - 10) / 2} height={22} fill={matColor} fillOpacity="0.45" stroke="#94a3b8" />
        </g>
      );

      if (mod.presetKind === 'VanityTable') {
        if (mod.composite?.mirrorShape === 'rect') {
          els.push(
            <rect
              key={`${mod.id}_vmirror`}
              x={x0 + wPx * 0.25}
              y={deskY - 125}
              width={wPx * 0.5}
              height={110}
              fill="#334155"
              stroke="#fbbf24"
              strokeWidth="2"
            />
          );
        } else {
          els.push(
            <circle
              key={`${mod.id}_vmirror_r`}
              cx={x0 + wPx / 2}
              cy={deskY - 70}
              r={Math.min(wPx * 0.26, 52)}
              fill="#334155"
              stroke="#fbbf24"
              strokeWidth="2.2"
            />
          );
        }
        if (mod.composite?.hasStool !== false) {
          els.push(
            <rect
              key={`${mod.id}_stool`}
              x={x0 + wPx * 0.35}
              y={floorY - 82}
              width={wPx * 0.3}
              height={78}
              rx="6"
              fill="#475569"
              stroke="#94a3b8"
            />
          );
        }
      } else if (mod.composite?.hasFloatingShelves !== false) {
        els.push(
          <line key={`${mod.id}_fs1`} x1={x0 + 10} y1={deskY - 68} x2={x0 + wPx - 10} y2={deskY - 68} stroke="#cbd5e1" strokeWidth="3.5" />,
          <line key={`${mod.id}_fs2`} x1={x0 + 10} y1={deskY - 130} x2={x0 + wPx - 10} y2={deskY - 130} stroke="#cbd5e1" strokeWidth="3.5" />
        );
      }
    } else if (mod.presetKind === 'TvTower') {
      const consoleCm = Math.max(mod.plinthCm + 42, Math.min(72, clearCm));
      const overheadCm = Math.min(mod.heightCm - topBoxTotalCm - 40, consoleCm + 105);
      const consoleY = floorY - consoleCm * scale;
      const overheadY = floorY - overheadCm * scale;

      drawUpperCabinet(upperTopY, overheadY, Math.max(2, Math.round(mod.widthCm / 55)));
      els.push(
        <rect
          key={`${mod.id}_tvback`}
          x={x0 + 5}
          y={overheadY + 4}
          width={wPx - 10}
          height={Math.max(40, consoleY - overheadY - 8)}
          fill={secColor}
          fillOpacity="0.25"
          stroke="#475569"
        />,
        <rect
          key={`${mod.id}_tvscreen`}
          x={x0 + wPx * 0.12}
          y={overheadY + (consoleY - overheadY) * 0.18}
          width={wPx * 0.76}
          height={Math.min(110, (consoleY - overheadY) * 0.62)}
          rx="3"
          fill="#020617"
          data-print-fill="#cbd5e1"
          stroke="#64748b"
          strokeWidth="2.2"
        />
      );
      const drW = (wPx - 8) / 2;
      const drH = Math.max(24, floorY - plinthPx - consoleY);
      els.push(
        <g key={`${mod.id}_tvconsole`}>
          <rect x={x0 + 4} y={consoleY} width={drW} height={drH} fill={secColor} fillOpacity="0.45" stroke="#94a3b8" />
          <rect x={x0 + 4 + drW} y={consoleY} width={drW} height={drH} fill={secColor} fillOpacity="0.45" stroke="#94a3b8" />
          <line x1={x0 + 4 + drW / 2 - 12} y1={consoleY + drH / 2} x2={x0 + 4 + drW / 2 + 12} y2={consoleY + drH / 2} stroke="#e2e8f0" strokeWidth="2" />
          <line x1={x0 + 4 + drW * 1.5 - 12} y1={consoleY + drH / 2} x2={x0 + 4 + drW * 1.5 + 12} y2={consoleY + drH / 2} stroke="#e2e8f0" strokeWidth="2" />
        </g>
      );
    } else if (mod.presetKind === 'Nightstand') {
      const cubbyH = Math.max(22, (mod.heightCm - mod.plinthCm) * 0.34 * scale);
      const drTotalH = Math.max(24, floorY - plinthPx - (topY + cubbyH));
      const eachH = drTotalH / 2;
      els.push(
        <g key={`${mod.id}_ns`}>
          <rect x={x0 + 3} y={topY + cubbyH} width={wPx - 6} height={eachH - 1} fill={secColor} fillOpacity="0.45" stroke="#94a3b8" />
          <rect x={x0 + 3} y={topY + cubbyH + eachH} width={wPx - 6} height={eachH - 1} fill={secColor} fillOpacity="0.45" stroke="#94a3b8" />
        </g>
      );
    }

    return els;
  };

  /**
   * Planimetria CAD 2D për çdo modul dollapi (duke respektuar sistemet Hinged/Sliding/Open,
   * ndarësit vertikalë 1.8 cm, zonat e brendshme dhe kompozitat si TvTower / BedBridge).
   */
  const renderModulePlanLocal = (mod: WardrobeModule, label: string, keepTextVertical = false) => {
    const wPx = mod.widthCm * scale;
    const dPx = mod.depthCm * scale;
    const tCm = CAD_2D_STANDARD.dimensions.boardThicknessCm;
    const tPx = tCm * scale;
    const mat = CABINET_MATERIALS[mod.material ?? config.globalMaterial] ?? CABINET_MATERIALS.OakWood;
    const secMat = CABINET_MATERIALS[mod.secondaryMaterial ?? mod.material ?? config.globalMaterial] ?? mat;
    const isSel = mod.id === selectedId;
    const isComp = isWardrobeCompositeKind(mod.presetKind);
    const bays = getEffectiveModuleBays(mod);
    const rodLocalY = Math.max(12, mod.depthCm * 0.5) * scale;
    const isNoPlinthComp =
      mod.presetKind === 'BedBridge' ||
      mod.presetKind === 'IntegratedDesk' ||
      mod.presetKind === 'VanityTable';
    const pullOutDepthPx = Math.max(28, mod.depthCm * 0.72) * scale;

    return (
      <g>
        {/* Gjurma e plinthit të tërhequr */}
        {mod.plinthCm > 0 && mod.plinthSideMode !== 'sidesToFloor' && !isNoPlinthComp && (
          <rect
            x={0.5}
            y={0}
            width={Math.max(4, wPx - 1)}
            height={Math.max(10, (mod.depthCm - CAD_2D_STANDARD.dimensions.plinthRecessSetbackCm) * scale)}
            fill="none"
            stroke="#3f3f46"
            strokeWidth={0.85}
            strokeDasharray="3 2"
          />
        )}

        {/* Karkasa bazë */}
        <rect
          x={0}
          y={0}
          width={wPx}
          height={dPx}
          fill={mat.colorHex}
          fillOpacity={0.18}
          stroke={isSel ? '#38bdf8' : '#71717a'}
          strokeWidth={isSel ? 2.2 : 1.3}
        />

        {/* Anësoret 1.8 cm (majtas & djathtas) */}
        <rect x={0} y={0} width={tPx} height={dPx} fill={mat.colorHex} fillOpacity={0.62} stroke="#a1a1aa" strokeWidth={0.9} />
        <rect x={wPx - tPx} y={0} width={tPx} height={dPx} fill={mat.colorHex} fillOpacity={0.62} stroke="#a1a1aa" strokeWidth={0.9} />

        {/* Shpina HDF 0.4 cm në kanal 14 mm */}
        <rect
          x={tPx}
          y={CAD_2D_STANDARD.dimensions.hdfSetbackCm * scale}
          width={Math.max(4, wPx - 2 * tPx)}
          height={1.4}
          fill="#cbd5e1"
          opacity={0.78}
        />

        {/* Kompozitat e dhomës së gjumit */}
        {isComp && mod.presetKind === 'BedBridge' && (
          <g>
            {/* Gjurma e krevatit para murit */}
            <rect
              x={tPx + 2}
              y={dPx * 0.35}
              width={Math.max(20, wPx - 2 * tPx - 4)}
              height={Math.max(90, 195 * scale)}
              rx={4}
              fill={secMat.colorHex}
              fillOpacity={0.22}
              stroke="#cbd5e1"
              strokeWidth={1.2}
            />
            {/* Koka e krevatit */}
            <rect
              x={tPx + 4}
              y={2 * scale}
              width={Math.max(16, wPx - 2 * tPx - 8)}
              height={8 * scale}
              rx={2}
              fill={mod.composite?.upholsteredColor ?? '#475569'}
              fillOpacity={0.7}
              stroke="#94a3b8"
              strokeWidth={1}
            />
            {/* Ura e sipërme (overhead dashed) */}
            <rect
              x={0}
              y={0}
              width={wPx}
              height={dPx}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={1.1}
              strokeDasharray="5 3"
            />
          </g>
        )}

        {isComp && (mod.presetKind === 'IntegratedDesk' || mod.presetKind === 'VanityTable') && (
          <g>
            <rect
              x={tPx}
              y={2 * scale}
              width={Math.max(12, wPx - 2 * tPx)}
              height={Math.max(14, dPx - 3 * scale)}
              fill={secMat.colorHex}
              fillOpacity={0.35}
              stroke="#e2e8f0"
              strokeWidth={1}
            />
            <rect
              x={0}
              y={0}
              width={wPx}
              height={Math.min(dPx, 36 * scale)}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={1}
              strokeDasharray="4 3"
            />
            {mod.composite?.hasStool !== false && (
              <circle
                cx={wPx / 2}
                cy={dPx + 24 * scale}
                r={14 * scale}
                fill="#334155"
                fillOpacity={0.5}
                stroke="#94a3b8"
                strokeWidth={1}
                strokeDasharray="3 2"
              />
            )}
          </g>
        )}

        {isComp && mod.presetKind === 'TvTower' && (
          <g>
            {/* Ekrani TV në mur / panel */}
            <rect
              x={wPx * 0.12}
              y={8 * scale}
              width={wPx * 0.76}
              height={4.2 * scale}
              rx={1.5}
              fill="#020617"
              data-print-fill="#cbd5e1"
              stroke="#38bdf8"
              strokeWidth={1.1}
            />
            {/* Kutia e sirtarëve të konzoles + pull-out */}
            <CadDrawerBoxPlan
              boxX={tPx + 2}
              boxY={6 * scale}
              boxW={wPx - 2 * tPx - 4}
              boxD={Math.max(12, dPx - 8 * scale)}
              frontX={2}
              frontY={dPx + tPx}
              frontW={wPx - 4}
              pullOutPx={Math.min(pullOutDepthPx, 38 * scale)}
            />
            {/* Dollapët e sipërm (35 cm dashed) */}
            <rect
              x={0}
              y={0}
              width={wPx}
              height={Math.min(dPx, 35 * scale)}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={1}
              strokeDasharray="4 3"
            />
          </g>
        )}

        {isComp && mod.presetKind === 'Nightstand' && (
          <CadDrawerBoxPlan
            boxX={tPx + 2}
            boxY={4 * scale}
            boxW={wPx - 2 * tPx - 4}
            boxD={Math.max(10, dPx - 6 * scale)}
            frontX={2}
            frontY={dPx + tPx}
            frontW={wPx - 4}
            pullOutPx={Math.min(pullOutDepthPx, 30 * scale)}
          />
        )}

        {/* Modulet modulare standard: ndarësit vertikalë & zonat e brendshme */}
        {!isComp &&
          (() => {
            let bayStartCm = 0;
            return bays.map((bay, bIdx) => {
              const bx = bayStartCm * scale;
              const bw = bay.widthCm * scale;
              bayStartCm += bay.widthCm;

              const leftInnerX = bIdx === 0 ? bx + tPx : bx + tPx / 2;
              const rightInnerX = bIdx === bays.length - 1 ? bx + bw - tPx : bx + bw - tPx / 2;
              const innerW = Math.max(6, rightInnerX - leftInnerX);
              const hasHang = bay.zones.some(
                (z) => z.kind === 'HangLong' || z.kind === 'HangShort' || z.kind === 'HangDouble'
              );
              const hasShelves = bay.zones.some((z) => z.kind === 'Shelves');
              const hasShoe = bay.zones.some((z) => z.kind === 'ShoeRack');
              const hasDrawers = bay.zones.some((z) => z.kind === 'Drawers');

              return (
                <g key={`top-bay-${bay.id}`}>
                  {bIdx > 0 && (
                    <rect
                      x={bx - tPx / 2}
                      y={CAD_2D_STANDARD.dimensions.hdfSetbackCm * scale}
                      width={tPx}
                      height={Math.max(8, dPx - 2.4 * scale)}
                      fill={mat.colorHex}
                      fillOpacity={0.72}
                      stroke="#e2e8f0"
                      strokeWidth={0.9}
                    />
                  )}
                  {hasShelves && (
                    <rect
                      x={leftInnerX + 1.5}
                      y={2.4 * scale}
                      width={Math.max(4, innerW - 3)}
                      height={Math.max(8, dPx - 4.2 * scale)}
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth={0.85}
                      strokeDasharray="4 3"
                    />
                  )}
                  {hasShoe && (
                    <g>
                      <line
                        x1={leftInnerX + 3}
                        y1={dPx * 0.38}
                        x2={rightInnerX - 3}
                        y2={dPx * 0.38}
                        stroke="#34d399"
                        strokeWidth={1.1}
                        strokeDasharray="3 2"
                      />
                      <line
                        x1={leftInnerX + 3}
                        y1={dPx * 0.68}
                        x2={rightInnerX - 3}
                        y2={dPx * 0.68}
                        stroke="#34d399"
                        strokeWidth={1.1}
                        strokeDasharray="3 2"
                      />
                    </g>
                  )}
                  {hasHang && (
                    <CadHangingRodPlan
                      x1={leftInnerX + 1}
                      x2={rightInnerX - 1}
                      y={rodLocalY}
                      isPullOutShallow={mod.depthCm < 48}
                      testId="wardrobe-top-hanging-rod"
                    />
                  )}
                  {hasDrawers && (
                    <CadDrawerBoxPlan
                      boxX={leftInnerX + 2}
                      boxY={5 * scale}
                      boxW={Math.max(4, innerW - 4)}
                      boxD={Math.max(8, dPx - 7 * scale)}
                      frontX={leftInnerX + 1}
                      frontY={dPx + tPx}
                      frontW={Math.max(4, innerW - 2)}
                      pullOutPx={pullOutDepthPx}
                    />
                  )}
                </g>
              );
            });
          })()}

        {/* LED Strip indicator */}
        {mod.hasLedStrip && (
          <line
            x1={4}
            y1={dPx - 2.5 * scale}
            x2={wPx - 4}
            y2={dPx - 2.5 * scale}
            stroke="#fbbf24"
            strokeWidth={1.4}
            strokeDasharray="3 2"
          />
        )}

        {/* Kanatat ballore: Hinged (90-deg swing arcs) ose Sliding (shina të shkallëzuara) */}
        {!isComp && mod.doorSystem === 'Hinged' && mod.doorCount > 0 && (() => {
          const count = Math.max(1, mod.doorCount);
          const leafW = wPx / count;
          return Array.from({ length: count }).map((_, di) => {
            const dx = di * leafW;
            const isLeftDoor = count === 1 ? true : di % 2 === 0;
            const hingeX = isLeftDoor ? dx : dx + leafW;
            const handleCx = isLeftDoor ? dx + leafW - 5 : dx + 5;
            return (
              <CadDoorSwingPlan
                key={`w-top-door-${di}`}
                x={dx + 0.5}
                y={dPx}
                leafWidthPx={leafW - 1}
                thicknessPx={tPx}
                hingeX={hingeX}
                isLeftDoor={isLeftDoor}
                fillColor={mod.doorStyle === 'Mirror' ? '#bae6fd' : mat.colorHex}
                handleBoxPx={
                  mod.handle === 'None'
                    ? null
                    : {
                        cx: handleCx,
                        width: mod.handle === 'Knob' ? 4 : 8,
                        isRecessed: mod.handle === 'ProfileIncaso' || mod.handle === 'GolaProfile',
                      }
                }
              />
            );
          });
        })()}

        {!isComp && mod.doorSystem === 'Sliding' && mod.doorCount > 0 && (
          <CadSlidingRailPlan
            x={0}
            y={dPx - tPx * 1.4}
            widthPx={wPx}
            doorCount={mod.doorCount}
            thicknessPx={tPx}
            fillColor={mod.doorStyle === 'Mirror' ? '#bae6fd' : mat.colorHex}
          />
        )}

        {!isComp && mod.doorSystem === 'Open' && (
          <line
            x1={tPx}
            y1={dPx}
            x2={wPx - tPx}
            y2={dPx}
            stroke="#64748b"
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        )}

        {/* Etiketa e Modulit në Plan */}
        <g
          transform={
            keepTextVertical
              ? `translate(${wPx / 2}, ${dPx / 2}) rotate(90)`
              : `translate(${wPx / 2}, ${dPx / 2})`
          }
        >
          <rect
            x={-44}
            y={-9}
            width={88}
            height={17}
            rx={3}
            fill="#09090b"
            data-print-fill="#ffffff"
            fillOpacity={0.82}
          />
          <text x={0} y={3} textAnchor="middle" fill="#f4f4f5" fontSize="9.5" fontFamily="monospace">
            {label} ({mod.widthCm}×{mod.depthCm})
          </text>
        </g>
      </g>
    );
  };

  return (
    <div className="h-full flex flex-col bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Toolbar */}
      <div className="px-2.5 sm:px-3 py-1.5 bg-zinc-950/90 border-b border-zinc-800 flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              { id: 'front', label: 'Pamja Ballore', icon: Layers },
              { id: 'top', label: 'Pamja nga Lart', icon: ArrowUpFromLine },
              { id: 'side', label: 'Pamja Anësore', icon: Scissors },
              { id: 'preview', label: 'Preview Mode (Dorezat 3D)', icon: Sparkles },
              { id: '3d', label: 'Pamja 3D', icon: Box },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {viewMode === 'front' && (
            <button
              type="button"
              onClick={() => setXrayInterior((v) => !v)}
              aria-pressed={xrayInterior}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 ${
                xrayInterior
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300'
              }`}
            >
              {xrayInterior ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{xrayInterior ? 'Brendësia (X-Ray)' : 'Pamje me Dyer'}</span>
            </button>
          )}

          {viewMode === '3d' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <label
                htmlFor="wardrobe-ambient-light"
                className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded-lg border bg-zinc-900 border-zinc-800 text-zinc-300 whitespace-nowrap shrink-0"
                title="Rregullo intensitetin e dritës së ambientit në skenën 3D"
              >
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Ambient</span>
                <input
                  id="wardrobe-ambient-light"
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={ambientIntensity}
                  onChange={(e) => setAmbientIntensity(Number(e.target.value))}
                  aria-label="Intensiteti i dritës së ambientit"
                  className="w-20 sm:w-24 accent-amber-400 cursor-pointer"
                />
                <span className="font-mono text-[11px] text-amber-300 w-9 text-right">
                  {Math.round(ambientIntensity * 100)}%
                </span>
              </label>

              <button
                type="button"
                onClick={() => setEdgedFaces((v) => !v)}
                aria-pressed={edgedFaces}
                title="Shfaq ose fshih vijat e poligoneve (Edged Faces)"
                className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  edgedFaces
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:text-white'
                }`}
              >
                <Grid3x3 className="w-3.5 h-3.5" />
                <span>Edged Faces</span>
              </button>
            </div>
          )}

          {viewMode !== '3d' && viewMode !== 'preview' && (
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              aria-label="Eksporto pamjen 2D në PDF"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
              <span>{isExportingPdf ? 'PDF...' : 'Eksporto PDF'}</span>
            </button>
          )}

          {onToggleInspector && (
            <button
              type="button"
              onClick={onToggleInspector}
              aria-pressed={isInspectorOpen}
              aria-label={isInspectorOpen ? 'Fshih Inspektorin' : 'Shfaq Inspektorin'}
              title={isInspectorOpen ? 'Fshih Inspektorin' : 'Shfaq Inspektorin'}
              className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                isInspectorOpen
                  ? 'bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700'
                  : 'bg-blue-600/20 border-blue-500/40 text-blue-300 hover:bg-blue-600/30'
              }`}
            >
              {isInspectorOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
              <span className="hidden xl:inline">{isInspectorOpen ? 'Inspektori' : 'Shfaq Inspektorin'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div className="flex-1 min-h-[300px] sm:min-h-[380px] lg:min-h-0 overflow-auto bg-[#09090b]">
        {viewMode === 'preview' && (
          <ErrorBoundary resetKey={viewMode} fallbackTitle="Preview Mode 3D e Dollapit u ndërpre">
            <UnifiedHandlePreview3D
              title="Preview Mode 3D (Dollap Dhome Gjumi)"
              subtitle="Inspektim i qartë i dorezave, hapjes së dyerve dhe distancave"
              vertical="wardrobe"
              config={config}
              handles={wardrobeInspection.handles}
              panels={wardrobeInspection.panels}
              customSceneBuilder={(root, opts) =>
                buildWardrobeGhostCarcass(root, config, opts)
              }
              doorsHidden={doorsHidden}
              doorsOpen={doorsOpen}
              onToggleDoorsHidden={handleToggleDoorsHidden}
              onToggleDoorsOpen={handleToggleDoorsOpen}
              ambientIntensity={ambientIntensity}
              edgedFaces={edgedFaces}
              exportFilenamePrefix="Dollap_Preview3D"
            />
          </ErrorBoundary>
        )}
        {viewMode === '3d' && (
          <ErrorBoundary resetKey={viewMode} fallbackTitle="Pamja 3D e Dollapit u ndërpre">
            <WardrobeThreeView
              config={config}
              selectedId={selectedId}
              onSelectModule={onSelectModule}
              doorsHidden={doorsHidden}
              doorsOpen={doorsOpen}
              onToggleDoorsHidden={handleToggleDoorsHidden}
              onToggleDoorsOpen={handleToggleDoorsOpen}
              ambientIntensity={ambientIntensity}
              edgedFaces={edgedFaces}
            />
          </ErrorBoundary>
        )}
        {(viewMode === 'front' || (viewMode === '3d' && pendingExternalExport === 'front')) && (
          <div
            aria-hidden={viewMode === '3d' ? true : undefined}
            className={
              viewMode === 'front'
                ? 'w-full'
                : 'fixed -left-[10000px] top-0 pointer-events-none opacity-0 overflow-hidden'
            }
          >
            <svg
              ref={svgRef}
              width={frontSvgWidth}
              height={frontSvgHeight}
              viewBox={`0 0 ${frontSvgWidth} ${frontSvgHeight}`}
              onClick={(e) => {
                if (e.target === e.currentTarget && selectedId) {
                  onSelectModule(null);
                }
              }}
              className="block mx-auto"
            >
              <CadSvgDefs />
              <rect width="100%" height="100%" fill="#09090b" />
              {activeArms.map((armBlock, armIdx) => {
                const bandTop = armIdx * armBandHeight + 20;
                const floorY = bandTop + maxHeightCm * scale + 24;
                const startX = 90;
                const wallEndX = startX + config.wallLengthCm * scale;
                let cursorX = startX;
                const totalArmW = armBlock.modules.reduce((s, m) => s + m.widthCm, 0);
                const ceilingY = floorY - config.roomHeightCm * scale;

                return (
                  <g key={armBlock.arm}>
                    <text x={startX} y={bandTop + 14} fill="#93c5fd" fontSize="13" fontWeight="700">
                      {armBlock.title} ({totalArmW} cm)
                    </text>

                    {/* Ceiling & Floor Lines */}
                    <line x1={startX - 20} y1={ceilingY} x2={wallEndX + 20} y2={ceilingY} stroke="#334155" strokeDasharray="6 4" />
                    <text x={startX - 20} y={ceilingY - 5} fill="#64748b" fontSize="10">
                      Tavani {config.roomHeightCm} cm
                    </text>
                    <line x1={startX - 20} y1={floorY} x2={wallEndX + 30} y2={floorY} stroke="#52525b" strokeWidth="2" />

                    {/* Wall Fit Preview Ghost */}
                    {fitPreviewActive && armBlock.arm === 'A' && config.wallLengthCm > totalArmW && (
                      <g>
                        <rect
                          x={startX + totalArmW * scale}
                          y={floorY - 240 * scale}
                          width={(config.wallLengthCm - totalArmW) * scale}
                          height={240 * scale}
                          fill="rgba(245,158,11,0.12)"
                          stroke="#f59e0b"
                          strokeDasharray="5 3"
                        />
                        <text
                          x={startX + totalArmW * scale + ((config.wallLengthCm - totalArmW) * scale) / 2}
                          y={floorY - 120 * scale}
                          fill="#fbbf24"
                          fontSize="11"
                          textAnchor="middle"
                        >
                          +{config.wallLengthCm - totalArmW} cm Puthitje
                        </text>
                      </g>
                    )}

                    {armBlock.modules.map((mod, mIdx) => {
                      const x0 = cursorX;
                      cursorX += mod.widthCm * scale;
                      const wPx = mod.widthCm * scale;
                      const hPx = mod.heightCm * scale;
                      const plinthPx = mod.plinthCm * scale;
                      const topBoxTotalCm = getModuleTopBoxTotalCm(mod);
                      const tbPx = topBoxTotalCm * scale;
                      const hcPx = Math.max(20, hPx - plinthPx - tbPx);
                      const topY = floorY - hPx;
                      const isSel = mod.id === selectedId;
                      const matColor = CABINET_MATERIALS[mod.material ?? config.globalMaterial]?.colorHex ?? '#b48a56';
                      const secColor = CABINET_MATERIALS[mod.secondaryMaterial ?? mod.material ?? config.globalMaterial]?.colorHex ?? '#cbd5e1';
                      const meta = WARDROBE_MODULE_METAS[mod.presetKind ?? 'HangLong'];
                      const isComp = isWardrobeCompositeKind(mod.presetKind);
                      const bays = getEffectiveModuleBays(mod);
                      const maxExtDrawerCm = Math.max(
                        0,
                        ...bays.map((b) =>
                          b.zones[0]?.kind === 'Drawers' && b.zones[0]?.frontType === 'external'
                            ? b.zones[0].heightCm + 1.8
                            : 0
                        )
                      );
                      const extDrawerPx = maxExtDrawerCm * scale;
                      const ledZones = mod.hasLedStrip ? mod.ledZones ?? ['inside_hanging'] : [];

                      return (
                        <g
                          key={mod.id}
                          onClick={() => onSelectModule(mod.id)}
                          className="cursor-pointer"
                        >
                          {/* Carcass outline */}
                          <rect
                            x={x0}
                            y={topY}
                            width={wPx}
                            height={hPx - plinthPx}
                            rx={mod.hasCurvedEnd ? 14 : 0}
                            fill={xrayInterior ? '#111827' : matColor}
                            fillOpacity={xrayInterior ? 0.95 : 0.25}
                            stroke={isSel ? '#3b82f6' : '#64748b'}
                            strokeWidth={isSel ? 2.5 : 1.2}
                          />

                          {/* Cornice */}
                          {mod.composite?.hasCornice && (
                            <polygon
                              points={`${x0 - 4},${topY} ${x0 + wPx + 4},${topY} ${x0 + wPx},${topY - 12} ${x0},${topY - 12}`}
                              fill={matColor}
                              fillOpacity="0.65"
                              stroke="#94a3b8"
                            />
                          )}

                          {/* Plinth */}
                          {plinthPx > 0 &&
                            mod.plinthSideMode !== 'sidesToFloor' &&
                            mod.presetKind !== 'BedBridge' &&
                            mod.presetKind !== 'IntegratedDesk' &&
                            mod.presetKind !== 'VanityTable' && (
                              <rect
                                x={x0}
                                y={floorY - plinthPx}
                                width={wPx}
                                height={plinthPx}
                                fill="#18181b"
                                stroke="#3f3f46"
                              />
                            )}

                          {/* TopRows (1 or 2 tiers) */}
                          {tbPx > 0 && (() => {
                            const rows =
                              mod.topRows && mod.topRows.length > 0
                                ? mod.topRows
                                : [{ id: 'tr', heightCm: topBoxTotalCm, doorCount: Math.max(1, mod.doorCount) }];
                            let trY = topY;
                            return rows.map((tr, ri) => {
                              const rowH = tr.heightCm * scale;
                              const rowY = trY;
                              trY += rowH;
                              if (xrayInterior || mod.doorSystem === 'Open') {
                                const cnt = Math.max(1, tr.doorCount);
                                const trDw = wPx / cnt;
                                const tPx = CAD_2D_STANDARD.dimensions.boardThicknessCm * scale;
                                return (
                                  <g key={tr.id}>
                                    <rect x={x0} y={rowY} width={wPx} height={rowH} fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
                                    {Array.from({ length: cnt - 1 }).map((__, di) => (
                                      <rect
                                        key={`tr_div_${di}`}
                                        x={x0 + (di + 1) * trDw - tPx / 2}
                                        y={rowY + tPx}
                                        width={tPx}
                                        height={Math.max(4, rowH - 2 * tPx)}
                                        fill="#475569"
                                        stroke="#93c5fd"
                                        strokeWidth="0.8"
                                      />
                                    ))}
                                    {tr.heightCm >= 45 && (
                                      <line
                                        x1={x0 + 2}
                                        y1={rowY + rowH / 2}
                                        x2={x0 + wPx - 2}
                                        y2={rowY + rowH / 2}
                                        stroke="#38bdf8"
                                        strokeWidth="1.3"
                                        strokeDasharray="3 2"
                                      />
                                    )}
                                    <text x={x0 + wPx / 2} y={rowY + rowH / 2 + 3} fill="#7dd3fc" fontSize="9.5" textAnchor="middle">
                                      Top#{ri + 1} {tr.heightCm}cm ({tr.doorCount}k)
                                    </text>
                                  </g>
                                );
                              }
                              const cnt = Math.max(1, tr.doorCount);
                              const trDw = wPx / cnt;
                              return Array.from({ length: cnt }).map((__, tdi) => (
                                <rect
                                  key={`${tr.id}_d_${tdi}`}
                                  x={x0 + tdi * trDw + 1}
                                  y={rowY + 1}
                                  width={Math.max(6, trDw - 2)}
                                  height={Math.max(6, rowH - 2)}
                                  fill={matColor}
                                  fillOpacity="0.32"
                                  stroke="#64748b"
                                />
                              ));
                            });
                          })()}

                          {/* Composite visuals */}
                          {isComp && renderCompositeFront(mod, x0, floorY, matColor, secColor)}

                          {/* Interior or Doors (non-composite modules) */}
                          {!isComp && (xrayInterior || mod.doorSystem === 'Open') ? (
                            renderInteriorSvg(mod, x0, floorY)
                          ) : !isComp ? (
                            <g>
                              {extDrawerPx > 0 &&
                                bays.map((bay, bi) => {
                                  const bayX = x0 + bays.slice(0, bi).reduce((s, b) => s + b.widthCm * scale, 0);
                                  const bayW = bay.widthCm * scale;
                                  const drZone = bay.zones[0];
                                  if (!drZone || drZone.kind !== 'Drawers' || drZone.frontType !== 'external') return null;
                                  const dCount = drZone.drawerCount ?? 3;
                                  const drZonePx = drZone.heightCm * scale;
                                  const dEach = drZonePx / dCount;
                                  return Array.from({ length: dCount }).map((_, di) => {
                                    const dy = floorY - plinthPx - (di + 1) * dEach;
                                    return (
                                      <g key={`${bay.id}_extd_${di}`}>
                                        <rect
                                          x={bayX + 1.5}
                                          y={dy + 1}
                                          width={Math.max(8, bayW - 3)}
                                          height={Math.max(4, dEach - 2)}
                                          fill={mod.doorStyle === 'TwoTone' ? secColor : matColor}
                                          fillOpacity="0.38"
                                          stroke="#94a3b8"
                                        />
                                        <line
                                          x1={bayX + bayW / 2 - 10}
                                          y1={dy + dEach / 2}
                                          x2={bayX + bayW / 2 + 10}
                                          y2={dy + dEach / 2}
                                          stroke="#e2e8f0"
                                          strokeWidth="2"
                                        />
                                      </g>
                                    );
                                  });
                                })}

                              {Array.from({ length: Math.max(1, mod.doorCount) }).map((_, di) => {
                                const dw = wPx / mod.doorCount;
                                const dx = x0 + di * dw;
                                const dy = topY + tbPx + 1.5;
                                const dh = Math.max(20, hcPx - extDrawerPx - 3);
                                const innerDw = Math.max(8, dw - 3);
                                const style = mod.doorStyle;
                                const isMirror = style === 'Mirror';
                                const isGlass = style === 'Glass' || style === 'BlackFrameGlass';
                                const isBlackFrame = style === 'BlackFrameGlass';
                                const isShaker = style === 'Shaker';
                                const isSlatted = style === 'Slatted';
                                const isPartialFluted = style === 'PartialFluted';
                                const isArched = style === 'Arched';
                                const isTwoTone = style === 'TwoTone';
                                const isMilled = style === 'MilledInlay';
                                const slatCount = isSlatted || isPartialFluted ? Math.max(2, Math.floor((innerDw - 6) / 6)) : 0;
                                const isSliding = mod.doorSystem === 'Sliding';
                                const isLeftLeaf = di % 2 === 0;
                                const hx = isSliding
                                  ? isLeftLeaf
                                    ? dx + 7
                                    : dx + dw - 7
                                  : isLeftLeaf
                                    ? dx + dw - 9
                                    : dx + 9;
                                const hy = dy + dh * 0.48;

                                return (
                                  <g key={di}>
                                    <rect
                                      x={dx + 1.5}
                                      y={dy}
                                      width={innerDw}
                                      height={dh}
                                      fill={
                                        isMirror
                                          ? '#334155'
                                          : isGlass
                                            ? '#0c4a6e'
                                            : isTwoTone && di % 2 === 1
                                              ? secColor
                                              : matColor
                                      }
                                      fillOpacity={isMirror ? 0.9 : isGlass ? 0.25 : 0.32}
                                      stroke={isBlackFrame ? '#0f172a' : isMirror ? '#cbd5e1' : isGlass ? '#38bdf8' : '#64748b'}
                                      strokeWidth={isBlackFrame ? '3.2' : isMirror || isGlass ? '1.4' : '1'}
                                    />
                                    {isShaker && innerDw > 16 && dh > 20 && (
                                      <rect
                                        x={dx + 7.5}
                                        y={dy + 7}
                                        width={innerDw - 12}
                                        height={dh - 14}
                                        fill="none"
                                        stroke="#94a3b8"
                                        strokeWidth="1"
                                        strokeOpacity="0.8"
                                      />
                                    )}
                                    {isArched && innerDw > 16 && dh > 40 && (
                                      <path
                                        d={`M ${dx + 8} ${dy + dh - 8} L ${dx + 8} ${dy + 34} A ${(innerDw - 13) / 2} 22 0 0 1 ${dx + innerDw - 5} ${dy + 34} L ${dx + innerDw - 5} ${dy + dh - 8} Z`}
                                        fill="none"
                                        stroke="#cbd5e1"
                                        strokeWidth="1.2"
                                      />
                                    )}
                                    {isMilled && innerDw > 14 && (
                                      <line
                                        x1={dx + innerDw * 0.72}
                                        y1={dy + 8}
                                        x2={dx + innerDw * 0.72}
                                        y2={dy + dh - 8}
                                        stroke="#eab308"
                                        strokeWidth="1.8"
                                      />
                                    )}
                                    {isGlass && innerDw > 16 && dh > 20 && (
                                      <g>
                                        <rect
                                          x={dx + 7}
                                          y={dy + 6}
                                          width={innerDw - 11}
                                          height={dh - 12}
                                          fill="#38bdf8"
                                          fillOpacity="0.12"
                                          stroke={isBlackFrame ? '#1e293b' : '#7dd3fc'}
                                          strokeWidth={isBlackFrame ? '1.6' : '0.9'}
                                        />
                                        <line x1={dx + 10} y1={dy + 22} x2={dx + 22} y2={dy + 10} stroke="#bae6fd" strokeWidth="1" strokeOpacity="0.6" />
                                      </g>
                                    )}
                                    {(isSlatted || isPartialFluted) &&
                                      Array.from({ length: slatCount }).map((_, si) => (
                                        <line
                                          key={si}
                                          x1={dx + 4.5 + si * ((innerDw - 6) / Math.max(1, slatCount))}
                                          y1={isPartialFluted ? dy + dh * 0.55 : dy + 2}
                                          x2={dx + 4.5 + si * ((innerDw - 6) / Math.max(1, slatCount))}
                                          y2={dy + dh - 2}
                                          stroke="#94a3b8"
                                          strokeWidth="1.2"
                                          strokeOpacity="0.65"
                                        />
                                      ))}
                                    {isMirror && (
                                      <g stroke="#e2e8f0" strokeOpacity="0.55" strokeWidth="1.2">
                                        <line x1={dx + 8} y1={dy + 28} x2={dx + 26} y2={dy + 10} />
                                        <line x1={dx + 8} y1={dy + 40} x2={dx + 38} y2={dy + 10} />
                                      </g>
                                    )}
                                    {renderHandleSvg(mod, `${mod.id}_${di}`, hx, hy, dy, dh, isLeftLeaf)}
                                    {mod.doorSystem === 'Sliding' && (
                                      <text
                                        x={dx + dw / 2}
                                        y={topY + tbPx + hcPx / 2}
                                        fill="#93c5fd"
                                        fontSize="14"
                                        textAnchor="middle"
                                      >
                                        {di % 2 === 0 ? '→' : '←'}
                                      </text>
                                    )}
                                  </g>
                                );
                              })}
                            </g>
                          ) : null}

                          {/* Multi-zone LED indicator */}
                          {mod.hasLedStrip && (
                            <g>
                              {(ledZones.includes('vertical_profile') || ledZones.includes('inside_hanging')) && (
                                <line
                                  x1={x0 + 5}
                                  y1={topY + tbPx + 5}
                                  x2={x0 + 5}
                                  y2={floorY - plinthPx - 5}
                                  stroke="#fbbf24"
                                  strokeWidth="2.5"
                                />
                              )}
                              {ledZones.includes('under_bridge_niche') && (
                                <line
                                  x1={x0 + 6}
                                  y1={floorY - (mod.composite?.bridgeClearanceCm ?? 145) * scale}
                                  x2={x0 + wPx - 6}
                                  y2={floorY - (mod.composite?.bridgeClearanceCm ?? 145) * scale}
                                  stroke="#fbbf24"
                                  strokeWidth="2.5"
                                />
                              )}
                            </g>
                          )}

                          {/* Labels & Width Dimension */}
                          <text x={x0 + wPx / 2} y={topY - 16} fill="#e2e8f0" fontSize="11" fontWeight="600" textAnchor="middle">
                            {armBlock.arm}#{mIdx + 1} · {meta.label}
                          </text>
                          <line x1={x0 + 2} y1={floorY + 20} x2={x0 + wPx - 2} y2={floorY + 20} stroke="#38bdf8" strokeWidth="1.2" />
                          <text x={x0 + wPx / 2} y={floorY + 34} fill="#38bdf8" fontSize="11" fontWeight="700" textAnchor="middle">
                            {mod.widthCm} cm
                          </text>
                        </g>
                      );
                    })}

                    {/* Total Arm Height Dimension */}
                    {armBlock.modules[0] && (
                      <g>
                        <line
                          x1={startX - 35}
                          y1={floorY}
                          x2={startX - 35}
                          y2={floorY - armBlock.modules[0].heightCm * scale}
                          stroke="#94a3b8"
                        />
                        <text
                          x={startX - 42}
                          y={floorY - (armBlock.modules[0].heightCm * scale) / 2}
                          fill="#cbd5e1"
                          fontSize="11"
                          textAnchor="middle"
                          transform={`rotate(-90 ${startX - 42} ${floorY - (armBlock.modules[0].heightCm * scale) / 2})`}
                        >
                          H = {armBlock.modules[0].heightCm} cm
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}

        {viewMode === 'top' && (
          <svg
            ref={svgRef}
            width={topSvgWidth}
            height={topSvgHeight}
            viewBox={`0 0 ${topSvgWidth} ${topSvgHeight}`}
            onClick={(e) => {
              if (e.target === e.currentTarget && selectedId) {
                onSelectModule(null);
              }
            }}
            className="block mx-auto select-none"
          >
            <CadSvgDefs />
            <rect width="100%" height="100%" fill="#09090b" />
            <g data-testid="wardrobe-top-view">
              <text x={60} y={32} fill="#e4e4e7" fontSize="12" fontWeight="700">
                PAMJA NGA LART (Planimetria Teknike e Dollapit — Ndarjet, Shufrat, Sirtarët & Hapja e Dyerve)
              </text>
              {(() => {
                const startX = 100;
                const startY = 82;
                const wallExtentPx =
                  Math.max(
                    config.wallLengthCm,
                    ...activeArms.map((a) => a.modules.reduce((s, m) => s + m.widthCm, 0))
                  ) *
                    scale +
                  16;
                let curX = startX;
                const maxDepthA = Math.max(40, ...config.modulesA.map((m) => m.depthCm));
                const yCornerStart = startY + maxDepthA * scale;

                return (
                  <g>
                    {/* Muri kryesor A */}
                    <rect
                      x={startX - 8}
                      y={startY - 14}
                      width={wallExtentPx}
                      height={14}
                      fill="#1f2937"
                      data-print-fill="#f1f5f9"
                      stroke="#52525b"
                      strokeWidth={1}
                    />
                    <rect
                      x={startX - 8}
                      y={startY - 14}
                      width={wallExtentPx}
                      height={14}
                      fill="url(#wallBrickHatch)"
                      opacity={0.5}
                    />
                    <text x={startX} y={startY - 20} fill="#a1a1aa" fontSize="10" fontFamily="monospace">
                      Muri A · {config.wallLengthCm} cm
                    </text>

                    {config.modulesA.map((mod, idx) => {
                      const x = curX;
                      const w = mod.widthCm * scale;
                      curX += w;
                      return (
                        <g
                          key={mod.id}
                          transform={`translate(${x}, ${startY})`}
                          onClick={() => onSelectModule(mod.id)}
                          className="cursor-pointer"
                        >
                          {renderModulePlanLocal(mod, `A#${idx + 1}`, false)}
                        </g>
                      );
                    })}

                    {/* Krahu B (Majtas / LShape) */}
                    {(config.layoutShape === 'LShape' || config.layoutShape === 'UShape') &&
                      config.modulesB.length > 0 &&
                      (() => {
                        let curY = yCornerStart;
                        return (
                          <g>
                            <rect
                              x={startX - 14}
                              y={yCornerStart}
                              width={14}
                              height={Math.max(40, sumWidthBCm * scale + 20)}
                              fill="#1f2937"
                              data-print-fill="#f1f5f9"
                              stroke="#52525b"
                              strokeWidth={1}
                            />
                            {config.modulesB.map((mod, idx) => {
                              const y = curY;
                              const len = mod.widthCm * scale;
                              curY += len;
                              return (
                                <g
                                  key={mod.id}
                                  transform={`translate(${startX}, ${y + len}) rotate(-90)`}
                                  onClick={() => onSelectModule(mod.id)}
                                  className="cursor-pointer"
                                >
                                  {renderModulePlanLocal(mod, `B#${idx + 1}`, true)}
                                </g>
                              );
                            })}
                          </g>
                        );
                      })()}

                    {/* Krahu C (Djathtas te UShape) */}
                    {config.layoutShape === 'UShape' &&
                      config.modulesC.length > 0 &&
                      (() => {
                        const armCRightWallX = Math.max(curX, startX + config.wallLengthCm * scale);
                        let curY = yCornerStart;
                        return (
                          <g>
                            <rect
                              x={armCRightWallX}
                              y={yCornerStart}
                              width={14}
                              height={Math.max(40, sumWidthCCm * scale + 20)}
                              fill="#1f2937"
                              data-print-fill="#f1f5f9"
                              stroke="#52525b"
                              strokeWidth={1}
                            />
                            {config.modulesC.map((mod, idx) => {
                              const y = curY;
                              const len = mod.widthCm * scale;
                              curY += len;
                              return (
                                <g
                                  key={mod.id}
                                  transform={`translate(${armCRightWallX}, ${y}) rotate(90)`}
                                  onClick={() => onSelectModule(mod.id)}
                                  className="cursor-pointer"
                                >
                                  {renderModulePlanLocal(mod, `C#${idx + 1}`, true)}
                                </g>
                              );
                            })}
                          </g>
                        );
                      })()}

                    {/* Legjenda standarde CAD */}
                    <CadLegendStrip
                      x={startX}
                      y={topSvgHeight - 36}
                      items={WARDROBE_TOP_LEGEND}
                      spacingPx={172}
                    />
                  </g>
                );
              })()}
            </g>
          </svg>
        )}

        {viewMode === 'side' && (
          <svg
            ref={svgRef}
            width={sideSvgWidth}
            height={sideSvgHeight}
            viewBox={`0 0 ${sideSvgWidth} ${sideSvgHeight}`}
            className="block mx-auto select-none"
          >
            <CadSvgDefs />
            <rect width="100%" height="100%" fill="#09090b" />
            {activeArms.map((armBlock, armIdx) => {
              const targetMod =
                armBlock.modules.find((m) => m.id === selectedId) ?? armBlock.modules[0];
              if (!targetMod) return null;

              const tCm = CAD_2D_STANDARD.dimensions.boardThicknessCm;
              const tPx = tCm * scale;
              const bandTop = 18 + armIdx * sideArmBandH;
              const baseY = bandTop + 76 + maxHeightCm * scale;
              const ceilingY = baseY - config.roomHeightCm * scale;
              const wallX = 240;
              const dPx = targetMod.depthCm * scale;
              const hPx = targetMod.heightCm * scale;
              const plinthPx = targetMod.plinthCm * scale;
              const topBoxTotalCm = getModuleTopBoxTotalCm(targetMod);
              const tbPx = topBoxTotalCm * scale;
              const modTopY = baseY - hPx;
              const mat = CABINET_MATERIALS[targetMod.material ?? config.globalMaterial] ?? CABINET_MATERIALS.OakWood;
              const secMat = CABINET_MATERIALS[targetMod.secondaryMaterial ?? targetMod.material ?? config.globalMaterial] ?? mat;
              const meta = WARDROBE_MODULE_METAS[targetMod.presetKind ?? 'HangLong'];
              const modIndexInArm = armBlock.modules.findIndex((m) => m.id === targetMod.id) + 1;
              const isComp = isWardrobeCompositeKind(targetMod.presetKind);
              const bays = getEffectiveModuleBays(targetMod);
              const primaryBay = bays[0];
              const isNoPlinthComp =
                targetMod.presetKind === 'BedBridge' ||
                targetMod.presetKind === 'IntegratedDesk' ||
                targetMod.presetKind === 'VanityTable';
              const bodyBottomY = baseY - plinthPx;
              const bodyTopY = modTopY + tbPx;
              const bodyPx = Math.max(20, bodyBottomY - bodyTopY);
              const interiorX1 = wallX + (CAD_2D_STANDARD.dimensions.hdfSetbackCm + CAD_2D_STANDARD.dimensions.hdfThicknessCm) * scale;
              const interiorX2 = wallX + dPx - 0.8 * scale;
              const topRows =
                targetMod.topRows && targetMod.topRows.length > 0
                  ? targetMod.topRows
                  : topBoxTotalCm > 0
                    ? [{ id: 'tr', heightCm: topBoxTotalCm, doorCount: Math.max(1, targetMod.doorCount) }]
                    : [];

              return (
                <g key={armBlock.arm} data-testid={`wardrobe-side-section-${armBlock.arm}`}>
                  <text x={72} y={bandTop + 14} fill="#e4e4e7" fontSize="12" fontWeight="700">
                    PRERJA ANËSORE ({armBlock.title}) — #{modIndexInArm} {meta.label} ({targetMod.widthCm}×{targetMod.depthCm}×{targetMod.heightCm} cm)
                  </text>

                  <CadModuleSideSelector
                    x={72}
                    y={bandTop + 34}
                    items={armBlock.modules.map((mItem, mIdx) => ({
                      id: mItem.id,
                      label: `#${mIdx + 1} · ${mItem.widthCm}×${mItem.depthCm}`,
                    }))}
                    selectedId={targetMod.id}
                    onSelect={(id) => onSelectModule(id)}
                    maxPerRow={7}
                    testId={`wardrobe-side-selector-${armBlock.arm}`}
                  />

                  <CadWallAndFloorDatum
                    wallX={wallX}
                    floorY={baseY}
                    ceilingY={ceilingY}
                    wallThicknessPx={22}
                    lineLeftPadPx={64}
                    lineRightX={wallX + dPx + 260}
                    ceilingLabel={`Tavani ${config.roomHeightCm} cm`}
                    floorLabel="Dyshemeja ±0.00 cm"
                  />

                  {/* Plinth i tërhequr */}
                  {plinthPx > 0 && targetMod.plinthSideMode !== 'sidesToFloor' && !isNoPlinthComp && (
                    <rect
                      x={wallX}
                      y={baseY - plinthPx}
                      width={Math.max(10, dPx - CAD_2D_STANDARD.dimensions.plinthRecessSetbackCm * scale)}
                      height={plinthPx}
                      fill="#18181b"
                      stroke="#52525b"
                      strokeWidth={1}
                    />
                  )}

                  {/* Kornisha */}
                  {targetMod.composite?.hasCornice && (
                    <polygon
                      points={`${wallX},${modTopY} ${wallX + dPx + 8},${modTopY} ${wallX + dPx + 12},${modTopY - 12} ${wallX},${modTopY - 12}`}
                      fill={mat.colorHex}
                      fillOpacity={0.75}
                      stroke="#f59e0b"
                      strokeWidth={1}
                    />
                  )}

                  {/* Karkasa kryesore: dyshemeja e poshtme + tavani 1.8 cm + kanali HDF 0.4 cm (14 mm) */}
                  <rect x={wallX} y={bodyTopY} width={dPx} height={bodyPx} fill={mat.colorHex} fillOpacity={0.18} stroke="#71717a" strokeWidth={1.2} />
                  <rect x={wallX} y={bodyBottomY - tPx} width={dPx} height={tPx} fill={mat.colorHex} fillOpacity={0.75} stroke="#d4d4d8" strokeWidth={0.8} />
                  <rect x={wallX} y={bodyTopY} width={dPx} height={tPx} fill={mat.colorHex} fillOpacity={0.75} stroke="#d4d4d8" strokeWidth={0.8} />
                  <rect
                    x={wallX + CAD_2D_STANDARD.dimensions.hdfSetbackCm * scale}
                    y={bodyTopY + tPx}
                    width={Math.max(1.8, CAD_2D_STANDARD.dimensions.hdfThicknessCm * scale)}
                    height={Math.max(8, bodyPx - 2 * tPx)}
                    fill="#cbd5e1"
                    opacity={0.82}
                  />
                  <text x={wallX + 4.5 * scale} y={bodyTopY + tPx + 12} fill="#64748b" fontSize="8" fontFamily="monospace">
                    HDF 4mm (14mm)
                  </text>

                  {/* Shënimi i ndarësit vertikal në kavitet */}
                  {!isComp && bays.length > 1 && (
                    <g>
                      <rect
                        x={interiorX1}
                        y={bodyTopY + tPx + 2}
                        width={Math.max(8, interiorX2 - interiorX1)}
                        height={Math.max(12, bodyPx - 2 * tPx - 4)}
                        fill="none"
                        stroke="#64748b"
                        strokeWidth={0.8}
                        strokeDasharray="4 4"
                      />
                      <text x={wallX + dPx / 2} y={bodyBottomY - tPx - 8} textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
                        {bays.length - 1} ndarës vert. ({bays.length} seksione)
                      </text>
                    </g>
                  )}

                  {/* Prerja e zonave të brendshme të dollapit (kthimi i saktë zCurCm) */}
                  {!isComp && primaryBay && (() => {
                    let zCurCm = targetMod.plinthCm + tCm;
                    return primaryBay.zones.map((zone, zIdx) => {
                      const els: React.ReactNode[] = [];
                      if (zIdx > 0) {
                        const sepY = baseY - zCurCm * scale;
                        els.push(
                          <rect
                            key={`side-sep-${zone.id}`}
                            x={interiorX1}
                            y={sepY - tPx / 2}
                            width={Math.max(8, interiorX2 - interiorX1)}
                            height={tPx}
                            fill={mat.colorHex}
                            fillOpacity={0.85}
                            stroke="#cbd5e1"
                            strokeWidth={0.85}
                          />
                        );
                        zCurCm += tCm;
                      }
                      const zoneBottomY = baseY - zCurCm * scale;
                      const zoneHeightPx = zone.heightCm * scale;
                      const zoneTopY = zoneBottomY - zoneHeightPx;

                      if (zone.kind === 'HangLong' || zone.kind === 'HangShort' || zone.kind === 'HangDouble') {
                        const rodCmY = zCurCm + zone.heightCm - 5;
                        const rodY = zoneTopY + 5 * scale;
                        const rodX = wallX + (targetMod.depthCm * 0.5) * scale;
                        const hangerHalf = Math.min(18 * scale, Math.max(9 * scale, (dPx - 6) * 0.42));
                        els.push(
                          <CadHangingRodSideSection
                            key={`side-rod-${zone.id}`}
                            rx={rodX}
                            ry={rodY}
                            hangerHalfPx={hangerHalf}
                            calloutEndX={wallX + dPx + 24}
                            label={`Shufër (H=${Math.round(rodCmY)} cm)`}
                            testId="wardrobe-side-hanging-rod-section"
                          />
                        );
                        if (zone.kind === 'HangDouble') {
                          const rod2Y = zoneBottomY - zoneHeightPx * 0.48;
                          const rod2CmY = zCurCm + zone.heightCm * 0.48;
                          els.push(
                            <CadHangingRodSideSection
                              key={`side-rod2-${zone.id}`}
                              rx={rodX}
                              ry={rod2Y}
                              hangerHalfPx={hangerHalf}
                              calloutEndX={wallX + dPx + 24}
                              label={`Shufër #2 (H=${Math.round(rod2CmY)} cm)`}
                              testId="wardrobe-side-hanging-rod2-section"
                            />
                          );
                        }
                      } else if (zone.kind === 'Shelves') {
                        const count = zone.shelfCount ?? 4;
                        const ys = computeUniformShelfPositions(zoneBottomY, zoneTopY, count);
                        ys.forEach((sy, sIdx) => {
                          els.push(
                            <g key={`side-sh-${zone.id}-${sIdx}`} data-testid="wardrobe-side-shelf-section">
                              <rect
                                x={interiorX1}
                                y={sy - tPx / 2}
                                width={Math.max(8, interiorX2 - interiorX1)}
                                height={tPx}
                                fill={mat.colorHex}
                                fillOpacity={0.85}
                                stroke="#e2e8f0"
                                strokeWidth={0.9}
                              />
                              <circle cx={interiorX1 + 4} cy={sy + tPx / 2 + 1.5} r={1.3} fill="#94a3b8" />
                              <circle cx={interiorX2 - 4} cy={sy + tPx / 2 + 1.5} r={1.3} fill="#94a3b8" />
                            </g>
                          );
                        });
                      } else if (zone.kind === 'ShoeRack') {
                        const count = zone.shelfCount ?? 5;
                        const ys = computeUniformShelfPositions(zoneBottomY, zoneTopY, count);
                        ys.forEach((sy, sIdx) => {
                          const cx = (interiorX1 + interiorX2) / 2;
                          els.push(
                            <g
                              key={`side-shoe-${zone.id}-${sIdx}`}
                              transform={`rotate(${CAD_2D_STANDARD.dimensions.shoeShelfTiltDeg}, ${cx}, ${sy})`}
                              data-testid="wardrobe-side-shoe-section"
                            >
                              <rect
                                x={interiorX1 + 2}
                                y={sy - tPx * 0.4}
                                width={Math.max(8, interiorX2 - interiorX1 - 4)}
                                height={tPx * 0.85}
                                fill={mat.colorHex}
                                fillOpacity={0.8}
                                stroke="#34d399"
                                strokeWidth={1}
                              />
                            </g>
                          );
                        });
                      } else if (zone.kind === 'Drawers') {
                        const count = zone.drawerCount ?? 4;
                        const eachPx = zoneHeightPx / count;
                        const runnerLenCm = Math.min(targetMod.depthCm - 5, targetMod.depthCm >= 55 ? 50 : 40);
                        const boxD = runnerLenCm * scale;
                        const boxLeftX = wallX + dPx - boxD - 2;
                        for (let d = 0; d < count; d += 1) {
                          const dy = zoneBottomY - (d + 1) * eachPx;
                          const boxH = Math.max(8, eachPx - 6);
                          els.push(
                            <g key={`side-drw-${zone.id}-${d}`} data-testid="wardrobe-side-drawer-section">
                              <rect
                                x={boxLeftX}
                                y={dy + 3}
                                width={boxD}
                                height={boxH}
                                fill="#fbbf24"
                                fillOpacity={0.12}
                                stroke="#fbbf24"
                                strokeWidth={1}
                                strokeDasharray="3 2"
                              />
                              <line
                                x1={boxLeftX}
                                y1={dy + 3 + boxH - 2}
                                x2={wallX + dPx}
                                y2={dy + 3 + boxH - 2}
                                stroke="#94a3b8"
                                strokeWidth={1.2}
                              />
                              {zone.frontType === 'external' && (
                                <rect
                                  x={wallX + dPx}
                                  y={dy + 1}
                                  width={tPx}
                                  height={Math.max(4, eachPx - 2)}
                                  fill={mat.colorHex}
                                  fillOpacity={0.85}
                                  stroke="#fbbf24"
                                  strokeWidth={1}
                                />
                              )}
                            </g>
                          );
                        }
                      }

                      zCurCm += zone.heightCm;
                      return els;
                    });
                  })()}

                  {/* Prerja e kompozitave (TvTower, BedBridge, Desk, Vanity, Nightstand) */}
                  {isComp && targetMod.presetKind === 'TvTower' && (() => {
                    const consoleCm = Math.max(targetMod.plinthCm + 42, Math.min(72, targetMod.composite?.bridgeClearanceCm ?? 62));
                    const overheadCm = Math.min(targetMod.heightCm - topBoxTotalCm - 40, consoleCm + 105);
                    const consoleTopY = baseY - consoleCm * scale;
                    const overheadBotY = baseY - overheadCm * scale;
                    const tvCenterY = (consoleTopY + overheadBotY) / 2;
                    return (
                      <g data-testid="wardrobe-side-tvtower-section">
                        {/* Konzola e poshtme + sirtar */}
                        <rect x={wallX} y={consoleTopY} width={dPx} height={tPx} fill={secMat.colorHex} stroke="#e2e8f0" strokeWidth={0.9} />
                        <rect x={wallX + 5 * scale} y={consoleTopY + 8} width={Math.max(12, dPx - 8 * scale)} height={Math.max(12, bodyBottomY - consoleTopY - 18)} fill="#fbbf24" fillOpacity={0.14} stroke="#fbbf24" strokeDasharray="3 2" />
                        {/* Paneli akustik prapa TV + Ekrani TV + LED */}
                        <rect x={wallX} y={overheadBotY} width={2.4 * scale} height={Math.max(20, consoleTopY - overheadBotY)} fill={secMat.colorHex} stroke="#94a3b8" strokeWidth={0.9} />
                        <rect x={wallX + 6 * scale} y={tvCenterY - 34} width={3.2 * scale} height={68} rx={1.5} fill="#020617" data-print-fill="#cbd5e1" stroke="#38bdf8" strokeWidth={1.5} />
                        <line x1={wallX + 3 * scale} y1={tvCenterY - 32} x2={wallX + 3 * scale} y2={tvCenterY + 32} stroke="#fbbf24" strokeWidth={2} />
                        {/* Dollapi i sipërm */}
                        <rect x={wallX} y={overheadBotY - tPx} width={dPx} height={tPx} fill={mat.colorHex} stroke="#e2e8f0" strokeWidth={0.9} />
                        <rect x={wallX} y={bodyTopY} width={dPx} height={Math.max(16, overheadBotY - bodyTopY)} fill={mat.colorHex} fillOpacity={0.22} stroke="#94a3b8" />
                      </g>
                    );
                  })()}

                  {isComp && targetMod.presetKind === 'BedBridge' && (() => {
                    const clearCm = targetMod.composite?.bridgeClearanceCm ?? 150;
                    const bridgeBotY = baseY - clearCm * scale;
                    const bedLenPx = 195 * scale;
                    return (
                      <g data-testid="wardrobe-side-bedbridge-section">
                        <rect x={wallX} y={bridgeBotY - tPx} width={dPx} height={tPx} fill={mat.colorHex} stroke="#e2e8f0" strokeWidth={0.9} />
                        <rect x={wallX + 2} y={bridgeBotY + 12} width={6 * scale} height={Math.max(24, baseY - bridgeBotY - 58)} rx={2} fill={targetMod.composite?.upholsteredColor ?? '#475569'} stroke="#94a3b8" />
                        <rect x={wallX + 8 * scale} y={baseY - 48} width={bedLenPx} height={20} rx={3} fill="#e2e8f0" fillOpacity={0.78} stroke="#cbd5e1" />
                        <rect x={wallX + 8 * scale} y={baseY - 28} width={bedLenPx} height={28} fill={secMat.colorHex} fillOpacity={0.45} stroke="#94a3b8" />
                      </g>
                    );
                  })()}

                  {isComp && (targetMod.presetKind === 'IntegratedDesk' || targetMod.presetKind === 'VanityTable') && (() => {
                    const clearCm = targetMod.composite?.bridgeClearanceCm ?? 75;
                    const deskY = baseY - clearCm * scale;
                    return (
                      <g data-testid="wardrobe-side-desk-section">
                        <rect x={wallX} y={deskY} width={dPx} height={tPx * 1.3} fill={secMat.colorHex} stroke="#e2e8f0" strokeWidth={0.9} />
                        <rect x={wallX + 4 * scale} y={deskY + tPx * 1.3} width={Math.max(12, dPx - 6 * scale)} height={20} fill="#fbbf24" fillOpacity={0.14} stroke="#fbbf24" strokeDasharray="3 2" />
                        <rect x={wallX + dPx * 0.45} y={baseY - 46 * scale} width={34 * scale} height={46 * scale} rx={3} fill="#334155" fillOpacity={0.65} stroke="#94a3b8" />
                      </g>
                    );
                  })()}

                  {/* TopBox multi-tier prerja (përfshirë raftin >= 45 cm) */}
                  {topRows.length > 0 && (() => {
                    let trY = modTopY;
                    return (
                      <g data-testid="wardrobe-side-topbox-section">
                        {topRows.map((tr, ri) => {
                          const rowH = tr.heightCm * scale;
                          const rowY = trY;
                          trY += rowH;
                          return (
                            <g key={`side-tr-${tr.id}-${ri}`}>
                              <rect x={wallX} y={rowY} width={dPx} height={rowH} fill={mat.colorHex} fillOpacity={0.22} stroke="#60a5fa" strokeWidth={1.2} />
                              <rect x={wallX} y={rowY} width={dPx} height={tPx} fill={mat.colorHex} fillOpacity={0.78} stroke="#93c5fd" strokeWidth={0.8} />
                              <rect x={wallX} y={rowY + rowH - tPx} width={dPx} height={tPx} fill={mat.colorHex} fillOpacity={0.78} stroke="#93c5fd" strokeWidth={0.8} />
                              <rect
                                x={wallX + CAD_2D_STANDARD.dimensions.hdfSetbackCm * scale}
                                y={rowY + tPx}
                                width={Math.max(1.5, CAD_2D_STANDARD.dimensions.hdfThicknessCm * scale)}
                                height={Math.max(4, rowH - 2 * tPx)}
                                fill="#cbd5e1"
                                opacity={0.8}
                              />
                              {tr.heightCm >= 45 && (
                                <rect
                                  x={interiorX1}
                                  y={rowY + rowH / 2 - tPx / 2}
                                  width={Math.max(8, interiorX2 - interiorX1)}
                                  height={tPx}
                                  fill={mat.colorHex}
                                  fillOpacity={0.85}
                                  stroke="#93c5fd"
                                  strokeWidth={0.9}
                                />
                              )}
                              {targetMod.doorSystem !== 'Open' && (
                                <rect
                                  x={wallX + dPx}
                                  y={rowY + 1}
                                  width={tPx}
                                  height={Math.max(6, rowH - 2)}
                                  fill={mat.colorHex}
                                  fillOpacity={0.85}
                                  stroke="#93c5fd"
                                  strokeWidth={1}
                                />
                              )}
                            </g>
                          );
                        })}
                      </g>
                    );
                  })()}

                  {/* Prerja e kanatit ballor + profili anësor i dorezës */}
                  {!isComp && targetMod.doorSystem !== 'Open' && (() => {
                    const extH =
                      primaryBay?.zones[0]?.kind === 'Drawers' && primaryBay.zones[0].frontType === 'external'
                        ? (primaryBay.zones[0].heightCm + tCm) * scale
                        : 0;
                    const doorH = Math.max(16, bodyPx - extH - 2);
                    if (targetMod.doorSystem === 'Sliding') {
                      return (
                        <g>
                          <rect x={wallX + dPx} y={bodyTopY + 1} width={tPx} height={doorH} fill={mat.colorHex} fillOpacity={0.78} stroke="#38bdf8" strokeWidth={1} />
                          <rect x={wallX + dPx + tPx + 1.5} y={bodyTopY + 1} width={tPx} height={doorH} fill={mat.colorHex} fillOpacity={0.88} stroke="#e4e4e7" strokeWidth={1} />
                        </g>
                      );
                    }
                    return (
                      <g>
                        <rect
                          x={wallX + dPx}
                          y={bodyTopY + 1}
                          width={tPx}
                          height={doorH}
                          fill={targetMod.doorStyle === 'Mirror' ? '#bae6fd' : mat.colorHex}
                          fillOpacity={0.85}
                          stroke="#e4e4e7"
                          strokeWidth={1}
                        />
                        {targetMod.handle !== 'None' && (
                          <rect
                            x={wallX + dPx + tPx}
                            y={bodyTopY + doorH * 0.45 - 16}
                            width={targetMod.handle === 'ProfileIncaso' ? 1.5 : 3.5}
                            height={32}
                            rx={1}
                            fill="#f59e0b"
                          />
                        )}
                      </g>
                    );
                  })()}

                  {/* Vizorja Vertikale e Lartësisë (Majtas Murit) */}
                  <g stroke="#71717a" strokeWidth={0.9}>
                    <line x1={wallX - 44} y1={baseY} x2={wallX - 44} y2={modTopY} />
                    <line x1={wallX - 50} y1={baseY} x2={wallX - 38} y2={baseY} />
                    <line x1={wallX - 50} y1={modTopY} x2={wallX - 38} y2={modTopY} />
                    {plinthPx > 0 && <line x1={wallX - 48} y1={bodyBottomY} x2={wallX - 40} y2={bodyBottomY} />}
                    {tbPx > 0 && <line x1={wallX - 48} y1={bodyTopY} x2={wallX - 40} y2={bodyTopY} />}
                  </g>
                  <text x={wallX - 54} y={(baseY + modTopY) / 2} textAnchor="end" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                    H={targetMod.heightCm} cm
                  </text>
                  {plinthPx > 0 && (
                    <text x={wallX - 54} y={baseY - plinthPx / 2 + 3} textAnchor="end" fill="#a1a1aa" fontSize="8.5" fontFamily="monospace">
                      Plint {targetMod.plinthCm}
                    </text>
                  )}
                  {tbPx > 0 && (
                    <text x={wallX - 54} y={modTopY + tbPx / 2 + 3} textAnchor="end" fill="#93c5fd" fontSize="8.5" fontFamily="monospace">
                      TopBox {topBoxTotalCm}
                    </text>
                  )}

                  {/* Kuota e Thellësisë Poshtë */}
                  <g>
                    <line x1={wallX} y1={baseY + 18} x2={wallX + dPx} y2={baseY + 18} stroke="#94a3b8" strokeWidth={1} />
                    <line x1={wallX} y1={baseY + 12} x2={wallX} y2={baseY + 24} stroke="#94a3b8" strokeWidth={1} />
                    <line x1={wallX + dPx} y1={baseY + 12} x2={wallX + dPx} y2={baseY + 24} stroke="#94a3b8" strokeWidth={1} />
                    <text x={wallX + dPx / 2} y={baseY + 33} textAnchor="middle" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                      Thellësia e karkasës: {targetMod.depthCm} cm {targetMod.doorSystem !== 'Open' ? `(+${tCm} cm kanata)` : ''}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
};

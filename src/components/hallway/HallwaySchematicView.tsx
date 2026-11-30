/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { CABINET_MATERIALS } from '../../types/kitchen';
import {
  HALLWAY_CUSHION_COLORS,
  HALLWAY_MODULE_METAS,
  HALLWAY_PRODUCTION_STANDARDS,
  HallwayConfig,
  HallwayModule,
} from '../../types/hallway';
import { export2dSvgToPdf } from '../../services/pdfExport';
import { HallwayThreeView } from './HallwayThreeView';
import { HallwayPreviewMode3D } from './HallwayPreviewMode3D';
import {
  collectHallwayPanelAndHandleSpecs,
  computeHallwayBayBounds,
  computeHallwayZoneLayout,
} from './hallwayHandleHelpers';
import { ErrorBoundary } from '../ErrorBoundary';
import {
  CadSvgDefs,
  CadModuleSideSelector,
  CadWallAndFloorDatum,
  CadDoorSwingPlan,
  CadDrawerBoxPlan,
  CadHangingRodPlan,
  CadHangingRodSideSection,
  CadLegendStrip,
} from '../cad/Cad2dPrimitives';
import {
  Eye,
  EyeOff,
  FileDown,
  Layers,
  Box,
  ArrowUpFromLine,
  Scissors,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
  Grid3x3,
  Sun,
} from 'lucide-react';

interface HallwaySchematicViewProps {
  config: HallwayConfig;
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

export const HallwaySchematicView: React.FC<HallwaySchematicViewProps> = ({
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
  const [viewMode, setViewMode] = useState<'front' | 'top' | 'side' | 'preview' | '3d'>('front');
  const [xrayInterior, setXrayInterior] = useState(true);
  const [localDoorsHidden, setLocalDoorsHidden] = useState(false);
  const [localDoorsOpen, setLocalDoorsOpen] = useState(false);
  const doorsHidden = controlledDoorsHidden ?? localDoorsHidden;
  const doorsOpen = controlledDoorsOpen ?? localDoorsOpen;
  const handleToggleDoorsHidden = onToggleDoorsHidden ?? setLocalDoorsHidden;
  const handleToggleDoorsOpen = onToggleDoorsOpen ?? setLocalDoorsOpen;
  const [ambientIntensity, setAmbientIntensity] = useState(1.0);
  const [edgedFaces, setEdgedFaces] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pendingExternalExport, setPendingExternalExport] = useState<'front' | null>(null);
  const externalExportPromiseRef = useRef<{
    resolve: () => void;
    reject: (err: unknown) => void;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const is2dMode = viewMode !== '3d' && viewMode !== 'preview';

  const scale = 2.1;
  const activeArms: Array<{ arm: 'A' | 'B'; title: string; modules: HallwayModule[] }> = [
    { arm: 'A', title: 'KRAHU A (Kryesor)', modules: config.modulesA },
  ];
  if (config.layoutShape === 'LShape') {
    activeArms.push({ arm: 'B', title: 'KRAHU B (Anësor)', modules: config.modulesB });
  }

  const maxRunWidthCm = Math.max(
    config.wallLengthCm,
    ...activeArms.map((a) => a.modules.reduce((s, m) => s + m.widthCm, 0)),
    120
  );
  const maxHeightCm = Math.max(
    config.roomHeightCm,
    ...activeArms.flatMap((a) => a.modules.map((m) => m.heightCm)),
    275
  );
  const maxDepthACm = Math.max(30, ...config.modulesA.map((m) => m.depthCm));
  const sumWidthBCm =
    config.layoutShape === 'LShape'
      ? config.modulesB.reduce((s, m) => s + m.widthCm, 0)
      : 0;

  const frontSvgWidth = Math.max(920, maxRunWidthCm * scale + 180);
  const armBandHeight = maxHeightCm * scale + 120;
  const frontSvgHeight = Math.max(660, activeArms.length * armBandHeight + 40);

  const topSvgWidth = Math.max(960, maxRunWidthCm * scale + 280);
  const topSvgHeight =
    config.layoutShape === 'Straight'
      ? Math.max(480, maxDepthACm * scale + 280)
      : Math.max(680, (maxDepthACm + sumWidthBCm) * scale + 280);

  const sideSvgWidth = 940;
  const sideArmBandH = maxHeightCm * scale + 186;
  const sideSvgHeight = Math.max(720, activeArms.length * sideArmBandH + 24);

  const exportSvgForMode = async (targetView: 'front' | 'top' | 'side') => {
    if (!svgRef.current) {
      throw new Error('Pamja 2D nuk u gjet për eksport.');
    }
    const w = targetView === 'front' ? frontSvgWidth : targetView === 'top' ? topSvgWidth : sideSvgWidth;
    const h = targetView === 'front' ? frontSvgHeight : targetView === 'top' ? topSvgHeight : sideSvgHeight;
    await export2dSvgToPdf(svgRef.current, {
      viewKind: targetView,
      viewTitle: `Garderobë Korridori — ${targetView === 'front' ? 'Pamja Ballore' : targetView === 'top' ? 'Pamja nga Lart' : 'Pamja Anësore'}`,
      subtitle: `Forma: ${config.layoutShape} · Muri: ${config.wallLengthCm} cm · Dhoma: ${config.roomHeightCm} cm`,
      filename: `3DPanel_Garderobe_2D_${targetView}_${new Date().toISOString().slice(0, 10)}.pdf`,
      widthPx: w,
      heightPx: h,
    });
  };

  const handleExportPdf = async () => {
    if (!svgRef.current || viewMode === '3d' || viewMode === 'preview') return;
    setIsExportingPdf(true);
    try {
      await exportSvgForMode(viewMode);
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
      if (is2dMode && svgRef.current) {
        try {
          await exportSvgForModeRef.current(viewMode as 'front' | 'top' | 'side');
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
  }, [export2dPdfRef, viewMode, is2dMode]);

  const renderModuleFrontSvg = (mod: HallwayModule, x0: number, floorY: number) => {
    const zones = computeHallwayZoneLayout(mod);
    const t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
    const tPx = t * scale;
    const bayList = computeHallwayBayBounds(mod.widthCm, mod.verticalDividers, t);
    const spec = collectHallwayPanelAndHandleSpecs(mod, config.globalHandle);
    const wPx = mod.widthCm * scale;
    const hPx = mod.heightCm * scale;
    const plinthPx = mod.plinthCm * scale;
    const topBoxPx = mod.topBoxCm * scale;
    const bodyPx = zones.mainBodyH * scale;
    const bodyBottomY = floorY - plinthPx;
    const bodyTopY = bodyBottomY - bodyPx;
    const mat = CABINET_MATERIALS[mod.material ?? config.globalMaterial] ?? CABINET_MATERIALS.OakWood;
    const els: React.ReactNode[] = [];

    // Main lower/full carcass
    els.push(
      <rect
        key="body"
        x={x0}
        y={bodyTopY}
        width={wPx}
        height={bodyPx}
        fill={mat.colorHex}
        fillOpacity={0.28}
        stroke="#71717a"
        strokeWidth={1.3}
      />
    );

    // TopBox carcass + internal divisions (X-ray / no doors) or closed TopBox doors
    if (topBoxPx > 0) {
      const tbTopY = floorY - hPx;
      els.push(
        <rect
          key="topbox"
          x={x0}
          y={tbTopY}
          width={wPx}
          height={topBoxPx}
          fill={mat.colorHex}
          fillOpacity={0.35}
          stroke="#60a5fa"
          strokeWidth={1.2}
        />
      );
      if (xrayInterior || mod.doorCount === 0) {
        const bays = bayList.length;
        for (let b = 1; b < bays; b += 1) {
          const divX = x0 + (b * wPx) / bays - tPx / 2;
          els.push(
            <rect
              key={`tb-div-${b}`}
              x={divX}
              y={tbTopY + tPx}
              width={tPx}
              height={Math.max(4, topBoxPx - 2 * tPx)}
              fill={mat.colorHex}
              fillOpacity={0.55}
              stroke="#93c5fd"
              strokeWidth={0.9}
            />
          );
        }
        if (mod.topBoxCm >= 45) {
          bayList.forEach((bay) => {
            els.push(
              <line
                key={`tb-shelf-${bay.index}`}
                x1={x0 + bay.leftInnerX * scale + 1}
                y1={tbTopY + topBoxPx / 2}
                x2={x0 + bay.rightInnerX * scale - 1}
                y2={tbTopY + topBoxPx / 2}
                stroke="#93c5fd"
                strokeWidth={1.3}
              />
            );
          });
        }
      } else {
        spec.topBoxDoors.forEach((tbDoor) => {
          const dx = x0 + (tbDoor.cx - tbDoor.w / 2) * scale;
          const dy = floorY - (tbDoor.cy + tbDoor.h / 2) * scale;
          const dw = tbDoor.w * scale;
          const dh = tbDoor.h * scale;
          els.push(
            <rect
              key={tbDoor.key}
              x={dx}
              y={dy}
              width={dw}
              height={dh}
              fill={mod.doorStyle === 'Mirror' ? '#bae6fd' : mod.doorStyle === 'Glass' ? '#38bdf8' : mat.colorHex}
              fillOpacity={mod.doorStyle === 'Mirror' ? 0.25 : mod.doorStyle === 'Glass' ? 0.16 : 0.72}
              stroke="#a1a1aa"
              strokeWidth={1.2}
            />
          );
        });
      }
    }

    // Slatted wall panel
    if (mod.hasSlattedBack) {
      const panelTopY = floorY - hPx + topBoxPx;
      const panelH = Math.max(40, bodyTopY - panelTopY);
      els.push(
        <rect
          key="slat-bg"
          x={x0}
          y={panelTopY}
          width={wPx}
          height={panelH}
          fill="#111827"
          stroke="#3f3f46"
          strokeWidth={1}
        />
      );
      const pitchPx = (HALLWAY_PRODUCTION_STANDARDS.slatWidthCm + HALLWAY_PRODUCTION_STANDARDS.slatGapCm) * scale;
      const count = Math.max(4, Math.floor(wPx / pitchPx));
      for (let s = 0; s < count; s += 1) {
        els.push(
          <rect
            key={`slat-${s}`}
            x={x0 + s * pitchPx + 2}
            y={panelTopY + 1}
            width={HALLWAY_PRODUCTION_STANDARDS.slatWidthCm * scale}
            height={panelH - 2}
            fill={mat.colorHex}
            fillOpacity={0.6}
          />
        );
      }
    }

    // Bench cushion
    if (mod.hasBenchCushion) {
      const cushionPx = HALLWAY_PRODUCTION_STANDARDS.cushionThicknessCm * scale;
      const cHex = HALLWAY_CUSHION_COLORS[mod.cushionColor]?.colorHex ?? '#3f3f46';
      els.push(
        <rect
          key="cushion"
          x={x0 + 1}
          y={bodyTopY - cushionPx}
          width={wPx - 2}
          height={cushionPx}
          rx={3}
          fill={cHex}
          stroke="#94a3b8"
          strokeWidth={1}
        />
      );
    }

    // Hat shelf
    if (mod.presetKind === 'BenchWithCoatRack' || mod.presetKind === 'SlattedCoatPanel') {
      const hatY = floorY - hPx + topBoxPx + 24 * scale;
      els.push(
        <rect
          key="hat-shelf"
          x={x0}
          y={hatY}
          width={wPx}
          height={4}
          fill={mat.colorHex}
          stroke="#94a3b8"
          strokeWidth={0.9}
        />
      );
      if (mod.hasLedStrip) {
        els.push(
          <line
            key="hat-led"
            x1={x0 + 4}
            y1={hatY + 5}
            x2={x0 + wPx - 4}
            y2={hatY + 5}
            stroke="#fbbf24"
            strokeWidth={2}
          />
        );
      }
    } else if (mod.hasLedStrip) {
      els.push(
        <line
          key="top-led"
          x1={x0 + 4}
          y1={bodyTopY + 6}
          x2={x0 + wPx - 4}
          y2={bodyTopY + 6}
          stroke="#fbbf24"
          strokeWidth={2}
        />
      );
    }

    // Coat hooks
    if (mod.hookCount > 0) {
      const hookY = floorY - 162 * scale;
      for (let k = 0; k < mod.hookCount; k += 1) {
        const hx = x0 + ((k + 1) * wPx) / (mod.hookCount + 1);
        els.push(
          <g key={`hook-${k}`}>
            <line x1={hx} y1={hookY - 4} x2={hx} y2={hookY + 5} stroke="#e4e4e7" strokeWidth={2} />
            <circle cx={hx} cy={hookY + 5} r={2.3} fill="#38bdf8" />
          </g>
        );
      }
    }

    // Full Mirror Panel
    if (mod.hasMirror) {
      const mTopY = floorY - hPx + topBoxPx + 4;
      const mH = Math.max(80, bodyTopY - mTopY - 4);
      els.push(
        <g key="mirror">
          <rect
            x={x0 + 3}
            y={mTopY}
            width={wPx - 6}
            height={mH}
            rx={2}
            fill="#93c5fd"
            fillOpacity={0.22}
            stroke="#38bdf8"
            strokeWidth={1.5}
          />
          <line
            x1={x0 + 12}
            y1={mTopY + 36}
            x2={x0 + Math.min(wPx - 12, 48)}
            y2={mTopY + 12}
            stroke="#bae6fd"
            strokeWidth={1.6}
            opacity={0.7}
          />
          <line
            x1={x0 + 12}
            y1={mTopY + 54}
            x2={x0 + Math.min(wPx - 12, 62)}
            y2={mTopY + 20}
            stroke="#bae6fd"
            strokeWidth={1.2}
            opacity={0.5}
          />
        </g>
      );
    }

    // X-ray interior or closed doors & drawers (no overlap!)
    if (xrayInterior || (mod.doorCount === 0 && mod.drawerCount === 0)) {
      const dividerSpanHCm =
        zones.drawerSeparatorY !== null
          ? Math.max(10, zones.drawerSeparatorY - t / 2 - (mod.plinthCm + t))
          : zones.mainBodyH - 2 * t;
      const dividerBottomY = bodyBottomY - tPx;
      const dividerTopY = dividerBottomY - dividerSpanHCm * scale;

      // Structural drawer separator shelf when drawers & doors coexist
      if (zones.drawerSeparatorY !== null) {
        const sepY = floorY - zones.drawerSeparatorY * scale;
        els.push(
          <rect
            key="drawer-separator"
            x={x0 + tPx}
            y={sepY - tPx / 2}
            width={Math.max(4, wPx - 2 * tPx)}
            height={tPx}
            fill={mat.colorHex}
            fillOpacity={0.55}
            stroke="#94a3b8"
            strokeWidth={0.9}
          />
        );
      }

      // Vertical dividers (ndarësit vertikalë të brendshëm)
      const bays = bayList.length;
      for (let vd = 0; vd < mod.verticalDividers; vd += 1) {
        const divCenterX = x0 + ((vd + 1) * wPx) / bays;
        els.push(
          <rect
            key={`vdiv-${vd}`}
            x={divCenterX - tPx / 2}
            y={dividerTopY}
            width={tPx}
            height={Math.max(6, dividerBottomY - dividerTopY)}
            fill={mat.colorHex}
            fillOpacity={0.55}
            stroke="#94a3b8"
            strokeWidth={1}
          />
        );
      }

      // Per-bay shelves
      for (let i = 0; i < mod.shelfCount; i += 1) {
        const sy = dividerTopY + ((i + 1) * (dividerBottomY - dividerTopY)) / (mod.shelfCount + 1);
        bayList.forEach((bay) => {
          els.push(
            <rect
              key={`sh-${i}-b${bay.index}`}
              x={x0 + bay.leftInnerX * scale + 0.5}
              y={sy - tPx / 2}
              width={Math.max(4, bay.innerW * scale - 1)}
              height={Math.max(2.5, tPx)}
              fill={mat.colorHex}
              fillOpacity={0.48}
              stroke="#94a3b8"
              strokeWidth={0.9}
            />
          );
        });
      }

      // Per-bay sloped shoe shelves
      for (let i = 0; i < mod.shoeShelfCount; i += 1) {
        const sy = dividerTopY + ((i + 1) * (dividerBottomY - dividerTopY)) / (mod.shoeShelfCount + 1);
        bayList.forEach((bay) => {
          const bx1 = x0 + bay.leftInnerX * scale + 2;
          const bx2 = x0 + bay.rightInnerX * scale - 2;
          els.push(
            <line
              key={`shoe-${i}-b${bay.index}`}
              x1={bx1}
              y1={sy - 3.5}
              x2={bx2}
              y2={sy + 3.5}
              stroke="#34d399"
              strokeWidth={1.6}
            />
          );
        });
      }

      // Per-bay horizontal hanging rod parallel to back wall (boshti X) + end flanges
      if (mod.hasHangingRod) {
        const rodCmY =
          (zones.drawerSeparatorY !== null ? zones.drawerSeparatorY - t / 2 : mod.plinthCm + zones.mainBodyH) - 18;
        const rodY = floorY - rodCmY * scale;
        bayList.forEach((bay) => {
          const bx1 = x0 + bay.leftInnerX * scale + 1.5;
          const bx2 = x0 + bay.rightInnerX * scale - 1.5;
          els.push(
            <g key={`rod-b${bay.index}`}>
              <rect x={bx1 - 1} y={rodY - 3.5} width={2.2} height={7} rx={0.8} fill="#94a3b8" />
              <rect x={bx2 - 1.2} y={rodY - 3.5} width={2.2} height={7} rx={0.8} fill="#94a3b8" />
              <line
                x1={bx1}
                y1={rodY}
                x2={bx2}
                y2={rodY}
                stroke="#38bdf8"
                strokeWidth={3}
                strokeDasharray={
                  mod.depthCm < HALLWAY_PRODUCTION_STANDARDS.pullOutHangerDepthThresholdCm ? '5 2' : undefined
                }
              />
            </g>
          );
        });
      }

      // Drawers (accurate non-overlapping positions)
      spec.drawers.forEach((drw) => {
        const dx = x0 + (drw.cx - drw.boxW / 2) * scale;
        const dy = floorY - (drw.cy + drw.h / 2) * scale;
        els.push(
          <rect
            key={`xray-${drw.key}`}
            x={dx}
            y={dy}
            width={Math.max(6, drw.boxW * scale)}
            height={Math.max(6, drw.h * scale)}
            fill="#fbbf24"
            fillOpacity={0.08}
            stroke="#fbbf24"
            strokeWidth={1.1}
            strokeDasharray="3 2"
          />
        );
      });
    } else {
      const renderHandle2d = (hs: (typeof spec.handles)[number], key: string) => {
        const hx = x0 + hs.box.cx * scale;
        const hy = floorY - hs.box.cy * scale;
        const hw = Math.max(2, hs.box.w * scale);
        const hh = Math.max(2, hs.box.h * scale);
        if (hs.handleType === 'Knob') {
          return (
            <circle
              key={key}
              cx={hx}
              cy={hy}
              r={Math.max(2, hw * 0.45)}
              fill="#e2e8f0"
              stroke="#475569"
              strokeWidth={0.7}
            />
          );
        }
        return (
          <rect
            key={key}
            x={hx - hw / 2}
            y={hy - hh / 2}
            width={hw}
            height={hh}
            rx={1}
            fill={hs.handleType === 'GolaProfile' ? '#38bdf8' : '#e2e8f0'}
          />
        );
      };

      spec.drawers.forEach((drw) => {
        const dx = x0 + (drw.cx - drw.w / 2) * scale;
        const dy = floorY - (drw.cy + drw.h / 2) * scale;
        const dw = drw.w * scale;
        const dh = drw.h * scale;
        els.push(
          <rect
            key={drw.key}
            x={dx}
            y={dy}
            width={dw}
            height={dh}
            fill={mat.colorHex}
            fillOpacity={0.76}
            stroke="#a1a1aa"
            strokeWidth={1.1}
          />
        );
        spec.handles
          .filter((h) => h.drawerGroupKey === drw.key)
          .forEach((h, idx) => els.push(renderHandle2d(h, `${drw.key}-h-${idx}`)));
      });

      spec.doors.forEach((door) => {
        const dx = x0 + (door.cx - door.w / 2) * scale;
        const dy = floorY - (door.cy + door.h / 2) * scale;
        const dw = door.w * scale;
        const dh = door.h * scale;
        els.push(
          <g key={door.key}>
            <rect
              x={dx}
              y={dy}
              width={dw}
              height={dh}
              fill={mod.doorStyle === 'Mirror' ? '#bae6fd' : mod.doorStyle === 'Glass' ? '#38bdf8' : mat.colorHex}
              fillOpacity={mod.doorStyle === 'Mirror' ? 0.25 : mod.doorStyle === 'Glass' ? 0.16 : 0.72}
              stroke="#a1a1aa"
              strokeWidth={1.2}
            />
            {mod.doorStyle === 'Shaker' && (
              <rect
                x={dx + 6}
                y={dy + 6}
                width={Math.max(4, dw - 12)}
                height={Math.max(8, dh - 12)}
                fill="none"
                stroke="#d4d4d8"
                strokeWidth={1}
                opacity={0.75}
              />
            )}
            {mod.doorStyle === 'Slatted' &&
              Array.from({ length: Math.max(3, Math.floor((dw - 6) / 6)) }).map((_, sl) => (
                <line
                  key={sl}
                  x1={dx + 4 + sl * 6}
                  y1={dy + 3}
                  x2={dx + 4 + sl * 6}
                  y2={dy + dh - 3}
                  stroke="#27272a"
                  strokeWidth={1.4}
                />
              ))}
            {spec.handles
              .filter((h) => h.pivotGroupKey === door.key)
              .map((h, idx) => renderHandle2d(h, `${door.key}-h-${idx}`))}
          </g>
        );
      });

      spec.handles
        .filter((h) => h.targetKind === 'gola_channel')
        .forEach((h, idx) => els.push(renderHandle2d(h, `gola-ch-${idx}`)));
    }

    // Plinth
    if (plinthPx > 0) {
      els.push(
        <rect
          key="plinth"
          x={x0}
          y={floorY - plinthPx}
          width={wPx}
          height={plinthPx}
          fill="#18181b"
          stroke="#52525b"
          strokeWidth={1}
        />
      );
    }

    return els;
  };

  return (
    <div className="relative w-full h-full bg-zinc-950 rounded-xl border border-zinc-800 overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="px-2.5 sm:px-3 py-1.5 bg-zinc-900/90 border-b border-zinc-800 flex items-center justify-between gap-1.5 sm:gap-2 flex-wrap shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full" role="tablist" aria-label="Pamjet e Garderobës">
          {([
            ['front', 'Pamja Ballore', Layers],
            ['top', 'Pamja nga Lart', ArrowUpFromLine],
            ['side', 'Pamja Anësore (Prerje)', Scissors],
            ['preview', 'Preview Mode (Dorezat 3D)', Sparkles],
            ['3d', 'Skena 3D', Box],
          ] as const).map(([mode, label, Icon]) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                viewMode === mode
                  ? mode === 'preview'
                    ? 'bg-amber-500 border-amber-400 text-zinc-950 font-semibold'
                    : 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {viewMode === 'front' && (
            <button
              type="button"
              onClick={() => setXrayInterior((v) => !v)}
              aria-pressed={xrayInterior}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                xrayInterior
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300'
              }`}
            >
              {xrayInterior ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{xrayInterior ? 'X-Ray Brendësia' : 'Pamje me Dyer'}</span>
            </button>
          )}

          {viewMode === '3d' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <label
                htmlFor="hallway-ambient-light"
                className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded-lg border bg-zinc-950 border-zinc-800 text-zinc-300 whitespace-nowrap shrink-0"
                title="Rregullo intensitetin e dritës së ambientit në skenën 3D"
              >
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Ambient</span>
                <input
                  id="hallway-ambient-light"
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
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:text-white'
                }`}
              >
                <Grid3x3 className="w-3.5 h-3.5" />
                <span>Edged Faces</span>
              </button>
            </div>
          )}

          {is2dMode && (
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>{isExportingPdf ? 'Po eksportohet...' : 'Eksporto PDF 2D'}</span>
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
      <div className="flex-1 min-h-[300px] sm:min-h-[380px] lg:min-h-0 overflow-auto bg-zinc-950">
        {viewMode === 'preview' && (
          <ErrorBoundary resetKey={viewMode} fallbackTitle="Preview Mode 3D e Korridorit u ndërpre">
            <HallwayPreviewMode3D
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
        {viewMode === '3d' && (
          <ErrorBoundary resetKey={viewMode} fallbackTitle="Pamja 3D e Korridorit u ndërpre">
            <HallwayThreeView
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
        {(is2dMode || pendingExternalExport === 'front') && (
          <div
            aria-hidden={!is2dMode ? true : undefined}
            className={
              is2dMode
                ? 'w-full h-full'
                : 'fixed -left-[10000px] top-0 pointer-events-none opacity-0 overflow-hidden'
            }
          >
            <svg
              ref={svgRef}
              viewBox={`0 0 ${
                (!is2dMode ? 'front' : viewMode) === 'front'
                  ? frontSvgWidth
                  : viewMode === 'top'
                  ? topSvgWidth
                  : sideSvgWidth
              } ${
                (!is2dMode ? 'front' : viewMode) === 'front'
                  ? frontSvgHeight
                  : viewMode === 'top'
                  ? topSvgHeight
                  : sideSvgHeight
              }`}
              onClick={(e) => {
                if (e.target === e.currentTarget && selectedId) {
                  onSelectModule(null);
                }
              }}
              className="w-full h-full min-h-[300px] sm:min-h-[380px] select-none"
            >
              <CadSvgDefs />
              <rect
                width="100%"
                height="100%"
                fill="#09090b"
                onClick={() => {
                  if (selectedId) onSelectModule(null);
                }}
              />

              {(!is2dMode ? 'front' : viewMode) === 'front' &&
              activeArms.map((armObj, armIdx) => {
                const bandTop = 24 + armIdx * armBandHeight;
                const floorY = bandTop + maxHeightCm * scale + 28;
                const ceilingY = floorY - config.roomHeightCm * scale;
                const startX = 72;
                let cursorX = startX;
                const armTotalCm = armObj.modules.reduce((s, m) => s + m.widthCm, 0);

                return (
                  <g key={armObj.arm}>
                    <text x={startX} y={bandTop + 14} fill="#a1a1aa" fontSize="11" fontWeight="700">
                      {armObj.title} · {armTotalCm} cm / Muri {config.wallLengthCm} cm
                    </text>

                    <line
                      x1={startX - 20}
                      y1={ceilingY}
                      x2={startX + maxRunWidthCm * scale + 20}
                      y2={ceilingY}
                      stroke="#3f3f46"
                      strokeDasharray="6 4"
                      strokeWidth={1}
                    />
                    <text x={startX - 18} y={ceilingY - 5} fill="#71717a" fontSize="9">
                      Tavani {config.roomHeightCm} cm
                    </text>

                    <line
                      x1={startX - 20}
                      y1={floorY}
                      x2={startX + maxRunWidthCm * scale + 20}
                      y2={floorY}
                      stroke="#52525b"
                      strokeWidth={1.5}
                    />

                    {armObj.modules.map((mod, idx) => {
                      const modX = cursorX;
                      cursorX += mod.widthCm * scale;
                      const isSel = mod.id === selectedId;
                      return (
                        <g
                          key={mod.id}
                          onClick={() => onSelectModule(mod.id)}
                          className="cursor-pointer"
                        >
                          {renderModuleFrontSvg(mod, modX, floorY)}
                          {isSel && (
                            <rect
                              x={modX}
                              y={floorY - mod.heightCm * scale}
                              width={mod.widthCm * scale}
                              height={mod.heightCm * scale}
                              fill="none"
                              stroke="#38bdf8"
                              strokeWidth={2.2}
                            />
                          )}
                          <text
                            x={modX + (mod.widthCm * scale) / 2}
                            y={floorY + 16}
                            textAnchor="middle"
                            fill="#e4e4e7"
                            fontSize="10"
                            fontFamily="monospace"
                          >
                            #{idx + 1} · {mod.widthCm} cm
                          </text>
                        </g>
                      );
                    })}

                    {fitPreviewActive && armObj.arm === 'A' && config.wallLengthCm > armTotalCm && (
                      <rect
                        x={startX + armTotalCm * scale}
                        y={floorY - 230 * scale}
                        width={(config.wallLengthCm - armTotalCm) * scale}
                        height={230 * scale}
                        fill="#f59e0b"
                        fillOpacity={0.12}
                        stroke="#f59e0b"
                        strokeDasharray="4 3"
                      />
                    )}
                  </g>
                );
              })}

            {viewMode === 'top' && (
              <g data-testid="hallway-top-view">
                <text x={60} y={32} fill="#e4e4e7" fontSize="12" fontWeight="700">
                  PAMJA NGA LART (Planimetria Teknike e Korridorit — Ndarjet, Shufrat & Hapja e Dyerve)
                </text>
                {(() => {
                  const startX = 90;
                  const startY = 82;
                  const t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
                  const tPx = t * scale;

                  const renderModulePlanLocal = (mod: HallwayModule, label: string, keepTextVertical = false) => {
                    const wPx = mod.widthCm * scale;
                    const dPx = mod.depthCm * scale;
                    const mat = CABINET_MATERIALS[mod.material ?? config.globalMaterial] ?? CABINET_MATERIALS.OakWood;
                    const bayList = computeHallwayBayBounds(mod.widthCm, mod.verticalDividers, t);
                    const spec = collectHallwayPanelAndHandleSpecs(mod, config.globalHandle);
                    const isSel = mod.id === selectedId;
                    const rodLocalY = Math.max(12, mod.depthCm * 0.52) * scale;

                    return (
                      <g>
                        {/* Recessed plinth footprint */}
                        {mod.plinthCm > 0 && (
                          <rect
                            x={0.5}
                            y={0}
                            width={wPx - 1}
                            height={Math.max(10, (mod.depthCm - 3) * scale)}
                            fill="none"
                            stroke="#3f3f46"
                            strokeWidth={0.8}
                            strokeDasharray="3 2"
                          />
                        )}

                        {/* Carcass base */}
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

                        {/* Left & Right 1.8 cm side panels */}
                        <rect x={0} y={0} width={tPx} height={dPx} fill={mat.colorHex} fillOpacity={0.62} stroke="#a1a1aa" strokeWidth={0.9} />
                        <rect x={wPx - tPx} y={0} width={tPx} height={dPx} fill={mat.colorHex} fillOpacity={0.62} stroke="#a1a1aa" strokeWidth={0.9} />

                        {/* Back HDF 0.4 cm OR Slatted back panel */}
                        {mod.hasSlattedBack ? (
                          <g>
                            <rect x={tPx} y={0} width={wPx - 2 * tPx} height={1.2 * scale} fill="#18181b" stroke="#3f3f46" strokeWidth={0.7} />
                            {Array.from({
                              length: Math.max(4, Math.floor(mod.widthCm / (HALLWAY_PRODUCTION_STANDARDS.slatWidthCm + HALLWAY_PRODUCTION_STANDARDS.slatGapCm))),
                            }).map((_, sIdx) => {
                              const pitchPx = (HALLWAY_PRODUCTION_STANDARDS.slatWidthCm + HALLWAY_PRODUCTION_STANDARDS.slatGapCm) * scale;
                              const sx = sIdx * pitchPx + 1.5;
                              if (sx + HALLWAY_PRODUCTION_STANDARDS.slatWidthCm * scale > wPx - 1) return null;
                              return (
                                <rect
                                  key={`top-slat-${sIdx}`}
                                  x={sx}
                                  y={1.2 * scale}
                                  width={HALLWAY_PRODUCTION_STANDARDS.slatWidthCm * scale}
                                  height={2.2 * scale}
                                  fill={mat.colorHex}
                                  fillOpacity={0.75}
                                />
                              );
                            })}
                          </g>
                        ) : (
                          <rect x={tPx} y={0.8 * scale} width={Math.max(4, wPx - 2 * tPx)} height={1.4} fill="#cbd5e1" opacity={0.75} />
                        )}

                        {/* Bench cushion footprint */}
                        {mod.hasBenchCushion && (
                          <rect
                            x={tPx + 1}
                            y={2.5 * scale}
                            width={Math.max(6, wPx - 2 * tPx - 2)}
                            height={Math.max(8, dPx - 4 * scale)}
                            rx={3}
                            fill={HALLWAY_CUSHION_COLORS[mod.cushionColor]?.colorHex ?? '#3f3f46'}
                            fillOpacity={0.45}
                            stroke="#94a3b8"
                            strokeWidth={0.9}
                            strokeDasharray="4 2"
                          />
                        )}

                        {/* Hat shelf depth indicator for Bench / Coat panel */}
                        {(mod.presetKind === 'BenchWithCoatRack' || mod.presetKind === 'SlattedCoatPanel') && (
                          <line
                            x1={2}
                            y1={Math.min(mod.depthCm, 30) * scale}
                            x2={wPx - 2}
                            y2={Math.min(mod.depthCm, 30) * scale}
                            stroke="#cbd5e1"
                            strokeWidth={1}
                            strokeDasharray="5 3"
                          />
                        )}

                        {/* Vertical Dividers (ndarësit vertikalë 1.8 cm) */}
                        {Array.from({ length: mod.verticalDividers ?? 0 }).map((_, vd) => {
                          const divX = ((vd + 1) * wPx) / bayList.length - tPx / 2;
                          return (
                            <rect
                              key={`top-vdiv-${vd}`}
                              x={divX}
                              y={1.5 * scale}
                              width={tPx}
                              height={Math.max(8, dPx - 3 * scale)}
                              fill={mat.colorHex}
                              fillOpacity={0.7}
                              stroke="#e2e8f0"
                              strokeWidth={0.9}
                            />
                          );
                        })}

                        {/* Per-bay interior details: Hanging Rods, Shelves, Shoe Racks */}
                        {bayList.map((bay) => {
                          const bx1 = bay.leftInnerX * scale + 1;
                          const bx2 = bay.rightInnerX * scale - 1;
                          const bw = Math.max(4, bx2 - bx1);
                          return (
                            <g key={`top-bay-${bay.index}`}>
                              {mod.shelfCount > 0 && (
                                <rect
                                  x={bx1 + 1}
                                  y={2.4 * scale}
                                  width={Math.max(2, bw - 2)}
                                  height={Math.max(6, dPx - 4.2 * scale)}
                                  fill="none"
                                  stroke="#94a3b8"
                                  strokeWidth={0.85}
                                  strokeDasharray="4 3"
                                />
                              )}
                              {mod.shoeShelfCount > 0 && (
                                <g>
                                  <line x1={bx1 + 3} y1={dPx * 0.38} x2={bx2 - 3} y2={dPx * 0.38} stroke="#34d399" strokeWidth={1.1} strokeDasharray="3 2" />
                                  <line x1={bx1 + 3} y1={dPx * 0.68} x2={bx2 - 3} y2={dPx * 0.68} stroke="#34d399" strokeWidth={1.1} strokeDasharray="3 2" />
                                </g>
                              )}
                              {mod.hasHangingRod && (
                                <CadHangingRodPlan
                                  x1={bx1}
                                  x2={bx2}
                                  y={rodLocalY}
                                  isPullOutShallow={
                                    mod.depthCm < HALLWAY_PRODUCTION_STANDARDS.pullOutHangerDepthThresholdCm
                                  }
                                  testId="top-hanging-rod"
                                />
                              )}
                            </g>
                          );
                        })}

                        {/* Coat hooks along back panel */}
                        {Array.from({ length: mod.hookCount }).map((_, k) => {
                          const hx = ((k + 1) * wPx) / (mod.hookCount + 1);
                          return (
                            <g key={`top-hook-${k}`}>
                              <line x1={hx} y1={3.4 * scale} x2={hx} y2={6.5 * scale} stroke="#e4e4e7" strokeWidth={1.5} />
                              <circle cx={hx} cy={6.8 * scale} r={1.8} fill="#38bdf8" />
                            </g>
                          );
                        })}

                        {/* Drawer internal box + dashed pull-out footprint */}
                        {spec.drawers.length > 0 && (() => {
                          const drw = spec.drawers[0];
                          const boxW = drw.boxW * scale;
                          const boxD = drw.boxD * scale;
                          const pullPx = drw.pullOutZ * scale;
                          return (
                            <CadDrawerBoxPlan
                              boxX={(wPx - boxW) / 2}
                              boxY={dPx - boxD}
                              boxW={boxW}
                              boxD={boxD}
                              frontX={(wPx - drw.w * scale) / 2}
                              frontY={dPx + tPx}
                              frontW={drw.w * scale}
                              pullOutPx={pullPx}
                            />
                          );
                        })()}

                        {/* Mirror profile */}
                        {mod.hasMirror && (
                          <rect
                            x={2}
                            y={2 * scale}
                            width={wPx - 4}
                            height={2.2}
                            fill="#93c5fd"
                            stroke="#38bdf8"
                            strokeWidth={0.8}
                          />
                        )}

                        {/* LED Strip */}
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

                        {/* Front door leaves (1.8 cm) + handles + 90-degree dashed swing arcs */}
                        {spec.doors.map((door) => {
                          const leafW = door.w * scale;
                          const dx = (door.cx - door.w / 2) * scale;
                          const hx = door.hingeX * scale;
                          const doorHandles = spec.handles.filter((h) => h.pivotGroupKey === door.key);
                          const firstHandle = doorHandles[0];
                          return (
                            <CadDoorSwingPlan
                              key={`top-door-${door.key}`}
                              x={dx}
                              y={dPx}
                              leafWidthPx={leafW}
                              thicknessPx={tPx}
                              hingeX={hx}
                              isLeftDoor={door.isLeftDoor}
                              fillColor={mod.doorStyle === 'Mirror' ? '#bae6fd' : mat.colorHex}
                              handleBoxPx={
                                firstHandle
                                  ? {
                                      cx: firstHandle.box.cx * scale,
                                      width: firstHandle.box.w * scale,
                                      isRecessed: firstHandle.handleType === 'ProfileIncaso',
                                    }
                                  : null
                              }
                            />
                          );
                        })}

                        {/* Drawer front when no doors */}
                        {spec.doors.length === 0 && spec.drawers.length > 0 && (
                          <rect
                            x={0.5}
                            y={dPx}
                            width={wPx - 1}
                            height={tPx}
                            fill={mat.colorHex}
                            fillOpacity={0.82}
                            stroke="#fbbf24"
                            strokeWidth={1}
                          />
                        )}

                        {/* Module Plan Label */}
                        <g transform={keepTextVertical ? `translate(${wPx / 2}, ${dPx / 2}) rotate(90)` : `translate(${wPx / 2}, ${dPx / 2})`}>
                          <rect x={-38} y={-9} width={76} height={17} rx={3} fill="#09090b" fillOpacity={0.78} />
                          <text x={0} y={3} textAnchor="middle" fill="#f4f4f5" fontSize="9.5" fontFamily="monospace">
                            {label} ({mod.widthCm}×{mod.depthCm})
                          </text>
                        </g>
                      </g>
                    );
                  };

                  let curX = startX;
                  return (
                    <g>
                      {/* Main Wall A */}
                      <rect
                        x={startX - 8}
                        y={startY - 12}
                        width={Math.max(config.wallLengthCm, ...activeArms.map((a) => a.modules.reduce((s, m) => s + m.widthCm, 0))) * scale + 16}
                        height={12}
                        fill="#27272a"
                        stroke="#52525b"
                        strokeWidth={1}
                      />
                      <text x={startX} y={startY - 18} fill="#a1a1aa" fontSize="10" fontFamily="monospace">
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
                            {renderModulePlanLocal(mod, `A${idx + 1}`, false)}
                          </g>
                        );
                      })}

                      {config.layoutShape === 'LShape' &&
                        (() => {
                          const maxDepthA = Math.max(30, ...config.modulesA.map((m) => m.depthCm));
                          const yCornerStart = startY + maxDepthA * scale;
                          let curY = yCornerStart;
                          return (
                            <g>
                              <rect
                                x={startX - 12}
                                y={yCornerStart}
                                width={12}
                                height={Math.max(40, sumWidthBCm * scale + 20)}
                                fill="#27272a"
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
                                    {renderModulePlanLocal(mod, `B${idx + 1}`, true)}
                                  </g>
                                );
                              })}
                            </g>
                          );
                        })()}

                      {/* Legend strip at bottom of Planimetria */}
                      <CadLegendStrip x={startX} y={topSvgHeight - 36} />
                    </g>
                  );
                })()}
              </g>
            )}

            {viewMode === 'side' &&
              activeArms.map((armObj, idx) => {
                const mod = armObj.modules.find((m) => m.id === selectedId) ?? armObj.modules[0];
                if (!mod) return null;
                const t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
                const tPx = t * scale;
                const baseY = 122 + maxHeightCm * scale + idx * sideArmBandH;
                const ceilingY = baseY - config.roomHeightCm * scale;
                const wallX = 240;
                const dPx = mod.depthCm * scale;
                const hPx = mod.heightCm * scale;
                const plinthPx = mod.plinthCm * scale;
                const topBoxPx = mod.topBoxCm * scale;
                const zones = computeHallwayZoneLayout(mod);
                const spec = collectHallwayPanelAndHandleSpecs(mod, config.globalHandle);
                const meta = HALLWAY_MODULE_METAS[mod.presetKind];
                const mat = CABINET_MATERIALS[mod.material ?? config.globalMaterial] ?? CABINET_MATERIALS.OakWood;

                const bodyPx = zones.mainBodyH * scale;
                const bodyBottomY = baseY - plinthPx;
                const bodyTopY = bodyBottomY - bodyPx;
                const modTopY = baseY - hPx;
                const tbTopY = modTopY;
                const dividerSpanHCm =
                  zones.drawerSeparatorY !== null
                    ? Math.max(10, zones.drawerSeparatorY - t / 2 - (mod.plinthCm + t))
                    : zones.mainBodyH - 2 * t;
                const cavityBottomY = bodyBottomY - tPx;
                const cavityTopY = cavityBottomY - dividerSpanHCm * scale;
                const interiorX1 = wallX + (mod.hasSlattedBack ? 3.5 * scale : 1.5 * scale);
                const interiorX2 = wallX + dPx - 0.8 * scale;
                const modIndexInArm = armObj.modules.findIndex((m) => m.id === mod.id) + 1;
                const rodCmY =
                  (zones.drawerSeparatorY !== null ? zones.drawerSeparatorY - t / 2 : mod.plinthCm + zones.mainBodyH) - 18;
                const rodCmZ = Math.max(12, mod.depthCm * 0.52);
                const sectionHeaderY = Math.max(24, Math.min(modTopY, ceilingY) - 42);

                return (
                  <g key={armObj.arm} data-testid={`hallway-side-section-${armObj.arm}`}>
                    <text x={72} y={sectionHeaderY} fill="#e4e4e7" fontSize="12" fontWeight="700">
                      PRERJA ANËSORE ({armObj.title}) — #{modIndexInArm} {meta.label} ({mod.widthCm}×{mod.depthCm}×{mod.heightCm} cm)
                    </text>

                    {/* Quick clickable module selector inside Side Section */}
                    <CadModuleSideSelector
                      x={72}
                      y={sectionHeaderY + 18}
                      items={armObj.modules.map((mItem, mIdx) => ({
                        id: mItem.id,
                        label: `#${mIdx + 1} · ${mItem.widthCm}×${mItem.depthCm}`,
                      }))}
                      selectedId={mod.id}
                      onSelect={onSelectModule}
                      testId={`hallway-side-selector-${armObj.arm}`}
                    />

                    {/* Floor & Ceiling Datum + Structural Hatched Wall */}
                    <CadWallAndFloorDatum
                      wallX={wallX}
                      floorY={baseY}
                      ceilingY={ceilingY}
                      wallThicknessPx={18}
                      lineLeftPadPx={60}
                      lineRightX={wallX + dPx + 220}
                      ceilingLabel={`Tavani ${config.roomHeightCm} cm`}
                    />

                    {/* Recessed Plinth */}
                    {plinthPx > 0 && (
                      <rect
                        x={wallX}
                        y={baseY - plinthPx}
                        width={Math.max(10, dPx - 3 * scale)}
                        height={plinthPx}
                        fill="#18181b"
                        stroke="#52525b"
                        strokeWidth={1}
                      />
                    )}

                    {/* Main carcass side background + top/bottom 1.8 cm cut boards */}
                    <rect x={wallX} y={bodyTopY} width={dPx} height={bodyPx} fill={mat.colorHex} fillOpacity={0.18} stroke="#71717a" strokeWidth={1.2} />
                    <rect x={wallX} y={bodyBottomY - tPx} width={dPx} height={tPx} fill={mat.colorHex} fillOpacity={0.75} stroke="#d4d4d8" strokeWidth={0.8} />
                    <rect x={wallX} y={bodyTopY} width={dPx} height={tPx} fill={mat.colorHex} fillOpacity={0.75} stroke="#d4d4d8" strokeWidth={0.8} />
                    {/* Recessed HDF Back 0.4 cm */}
                    <rect x={wallX + 0.8 * scale} y={bodyTopY + tPx} width={Math.max(1.5, 0.4 * scale)} height={Math.max(8, bodyPx - 2 * tPx)} fill="#cbd5e1" opacity={0.8} />

                    {/* Vertical divider section note inside cavity */}
                    {mod.verticalDividers > 0 && (
                      <g>
                        <rect
                          x={wallX + 1.5 * scale}
                          y={cavityTopY}
                          width={Math.max(4, dPx - 3.5 * scale)}
                          height={Math.max(6, cavityBottomY - cavityTopY)}
                          fill="none"
                          stroke="#64748b"
                          strokeWidth={0.8}
                          strokeDasharray="4 4"
                        />
                        <text x={wallX + dPx / 2} y={cavityBottomY - 8} textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="monospace">
                          {mod.verticalDividers} ndarës vert. ({mod.verticalDividers + 1} seksione)
                        </text>
                      </g>
                    )}

                    {/* Bench cushion */}
                    {mod.hasBenchCushion && (
                      <rect
                        x={wallX + 1 * scale}
                        y={bodyTopY - HALLWAY_PRODUCTION_STANDARDS.cushionThicknessCm * scale}
                        width={Math.max(8, dPx - 2 * scale)}
                        height={HALLWAY_PRODUCTION_STANDARDS.cushionThicknessCm * scale}
                        rx={3}
                        fill={HALLWAY_CUSHION_COLORS[mod.cushionColor]?.colorHex ?? '#3f3f46'}
                        stroke="#cbd5e1"
                        strokeWidth={1}
                      />
                    )}

                    {/* Slatted back + Coat Hooks + Hat Shelf */}
                    {mod.hasSlattedBack && (() => {
                      const panelStartCm = mod.presetKind === 'BenchWithCoatRack' || mod.presetKind === 'SlattedCoatPanel'
                        ? mod.benchHeightCm
                        : mod.plinthCm + zones.mainBodyH;
                      const panelBottomY = baseY - panelStartCm * scale;
                      const panelTopY = modTopY + topBoxPx;
                      return (
                        <g>
                          <rect x={wallX} y={panelTopY} width={1.2 * scale} height={Math.max(20, panelBottomY - panelTopY)} fill="#18181b" stroke="#52525b" strokeWidth={0.8} />
                          <rect x={wallX + 1.2 * scale} y={panelTopY} width={2.2 * scale} height={Math.max(20, panelBottomY - panelTopY)} fill={mat.colorHex} fillOpacity={0.78} stroke="#d4d4d8" strokeWidth={0.8} />
                        </g>
                      );
                    })()}

                    {(mod.presetKind === 'BenchWithCoatRack' || mod.presetKind === 'SlattedCoatPanel') && (() => {
                      const hatY = modTopY + topBoxPx + 24 * scale;
                      const hatDPx = Math.min(mod.depthCm, 30) * scale;
                      return (
                        <g>
                          <rect x={wallX} y={hatY} width={hatDPx} height={tPx} fill={mat.colorHex} fillOpacity={0.8} stroke="#e4e4e7" strokeWidth={0.9} />
                          {mod.hasLedStrip && (
                            <circle cx={wallX + hatDPx - 3} cy={hatY + tPx + 2} r={2} fill="#fbbf24" />
                          )}
                        </g>
                      );
                    })()}

                    {mod.hookCount > 0 && (
                      <g>
                        <line x1={wallX + 3.4 * scale} y1={baseY - 162 * scale} x2={wallX + 7.2 * scale} y2={baseY - 162 * scale} stroke="#e4e4e7" strokeWidth={2} />
                        <circle cx={wallX + 7.2 * scale} cy={baseY - 162 * scale} r={2.2} fill="#38bdf8" />
                        <text x={wallX + 12 * scale} y={baseY - 162 * scale + 3} fill="#94a3b8" fontSize="8.5">
                          Grepa ×{mod.hookCount} (162 cm)
                        </text>
                      </g>
                    )}

                    {/* Mirror profile */}
                    {mod.hasMirror && (
                      <rect
                        x={wallX + 1 * scale}
                        y={modTopY + topBoxPx + 4}
                        width={2.3 * scale}
                        height={Math.max(40, bodyTopY - (modTopY + topBoxPx + 8))}
                        fill="#93c5fd"
                        fillOpacity={0.45}
                        stroke="#38bdf8"
                        strokeWidth={1}
                      />
                    )}

                    {/* Drawer Separator Shelf */}
                    {zones.drawerSeparatorY !== null && (
                      <rect
                        x={wallX + 1.2 * scale}
                        y={baseY - (zones.drawerSeparatorY + t / 2) * scale}
                        width={Math.max(8, dPx - 2 * scale)}
                        height={tPx}
                        fill={mat.colorHex}
                        fillOpacity={0.85}
                        stroke="#fbbf24"
                        strokeWidth={0.9}
                      />
                    )}

                    {/* Drawer box cross-sections + fronts */}
                    {spec.drawers.map((drw) => {
                      const boxTopY = baseY - (drw.cy + drw.boxH / 2) * scale;
                      const frontTopY = baseY - (drw.cy + drw.h / 2) * scale;
                      const boxLeftX = wallX + (mod.depthCm - drw.boxD) * scale;
                      return (
                        <g key={`side-${drw.key}`} data-testid="side-drawer-section">
                          <rect
                            x={boxLeftX}
                            y={boxTopY}
                            width={drw.boxD * scale}
                            height={drw.boxH * scale}
                            fill="#fbbf24"
                            fillOpacity={0.12}
                            stroke="#fbbf24"
                            strokeWidth={1}
                            strokeDasharray="3 2"
                          />
                          <line x1={boxLeftX} y1={boxTopY + drw.boxH * scale - 2} x2={wallX + dPx} y2={boxTopY + drw.boxH * scale - 2} stroke="#94a3b8" strokeWidth={1.2} />
                          <rect
                            x={wallX + dPx}
                            y={frontTopY}
                            width={tPx}
                            height={drw.h * scale}
                            fill={mat.colorHex}
                            fillOpacity={0.85}
                            stroke="#fbbf24"
                            strokeWidth={1}
                          />
                        </g>
                      );
                    })}

                    {/* Interior Horizontal Shelves */}
                    {Array.from({ length: mod.shelfCount }).map((_, i) => {
                      const sy = cavityTopY + ((i + 1) * (cavityBottomY - cavityTopY)) / (mod.shelfCount + 1);
                      return (
                        <g key={`side-shelf-${i}`} data-testid="side-shelf-section">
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
                    })}

                    {/* Tilted Shoe Shelves (14 deg) */}
                    {Array.from({ length: mod.shoeShelfCount }).map((_, i) => {
                      const sy = cavityTopY + ((i + 1) * (cavityBottomY - cavityTopY)) / (mod.shoeShelfCount + 1);
                      const sx1 = interiorX1 + 2;
                      const sx2 = interiorX2 - 2;
                      const cx = (sx1 + sx2) / 2;
                      return (
                        <g key={`side-shoe-${i}`} transform={`rotate(14, ${cx}, ${sy})`}>
                          <rect x={sx1} y={sy - tPx * 0.4} width={Math.max(8, sx2 - sx1)} height={tPx * 0.85} fill={mat.colorHex} fillOpacity={0.8} stroke="#34d399" strokeWidth={1} />
                        </g>
                      );
                    })}

                    {/* Circular Hanging Rod Cross-Section + Coat Hanger Silhouette */}
                    {mod.hasHangingRod && (
                      <CadHangingRodSideSection
                        rx={wallX + rodCmZ * scale}
                        ry={baseY - rodCmY * scale}
                        hangerHalfPx={Math.min(18 * scale, Math.max(10 * scale, (dPx - 6) * 0.42))}
                        calloutEndX={wallX + dPx + 24}
                        label={`Shufër (H=${Math.round(rodCmY)} cm)`}
                        testId="side-hanging-rod-section"
                      />
                    )}

                    {/* Main Door Leaf Cross-Section (1.8 cm) */}
                    {mod.doorCount > 0 && zones.doorZoneH > 0 && (
                      <rect
                        x={wallX + dPx}
                        y={baseY - (zones.doorZoneBottomY + zones.doorZoneH - 0.15) * scale}
                        width={tPx}
                        height={Math.max(12, (zones.doorZoneH - 0.3) * scale)}
                        fill={mod.doorStyle === 'Mirror' ? '#bae6fd' : mod.doorStyle === 'Glass' ? '#38bdf8' : mat.colorHex}
                        fillOpacity={mod.doorStyle === 'Glass' ? 0.35 : 0.85}
                        stroke="#e4e4e7"
                        strokeWidth={1}
                      />
                    )}

                    {/* TopBox Cut Section (including internal shelf >= 45 cm + door) */}
                    {topBoxPx > 0 && (
                      <g data-testid="side-topbox-section">
                        <rect x={wallX} y={tbTopY} width={dPx} height={topBoxPx} fill={mat.colorHex} fillOpacity={0.22} stroke="#60a5fa" strokeWidth={1.2} />
                        <rect x={wallX} y={tbTopY} width={dPx} height={tPx} fill={mat.colorHex} fillOpacity={0.78} stroke="#93c5fd" strokeWidth={0.8} />
                        <rect x={wallX} y={tbTopY + topBoxPx - tPx} width={dPx} height={tPx} fill={mat.colorHex} fillOpacity={0.78} stroke="#93c5fd" strokeWidth={0.8} />
                        <rect x={wallX + 0.8 * scale} y={tbTopY + tPx} width={Math.max(1.5, 0.4 * scale)} height={Math.max(4, topBoxPx - 2 * tPx)} fill="#cbd5e1" opacity={0.8} />
                        {mod.topBoxCm >= 45 && (
                          <rect
                            x={wallX + 1.5 * scale}
                            y={tbTopY + topBoxPx / 2 - tPx / 2}
                            width={Math.max(8, dPx - 2.3 * scale)}
                            height={tPx}
                            fill={mat.colorHex}
                            fillOpacity={0.85}
                            stroke="#93c5fd"
                            strokeWidth={0.9}
                          />
                        )}
                        {mod.doorCount > 0 && (
                          <rect
                            x={wallX + dPx}
                            y={tbTopY + 1}
                            width={tPx}
                            height={Math.max(6, topBoxPx - 2)}
                            fill={mat.colorHex}
                            fillOpacity={0.85}
                            stroke="#93c5fd"
                            strokeWidth={1}
                          />
                        )}
                      </g>
                    )}

                    {/* Handle Side Profile */}
                    {spec.handles
                      .filter((h) => h.targetKind !== 'gola_channel')
                      .slice(0, 2)
                      .map((hs, hIdx) => {
                        const hy = baseY - hs.box.cy * scale;
                        const hh = Math.max(4, hs.box.h * scale);
                        return (
                          <rect
                            key={`side-h-${hIdx}`}
                            x={wallX + dPx + tPx}
                            y={hy - hh / 2}
                            width={hs.handleType === 'ProfileIncaso' ? 1.5 : 3.5}
                            height={hh}
                            rx={1}
                            fill="#f59e0b"
                          />
                        );
                      })}

                    {/* Vertical Height Dimension Ruler (Left of Wall) */}
                    <g stroke="#71717a" strokeWidth={0.9}>
                      <line x1={wallX - 42} y1={baseY} x2={wallX - 42} y2={modTopY} />
                      <line x1={wallX - 48} y1={baseY} x2={wallX - 36} y2={baseY} />
                      <line x1={wallX - 48} y1={modTopY} x2={wallX - 36} y2={modTopY} />
                      {plinthPx > 0 && <line x1={wallX - 46} y1={bodyBottomY} x2={wallX - 38} y2={bodyBottomY} />}
                      {topBoxPx > 0 && <line x1={wallX - 46} y1={bodyTopY} x2={wallX - 38} y2={bodyTopY} />}
                    </g>
                    <text x={wallX - 52} y={(baseY + modTopY) / 2} textAnchor="end" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                      H={mod.heightCm} cm
                    </text>
                    {plinthPx > 0 && (
                      <text x={wallX - 52} y={baseY - plinthPx / 2 + 3} textAnchor="end" fill="#a1a1aa" fontSize="8.5" fontFamily="monospace">
                        Plint {mod.plinthCm}
                      </text>
                    )}
                    {topBoxPx > 0 && (
                      <text x={wallX - 52} y={tbTopY + topBoxPx / 2 + 3} textAnchor="end" fill="#93c5fd" fontSize="8.5" fontFamily="monospace">
                        TopBox {mod.topBoxCm}
                      </text>
                    )}

                    {/* Depth Dimension Line (Bottom) */}
                    <g>
                      <line x1={wallX} y1={baseY + 18} x2={wallX + dPx} y2={baseY + 18} stroke="#94a3b8" strokeWidth={1} />
                      <line x1={wallX} y1={baseY + 12} x2={wallX} y2={baseY + 24} stroke="#94a3b8" strokeWidth={1} />
                      <line x1={wallX + dPx} y1={baseY + 12} x2={wallX + dPx} y2={baseY + 24} stroke="#94a3b8" strokeWidth={1} />
                      <text x={wallX + dPx / 2} y={baseY + 33} textAnchor="middle" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
                        Thellësia e karkasës: {mod.depthCm} cm {mod.doorCount > 0 ? `(+${t} cm kanata)` : ''}
                      </text>
                    </g>
                  </g>
                );
              })}
          </svg>
          </div>
        )}
      </div>
    </div>
  );
};

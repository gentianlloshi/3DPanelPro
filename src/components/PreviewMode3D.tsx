/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ModularItem,
  IslandItem,
  KitchenLayoutShape,
  HandleType,
  DoorStyle,
  WorktopMaterial,
  getDrawerHeightsCm,
  getDrawerFrontLayouts,
  getEffectiveHandleOrientation,
  supportsInnerDrawers,
  isTallModuleType,
  KITCHEN_PRODUCTION_STANDARDS,
  CarcassMaterial,
  CARCASS_MATERIALS,
} from '../types/kitchen';
import { getKitchenModuleStructureSpec } from '../services/kitchenInteriorSpec';
import { createCooktopOvenPlaceholder3D } from '../services/ovenPlaceholder3D';
import {
  computeKitchenHandleBox,
  createUnifiedHandle3D,
  isHandleWithinPanel,
} from '../services/unifiedHandleGeometry';
import { applyEdgedFacesToGroup, removeEdgedFacesFromGroup } from '../utils/threeEdgedFaces';
import { useWebglGuard } from '../hooks/useWebglGuard';
import { detectSoftwareGl, disposeThreeSubtree } from '../utils/webglUtils';
import {
  buildThreeExportFilename,
  captureThreeCanvasImage,
  downloadImageBlob,
  runWithoutSelectionHighlight,
} from '../utils/webglImageExport';
import {
  CheckCircle2,
  AlertTriangle,
  Camera,
  Eye,
  Layers,
  Crosshair,
  Maximize2,
  Minimize2,
  RotateCcw,
  EyeOff,
  DoorOpen,
  Ruler,
  ImageDown,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { AiPromptExportModal } from './preview/AiPromptExportModal';
import {
  computeLensMmFromFov,
  MAX_VIEWPORT_FOV_DEG,
  MIN_VIEWPORT_FOV_DEG,
  useViewportFullscreen,
} from '../hooks/useViewportFullscreen';

export interface PreviewMode3DProps {
  layoutShape: KitchenLayoutShape;
  modulesA: ModularItem[];
  modulesB?: ModularItem[];
  modulesC?: ModularItem[];
  islands?: IslandItem[];
  selectedId: string | null;
  onSelectModule?: (id: string | null) => void;
  plinthHeightCm: number;
  worktopThicknessCm: number;
  worktopMaterial?: WorktopMaterial;
  globalHandle: HandleType;
  globalDoorStyle?: DoorStyle;
  globalDoorsHidden?: boolean;
  globalDoorsOpen?: boolean;
  onToggleGlobalDoorsHidden?: (next: boolean) => void;
  onToggleGlobalDoorsOpen?: (next: boolean) => void;
  showDimensions?: boolean;
  ceilingHeightCm?: number;
  topBoxEnabled?: boolean;
  carcassMaterial?: CarcassMaterial;
  ambientIntensity?: number;
  edgedFaces?: boolean;
}

export interface HandleCheckSummary {
  totalHandles: number;
  outOfBoundsCount: number;
  byType: Partial<Record<HandleType, number>>;
}

interface PreviewHandleSpec {
  moduleId: string;
  handleType: HandleType;
  orientation: 'vertical' | 'horizontal';
  x: number;
  y: number;
  z: number;
  panelW: number;
  panelH: number;
  panelCenterX: number;
  panelCenterY: number;
  isDoorAttached?: boolean;
  pivotGroupKey?: string;
  pullOutZ?: number;
  localInPivot?: boolean;
}

interface PreviewPanelSpec {
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
  d: number;
  isDoorFront: boolean;
  kind?: 'door' | 'drawer' | 'filler' | 'fridge_side' | 'oven_cutout';
  pivotX?: number;
  pivotY?: number;
  pivotZ?: number;
  baseRotY?: number;
  rotY?: number;
  rotX?: number;
  pullOutZ?: number;
  pivotGroupKey?: string;
}

interface PreviewChannelSpec {
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
  d: number;
}

function collectModulePanelAndHandleSpecs(
  mod: ModularItem,
  plinthH: number,
  worktopThk: number,
  globalHandle: HandleType,
  wallWidthOverride?: number,
  wallOffset = 0
): {
  panels: PreviewPanelSpec[];
  handles: PreviewHandleSpec[];
  channels: PreviewChannelSpec[];
} {
  const panels: PreviewPanelSpec[] = [];
  const handles: PreviewHandleSpec[] = [];
  const channels: PreviewChannelSpec[] = [];
  const width = mod.widthCm;
  const isTall = isTallModuleType(mod.baseType);
  const depth = isTall
    ? mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.tallDepthCm
    : mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
  const doorThk =
    (mod as unknown as Record<string, unknown>)['style'] === 'Fluted'
      ? (KITCHEN_PRODUCTION_STANDARDS as typeof KITCHEN_PRODUCTION_STANDARDS & { flutedDoorThicknessCm?: number }).flutedDoorThicknessCm ?? 2.2
      : KITCHEN_PRODUCTION_STANDARDS.doorThicknessCm;
  const baseH = 82;
  const carcassH = baseH - plinthH;
  const wallBot = baseH + worktopThk + 60;
  const modHandle = mod.handle ?? globalHandle;

  const pushHandle = (spec: Omit<PreviewHandleSpec, 'moduleId'>) => {
    if (spec.handleType === 'None') return;
    handles.push({ moduleId: mod.id, isDoorAttached: spec.handleType !== 'GolaProfile', ...spec });
  };

  if (mod.baseType === 'WallFiller' || mod.baseType === 'EndPanel') {
    const h = mod.baseType === 'EndPanel' ? mod.heightCm - plinthH : carcassH;
    panels.push({
      cx: width / 2,
      cy: plinthH + h / 2,
      cz: depth / 2,
      w: width,
      h,
      d: depth,
      isDoorFront: false,
      kind: 'filler',
    });
    return { panels, handles, channels };
  }

  const spec = getKitchenModuleStructureSpec(
    { ...mod, handle: modHandle },
    {
      plinthHeightCm: plinthH,
      worktopThicknessCm: worktopThk,
      wallWidthOverrideCm: wallWidthOverride,
    }
  );

  if (isTall) {
    const modulePlinthH = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm;
    const tallH = KITCHEN_PRODUCTION_STANDARDS.tallCarcassHeightCm;
    const tallOrient = getEffectiveHandleOrientation(modHandle, 'tall_door');

    if (mod.baseType === 'TallPantry') {
      spec.baseDoors.forEach((doorSpec, doorIdx) => {
        const pivKey = doorSpec.key;
        const leafCenterY = doorSpec.bottomCm + doorSpec.heightCm / 2;
        panels.push({
          cx: width / 2,
          cy: leafCenterY,
          cz: depth + doorThk / 2,
          w: doorSpec.widthCm,
          h: doorSpec.heightCm,
          d: doorThk,
          isDoorFront: true,
          kind: 'door',
          pivotX: 0,
          pivotY: 0,
          pivotZ: depth + doorThk / 2,
          rotY: -Math.PI * 0.42,
          pivotGroupKey: pivKey,
        });
        const handleTargetY =
          doorIdx === 0
            ? doorSpec.bottomCm + doorSpec.heightCm * 0.82
            : doorSpec.bottomCm + doorSpec.heightCm * 0.18;
        pushHandle({
          handleType: modHandle,
          orientation: tallOrient,
          x: width - 3,
          y: handleTargetY,
          z: depth + doorThk + 0.5,
          panelW: doorSpec.widthCm,
          panelH: doorSpec.heightCm,
          panelCenterX: width / 2,
          panelCenterY: leafCenterY,
          pivotGroupKey: pivKey,
        });
      });
    } else if (mod.baseType === 'TallDisplay') {
      const pivKey = 'tall_main';
      panels.push({
        cx: width / 2,
        cy: modulePlinthH + tallH / 2,
        cz: depth + doorThk / 2,
        w: width - 0.4,
        h: tallH - 0.4,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: 0,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: pivKey,
      });
    } else if (mod.baseType === 'TallFridge' && mod.isFreestandingFridge) {
      const pThk = 1.8;
      const nicheH = mod.fridgeNicheCm ?? KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
      const upperH = Math.max(20, tallH - nicheH);
      panels.push({
        cx: pThk / 2,
        cy: modulePlinthH + tallH / 2,
        cz: depth / 2,
        w: pThk,
        h: tallH,
        d: depth,
        isDoorFront: false,
        kind: 'fridge_side',
      });
      panels.push({
        cx: width - pThk / 2,
        cy: modulePlinthH + tallH / 2,
        cz: depth / 2,
        w: pThk,
        h: tallH,
        d: depth,
        isDoorFront: false,
        kind: 'fridge_side',
      });
      panels.push({
        cx: width / 2,
        cy: modulePlinthH + upperH / 2 + nicheH,
        cz: depth + doorThk / 2,
        w: width - pThk * 2 - 0.4,
        h: upperH - 0.4,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: pThk,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: 'fridge_upper',
      });
    } else if (mod.baseType === 'TallFridge') {
      const freezerH = KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm;
      const freezerTopCm = modulePlinthH + freezerH;
      const fridgeOpeningTopCm = modulePlinthH + KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
      const fridgeH = KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm - freezerH;
      const upperH = KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm - fridgeOpeningTopCm;

      panels.push({
        cx: width / 2,
        cy: modulePlinthH + freezerH / 2,
        cz: depth + doorThk / 2,
        w: width - 0.4,
        h: freezerH - 0.4,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: 0,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: 'fridge_freezer',
      });
      pushHandle({
        handleType: modHandle,
        orientation: tallOrient,
        x: width - 3.5,
        y: freezerTopCm - 12,
        z: depth + doorThk + 0.5,
        panelW: width - 0.4,
        panelH: freezerH - 0.4,
        panelCenterX: width / 2,
        panelCenterY: modulePlinthH + freezerH / 2,
        pivotGroupKey: 'fridge_freezer',
      });

      panels.push({
        cx: width / 2,
        cy: freezerTopCm + fridgeH / 2,
        cz: depth + doorThk / 2,
        w: width - 0.4,
        h: fridgeH - 0.4,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: 0,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: 'fridge_main',
      });
      pushHandle({
        handleType: modHandle,
        orientation: tallOrient,
        x: width - 3.5,
        y: freezerTopCm + fridgeH * 0.35,
        z: depth + doorThk + 0.5,
        panelW: width - 0.4,
        panelH: fridgeH - 0.4,
        panelCenterX: width / 2,
        panelCenterY: freezerTopCm + fridgeH / 2,
        pivotGroupKey: 'fridge_main',
      });

      panels.push({
        cx: width / 2,
        cy: fridgeOpeningTopCm + upperH / 2,
        cz: depth + doorThk / 2,
        w: width - 0.4,
        h: upperH - 0.4,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: 0,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: 'fridge_top',
      });
    } else {
      // TallOvenTower: split lower door, oven & microwave cutouts, upper door
      const slots = mod.tallSlots ?? ['oven60', 'microwave'];
      const secondOpenH =
        slots[1] === 'compact45' ? 45.5 : KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm;
      const ovenBaseH = KITCHEN_PRODUCTION_STANDARDS.ovenBaseHeightCm;
      const ovenBaseTopCm = modulePlinthH + ovenBaseH;
      const ovenTopCm = ovenBaseTopCm + KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm;
      const microwaveTopCm = ovenTopCm + secondOpenH;
      const upperOvenH = Math.max(12, KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm - microwaveTopCm);

      panels.push({
        cx: width / 2,
        cy: modulePlinthH + ovenBaseH / 2,
        cz: depth + doorThk / 2,
        w: width - 0.4,
        h: ovenBaseH - 0.4,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: 0,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: 'oven_lower',
      });
      const lowerOrient = getEffectiveHandleOrientation(modHandle, 'base_door');
      if (modHandle !== 'GolaProfile') {
        pushHandle({
          handleType: modHandle,
          orientation: lowerOrient,
          x: lowerOrient === 'horizontal' ? width / 2 : width - 3.5,
          y: lowerOrient === 'horizontal' ? ovenBaseTopCm - 1.1 : ovenBaseTopCm - 14,
          z: depth + doorThk + 0.5,
          panelW: width - 0.4,
          panelH: ovenBaseH - 0.4,
          panelCenterX: width / 2,
          panelCenterY: modulePlinthH + ovenBaseH / 2,
          pivotGroupKey: 'oven_lower',
        });
      }
      panels.push({
        cx: width / 2,
        cy: ovenBaseTopCm + KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm / 2,
        cz: depth + 0.8,
        w: width - 6,
        h: KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm - 1,
        d: 1.6,
        isDoorFront: false,
        kind: 'oven_cutout',
      });
      panels.push({
        cx: width / 2,
        cy: ovenTopCm + secondOpenH / 2,
        cz: depth + 0.8,
        w: width - 6,
        h: secondOpenH - 1,
        d: 1.6,
        isDoorFront: false,
        kind: 'oven_cutout',
      });
      panels.push({
        cx: width / 2,
        cy: microwaveTopCm + upperOvenH / 2,
        cz: depth + doorThk / 2,
        w: width - 0.4,
        h: upperOvenH - 0.4,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: 0,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: 'oven_upper',
      });
    }
    return { panels, handles, channels };
  }

  // Base module front doors / drawers
  if (mod.baseType === 'CooktopUnit' && spec.cooktop?.variant === 'oven_drawer') {
    const ct = spec.cooktop;
    const drawerOrient = getEffectiveHandleOrientation(modHandle, 'drawer');
    panels.push({
      cx: width / 2,
      cy: ct.drawerFrontCenterCm,
      cz: depth + doorThk / 2,
      w: width - 0.4,
      h: ct.drawerFrontHeightCm,
      d: doorThk,
      isDoorFront: true,
      kind: 'drawer',
      pullOutZ: 18,
    });
    if (modHandle !== 'GolaProfile') {
      const isEdgePull = modHandle === 'ProfileIncaso' || modHandle === 'FingerPull';
      pushHandle({
        handleType: modHandle,
        orientation: drawerOrient,
        x: width / 2,
        y: isEdgePull
          ? ct.drawerFrontCenterCm + ct.drawerFrontHeightCm / 2 - 0.8
          : ct.drawerFrontCenterCm,
        z: depth + doorThk + 0.5,
        panelW: width - 0.4,
        panelH: ct.drawerFrontHeightCm,
        panelCenterX: width / 2,
        panelCenterY: ct.drawerFrontCenterCm,
        pullOutZ: 18,
      });
    } else {
      const golaCy = ct.golaChannelCenterCm ?? ct.ovenNicheBottomCm - 1.0;
      channels.push({
        cx: width / 2,
        cy: golaCy,
        cz: depth - 0.8,
        w: width - 0.4,
        h: 2.2,
        d: 2.0,
      });
      pushHandle({
        handleType: 'GolaProfile',
        orientation: 'horizontal',
        x: width / 2,
        y: golaCy,
        z: depth + doorThk + 0.2,
        panelW: width - 0.4,
        panelH: carcassH - 0.4,
        panelCenterX: width / 2,
        panelCenterY: plinthH + carcassH / 2,
        isDoorAttached: false,
      });
    }
  } else if (mod.baseType === 'DrawerPack' || mod.baseType === 'CooktopUnit') {
    const drawerCount = mod.baseType === 'CooktopUnit' ? 2 : (mod.drawerCount ?? 3);
    const drawerHeights = getDrawerHeightsCm(carcassH, drawerCount);
    const drawerSplits = getDrawerFrontLayouts(plinthH, carcassH, drawerCount, modHandle);
    const drawerOrient = getEffectiveHandleOrientation(modHandle, 'drawer');

    drawerSplits.forEach((split, dIdx) => {
      const pullOutZ = Math.max(8, 22 - dIdx * 4);
      panels.push({
        cx: width / 2,
        cy: split.centerY,
        cz: depth + doorThk / 2,
        w: width - 0.4,
        h: split.panelHeightCm,
        d: doorThk,
        isDoorFront: true,
        kind: 'drawer',
        pullOutZ,
      });
      if (modHandle !== 'GolaProfile') {
        const isEdgePull = modHandle === 'ProfileIncaso' || modHandle === 'FingerPull';
        pushHandle({
          handleType: modHandle,
          orientation: drawerOrient,
          x: width / 2,
          y: isEdgePull ? split.centerY + split.panelHeightCm / 2 - 0.8 : split.centerY,
          z: depth + doorThk + 0.5,
          panelW: width - 0.4,
          panelH: split.panelHeightCm,
          panelCenterX: width / 2,
          panelCenterY: split.centerY,
          pullOutZ,
        });
      }
    });

    if (modHandle === 'GolaProfile') {
      channels.push({
        cx: width / 2,
        cy: baseH - 1.25,
        cz: depth - 0.8,
        w: width - 0.4,
        h: 2.2,
        d: 2.0,
      });
      pushHandle({
        handleType: 'GolaProfile',
        orientation: 'horizontal',
        x: width / 2,
        y: baseH - 1.25,
        z: depth + doorThk + 0.2,
        panelW: width - 0.4,
        panelH: carcassH - 0.4,
        panelCenterX: width / 2,
        panelCenterY: plinthH + carcassH / 2,
        isDoorAttached: false,
      });
      if (drawerHeights.length >= 2) {
        channels.push({
          cx: width / 2,
          cy: baseH - drawerHeights[0],
          cz: depth - 0.8,
          w: width - 0.4,
          h: 2.2,
          d: 2.0,
        });
        pushHandle({
          handleType: 'GolaProfile',
          orientation: 'horizontal',
          x: width / 2,
          y: baseH - drawerHeights[0],
          z: depth + doorThk + 0.2,
          panelW: width - 0.4,
          panelH: carcassH - 0.4,
          panelCenterX: width / 2,
          panelCenterY: plinthH + carcassH / 2,
          isDoorAttached: false,
        });
      }
    }
  } else if (mod.baseType !== 'OpenShelfBase') {
    const isDouble =
      width >= 80 &&
      mod.baseType !== 'DishwasherPanel' &&
      mod.baseType !== 'CornerBase' &&
      mod.baseType !== 'BaseBlindCorner' &&
      mod.baseType !== 'BaseDiagonalCorner' &&
      mod.baseType !== 'BaseCornerBiFold';
    const golaTopOffset = modHandle === 'GolaProfile' ? 2.6 : 0;
    const doorH = carcassH - 0.4 - golaTopOffset;
    const doorCenterY = plinthH + (carcassH - golaTopOffset) / 2;
    const baseOrient = getEffectiveHandleOrientation(
      modHandle,
      mod.baseType === 'DishwasherPanel' ? 'dishwasher' : 'base_door'
    );

    if (mod.baseType === 'BaseSpiceCabinet' || mod.baseType === 'DustbinCabinet') {
      const pullOutW = Math.max(8, width - 0.4);
      panels.push({
        cx: width / 2,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: pullOutW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'drawer',
        pullOutZ: 24,
      });
      if (modHandle !== 'GolaProfile') {
        const targetY =
          baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
        pushHandle({
          handleType: modHandle,
          orientation: baseOrient,
          x: width / 2,
          y: targetY,
          z: depth + doorThk + 0.5,
          panelW: pullOutW,
          panelH: doorH,
          panelCenterX: width / 2,
          panelCenterY: doorCenterY,
          pullOutZ: 24,
        });
      }
    } else if (mod.baseType === 'BaseBlindCorner') {
      const blindSide = mod.blindSide ?? 'left';
      const blindW = mod.blindWidthCm ?? 60;
      const fillerW = mod.fillerWidthCm ?? 4;
      const activeDoorW = Math.max(25, width - blindW - fillerW - 0.4);
      const blindX = blindSide === 'left' ? blindW / 2 + 0.1 : width - blindW / 2 - 0.1;
      const fillerX = blindSide === 'left' ? blindW + fillerW / 2 : width - blindW - fillerW / 2;
      const doorStartX = blindSide === 'left' ? blindW + fillerW + 0.2 : 0.2;
      const hingeAtLeft = blindSide === 'left';
      const doorCX = doorStartX + activeDoorW / 2;

      panels.push({
        cx: blindX,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: Math.max(10, blindW - 0.2),
        h: doorH,
        d: doorThk,
        isDoorFront: false,
        kind: 'filler',
      });
      panels.push({
        cx: fillerX,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: fillerW,
        h: doorH,
        d: doorThk,
        isDoorFront: false,
        kind: 'filler',
      });
      panels.push({
        cx: doorCX,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: activeDoorW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: hingeAtLeft ? doorStartX : doorStartX + activeDoorW,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: hingeAtLeft ? -Math.PI * 0.45 : Math.PI * 0.45,
        pivotGroupKey: 'base_blind_corner',
      });
      if (modHandle !== 'GolaProfile') {
        const targetY =
          baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
        pushHandle({
          handleType: modHandle,
          orientation: baseOrient,
          x:
            baseOrient === 'horizontal'
              ? doorCX
              : hingeAtLeft
                ? doorStartX + activeDoorW - 3.5
                : doorStartX + 3.5,
          y: targetY,
          z: depth + doorThk + 0.5,
          panelW: activeDoorW,
          panelH: doorH,
          panelCenterX: doorCX,
          panelCenterY: doorCenterY,
          pivotGroupKey: 'base_blind_corner',
        });
      }
    } else if (mod.baseType === 'BaseDiagonalCorner') {
      const diagSpanCm = Math.SQRT2 * Math.max(10, width - depth);
      const diagDoorW = Math.max(25, diagSpanCm - 3.6);
      const diagCenterX = (width + depth) / 2 + (doorThk / 2) * Math.SQRT1_2;
      const diagCenterZ = (width + depth) / 2 + (doorThk / 2) * Math.SQRT1_2;
      panels.push({
        cx: diagCenterX,
        cy: doorCenterY,
        cz: diagCenterZ,
        w: diagDoorW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: diagCenterX,
        pivotY: 0,
        pivotZ: diagCenterZ,
        baseRotY: Math.PI / 4,
        rotY: -Math.PI * 0.38,
        pivotGroupKey: 'base_diag_corner',
      });
      if (modHandle !== 'GolaProfile') {
        const targetY =
          baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
        pushHandle({
          handleType: modHandle,
          orientation: baseOrient,
          x: baseOrient === 'horizontal' ? 0 : diagDoorW / 2 - 3.5,
          y: targetY,
          z: doorThk / 2 + 0.5,
          panelW: diagDoorW,
          panelH: doorH,
          panelCenterX: 0,
          panelCenterY: doorCenterY,
          pivotGroupKey: 'base_diag_corner',
          localInPivot: true,
        });
      }
    } else if (mod.baseType === 'BaseCornerBiFold') {
      const leafW = Math.max(20, width - depth - 2.0);
      const leaf1CX = width - 0.2 - leafW / 2;
      panels.push({
        cx: leaf1CX,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: leafW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: width - 0.2,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: Math.PI * 0.48,
        pivotGroupKey: 'base_bifold_leaf1',
      });
      if (modHandle !== 'GolaProfile') {
        const targetY =
          baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
        pushHandle({
          handleType: modHandle,
          orientation: baseOrient,
          x: baseOrient === 'horizontal' ? leaf1CX : width - 0.2 - leafW + 3.5,
          y: targetY,
          z: depth + doorThk + 0.5,
          panelW: leafW,
          panelH: doorH,
          panelCenterX: leaf1CX,
          panelCenterY: doorCenterY,
          pivotGroupKey: 'base_bifold_leaf1',
        });
      }
      const leaf2PivotX = depth + doorThk / 2;
      const leaf2PivotZ = width - 0.2;
      panels.push({
        cx: leaf2PivotX + leafW / 2,
        cy: doorCenterY,
        cz: leaf2PivotZ,
        w: leafW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: leaf2PivotX,
        pivotY: 0,
        pivotZ: leaf2PivotZ,
        baseRotY: Math.PI / 2,
        rotY: -Math.PI * 0.45,
        pivotGroupKey: 'base_bifold_leaf2',
      });
    } else if (isDouble) {
      const doorW = width / 2 - 0.3;
      const leftCX = doorW / 2 + 0.1;
      const rightCX = width - doorW / 2 - 0.1;
      panels.push({
        cx: leftCX,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: doorW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: 0,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: 'base_left',
      });
      panels.push({
        cx: rightCX,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: doorW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: width,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: Math.PI * 0.42,
        pivotGroupKey: 'base_right',
      });
      if (modHandle !== 'GolaProfile') {
        const targetY = baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.0 : baseH - 14;
        pushHandle({
          handleType: modHandle,
          orientation: baseOrient,
          x: baseOrient === 'horizontal' ? leftCX : doorW - 3.0,
          y: targetY,
          z: depth + doorThk + 0.5,
          panelW: doorW,
          panelH: doorH,
          panelCenterX: leftCX,
          panelCenterY: doorCenterY,
          pivotGroupKey: 'base_left',
        });
        pushHandle({
          handleType: modHandle,
          orientation: baseOrient,
          x: baseOrient === 'horizontal' ? rightCX : width - doorW + 3.0,
          y: targetY,
          z: depth + doorThk + 0.5,
          panelW: doorW,
          panelH: doorH,
          panelCenterX: rightCX,
          panelCenterY: doorCenterY,
          pivotGroupKey: 'base_right',
        });
      }
    } else if (mod.baseType === 'CornerBase' && (mod.cornerVariant ?? 'meeting') === 'blind') {
      const doorSpec = spec.baseDoors[0];
      const doorW = doorSpec?.widthCm ?? Math.max(35, width * 0.45 - 0.4);
      const blindW = Math.max(8, width - doorW - 0.4);
      const leafCX = 0.2 + doorW / 2;
      panels.push({
        cx: width - blindW / 2 - 0.2,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: blindW,
        h: doorH,
        d: doorThk,
        isDoorFront: false,
        kind: 'filler',
      });
      panels.push({
        cx: leafCX,
        cy: doorCenterY,
        cz: depth + doorThk / 2,
        w: doorW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: 0.2,
        pivotY: 0,
        pivotZ: depth + doorThk / 2,
        rotY: -Math.PI * 0.42,
        pivotGroupKey: 'base_corner_blind',
      });
      if (modHandle !== 'GolaProfile') {
        const targetY = baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.0 : baseH - 14;
        pushHandle({
          handleType: modHandle,
          orientation: baseOrient,
          x: baseOrient === 'horizontal' ? leafCX : 0.2 + doorW - 3.5,
          y: targetY,
          z: depth + doorThk + 0.5,
          panelW: doorW,
          panelH: doorH,
          panelCenterX: leafCX,
          panelCenterY: doorCenterY,
          pivotGroupKey: 'base_corner_blind',
        });
      }
    } else {
      const isDiagCorner = mod.baseType === 'CornerBase' && mod.cornerVariant === 'diagonal';
      const singleW = isDiagCorner ? Math.max(24, width - 16) : width - 0.4;
      const singleCX = width / 2;
      const isDishwasher = mod.baseType === 'DishwasherPanel';
      const doorZ = isDiagCorner ? depth + doorThk + 2.4 : depth + doorThk / 2;
      panels.push({
        cx: singleCX,
        cy: doorCenterY,
        cz: doorZ,
        w: singleW,
        h: doorH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: isDiagCorner ? (width - singleW) / 2 : 0,
        pivotY: isDishwasher ? plinthH : 0,
        pivotZ: doorZ,
        rotY: isDishwasher ? 0 : -Math.PI * 0.42,
        rotX: isDishwasher ? Math.PI * 0.28 : 0,
        pivotGroupKey: 'base_single',
      });
      if (modHandle !== 'GolaProfile') {
        const targetY = baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.0 : baseH - 14;
        pushHandle({
          handleType: modHandle,
          orientation: baseOrient,
          x: baseOrient === 'horizontal' ? singleCX : singleCX + singleW / 2 - 3.5,
          y: targetY,
          z: doorZ + doorThk / 2 + 0.5,
          panelW: singleW,
          panelH: doorH,
          panelCenterX: singleCX,
          panelCenterY: doorCenterY,
          pivotGroupKey: 'base_single',
        });
      }
    }

    if (modHandle === 'GolaProfile') {
      channels.push({
        cx: width / 2,
        cy: baseH - 1.3,
        cz: depth - 0.8,
        w: width - 0.4,
        h: 2.2,
        d: 2.0,
      });
      pushHandle({
        handleType: 'GolaProfile',
        orientation: 'horizontal',
        x: width / 2,
        y: baseH - 1.3,
        z: depth + doorThk + 0.2,
        panelW: width - 0.4,
        panelH: carcassH - 0.4,
        panelCenterX: width / 2,
        panelCenterY: plinthH + carcassH / 2,
        isDoorAttached: false,
      });
    }
  }

  // Wall cabinet front doors
  const wWidth = wallWidthOverride ?? width;
  if (mod.wallType && mod.wallType !== 'None' && mod.wallType !== 'OpenShelfWall' && wWidth > 0) {
    const wallH = mod.wallHeightCm || 72;
    const wallD = mod.wallDepthCm || 35;
    const wallDoorW = Math.max(0, wWidth - 0.4);
    const centerX = wallOffset + wWidth / 2;
    const wallGolaOffset = modHandle === 'GolaProfile' ? 2.2 : 0;

    if (mod.wallType === 'LiftUp') {
      const lowerH = Math.max(8, (wallH - 0.6) / 2 - wallGolaOffset);
      const upperH = Math.max(8, (wallH - 0.6) / 2);
      const lowerCY = wallBot + wallGolaOffset + lowerH / 2;
      const upperCY = wallBot + wallH - upperH / 2;
      panels.push({
        cx: centerX,
        cy: lowerCY,
        cz: wallD + doorThk / 2,
        w: wallDoorW,
        h: lowerH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: wallOffset,
        pivotY: wallBot + wallGolaOffset + lowerH,
        pivotZ: wallD + doorThk / 2,
        rotX: -Math.PI * 0.25,
        pivotGroupKey: 'wall_lift_lower',
      });
      panels.push({
        cx: centerX,
        cy: upperCY,
        cz: wallD + doorThk / 2,
        w: wallDoorW,
        h: upperH,
        d: doorThk,
        isDoorFront: true,
        kind: 'door',
        pivotX: wallOffset,
        pivotY: wallBot + wallH,
        pivotZ: wallD + doorThk / 2,
        rotX: -Math.PI * 0.22,
        pivotGroupKey: 'wall_lift_upper',
      });
      if (modHandle !== 'GolaProfile') {
        pushHandle({
          handleType: modHandle,
          orientation: getEffectiveHandleOrientation(modHandle, 'lift_up'),
          x: centerX,
          y: wallBot + 1.2,
          z: wallD + doorThk + 0.5,
          panelW: wallDoorW,
          panelH: lowerH,
          panelCenterX: centerX,
          panelCenterY: lowerCY,
          pivotGroupKey: 'wall_lift_lower',
        });
      }
    } else {
      const isWallDouble = wWidth >= 80 && mod.wallType !== 'WallCorner';
      const wallDoorH = Math.max(10, wallH - 0.4 - wallGolaOffset);
      const wallCenterY = wallBot + wallGolaOffset + wallDoorH / 2;
      const wallOrient = getEffectiveHandleOrientation(modHandle, 'wall_door');

      if (isWallDouble) {
        const leafW = wWidth / 2 - 0.3;
        const lCX = wallOffset + leafW / 2 + 0.1;
        const rCX = wallOffset + wWidth - leafW / 2 - 0.1;
        panels.push({
          cx: lCX,
          cy: wallCenterY,
          cz: wallD + doorThk / 2,
          w: leafW,
          h: wallDoorH,
          d: doorThk,
          isDoorFront: true,
          kind: 'door',
          pivotX: wallOffset,
          pivotY: 0,
          pivotZ: wallD + doorThk / 2,
          rotY: -Math.PI * 0.42,
          pivotGroupKey: 'wall_left',
        });
        panels.push({
          cx: rCX,
          cy: wallCenterY,
          cz: wallD + doorThk / 2,
          w: leafW,
          h: wallDoorH,
          d: doorThk,
          isDoorFront: true,
          kind: 'door',
          pivotX: wallOffset + wWidth,
          pivotY: 0,
          pivotZ: wallD + doorThk / 2,
          rotY: Math.PI * 0.42,
          pivotGroupKey: 'wall_right',
        });
        if (modHandle !== 'GolaProfile') {
          const isGlass = mod.wallType === 'GlassCabinet';
          const hTargetY = wallOrient === 'horizontal' ? wallBot + 1.0 : wallBot + 14;
          pushHandle({
            handleType: modHandle,
            orientation: wallOrient,
            x: wallOrient === 'horizontal' ? lCX : wallOffset + leafW - (isGlass ? 1.6 : 3.0),
            y: hTargetY,
            z: wallD + doorThk + 0.5,
            panelW: leafW,
            panelH: wallDoorH,
            panelCenterX: lCX,
            panelCenterY: wallCenterY,
            pivotGroupKey: 'wall_left',
          });
          pushHandle({
            handleType: modHandle,
            orientation: wallOrient,
            x: wallOrient === 'horizontal' ? rCX : wallOffset + wWidth - leafW + (isGlass ? 1.6 : 3.0),
            y: hTargetY,
            z: wallD + doorThk + 0.5,
            panelW: leafW,
            panelH: wallDoorH,
            panelCenterX: rCX,
            panelCenterY: wallCenterY,
            pivotGroupKey: 'wall_right',
          });
        }
      } else {
        const isGlass = mod.wallType === 'GlassCabinet';
        panels.push({
          cx: centerX,
          cy: wallCenterY,
          cz: wallD + doorThk / 2,
          w: wallDoorW,
          h: wallDoorH,
          d: doorThk,
          isDoorFront: true,
          kind: 'door',
          pivotX: wallOffset,
          pivotY: 0,
          pivotZ: wallD + doorThk / 2,
          rotY: -Math.PI * 0.42,
          pivotGroupKey: 'wall_single',
        });
        if (modHandle !== 'GolaProfile') {
          const hTargetY = wallOrient === 'horizontal' ? wallBot + 1.0 : wallBot + 14;
          pushHandle({
            handleType: modHandle,
            orientation: wallOrient,
            x: wallOrient === 'horizontal' ? centerX : wallOffset + wWidth - (isGlass ? 1.6 : 3.5),
            y: hTargetY,
            z: wallD + doorThk + 0.5,
            panelW: wallDoorW,
            panelH: wallDoorH,
            panelCenterX: centerX,
            panelCenterY: wallCenterY,
            pivotGroupKey: 'wall_single',
          });
        }
      }
    }

    if (modHandle === 'GolaProfile') {
      channels.push({
        cx: centerX,
        cy: wallBot + 1.1,
        cz: wallD - 0.8,
        w: wallDoorW,
        h: 2.0,
        d: 1.8,
      });
      pushHandle({
        handleType: 'GolaProfile',
        orientation: 'horizontal',
        x: centerX,
        y: wallBot + 1.1,
        z: wallD + doorThk + 0.2,
        panelW: wallDoorW,
        panelH: wallH - 0.4,
        panelCenterX: centerX,
        panelCenterY: wallBot + wallH / 2,
        isDoorAttached: false,
      });
    }
  }

  return { panels, handles, channels };
}

export { isHandleWithinPanel } from '../services/unifiedHandleGeometry';

export function summarizePreviewHandles(props: {
  layoutShape: KitchenLayoutShape;
  modulesA: ModularItem[];
  modulesB?: ModularItem[];
  modulesC?: ModularItem[];
  plinthHeightCm: number;
  worktopThicknessCm: number;
  globalHandle: HandleType;
}): HandleCheckSummary {
  const {
    layoutShape,
    modulesA,
    modulesB = [],
    modulesC = [],
    plinthHeightCm,
    worktopThicknessCm,
    globalHandle,
  } = props;

  const activeMods: ModularItem[] = [
    ...modulesA,
    ...(layoutShape === 'LShape' || layoutShape === 'UShape' ? modulesB : []),
    ...(layoutShape === 'UShape' ? modulesC : []),
  ];

  let totalHandles = 0;
  let outOfBoundsCount = 0;
  const byType: Partial<Record<HandleType, number>> = {};

  for (const mod of activeMods) {
    const { handles } = collectModulePanelAndHandleSpecs(
      mod,
      plinthHeightCm,
      worktopThicknessCm,
      globalHandle
    );
    for (const spec of handles) {
      const box = computeKitchenHandleBox({
        handleType: spec.handleType,
        orientation: spec.orientation,
        x: spec.x,
        y: spec.y,
        panelW: spec.panelW,
        panelH: spec.panelH,
        panelCenterX: spec.panelCenterX,
        panelCenterY: spec.panelCenterY,
      });
      if (!box) continue;
      totalHandles += 1;
      byType[spec.handleType] = (byType[spec.handleType] ?? 0) + 1;
      if (!isHandleWithinPanel(box, spec.panelW, spec.panelH, spec.panelCenterX, spec.panelCenterY)) {
        outOfBoundsCount += 1;
      }
    }
  }

  return { totalHandles, outOfBoundsCount, byType };
}

type CameraPreset = 'iso' | 'front' | 'handles';

export const PreviewMode3D: React.FC<PreviewMode3DProps> = ({
  layoutShape,
  modulesA,
  modulesB = [],
  modulesC = [],
  islands = [],
  selectedId,
  onSelectModule,
  plinthHeightCm,
  worktopThicknessCm,
  worktopMaterial = 'stone',
  globalHandle,
  globalDoorStyle,
  globalDoorsHidden,
  globalDoorsOpen,
  onToggleGlobalDoorsHidden,
  onToggleGlobalDoorsOpen,
  showDimensions = true,
  ceilingHeightCm = 260,
  topBoxEnabled = false,
  carcassMaterial = 'White',
  ambientIntensity = 1.0,
  edgedFaces = false,
}) => {
  const [showDimLines, setShowDimLines] = useState(showDimensions);
  useEffect(() => {
    setShowDimLines(showDimensions);
  }, [showDimensions]);
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const ambientIntensityRef = useRef<number>(ambientIntensity);
  ambientIntensityRef.current = ambientIntensity;
  const edgedFacesRef = useRef<boolean>(edgedFaces);
  edgedFacesRef.current = edgedFaces;
  const kitchenGroupRef = useRef<THREE.Group | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const onSelectRef = useRef(onSelectModule);
  onSelectRef.current = onSelectModule;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const isSoftwareGlRef = useRef<boolean>(detectSoftwareGl());
  const cameraTargetGoalRef = useRef<THREE.Vector3 | null>(null);
  const cameraPosGoalRef = useRef<THREE.Vector3 | null>(null);
  const kitchenBoundsRef = useRef<{ center: THREE.Vector3; size: THREE.Vector3 }>({
    center: new THREE.Vector3(120, 90, 20),
    size: new THREE.Vector3(240, 200, 80),
  });

  const { wrapperRef, isFullscreen, toggleFullscreen } = useViewportFullscreen();
  const [cameraFov, setCameraFov] = useState<number>(42);
  const [ghostPanels, setGhostPanels] = useState(true);
  const [localDoorsHidden, setLocalDoorsHidden] = useState(false);
  const [localDoorsOpen, setLocalDoorsOpen] = useState(false);
  const effectiveDoorsHidden = globalDoorsHidden ?? localDoorsHidden;
  const effectiveDoorsOpen = !effectiveDoorsHidden && (globalDoorsOpen ?? localDoorsOpen);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const isMountedRef = useRef<boolean>(true);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const { glError, setGlError, contextLost, retryCount, handleRetry, attachContextListeners } = useWebglGuard();
  const contextLostRef = useRef<boolean>(false);
  contextLostRef.current = contextLost;

  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
      requestRenderRef.current();
    }
  }, [cameraFov]);

  useEffect(() => {
    isMountedRef.current = true;
    const timers = timersRef.current;
    return () => {
      isMountedRef.current = false;
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const handleExport3dImage = async () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera || glError || contextLost || isExportingImage) return;

    // Çzgjidh modulin aktiv për pastërti të plotë të imazhit AI
    if (selectedId !== null && onSelectModule) {
      onSelectModule(null);
    }

    setIsExportingImage(true);
    try {
      const captured = await runWithoutSelectionHighlight(scene, () =>
        captureThreeCanvasImage({
          renderer,
          scene,
          camera,
          targetWidthPx: isFullscreen ? 3840 : 1920,
          format: 'png',
          transparentBackground: true,
          hideHelpers: true,
          isSoftwareGl: isSoftwareGlRef.current,
        })
      );
      if (!isMountedRef.current) return;
      downloadImageBlob(
        captured.blob,
        buildThreeExportFilename('Kuzhina_Preview3D', 'png', true),
        (t) => timersRef.current.add(t)
      );
    } finally {
      if (isMountedRef.current) setIsExportingImage(false);
    }
  };

  const toggleDoorsHidden = () => {
    const next = !effectiveDoorsHidden;
    if (onToggleGlobalDoorsHidden) onToggleGlobalDoorsHidden(next);
    else setLocalDoorsHidden(next);
  };
  const toggleDoorsOpen = () => {
    const next = !effectiveDoorsOpen;
    if (onToggleGlobalDoorsOpen) onToggleGlobalDoorsOpen(next);
    else setLocalDoorsOpen(next);
  };

  const summary = useMemo(
    () =>
      summarizePreviewHandles({
        layoutShape,
        modulesA,
        modulesB,
        modulesC,
        plinthHeightCm,
        worktopThicknessCm,
        globalHandle,
      }),
    [layoutShape, modulesA, modulesB, modulesC, plinthHeightCm, worktopThicknessCm, globalHandle]
  );

  const applyCameraGoal = (preset: CameraPreset) => {
    const { center, size } = kitchenBoundsRef.current;
    const maxDim = Math.max(size.x, size.y, size.z, 180);
    if (preset === 'front') {
      cameraTargetGoalRef.current = center.clone();
      cameraPosGoalRef.current = new THREE.Vector3(center.x, center.y + 8, center.z + maxDim * 1.15);
    } else if (preset === 'handles') {
      cameraTargetGoalRef.current = new THREE.Vector3(center.x, 76, center.z + 18);
      cameraPosGoalRef.current = new THREE.Vector3(center.x + maxDim * 0.25, 92, center.z + maxDim * 0.72);
    } else {
      cameraTargetGoalRef.current = center.clone();
      cameraPosGoalRef.current = new THREE.Vector3(
        center.x + maxDim * 0.78,
        center.y + maxDim * 0.42,
        center.z + maxDim * 0.96
      );
    }
    requestRenderRef.current();
  };

  // Initialize simplified Three.js scene & on-demand renderer
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 460;
    const isSoftwareGl = detectSoftwareGl();
    isSoftwareGlRef.current = isSoftwareGl;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x323949);
    scene.fog = new THREE.FogExp2(0x323949, 0.0007);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(cameraFov, width / height, 1, 15000);
    camera.position.set(220, 175, 310);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch (err) {
      setGlError(err instanceof Error ? err.message : 'WebGL nuk mund të inicializohet.');
      return;
    }
    setGlError(null);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);
    const detachContextListeners = attachContextListeners(renderer);

    // Studio environment reflection for metallic handles
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Ambient fill & warm/cool lighting rig for dark matte materials
    const ambientLight = new THREE.AmbientLight(0xffffff, ambientIntensityRef.current);
    ambientLightRef.current = ambientLight;
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.85);
    keyLight.position.set(190, 260, 230);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0ecff, 1.15);
    fillLight.position.set(-220, 160, 220);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.95);
    rimLight.position.set(-180, 190, -160);
    scene.add(rimLight);

    // Grounded grid & subtle matte floor plane (offset >= 0.02 to prevent z-fighting)
    const floorGeo = new THREE.PlaneGeometry(1600, 1600);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x2a303f, roughness: 0.85, metalness: 0.05 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.1;
    floorMesh.name = 'studio-floor-plane';
    floorMesh.userData.isFloorPlane = true;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(900, 90, 0x4b5568, 0x394150);
    gridHelper.position.y = 0.05;
    gridHelper.name = 'studio-grid-helper';
    gridHelper.userData.isGridHelper = true;
    scene.add(gridHelper);

    const kitchenGroup = new THREE.Group();
    scene.add(kitchenGroup);
    kitchenGroupRef.current = kitchenGroup;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 + 0.04;
    controls.minDistance = 50;
    controls.maxDistance = 6000;
    controls.target.set(120, 90, 10);
    controlsRef.current = controls;

    // On-demand render scheduler with software-GL fence sync pacing
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTickMs = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed || contextLostRef.current) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed || contextLostRef.current) {
          renderBusy = false;
          return;
        }
        const now = performance.now();
        const delta = Math.min(0.1, Math.max(0.001, (now - lastTickMs) / 1000));
        lastTickMs = now;
        renderDirty = false;

        let needsMoreFrames = false;
        if (cameraPosGoalRef.current && cameraTargetGoalRef.current) {
          const lambda = 9;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraPosGoalRef.current.x, lambda, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraPosGoalRef.current.y, lambda, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraPosGoalRef.current.z, lambda, delta);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraTargetGoalRef.current.x, lambda, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraTargetGoalRef.current.y, lambda, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraTargetGoalRef.current.z, lambda, delta);

          const distPos = camera.position.distanceTo(cameraPosGoalRef.current);
          const distTarget = controls.target.distanceTo(cameraTargetGoalRef.current);
          if (distPos < 0.25 && distTarget < 0.25) {
            camera.position.copy(cameraPosGoalRef.current);
            controls.target.copy(cameraTargetGoalRef.current);
            cameraPosGoalRef.current = null;
            cameraTargetGoalRef.current = null;
          } else {
            needsMoreFrames = true;
          }
        }

        const damped = controls.update();
        if (damped) needsMoreFrames = true;
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (!disposed && (renderDirty || needsMoreFrames)) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;

    const handleControlsStart = () => {
      cameraPosGoalRef.current = null;
      cameraTargetGoalRef.current = null;
    };
    const handleControlsChange = () => requestRender();
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // Click-to-select module via Raycaster (ignores orbit drag gestures)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
    };
    const onPointerUp = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(kitchenGroup.children, true);
      for (const hit of hits) {
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (typeof cur.userData?.moduleId === 'string') {
            const hitId = cur.userData.moduleId;
            onSelectRef.current?.(hitId === selectedIdRef.current ? null : hitId);
            return;
          }
          cur = cur.parent;
        }
      }
      if (selectedIdRef.current !== null) {
        onSelectRef.current?.(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      detachContextListeners();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      disposeThreeSubtree(kitchenGroup);
      floorGeo.dispose();
      floorMat.dispose();
      gridHelper.geometry.dispose();
      const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
      gridMats.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      ambientLightRef.current = null;
      kitchenGroupRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
      sceneRef.current = null;
      rendererRef.current = null;
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [retryCount, attachContextListeners, setGlError]);

  // Update ambient light intensity on demand without rebuilding scene geometry
  useEffect(() => {
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = ambientIntensity;
      requestRenderRef.current();
    }
  }, [ambientIntensity]);

  // Rebuild simplified 3D inspection scene whenever kitchen config or ghost toggle changes
  useEffect(() => {
    const kitchenGroup = kitchenGroupRef.current;
    if (!kitchenGroup) return;

    removeEdgedFacesFromGroup(kitchenGroup);
    while (kitchenGroup.children.length > 0) {
      const obj = kitchenGroup.children[0];
      kitchenGroup.remove(obj);
      disposeThreeSubtree(obj);
    }

    const carcassMatCache = new Map<CarcassMaterial, THREE.MeshStandardMaterial>();
    const getCarcassMaterial = (carType: CarcassMaterial = carcassMaterial) => {
      const resolved: CarcassMaterial = CARCASS_MATERIALS[carType] ? carType : 'White';
      const existing = carcassMatCache.get(resolved);
      if (existing) return existing;
      const meta = CARCASS_MATERIALS[resolved];
      const mat = new THREE.MeshStandardMaterial({
        color: meta.colorHex,
        roughness: meta.roughness,
        metalness: meta.metalness,
        transparent: ghostPanels,
        opacity: ghostPanels ? 0.14 : 0.94,
        depthWrite: !ghostPanels,
      });
      carcassMatCache.set(resolved, mat);
      return mat;
    };
    const defaultCarcassMat = getCarcassMaterial(carcassMaterial);
    const divisionMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.55,
      metalness: 0.08,
      transparent: ghostPanels,
      opacity: ghostPanels ? 0.62 : 0.96,
      depthWrite: !ghostPanels,
    });
    const glassShelfMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const worktopMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: ghostPanels ? 0.24 : 0.85,
      depthWrite: !ghostPanels,
    });
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.06,
      transparent: ghostPanels,
      opacity: ghostPanels ? 0.18 : 0.94,
      depthWrite: !ghostPanels,
    });
    const selectedPanelMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.35,
      metalness: 0.12,
      transparent: ghostPanels,
      opacity: ghostPanels ? 0.32 : 0.95,
      depthWrite: !ghostPanels,
    });
    const panelEdgeMat = new THREE.LineBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: ghostPanels ? 0.46 : 0.9,
    });
    const selectedEdgeMat = new THREE.LineBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.95,
    });
    selectedPanelMat.userData.unselectedMaterial = panelMat;
    selectedEdgeMat.userData.unselectedMaterial = panelEdgeMat;
    const divisionEdgeMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: ghostPanels ? 0.92 : 0.78,
    });
    const handleOkMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.2,
      metalness: 0.88,
    });
    const golaMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.22,
      metalness: 0.85,
    });
    const ledStripMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
    });
    const handleWarnMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.6,
    });
    const ovenInoxMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.26,
      metalness: 0.85,
      transparent: ghostPanels,
      opacity: ghostPanels ? 0.55 : 0.96,
      depthWrite: !ghostPanels,
    });
    const ovenGlassMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.1,
      metalness: 0.4,
      transparent: ghostPanels,
      opacity: ghostPanels ? 0.48 : 0.92,
      depthWrite: !ghostPanels,
    });
    const ovenDisplayAccentMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    });

    const addWireBox = (
      parent: THREE.Group,
      w: number,
      h: number,
      d: number,
      cx: number,
      cy: number,
      cz: number,
      fillMat: THREE.Material,
      edgeMat: THREE.LineBasicMaterial,
      renderOrder = 2
    ) => {
      if (w <= 0 || h <= 0 || d <= 0) return;
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, fillMat);
      mesh.position.set(cx, cy, cz);
      mesh.renderOrder = renderOrder;
      parent.add(mesh);

      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      edges.position.copy(mesh.position);
      edges.renderOrder = renderOrder;
      parent.add(edges);
    };

    const addPolygonSlabWire = (
      parent: THREE.Group,
      pointsXZ: Array<[number, number]>,
      heightY: number,
      bottomY: number,
      fillMat: THREE.Material,
      edgeMat: THREE.LineBasicMaterial,
      renderOrder = 2
    ) => {
      if (pointsXZ.length < 3 || heightY <= 0) return;
      const shape = new THREE.Shape();
      shape.moveTo(pointsXZ[0][0], -pointsXZ[0][1]);
      for (let i = 1; i < pointsXZ.length; i += 1) {
        shape.lineTo(pointsXZ[i][0], -pointsXZ[i][1]);
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: heightY, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, fillMat);
      mesh.position.y = bottomY;
      mesh.renderOrder = renderOrder;
      parent.add(mesh);

      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      edges.position.y = bottomY;
      edges.renderOrder = renderOrder;
      parent.add(edges);
    };

    const addHollowBaseCarcassWire = (
      parent: THREE.Group,
      w: number,
      h: number,
      d: number,
      bottomY: number,
      fillMat: THREE.Material,
      edgeMat: THREE.LineBasicMaterial,
      omitFrontTopRail = false
    ) => {
      const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
      const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm;
      const innerW = Math.max(4, w - thk * 2);
      // Left & right side panels
      addWireBox(parent, thk, h, d, thk / 2, bottomY + h / 2, d / 2, fillMat, edgeMat);
      addWireBox(parent, thk, h, d, w - thk / 2, bottomY + h / 2, d / 2, fillMat, edgeMat);
      // Bottom panel
      addWireBox(parent, innerW, thk, d, w / 2, bottomY + thk / 2, d / 2, fillMat, edgeMat);
      // Recessed back panel (1.5 cm setback)
      addWireBox(parent, innerW, Math.max(4, h - thk * 2), backThk, w / 2, bottomY + h / 2, 1.5 + backThk / 2, fillMat, edgeMat);
      // Top rear rail
      addWireBox(parent, innerW, thk, Math.min(10, d * 0.25), w / 2, bottomY + h - thk / 2, Math.min(10, d * 0.25) / 2, fillMat, edgeMat);
      // Top front rail (omitted on SinkUnit)
      if (!omitFrontTopRail) {
        addWireBox(parent, innerW, thk, Math.min(10, d * 0.25), w / 2, bottomY + h - thk / 2, d - Math.min(10, d * 0.25) / 2, fillMat, edgeMat);
      }
    };

    const addHollowWallCarcassWire = (
      parent: THREE.Group,
      w: number,
      h: number,
      d: number,
      bottomY: number,
      xOffset: number,
      fillMat: THREE.Material,
      edgeMat: THREE.LineBasicMaterial
    ) => {
      const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
      const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm;
      const innerW = Math.max(4, w - thk * 2);
      // Left & right side panels
      addWireBox(parent, thk, h, d, xOffset + thk / 2, bottomY + h / 2, d / 2, fillMat, edgeMat);
      addWireBox(parent, thk, h, d, xOffset + w - thk / 2, bottomY + h / 2, d / 2, fillMat, edgeMat);
      // Bottom & full top panel
      addWireBox(parent, innerW, thk, d, xOffset + w / 2, bottomY + thk / 2, d / 2, fillMat, edgeMat);
      addWireBox(parent, innerW, thk, d, xOffset + w / 2, bottomY + h - thk / 2, d / 2, fillMat, edgeMat);
      // Recessed back panel
      addWireBox(parent, innerW, Math.max(4, h - thk * 2), backThk, xOffset + w / 2, bottomY + h / 2, 1.5 + backThk / 2, fillMat, edgeMat);
    };

    const addInnerDrawerWires = (
      parent: THREE.Group,
      mod: ModularItem,
      w: number,
      d: number,
      bottomY: number,
      cavityH: number,
      count: number,
      isOpen: boolean
    ) => {
      if (count <= 0 || !supportsInnerDrawers(mod.baseType, mod.cornerVariant)) return;
      const sideClearanceCm = mod.baseType === 'DrawerPack' ? 6.0 : 9.6;
      const innerW = Math.max(10, w - 2 * KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm - sideClearanceCm);
      const boxDepth = Math.max(20, d - 8);
      const slotH = cavityH / count;
      const boxH = Math.min(13, Math.max(8, slotH - 3));
      const pullZ = isOpen ? 6 : 0;

      for (let i = 0; i < count; i += 1) {
        const y = bottomY + 3 + i * slotH + boxH / 2;
        const zCenter = d - 4 - boxDepth / 2 + pullZ;
        addWireBox(parent, innerW, Math.max(4, boxH - 1), boxDepth, w / 2, y, zCenter, divisionMat, divisionEdgeMat, 1);
        addWireBox(parent, innerW, 1.4, 2.0, w / 2, y + boxH / 2 + 0.4, zCenter + boxDepth / 2 + 0.9, divisionMat, divisionEdgeMat, 1);
      }
    };

    const buildSimplifiedRun = (
      mods: ModularItem[],
      startX: number,
      startZ: number,
      rotationY: number,
      addCornerWallBridge = false,
      wallEndClearanceCm = 0,
      reverseOrder = false
    ) => {
      const runGroup = new THREE.Group();
      runGroup.position.set(startX, 0, startZ);
      runGroup.rotation.y = rotationY;

      const runLen = mods.reduce((s, m) => s + m.widthCm, 0);
      const baseH = 82;
      const carcassH = baseH - plinthHeightCm;
      let cursorX = 0;

      mods.forEach((mod, idx) => {
        const isSelected = mod.id === selectedId;
        const width = mod.widthCm;
        const isTall = isTallModuleType(mod.baseType);
        const depth = isTall
          ? mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.tallDepthCm
          : mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
        const modDoorsHidden = mod.doorsHidden ?? effectiveDoorsHidden;
        const modDoorsOpen = !modDoorsHidden && (mod.doorsOpen ?? effectiveDoorsOpen);
        const showInterior = ghostPanels || modDoorsHidden || modDoorsOpen;
        const carcassMat = getCarcassMaterial(mod.carcassMaterial ?? carcassMaterial);
        const activeCarcassEdgeMat = isSelected ? selectedEdgeMat : panelEdgeMat;
        const spec = getKitchenModuleStructureSpec(
          { ...mod, handle: mod.handle ?? globalHandle },
          {
            plinthHeightCm,
            worktopThicknessCm,
            ceilingHeightCm,
            topBoxEnabled,
          }
        );

        const modGroup = new THREE.Group();
        modGroup.userData.moduleId = mod.id;
        const moduleX = reverseOrder ? runLen - cursorX - width : cursorX;
        modGroup.position.set(moduleX, 0, 0);

        if (addCornerWallBridge && idx === 0 && mod.wallType !== 'None') {
          const bridgeW = KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm;
          const bridgeD = KITCHEN_PRODUCTION_STANDARDS.wallDepthCm;
          const bridgeH = Math.min(
            mod.wallHeightCm || 72,
            KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm - (baseH + worktopThicknessCm + 60)
          );
          const bridgeBot = baseH + worktopThicknessCm + 60;
          const bridgeOff = reverseOrder ? width - bridgeW : 0;
          addHollowWallCarcassWire(modGroup, bridgeW, bridgeH, bridgeD, bridgeBot, bridgeOff, carcassMat, activeCarcassEdgeMat);
          if (showInterior) {
            addWireBox(modGroup, Math.max(4, bridgeW - 3.6), 1.8, Math.max(4, bridgeD - 3), bridgeOff + bridgeW / 2, bridgeBot + bridgeH / 2, bridgeD / 2, divisionMat, divisionEdgeMat, 1);
          }
          if (!modDoorsHidden) {
            const bridgePivot = new THREE.Group();
            bridgePivot.position.set(bridgeOff, 0, bridgeD + KITCHEN_PRODUCTION_STANDARDS.doorThicknessCm / 2);
            if (modDoorsOpen) bridgePivot.rotation.y = -Math.PI * 0.42;
            addWireBox(
              bridgePivot,
              Math.max(4, bridgeW - 0.4),
              Math.max(4, bridgeH - 0.4),
              KITCHEN_PRODUCTION_STANDARDS.doorThicknessCm,
              bridgeW / 2,
              bridgeBot + bridgeH / 2,
              0,
              panelMat,
              panelEdgeMat,
              3
            );
            modGroup.add(bridgePivot);
          }
        }

        // Hollow carcass structure & interior divisions/shelves
        if (mod.baseType !== 'WallFiller' && mod.baseType !== 'EndPanel') {
          if (isTall) {
            const tallPlinth = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm;
            const tallH = KITCHEN_PRODUCTION_STANDARDS.tallCarcassHeightCm;
            const innerW = Math.max(4, width - KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm * 2);
            const shelfD = Math.max(4, depth - 6);

            if (mod.baseType === 'TallFridge' && mod.isFreestandingFridge) {
              const pThk = 1.8;
              const nicheH = mod.fridgeNicheCm ?? KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
              const upperH = Math.max(20, tallH - nicheH);
              addWireBox(modGroup, pThk, tallH, depth, pThk / 2, tallPlinth + tallH / 2, depth / 2, carcassMat, activeCarcassEdgeMat, 2);
              addWireBox(modGroup, pThk, tallH, depth, width - pThk / 2, tallPlinth + tallH / 2, depth / 2, carcassMat, activeCarcassEdgeMat, 2);
              addHollowWallCarcassWire(modGroup, Math.max(8, width - pThk * 2), upperH, depth, tallPlinth + nicheH, pThk, carcassMat, activeCarcassEdgeMat);
              if (showInterior) {
                addWireBox(modGroup, Math.max(10, width - pThk * 2 - 2), nicheH - 2, depth - 2, width / 2, tallPlinth + (nicheH - 2) / 2, depth / 2, divisionMat, divisionEdgeMat, 1);
              }
            } else {
              addHollowWallCarcassWire(modGroup, width, tallH, depth, tallPlinth, 0, carcassMat, activeCarcassEdgeMat);
              if (showInterior) {
                if (mod.baseType === 'TallPantry') {
                  spec.baseShelves.fractions.forEach((f) => {
                    addWireBox(modGroup, innerW, 1.8, shelfD, width / 2, tallPlinth + tallH * f, depth / 2 - 1, divisionMat, divisionEdgeMat, 1);
                  });
                  addInnerDrawerWires(
                    modGroup,
                    mod,
                    width,
                    depth,
                    tallPlinth + 2,
                    tallH * 0.45,
                    mod.innerDrawerCount ?? 0,
                    modDoorsOpen || modDoorsHidden
                  );
                } else if (mod.baseType === 'TallDisplay') {
                  spec.baseShelves.fractions.forEach((f) => {
                    addWireBox(modGroup, innerW, spec.baseShelves.thicknessCm, shelfD, width / 2, tallPlinth + tallH * f, depth / 2 - 1, glassShelfMat, divisionEdgeMat, 1);
                  });
                } else if (mod.baseType === 'TallOvenTower') {
                  const slots = mod.tallSlots ?? ['oven60', 'microwave'];
                  const secondOpenH =
                    slots[1] === 'compact45' ? 45.5 : KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm;
                  const ovenBaseTopCm = tallPlinth + KITCHEN_PRODUCTION_STANDARDS.ovenBaseHeightCm;
                  const ovenTopCm = ovenBaseTopCm + KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm;
                  const microwaveTopCm = ovenTopCm + secondOpenH;
                  [ovenBaseTopCm, ovenTopCm, microwaveTopCm].forEach((level) => {
                    addWireBox(modGroup, innerW, 1.8, shelfD, width / 2, level, depth / 2 - 1, divisionMat, divisionEdgeMat, 1);
                  });
                } else if (mod.baseType === 'TallFridge') {
                  // Only the structural top shelf above the refrigerator cavity; no internal shelf divider at freezerTopCm
                  const fridgeTopCm = tallPlinth + (mod.fridgeNicheCm ?? KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm);
                  addWireBox(modGroup, innerW, 1.8, shelfD, width / 2, fridgeTopCm, depth / 2 - 1, divisionMat, divisionEdgeMat, 1);
                }
              }
            }

            // Tall topBox & TallDisplay LED
            if (mod.baseType === 'TallDisplay' && mod.hasLedStrip) {
              const ledBar = new THREE.Mesh(new THREE.BoxGeometry(1.2, tallH - 8, 1.2), ledStripMat);
              ledBar.name = `LED_TallDisplay_${mod.id}`;
              ledBar.position.set(width / 2, tallPlinth + tallH / 2, depth - 3);
              ledBar.renderOrder = 3;
              modGroup.add(ledBar);
            }
            const tallTop = tallPlinth + tallH;
            const topBoxH = topBoxEnabled && ceilingHeightCm ? ceilingHeightCm - tallTop - 3 : 0;
            if (topBoxEnabled && topBoxH >= 36) {
              addHollowWallCarcassWire(modGroup, width, topBoxH, depth, tallTop, 0, carcassMat, activeCarcassEdgeMat);
              if (showInterior) {
                if (topBoxH >= 45) {
                  addWireBox(modGroup, Math.max(4, width - 3.6), 1.8, Math.max(4, depth - 4), width / 2, tallTop + topBoxH / 2, depth / 2, divisionMat, divisionEdgeMat, 1);
                }
                if (width >= 80) {
                  addWireBox(modGroup, 1.8, Math.max(4, topBoxH - 3.6), Math.max(4, depth - 4), width / 2, tallTop + topBoxH / 2, depth / 2, divisionMat, divisionEdgeMat, 1);
                }
              }
            }
          } else {
            const innerW = Math.max(4, width - KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm * 2);
            const shelfD = Math.max(4, depth - 6);

            if (mod.baseType === 'DishwasherPanel') {
              // No melamine carcass: render appliance interior silhouette behind front panel
              if (showInterior) {
                addWireBox(
                  modGroup,
                  Math.max(10, width - 1.6),
                  Math.max(10, carcassH - 1.6),
                  Math.max(10, depth - 1.6),
                  width / 2,
                  plinthHeightCm + carcassH / 2,
                  (depth - 1.6) / 2,
                  divisionMat,
                  divisionEdgeMat,
                  1
                );
              }
            } else if (mod.baseType === 'SinkUnit') {
              const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
              const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm;
              // 2 sides
              addWireBox(modGroup, thk, carcassH, depth, thk / 2, plinthHeightCm + carcassH / 2, depth / 2, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, thk, carcassH, depth, width - thk / 2, plinthHeightCm + carcassH / 2, depth / 2, carcassMat, activeCarcassEdgeMat);
              // Full bottom + aluminum bottom liner
              addWireBox(modGroup, innerW, thk, depth, width / 2, plinthHeightCm + thk / 2, depth / 2, carcassMat, activeCarcassEdgeMat);
              addWireBox(
                modGroup,
                Math.max(4, innerW - 0.4),
                0.25,
                Math.max(4, depth - 0.6),
                width / 2,
                plinthHeightCm + thk + 0.14,
                depth / 2,
                ovenInoxMat,
                divisionEdgeMat,
                2
              );
              // 2 top traversa rails (NO closed top)
              addWireBox(modGroup, innerW, thk, 10, width / 2, plinthHeightCm + carcassH - thk / 2, 5, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, innerW, thk, 10, width / 2, plinthHeightCm + carcassH - thk / 2, depth - 5, carcassMat, activeCarcassEdgeMat);
              // Shortened 20cm lower plumbing back
              addWireBox(modGroup, innerW, 20, backThk, width / 2, plinthHeightCm + thk + 10, 1.5 + backThk / 2, carcassMat, activeCarcassEdgeMat);
            } else if (mod.baseType === 'BaseDiagonalCorner') {
              const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
              const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm;
              const polyXZ: Array<[number, number]> = [
                [0, 0],
                [width, 0],
                [width, depth],
                [depth, width],
                [0, width],
              ];
              addPolygonSlabWire(modGroup, polyXZ, thk, plinthHeightCm, carcassMat, activeCarcassEdgeMat);
              addPolygonSlabWire(modGroup, polyXZ, thk, plinthHeightCm + carcassH - thk, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, width - thk, carcassH - thk * 2, backThk, width / 2, plinthHeightCm + carcassH / 2, backThk / 2, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, backThk, carcassH - thk * 2, width - thk, backThk / 2, plinthHeightCm + carcassH / 2, width / 2, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, thk, carcassH, depth, width - thk / 2, plinthHeightCm + carcassH / 2, depth / 2, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, depth, carcassH, thk, depth / 2, plinthHeightCm + carcassH / 2, width - thk / 2, carcassMat, activeCarcassEdgeMat);
            } else if (mod.baseType === 'BaseCornerBiFold') {
              const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
              const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm;
              const polyXZ: Array<[number, number]> = [
                [0, 0],
                [width, 0],
                [width, depth],
                [depth, depth],
                [depth, width],
                [0, width],
              ];
              addPolygonSlabWire(modGroup, polyXZ, thk, plinthHeightCm, carcassMat, activeCarcassEdgeMat);
              addPolygonSlabWire(modGroup, polyXZ, thk, plinthHeightCm + carcassH - thk, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, width - thk, carcassH - thk * 2, backThk, width / 2, plinthHeightCm + carcassH / 2, backThk / 2, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, backThk, carcassH - thk * 2, width - thk, backThk / 2, plinthHeightCm + carcassH / 2, width / 2, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, thk, carcassH, depth, width - thk / 2, plinthHeightCm + carcassH / 2, depth / 2, carcassMat, activeCarcassEdgeMat);
              addWireBox(modGroup, depth, carcassH, thk, depth / 2, plinthHeightCm + carcassH / 2, width - thk / 2, carcassMat, activeCarcassEdgeMat);
            } else {
              addHollowBaseCarcassWire(
                modGroup,
                width,
                carcassH,
                depth,
                plinthHeightCm,
                carcassMat,
                activeCarcassEdgeMat,
                mod.baseType === 'CooktopUnit' && spec.cooktop?.variant === 'oven_drawer'
              );
            }

            if (mod.baseType === 'OpenShelfBase') {
              // Open shelf modules have no doors; shelves are always visible
              [0.33, 0.66].forEach((f) => {
                addWireBox(
                  modGroup,
                  innerW,
                  1.8,
                  Math.max(4, depth - 4),
                  width / 2,
                  plinthHeightCm + carcassH * f,
                  depth / 2,
                  divisionMat,
                  divisionEdgeMat,
                  1
                );
              });
              if (mod.hasLedStrip) {
                const ledMesh = new THREE.Mesh(
                  new THREE.BoxGeometry(Math.max(4, width - 6), 1.0, 1.2),
                  ledStripMat
                );
                ledMesh.name = `LED_OpenShelf_${mod.id}`;
                ledMesh.position.set(width / 2, plinthHeightCm + carcassH - 2.3, depth - 4);
                ledMesh.renderOrder = 3;
                modGroup.add(ledMesh);
              }
            } else if (showInterior) {
              if (mod.baseType === 'StandardDoors' || mod.baseType === 'BaseBlindCorner') {
                addWireBox(
                  modGroup,
                  innerW,
                  1.8,
                  shelfD,
                  width / 2,
                  plinthHeightCm + carcassH * 0.52,
                  depth / 2 - 1,
                  divisionMat,
                  divisionEdgeMat,
                  1
                );
                if (mod.baseType === 'StandardDoors') {
                  addInnerDrawerWires(
                    modGroup,
                    mod,
                    width,
                    depth,
                    plinthHeightCm + 2,
                    carcassH - 6,
                    mod.innerDrawerCount ?? 0,
                    modDoorsOpen || modDoorsHidden
                  );
                }
              } else if (mod.baseType === 'BaseDiagonalCorner') {
                const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
                const shelfPolyXZ: Array<[number, number]> = [
                  [thk, thk],
                  [width - thk, thk],
                  [width - thk, depth - 1],
                  [depth - 1, width - thk],
                  [thk, width - thk],
                ];
                addPolygonSlabWire(modGroup, shelfPolyXZ, thk, plinthHeightCm + carcassH * 0.52, divisionMat, divisionEdgeMat, 1);
              } else if (mod.baseType === 'BaseCornerBiFold') {
                const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
                const shelfPolyXZ: Array<[number, number]> = [
                  [thk, thk],
                  [width - thk, thk],
                  [width - thk, depth - 1],
                  [depth - 1, depth - 1],
                  [depth - 1, width - thk],
                  [thk, width - thk],
                ];
                addPolygonSlabWire(modGroup, shelfPolyXZ, thk, plinthHeightCm + carcassH * 0.52, divisionMat, divisionEdgeMat, 1);
              } else if (mod.baseType === 'BaseSpiceCabinet') {
                const rackW = Math.max(8, width - 5.2);
                const rackD = Math.max(24, depth - 6);
                const pullZ = modDoorsOpen ? 24 : 0;
                [0.2, 0.5, 0.8].forEach((fy) => {
                  addWireBox(modGroup, rackW, 1.0, rackD, width / 2, plinthHeightCm + carcassH * fy, depth / 2 + pullZ, ovenInoxMat, divisionEdgeMat, 1);
                });
              } else if (mod.baseType === 'DustbinCabinet') {
                const rackW = Math.max(16, width - 5.2);
                const rackD = Math.max(24, depth - 6);
                const pullZ = modDoorsOpen ? 24 : 0;
                const binW = Math.max(8, (rackW - 3) / 2);
                const binH = Math.min(34, carcassH * 0.55);
                const binD = Math.min(34, rackD - 4);
                addWireBox(modGroup, rackW, 2.0, rackD, width / 2, plinthHeightCm + 4, depth / 2 + pullZ, ovenInoxMat, divisionEdgeMat, 1);
                addWireBox(modGroup, binW, binH, binD, width / 2 - binW / 2 - 0.8, plinthHeightCm + 5 + binH / 2, depth / 2 + pullZ, divisionMat, divisionEdgeMat, 1);
                addWireBox(modGroup, binW, binH, binD, width / 2 + binW / 2 + 0.8, plinthHeightCm + 5 + binH / 2, depth / 2 + pullZ, divisionMat, divisionEdgeMat, 1);
              } else if (mod.baseType === 'CornerBase') {
                const variant = mod.cornerVariant ?? 'meeting';
                if (variant === 'leMans') {
                  const trayR = Math.min(width, depth) * 0.23;
                  [0.33, 0.67].forEach((frac) => {
                    const trayGeo = new THREE.CylinderGeometry(trayR, trayR, 1.2, 20);
                    const trayMesh = new THREE.Mesh(trayGeo, divisionMat);
                    trayMesh.position.set(width * 0.52, plinthHeightCm + carcassH * frac, depth * 0.48);
                    trayMesh.renderOrder = 1;
                    const trayEdges = new THREE.LineSegments(new THREE.EdgesGeometry(trayGeo), divisionEdgeMat);
                    trayEdges.position.copy(trayMesh.position);
                    trayEdges.renderOrder = 1;
                    modGroup.add(trayMesh, trayEdges);
                  });
                } else {
                  addWireBox(
                    modGroup,
                    innerW,
                    1.8,
                    shelfD,
                    width / 2,
                    plinthHeightCm + carcassH * 0.52,
                    depth / 2 - 1,
                    divisionMat,
                    divisionEdgeMat,
                    1
                  );
                }
              } else if (mod.baseType === 'CooktopUnit' && spec.cooktop?.variant === 'oven_drawer') {
                const ct = spec.cooktop;
                const ovenShelfD = Math.max(16, depth - ct.ovenShelfDepthSetbackCm);
                addWireBox(
                  modGroup,
                  innerW,
                  1.8,
                  ovenShelfD,
                  width / 2,
                  ct.ovenShelfBottomCm + 0.9,
                  ct.ovenShelfDepthSetbackCm + ovenShelfD / 2,
                  divisionMat,
                  divisionEdgeMat,
                  1
                );
                if (!modDoorsOpen || modDoorsHidden) {
                  const boxH = Math.max(4, ct.drawerCavityHeightCm - 1.4);
                  const boxD = Math.min(depth - 5, 46);
                  addWireBox(
                    modGroup,
                    Math.max(8, width - 5.2),
                    boxH,
                    boxD,
                    width / 2,
                    ct.drawerZoneBottomCm + ct.drawerCavityHeightCm / 2,
                    depth - boxD / 2 - 1.5,
                    divisionMat,
                    divisionEdgeMat,
                    1
                  );
                }
              } else if (mod.baseType === 'DrawerPack' || mod.baseType === 'CooktopUnit') {
                const drawerCount = mod.baseType === 'CooktopUnit' ? 2 : (mod.drawerCount || 3);
                const dHeights = getDrawerHeightsCm(carcassH, drawerCount);
                if (mod.baseType === 'DrawerPack') {
                  addInnerDrawerWires(
                    modGroup,
                    mod,
                    width,
                    depth,
                    baseH - dHeights[0] + 1,
                    Math.max(10, dHeights[0] - 1),
                    mod.innerDrawerCount ?? 0,
                    modDoorsOpen || modDoorsHidden
                  );
                }
                // Render closed internal drawer compartments when drawers are not pulled open
                if (!modDoorsOpen || modDoorsHidden) {
                  let dCurr = plinthHeightCm;
                  for (const dh of dHeights) {
                    addWireBox(
                      modGroup,
                      Math.max(8, width - 5.2),
                      Math.max(4, dh - 2.4),
                      Math.min(depth - 5, 46),
                      width / 2,
                      dCurr + dh / 2,
                      depth - Math.min(depth - 5, 46) / 2 - 1.5,
                      divisionMat,
                      divisionEdgeMat,
                      1
                    );
                    dCurr += dh;
                  }
                }
              }
            }
            // Built-in oven placeholder inside CooktopUnit (oven_drawer) niche
            if (mod.baseType === 'CooktopUnit' && spec.cooktop?.variant === 'oven_drawer') {
              const ovenGroup = createCooktopOvenPlaceholder3D({
                moduleId: mod.id,
                widthCm: width,
                depthCm: depth,
                cooktopSpec: spec.cooktop,
                includeWireEdges: true,
                materials: {
                  chassisMat: divisionMat,
                  inoxMat: ovenInoxMat,
                  controlBandMat: ovenInoxMat,
                  displayMat: divisionMat,
                  displayAccentMat: ovenDisplayAccentMat,
                  glassMat: ovenGlassMat,
                  rackMat: ovenInoxMat,
                  edgeMat: divisionEdgeMat,
                },
              });
              if (ovenGroup) {
                modGroup.add(ovenGroup);
              }
            }
            // Worktop slab above base cabinets
            const wtDepth = KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;
            if (mod.baseType === 'BaseDiagonalCorner') {
              addPolygonSlabWire(
                modGroup,
                [
                  [0, 0],
                  [width, 0],
                  [width, wtDepth],
                  [wtDepth, width],
                  [0, width],
                ],
                worktopThicknessCm,
                baseH,
                worktopMat,
                activeCarcassEdgeMat
              );
            } else if (mod.baseType === 'BaseCornerBiFold') {
              addPolygonSlabWire(
                modGroup,
                [
                  [0, 0],
                  [width, 0],
                  [width, wtDepth],
                  [wtDepth, wtDepth],
                  [wtDepth, width],
                  [0, width],
                ],
                worktopThicknessCm,
                baseH,
                worktopMat,
                activeCarcassEdgeMat
              );
            } else {
              const wtMesh = new THREE.Mesh(new THREE.BoxGeometry(width, worktopThicknessCm, wtDepth), worktopMat);
              wtMesh.position.set(width / 2, baseH + worktopThicknessCm / 2, wtDepth / 2);
              wtMesh.renderOrder = 2;
              modGroup.add(wtMesh);
            }
          }
        }

        // Wall cabinet width calculation mirroring ThreePerspectiveView
        let wallWidthOverride: number | undefined;
        let wallOffset = 0;
        if (!isTall && mod.wallType !== 'None') {
          const hasCornerBridge = addCornerWallBridge && idx === 0;
          wallOffset = hasCornerBridge && !reverseOrder ? KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm : 0;
          const wallEndOffset =
            hasCornerBridge && reverseOrder ? KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm : 0;
          const wallEndLimit = runLen - wallEndClearanceCm;
          const wallStart = cursorX + wallOffset;
          wallWidthOverride = Math.max(0, Math.min(width - wallOffset - wallEndOffset, wallEndLimit - wallStart));
          if (wallWidthOverride > 0) {
            const wallH = mod.wallHeightCm || 72;
            const wallD = mod.wallDepthCm || 35;
            const wallBot = baseH + worktopThicknessCm + 60;
            addHollowWallCarcassWire(
              modGroup,
              wallWidthOverride,
              wallH,
              wallD,
              wallBot,
              wallOffset,
              carcassMat,
              activeCarcassEdgeMat
            );
            const hasWallPart =
              wallWidthOverride >= 80 &&
              mod.wallType !== 'LiftUp' &&
              mod.wallType !== 'WallCorner' &&
              mod.wallType !== 'HoodIntegrated';

            if (showInterior) {
              const innerW = Math.max(4, wallWidthOverride - 3.6);
              const shelfD = Math.max(4, wallD - 3);
              if (hasWallPart) {
                addWireBox(
                  modGroup,
                  1.8,
                  Math.max(4, wallH - 3.6),
                  shelfD,
                  wallOffset + wallWidthOverride / 2,
                  wallBot + wallH / 2,
                  wallD / 2,
                  divisionMat,
                  divisionEdgeMat,
                  1
                );
              }
              const addSplitWallShelfWire = (shY: number, shThk: number, fMat: THREE.Material) => {
                if (hasWallPart) {
                  const bayW = Math.max(2, (wallWidthOverride! - 5.4) / 2);
                  [wallOffset + 1.8 + bayW / 2, wallOffset + wallWidthOverride! - 1.8 - bayW / 2].forEach((bx) => {
                    addWireBox(modGroup, bayW, shThk, shelfD, bx, shY, wallD / 2, fMat, divisionEdgeMat, 1);
                  });
                } else {
                  addWireBox(modGroup, innerW, shThk, shelfD, wallOffset + wallWidthOverride! / 2, shY, wallD / 2, fMat, divisionEdgeMat, 1);
                }
              };

              if (mod.wallType === 'HoodIntegrated') {
                const hoodBoxW = Math.min(52, innerW - 2);
                const hoodBoxH = 22;
                const hoodBoxD = Math.min(26, wallD - 4);
                addWireBox(modGroup, hoodBoxW, hoodBoxH, hoodBoxD, wallOffset + wallWidthOverride / 2, wallBot + 1.8 + hoodBoxH / 2, wallD / 2, divisionMat, divisionEdgeMat, 1);
                const ductH = Math.max(10, wallH - hoodBoxH - 3.6);
                const ductGeo = new THREE.CylinderGeometry(6, 6, ductH, 12);
                const ductMesh = new THREE.Mesh(ductGeo, divisionMat);
                ductMesh.position.set(wallOffset + wallWidthOverride / 2, wallBot + 1.8 + hoodBoxH + ductH / 2, wallD / 2);
                ductMesh.renderOrder = 1;
                const ductEdges = new THREE.LineSegments(new THREE.EdgesGeometry(ductGeo), divisionEdgeMat);
                ductEdges.position.copy(ductMesh.position);
                ductEdges.renderOrder = 1;
                modGroup.add(ductMesh, ductEdges);
                const upperShelfY = wallBot + 1.8 + hoodBoxH + 4;
                if (upperShelfY < wallBot + wallH - 4) {
                  addWireBox(modGroup, innerW, 1.8, shelfD, wallOffset + wallWidthOverride / 2, upperShelfY, wallD / 2, divisionMat, divisionEdgeMat, 1);
                }
              } else if (mod.wallType === 'GlassCabinet') {
                const sCount = wallH >= 55 ? 2 : 1;
                const sStep = (wallH - 3.6) / (sCount + 1);
                for (let si = 1; si <= sCount; si += 1) {
                  addSplitWallShelfWire(wallBot + 1.8 + si * sStep, 0.6, glassShelfMat);
                }
              } else if (mod.wallType === 'LiftUp') {
                const sCount = wallH >= 55 ? 2 : 1;
                const sStep = (wallH - 3.6) / (sCount + 1);
                for (let si = 1; si <= sCount; si += 1) {
                  addSplitWallShelfWire(wallBot + 1.8 + si * sStep, 1.8, divisionMat);
                }
                addWireBox(modGroup, 2.0, 10, 8, wallOffset + 2.8, wallBot + wallH / 2, wallD - 6, divisionMat, divisionEdgeMat, 1);
                addWireBox(modGroup, 2.0, 10, 8, wallOffset + wallWidthOverride - 2.8, wallBot + wallH / 2, wallD - 6, divisionMat, divisionEdgeMat, 1);
              } else {
                const sCount = mod.wallType === 'OpenShelfWall'
                  ? (wallH >= 65 ? 2 : 1)
                  : (wallH >= 55 ? 2 : 1);
                const sStep = (wallH - 3.6) / (sCount + 1);
                for (let si = 1; si <= sCount; si += 1) {
                  addSplitWallShelfWire(wallBot + 1.8 + si * sStep, 1.8, divisionMat);
                }
                if (mod.wallType === 'PocketDoors') {
                  addWireBox(modGroup, 1.6, Math.max(4, wallH - 3.6), Math.max(4, wallD - 2), wallOffset + 2.6, wallBot + wallH / 2, wallD / 2, divisionMat, divisionEdgeMat, 1);
                  addWireBox(modGroup, 1.6, Math.max(4, wallH - 3.6), Math.max(4, wallD - 2), wallOffset + wallWidthOverride - 2.6, wallBot + wallH / 2, wallD / 2, divisionMat, divisionEdgeMat, 1);
                }
              }
            }
            // Under-wall LED strip in PreviewMode3D
            if (mod.hasLedStrip && wallWidthOverride) {
              const underLed = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(4, wallWidthOverride - 4), 1.0, 2.0),
                ledStripMat
              );
              underLed.name = `LED_UnderWall_${mod.id}`;
              underLed.position.set(wallOffset + wallWidthOverride / 2, wallBot - 0.5, wallD / 2);
              underLed.renderOrder = 3;
              modGroup.add(underLed);
            }
            // Wall topBox
            const wallTopY = wallBot + wallH;
            const topBoxH = topBoxEnabled && ceilingHeightCm ? ceilingHeightCm - wallTopY - 3 : 0;
            if (topBoxEnabled && topBoxH >= 36) {
              addHollowWallCarcassWire(modGroup, wallWidthOverride, topBoxH, wallD, wallTopY, wallOffset, carcassMat, activeCarcassEdgeMat);
              if (showInterior) {
                if (topBoxH >= 45) {
                  addWireBox(modGroup, Math.max(4, wallWidthOverride - 3.6), 1.8, Math.max(4, wallD - 4), wallOffset + wallWidthOverride / 2, wallTopY + topBoxH / 2, wallD / 2, divisionMat, divisionEdgeMat, 1);
                }
                if (wallWidthOverride >= 80) {
                  addWireBox(modGroup, 1.8, Math.max(4, topBoxH - 3.6), Math.max(4, wallD - 4), wallOffset + wallWidthOverride / 2, wallTopY + topBoxH / 2, wallD / 2, divisionMat, divisionEdgeMat, 1);
                }
              }
            }
          }
        }

        const { panels, handles, channels } = collectModulePanelAndHandleSpecs(
          mod,
          plinthHeightCm,
          worktopThicknessCm,
          globalHandle,
          wallWidthOverride,
          wallOffset
        );

        const activePanelMat = isSelected ? selectedPanelMat : panelMat;
        const activeEdgeMat = isSelected ? selectedEdgeMat : panelEdgeMat;

        // Always keep aluminum Gola carcass channels visible (even when doors are hidden)
        for (const ch of channels) {
          const chMesh = new THREE.Mesh(new THREE.BoxGeometry(ch.w, ch.h, ch.d), golaMat);
          chMesh.position.set(ch.cx, ch.cy, ch.cz);
          chMesh.renderOrder = 4;
          modGroup.add(chMesh);
        }

        const pivotGroups = new Map<string, THREE.Group>();
        const getOrCreatePivot = (p: PreviewPanelSpec): THREE.Group => {
          if (!p.pivotGroupKey) return modGroup;
          const existing = pivotGroups.get(p.pivotGroupKey);
          if (existing) return existing;
          const piv = new THREE.Group();
          const px = p.pivotX ?? 0;
          const py = p.pivotY ?? 0;
          const pz = p.pivotZ ?? 0;
          const isPocketWall = mod.wallType === 'PocketDoors' && p.pivotGroupKey.startsWith('wall_');
          const wallD = mod.wallDepthCm || 35;
          piv.position.set(
            px + (isPocketWall && modDoorsOpen ? (p.pivotGroupKey === 'wall_right' ? -2.6 : 2.6) : 0),
            py,
            pz - (isPocketWall && modDoorsOpen ? wallD * 0.55 : 0)
          );
          if (p.baseRotY) {
            piv.rotation.y = p.baseRotY;
          }
          if (modDoorsOpen) {
            if (isPocketWall) {
              piv.rotation.y = p.pivotGroupKey === 'wall_right' ? -Math.PI * 0.48 : Math.PI * 0.48;
            } else {
              if (p.rotY) piv.rotation.y = (p.baseRotY ?? 0) + p.rotY;
              if (p.rotX) piv.rotation.x = p.rotX;
            }
          }
          pivotGroups.set(p.pivotGroupKey, piv);
          modGroup.add(piv);
          return piv;
        };

        for (const p of panels) {
          if (modDoorsHidden && p.isDoorFront) continue;
          const zShift = modDoorsOpen && p.kind === 'drawer' ? (p.pullOutZ ?? 14) : 0;

          if (p.kind === 'drawer' && zShift > 0) {
            const boxH = Math.min(p.h - 1.5, 16);
            const boxD = Math.min(depth - 4, 46);
            addWireBox(
              modGroup,
              Math.max(8, p.w - 4.8),
              boxH,
              boxD,
              p.cx,
              p.cy,
              depth - boxD / 2 + zShift,
              divisionMat,
              divisionEdgeMat,
              1
            );
          }

          if (p.pivotGroupKey) {
            const piv = getOrCreatePivot(p);
            const px = p.pivotX ?? 0;
            const py = p.pivotY ?? 0;
            const pz = p.pivotZ ?? 0;
            addWireBox(
              piv,
              p.w,
              p.h,
              p.d,
              p.cx - px,
              p.cy - py,
              p.cz - pz + zShift,
              p.kind === 'oven_cutout' ? carcassMat : activePanelMat,
              activeEdgeMat,
              p.kind === 'oven_cutout' ? 2 : 3
            );
          } else {
            addWireBox(
              modGroup,
              p.w,
              p.h,
              p.d,
              p.cx,
              p.cy,
              p.cz + zShift,
              p.kind === 'oven_cutout' ? carcassMat : activePanelMat,
              activeEdgeMat,
              p.kind === 'oven_cutout' ? 2 : 3
            );
          }
        }

        for (const h of handles) {
          if (h.handleType === 'GolaProfile') continue; // Drawn as carcass channels above
          if (modDoorsHidden && h.isDoorAttached) continue;
          const box = computeKitchenHandleBox({
            handleType: h.handleType,
            orientation: h.orientation,
            x: h.x,
            y: h.y,
            panelW: h.panelW,
            panelH: h.panelH,
            panelCenterX: h.panelCenterX,
            panelCenterY: h.panelCenterY,
          });
          if (!box) continue;
          const ok = isHandleWithinPanel(box, h.panelW, h.panelH, h.panelCenterX, h.panelCenterY);
          const mat = !ok ? handleWarnMat : handleOkMat;

          const piv = h.pivotGroupKey ? pivotGroups.get(h.pivotGroupKey) : undefined;
          const targetParent = piv ?? modGroup;
          const offX = piv ? piv.position.x : 0;
          const offY = piv ? piv.position.y : 0;
          const offZ = piv ? piv.position.z : 0;
          const zShift = modDoorsOpen && h.pullOutZ ? h.pullOutZ : 0;
          const localX = h.localInPivot ? box.cx : box.cx - offX;
          const localY = box.cy - offY;
          const localBaseZ = h.localInPivot ? h.z : h.z - offZ + zShift;

          if (
            h.handleType === 'LongVerticalBar' ||
            h.handleType === 'RingPull' ||
            h.handleType === 'HalfMoon' ||
            h.handleType === 'Butterfly'
          ) {
            const pbrHandle = createUnifiedHandle3D({
              type: h.handleType,
              orientation: h.orientation,
              lengthCm: h.orientation === 'horizontal' ? box.w : box.h,
              material: mat,
            });
            pbrHandle.position.set(localX, localY, localBaseZ + 0.1);
            pbrHandle.traverse((obj) => {
              obj.renderOrder = 4;
            });
            targetParent.add(pbrHandle);
          } else if (h.handleType === 'Knob') {
            const knobMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.95, 2.0, 14), mat);
            knobMesh.rotation.x = Math.PI / 2;
            knobMesh.position.set(localX, localY, localBaseZ + 0.4);
            knobMesh.renderOrder = 4;
            targetParent.add(knobMesh);
          } else {
            const depthH = 1.4;
            const handleMesh = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, depthH), mat);
            handleMesh.position.set(localX, localY, localBaseZ + depthH / 2 - 0.2);
            handleMesh.renderOrder = 4;
            targetParent.add(handleMesh);
          }
        }

        runGroup.add(modGroup);
        cursorX += width;
      });

      kitchenGroup.add(runGroup);
      return cursorX;
    };

    let runALen = 0;
    if (layoutShape === 'Straight') {
      runALen = buildSimplifiedRun(modulesA, 0, 0, 0);
    } else if (layoutShape === 'LShape') {
      runALen = buildSimplifiedRun(modulesA, 0, 0, 0, false);
      buildSimplifiedRun(modulesB, runALen, KITCHEN_PRODUCTION_STANDARDS.wallDepthCm, -Math.PI / 2, true);
    } else {
      const runBLen = modulesB.reduce((s, m) => s + m.widthCm, 0);
      const wtDepth = KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;
      buildSimplifiedRun(modulesB, 0, runBLen + wtDepth, Math.PI / 2, true, 0, true);
      runALen = buildSimplifiedRun(modulesA, 0, 0, 0, false, KITCHEN_PRODUCTION_STANDARDS.wallDepthCm);
      buildSimplifiedRun(modulesC, runALen, wtDepth, -Math.PI / 2, true);
    }

    let islandCursorZ = KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;
    islands.forEach((isl) => {
      const islZ = islandCursorZ + isl.walkwayClearanceCm;
      const islX = Math.max(0, (runALen - isl.lengthCm) / 2);
      islandCursorZ = islZ + isl.depthCm;
      const islGroup = new THREE.Group();
      islGroup.userData.moduleId = isl.id;
      addWireBox(
        islGroup,
        isl.lengthCm,
        isl.heightCm - plinthHeightCm,
        isl.depthCm,
        islX + isl.lengthCm / 2,
        plinthHeightCm + (isl.heightCm - plinthHeightCm) / 2,
        islZ + isl.depthCm / 2,
        isl.id === selectedId ? selectedPanelMat : panelMat,
        isl.id === selectedId ? selectedEdgeMat : panelEdgeMat
      );
      kitchenGroup.add(islGroup);
    });

    const bounds = new THREE.Box3().setFromObject(kitchenGroup);
    if (!bounds.isEmpty()) {
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      kitchenBoundsRef.current = { center, size };
      if (cameraRef.current && controlsRef.current && !cameraPosGoalRef.current) {
        const maxDim = Math.max(size.x, size.y, size.z, 180);
        controlsRef.current.target.copy(center);
        cameraRef.current.position.set(
          center.x + maxDim * 0.78,
          center.y + maxDim * 0.42,
          center.z + maxDim * 0.96
        );
        controlsRef.current.update();
      }
    }

    applyEdgedFacesToGroup(kitchenGroup, edgedFacesRef.current, { colorHex: 0xcbd5e1, opacity: 0.9 });
    requestRenderRef.current();

    return () => {
      defaultCarcassMat.dispose();
      carcassMatCache.forEach((m) => m.dispose());
      divisionMat.dispose();
      glassShelfMat.dispose();
      worktopMat.dispose();
      panelMat.dispose();
      selectedPanelMat.dispose();
      panelEdgeMat.dispose();
      selectedEdgeMat.dispose();
      divisionEdgeMat.dispose();
      handleOkMat.dispose();
      golaMat.dispose();
      handleWarnMat.dispose();
      ovenInoxMat.dispose();
      ovenGlassMat.dispose();
      ovenDisplayAccentMat.dispose();
    };
  }, [
    layoutShape,
    modulesA,
    modulesB,
    modulesC,
    islands,
    selectedId,
    plinthHeightCm,
    worktopThicknessCm,
    globalHandle,
    ghostPanels,
    effectiveDoorsHidden,
    effectiveDoorsOpen,
    ceilingHeightCm,
    topBoxEnabled,
    carcassMaterial,
    retryCount,
  ]);

  // Toggle Edged Faces polygon lines cleanly without rebuilding meshes
  useEffect(() => {
    const kitchenGroup = kitchenGroupRef.current;
    if (!kitchenGroup) return;
    applyEdgedFacesToGroup(kitchenGroup, edgedFaces, { colorHex: 0xcbd5e1, opacity: 0.9 });
    requestRenderRef.current();
  }, [edgedFaces, retryCount]);

  return (
    <div
      ref={wrapperRef}
      data-testid="preview-mode-3d"
      data-ghost-panels={ghostPanels ? 'true' : 'false'}
      className={
        isFullscreen
          ? `fixed inset-0 z-[70] w-screen h-screen bg-zinc-950 overflow-hidden flex flex-col ${
              ghostPanels ? 'preview-stage-transparent' : ''
            }`
          : `relative w-full h-full min-h-[260px] sm:min-h-[340px] bg-zinc-950 overflow-hidden flex flex-col ${
              ghostPanels ? 'preview-stage-transparent' : ''
            }`
      }
    >
      {/* Top-Left Minimal Spec Badge */}
      <div className="pointer-events-none absolute top-2 left-2 sm:top-3 sm:left-3 z-10 flex items-center gap-2">
        <div
          className={`bg-zinc-900/95 border border-zinc-800 rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5 flex items-center gap-2 text-xs text-zinc-200 shadow-lg ${
            ghostPanels ? 'preview-cabinet-outline' : ''
          }`}
        >
          <Eye className="w-3.5 h-3.5 text-amber-400" />
          <span className="font-semibold">Preview Mode 3D</span>
          <span className="text-zinc-500 hidden sm:inline">·</span>
          <span className="text-zinc-400 hidden sm:inline">Kontroll vizual i dorezave para 3ds Max</span>
        </div>
      </div>

      {/* Dimension Lines Layer Overlay */}
      {showDimLines && (
        <div
          className={`absolute top-2 right-2 sm:top-3 sm:right-3 z-10 bg-zinc-900/90 border border-zinc-700/80 rounded-xl p-2 sm:p-2.5 shadow-xl backdrop-blur-md text-xs text-zinc-300 max-w-[calc(100%-1rem)] sm:max-w-xs pointer-events-auto ${
            ghostPanels ? 'preview-cabinet-outline' : ''
          }`}
        >
          <div className="flex items-center justify-between font-semibold text-amber-400 mb-2 border-b border-zinc-800 pb-1">
            <span className="flex items-center gap-1.5"><Ruler className="w-3.5 h-3.5" /> Shtresa: Dimension Lines</span>
            <button
              onClick={() => setShowDimLines(false)}
              className="text-zinc-500 hover:text-zinc-300 text-xs px-1"
            >
              ✕
            </button>
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            <div className="text-[10px] text-zinc-400 uppercase tracking-wider font-medium">Rreshti A ({modulesA.reduce((s, m) => s + m.widthCm, 0)} cm)</div>
            <div className="flex flex-wrap gap-1">
              {modulesA.map((m, idx) => (
                <span key={m.id} className="bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 rounded text-[11px] font-mono text-cyan-300">
                  #{idx+1}: {m.widthCm}cm
                </span>
              ))}
            </div>
            {modulesB && modulesB.length > 0 && (
              <>
                <div className="text-[10px] text-zinc-400 uppercase tracking-wider font-medium mt-1">Rreshti B ({modulesB.reduce((s, m) => s + m.widthCm, 0)} cm)</div>
                <div className="flex flex-wrap gap-1">
                  {modulesB.map((m, idx) => (
                    <span key={m.id} className="bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 rounded text-[11px] font-mono text-cyan-300">
                      #{idx+1}: {m.widthCm}cm
                    </span>
                  ))}
                </div>
              </>
            )}
            {modulesC && modulesC.length > 0 && (
              <>
                <div className="text-[10px] text-zinc-400 uppercase tracking-wider font-medium mt-1">Rreshti C ({modulesC.reduce((s, m) => s + m.widthCm, 0)} cm)</div>
                <div className="flex flex-wrap gap-1">
                  {modulesC.map((m, idx) => (
                    <span key={m.id} className="bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 rounded text-[11px] font-mono text-cyan-300">
                      #{idx+1}: {m.widthCm}cm
                    </span>
                  ))}
                </div>
              </>
            )}
            {islands && islands.length > 0 && (
              <>
                <div className="text-[10px] text-zinc-400 uppercase tracking-wider font-medium mt-1">Ishull</div>
                <div className="flex flex-wrap gap-1">
                  {islands.map((isl) => (
                    <span key={isl.id} className="bg-zinc-800 border border-zinc-700 px-1.5 py-0.5 rounded text-[11px] font-mono text-amber-300">
                      {isl.lengthCm}x{isl.depthCm}cm
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Dedicated Empty Mount Container for Three.js WebGL Canvas */}
      {(glError || contextLost) ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-zinc-950">
          <div
            className={`max-w-md bg-zinc-900 border border-zinc-800 rounded-xl p-5 space-y-2 ${
              ghostPanels ? 'preview-cabinet-outline' : ''
            }`}
          >
            <div className="text-sm font-semibold text-zinc-100">
              Preview Mode 3D (Kontrolli i Dorezave)
            </div>
            {ghostPanels && (
              <div className="mx-auto max-w-[220px] grid grid-cols-2 gap-1.5 p-2 rounded border border-dashed preview-division-indicator bg-zinc-950/60">
                <div className="h-5 border-b border-dashed preview-division-indicator" />
                <div className="h-5 border-b border-dashed preview-division-indicator" />
                <div className="h-5 border-t border-dashed preview-division-indicator" />
                <div className="h-5 border-t border-dashed preview-division-indicator" />
              </div>
            )}
            <p className="text-xs text-zinc-400">
              {summary.outOfBoundsCount === 0
                ? `${summary.totalHandles} doreza të verifikuara brenda kufijve të kanateve (0 dalje jashtë).`
                : `${summary.outOfBoundsCount} doreza me tejkalim kufiri nga ${summary.totalHandles} gjithsej.`}
            </p>
            <p className="text-[11px] text-zinc-500">
              {contextLost
                ? 'Konteksti WebGL u ndërpre përkohësisht.'
                : `Konteksti WebGL nuk është i disponueshëm në këtë mjedis (${glError}).`}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-1 px-3 py-1 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg border border-zinc-700"
            >
              Provo përsëri
            </button>
          </div>
        </div>
      ) : (
        <div
          ref={mountRef}
          className={`w-full h-full flex-1 ${ghostPanels ? 'preview-stage-transparent' : ''}`}
        />
      )}

      {/* Unified Compact Bottom Dock (no side cards, no backdrop-filter over WebGL) */}
      <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[calc(100%-1rem)] bg-zinc-900/95 border border-zinc-700/80 rounded-xl px-2 sm:px-3 py-1.5 flex items-center gap-1.5 sm:gap-2.5 flex-wrap justify-center shadow-2xl">
        {/* Handle Verification Status */}
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
            summary.outOfBoundsCount === 0
              ? 'bg-emerald-950/70 border-emerald-700/60 text-emerald-300'
              : 'bg-red-950/70 border-red-700/60 text-red-300'
          }`}
        >
          {summary.outOfBoundsCount === 0 ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>
            {summary.totalHandles} doreza ·{' '}
            {summary.outOfBoundsCount === 0
              ? '0 dalje jashtë kanateve'
              : `${summary.outOfBoundsCount} jashtë kufirit`}
          </span>
        </div>

        <div className="h-4 w-px bg-zinc-700 hidden sm:block" />

        {/* Camera Presets */}
        <div role="group" aria-label="Kamera e Preview Mode" className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setCameraPreset('iso');
              applyCameraGoal('iso');
            }}
            aria-pressed={cameraPreset === 'iso'}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              cameraPreset === 'iso'
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>Izometrike</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCameraPreset('front');
              applyCameraGoal('front');
            }}
            aria-pressed={cameraPreset === 'front'}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              cameraPreset === 'front'
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Ballore</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCameraPreset('handles');
              applyCameraGoal('handles');
            }}
            aria-pressed={cameraPreset === 'handles'}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              cameraPreset === 'handles'
                ? 'bg-amber-500 text-zinc-950'
                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <Crosshair className="w-3 h-3" />
            <span>Afër Dorezave</span>
          </button>
        </div>

        <div className="h-4 w-px bg-zinc-700 hidden sm:block" />

        {/* Panel Transparency & Door Hide/Open Toggles */}
        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <button
            type="button"
            onClick={() => setGhostPanels((v) => !v)}
            aria-pressed={ghostPanels}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
              ghostPanels
                ? 'bg-sky-950/70 border-sky-600/60 text-sky-300'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{ghostPanels ? 'Panele Transparente ✓' : 'Panele Solide'}</span>
          </button>

          <button
            type="button"
            onClick={toggleDoorsHidden}
            aria-pressed={effectiveDoorsHidden}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
              effectiveDoorsHidden
                ? 'bg-amber-600 border-amber-500 text-white'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{effectiveDoorsHidden ? 'Shfaq Dyert' : 'Fshih Dyert'}</span>
          </button>

          <button
            type="button"
            onClick={toggleDoorsOpen}
            aria-pressed={effectiveDoorsOpen}
            disabled={effectiveDoorsHidden}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors disabled:opacity-40 ${
              effectiveDoorsOpen
                ? 'bg-cyan-600 border-cyan-500 text-white'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <DoorOpen className="w-3.5 h-3.5" />
            <span>{effectiveDoorsOpen ? 'Mbyll Kanatat' : 'Kanatat Hapur'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDimLines((v) => !v)}
            aria-pressed={showDimLines}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
              showDimLines
                ? 'bg-amber-600 border-amber-500 text-white'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>{showDimLines ? 'Dimension Lines ✓' : 'Dimension Lines'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectModule?.(null)}
            disabled={!selectedId}
            aria-label="Çzgjidh modulin"
            title={selectedId ? 'Hiq zgjedhjen e modulit (Deselect)' : 'Asnjë modul nuk është i zgjedhur'}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
              selectedId
                ? 'bg-amber-600/20 border-amber-500/60 text-amber-200 hover:bg-amber-600/30'
                : 'bg-zinc-800 border-zinc-700 text-zinc-500 opacity-50 cursor-not-allowed'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Çzgjidh</span>
          </button>

          <div
            className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-800 border border-zinc-700"
            title="Ndrysho këndin e kamerës (FOV / Gjatesia Fokale)"
          >
            <Camera className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider">FOV</span>
            <input
              type="range"
              min={MIN_VIEWPORT_FOV_DEG}
              max={MAX_VIEWPORT_FOV_DEG}
              step={1}
              value={cameraFov}
              onChange={(e) => setCameraFov(Number(e.target.value))}
              aria-label="Këndi i Kamerës (FOV)"
              className="w-16 accent-sky-500 cursor-pointer h-1.5"
            />
            <span className="text-[11px] font-mono text-zinc-200 tabular-nums whitespace-nowrap">
              {cameraFov}° · ~{computeLensMmFromFov(cameraFov)}mm
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsAiModalOpen(true)}
            disabled={isExportingImage || contextLost}
            aria-label="Eksporto për AI (Prompt & PNG)"
            title="Gjenero prompt arkitekturor fotorealist dhe eksporto PNG transparente për AI"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-gradient-to-r from-indigo-600 to-rose-600 hover:from-indigo-500 hover:to-rose-500 disabled:opacity-45 text-white shadow-sm transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Eksporto për AI ✨</span>
          </button>

          <button
            type="button"
            onClick={handleExport3dImage}
            disabled={isExportingImage || Boolean(glError) || contextLost}
            aria-label="Eksporto Pamjen 3D si Imazh (PNG)"
            title="Eksporto skenën 3D si imazh PNG (HD) për Nano Banana ose modele AI"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white transition-colors"
          >
            <ImageDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isExportingImage ? 'PNG...' : 'Eksporto PNG'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Dil nga Ekrani i Plotë' : 'Ekran i Plotë'}
            aria-pressed={isFullscreen}
            title={isFullscreen ? 'Dil nga Ekrani i Plotë (Esc)' : 'Hap pamjen 3D në Ekran të Plotë (4K PNG)'}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
              isFullscreen
                ? 'bg-amber-600 hover:bg-amber-500 border-amber-500 text-white'
                : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            )}
            <span>{isFullscreen ? 'Dil' : 'Ekran i Plotë'}</span>
          </button>
        </div>
      </div>

      <AiPromptExportModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        vertical="kitchen"
        config={{
          layoutShape,
          globalMaterial: modulesA[0]?.material,
          globalHandle,
          globalDoorStyle,
          carcassMaterial,
          worktopMaterial,
          backsplashMaterial: worktopMaterial,
          plinthHeightCm,
          worktopThicknessCm,
          ceilingHeightCm,
          doorsOpen: effectiveDoorsOpen,
          doorsHidden: effectiveDoorsHidden,
          modulesA,
          modulesB,
          modulesC,
          islands,
        }}
        camera={cameraRef.current ?? undefined}
        controls={controlsRef.current ?? undefined}
        doorsOpen={effectiveDoorsOpen}
        onCaptureAndDownloadPng={async () => {
          await handleExport3dImage();
          return true;
        }}
      />
    </div>
  );
};

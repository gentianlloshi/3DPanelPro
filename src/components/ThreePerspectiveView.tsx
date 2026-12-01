/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {canonicalMeshData,maxPointToThree} from '../services/canonicalScene';
import { CABINET_MATERIALS, CARCASS_MATERIALS } from '../types/kitchen';
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ModularItem,
  IslandItem,
  KitchenLayoutShape,
  HandleType,
  DoorStyle,
  CabinetMaterial,
  CarcassMaterial,
  CornerVariant,
  PlinthVariant,
  WorktopMaterial,
  GolaConfig,
  GolaFinish,
  DEFAULT_GOLA_CONFIG,
  GOLA_FINISH_METAS,
  getDrawerHeightsCm,
  getDrawerFrontLayouts,
  getEffectiveHandleOrientation,
  supportsInnerDrawers,
  isTallModuleType,
  KITCHEN_PRODUCTION_STANDARDS,
  FLUTED_STANDARDS,
  NICHE_BACKSPLASH_STANDARDS,
  RULES_CONFIG,
} from '../types/kitchen';
import { getKitchenModuleStructureSpec } from '../services/kitchenInteriorSpec';
import { buildBacksplashMeshes } from '../services/backsplashEngine';
import { UnifiedViewportHUD, type ViewportCameraPreset } from './shared/UnifiedViewportHUD';
import { createCooktopOvenPlaceholder3D } from '../services/ovenPlaceholder3D';
import { applyEdgedFacesToGroup, removeEdgedFacesFromGroup } from '../utils/threeEdgedFaces';
import { useWebglGuard } from '../hooks/useWebglGuard';
import { detectSoftwareGl, disposeThreeSubtree } from '../utils/webglUtils';
import {
  buildThreeExportFilename,
  captureThreeCanvasImage,
  copyImageBlobToClipboard,
  downloadImageBlob,
  runWithoutSelectionHighlight,
} from '../utils/webglImageExport';
import { getMcpBridge } from '../bridge/mcpClientBridge';
import type { LrgxSettings } from '../types/lrgx';
import { buildLrgxBuildingGroup } from './lrgx/buildLrgxBuilding';
import { applyLrgxPlacementToGroup } from './lrgx/useLrgxRoomContext3D';
import { useLrgxBuilding } from '../context/LrgxBuildingContext';
import {
  Box,
  Sparkles,
  RotateCcw,
  ImageDown,
  Copy,
  Check,
  Grid,
  XCircle,
  Layers,
} from 'lucide-react';
import { AiPromptExportModal } from './preview/AiPromptExportModal';
import { DEFAULT_VIEWPORT_FOV_DEG, useViewportFullscreen } from '../hooks/useViewportFullscreen';

interface ThreePerspectiveViewProps {
  canonicalParts?: import('../services/canonicalScene').CanonicalScenePart[];
  layoutShape: KitchenLayoutShape;
  cornerAB?: CornerVariant;
  cornerAC?: CornerVariant;
  modulesA: ModularItem[];
  modulesB: ModularItem[];
  modulesC: ModularItem[];
  islands?: IslandItem[];
  selectedId: string | null;
  onSelectModule: (id: string | null) => void;
  plinthHeightCm: number;
  plinthVariant?: PlinthVariant;
  worktopThicknessCm: number;
  worktopMaterial?: WorktopMaterial;
  backsplashMode?: 'to_wall' | 'to_ceiling';
  ceilingHeightCm?: number;
  topBoxEnabled?: boolean;
  corniceEnabled?: boolean;
  carcassMaterial?: CarcassMaterial;
  globalHandle: HandleType;
  globalGolaConfig?: GolaConfig;
  globalDoorStyle: DoorStyle;
  globalDoorsHidden?: boolean;
  globalDoorsOpen?: boolean;
  onToggleGlobalDoorsHidden?: (next: boolean) => void;
  onToggleGlobalDoorsOpen?: (next: boolean) => void;
  ambientIntensity?: number;
  edgedFaces?: boolean;
  lrgxSettings?: LrgxSettings;
  lrgxEnabled?: boolean;
  lrgxKitchenWallIndex?: number | null;
}

function addHollowCarcass(
  group: THREE.Group,
  width: number,
  height: number,
  depth: number,
  bottomY: number,
  material: THREE.Material,
  castShadow: boolean,
  omitFrontTopRail = false
) {
  const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm; // 1.8 cm
  const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm; // 0.3 cm (3mm HDF nga rules.json)
  const innerW = Math.max(4, width - thk * 2);
  const panels = [
    // Left & right sides
    { s: [thk, height, depth], p: [thk / 2, bottomY + height / 2, depth / 2] },
    { s: [thk, height, depth], p: [width - thk / 2, bottomY + height / 2, depth / 2] },
    // Bottom
    { s: [innerW, thk, depth], p: [width / 2, bottomY + thk / 2, depth / 2] },
    // Back (recessed 1.5 cm channel)
    { s: [innerW, height - thk * 2, backThk], p: [width / 2, bottomY + height / 2, 1.5 + backThk / 2] },
    // Top back rail
    { s: [innerW, thk, 10], p: [width / 2, bottomY + height - thk / 2, 5] },
    ...(!omitFrontTopRail
      ? [{ s: [innerW, thk, 10], p: [width / 2, bottomY + height - thk / 2, depth - 5] }]
      : []),
  ];
  panels.forEach(({ s, p }) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), material);
    m.position.set(p[0], p[1], p[2]);
    m.castShadow = castShadow;
    m.receiveShadow = castShadow;
    group.add(m);
  });
}

function addHollowWallCarcass(
  group: THREE.Group,
  width: number,
  height: number,
  depth: number,
  bottomY: number,
  xOffset: number,
  material: THREE.Material,
  castShadow: boolean
) {
  const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm; // 1.8 cm
  const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm; // 0.3 cm (3mm HDF nga rules.json)
  const innerW = Math.max(4, width - thk * 2);
  const panels = [
    // Left & right sides
    { s: [thk, height, depth], p: [xOffset + thk / 2, bottomY + height / 2, depth / 2] },
    { s: [thk, height, depth], p: [xOffset + width - thk / 2, bottomY + height / 2, depth / 2] },
    // Bottom panel
    { s: [innerW, thk, depth], p: [xOffset + width / 2, bottomY + thk / 2, depth / 2] },
    // Full Top panel (wall cabinets have a closed top board)
    { s: [innerW, thk, depth], p: [xOffset + width / 2, bottomY + height - thk / 2, depth / 2] },
    // Back panel (recessed 1.5 cm)
    { s: [innerW, height - thk * 2, backThk], p: [xOffset + width / 2, bottomY + height / 2, 1.5 + backThk / 2] },
  ];
  panels.forEach(({ s, p }) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), material);
    m.position.set(p[0], p[1], p[2]);
    m.castShadow = castShadow;
    m.receiveShadow = castShadow;
    group.add(m);
  });
}

function createPolygonSlabGeometry(pointsXZ: Array<[number, number]>, heightY: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  pointsXZ.forEach(([x, z], idx) => {
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: heightY, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function addGolaAsset(
  group: THREE.Group,
  gola: GolaConfig,
  width: number,
  y: number,
  depth: number,
  isIntermediate: boolean,
  golaMat: THREE.Material,
  cutterMat: THREE.Material,
  endCapMat: THREE.Material
) {
  const isStopInside = gola.runMode === 'stop_inside';
  const sideInset = isStopInside ? 1.8 : 0;
  const barW = Math.max(8, width - sideInset * 2);
  const isU = isIntermediate || gola.variant === 'gla_u6';
  const chHeight = isU ? 7.2 : 5.4;
  const chDepth = 2.4;
  const centerX = width / 2;
  const centerZ = depth - chDepth / 2;

  const profileGroup = new THREE.Group();
  profileGroup.name = 'gola_profileMesh';
  // Rear vertical web
  const web = new THREE.Mesh(new THREE.BoxGeometry(barW, chHeight, 0.35), golaMat);
  web.position.set(centerX, y, centerZ - chDepth / 2 + 0.2);
  profileGroup.add(web);
  // Bottom lip
  const botLip = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.35, chDepth), golaMat);
  botLip.position.set(centerX, y - chHeight / 2 + 0.2, centerZ);
  profileGroup.add(botLip);
  // Top lip (U-channel / L-channel return)
  const topLip = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.35, isU ? chDepth : 1.2), golaMat);
  topLip.position.set(centerX, y + chHeight / 2 - 0.2, isU ? centerZ : centerZ - chDepth / 2 + 0.6);
  profileGroup.add(topLip);
  group.add(profileGroup);

  if (gola.runMode === 'through') {
    const cutterGroup = new THREE.Group();
    cutterGroup.name = 'gola_cutterMesh';
    [0.9, width - 0.9].forEach((cx) => {
      const notch = new THREE.Mesh(new THREE.BoxGeometry(1.85, chHeight + 0.2, chDepth + 0.2), cutterMat);
      notch.position.set(cx, y, centerZ);
      cutterGroup.add(notch);
    });
    group.add(cutterGroup);
  }

  if (gola.hasLeftEndCap || gola.hasRightEndCap) {
    const capGroup = new THREE.Group();
    capGroup.name = 'gola_endCapMesh';
    if (gola.hasLeftEndCap) {
      const capL = new THREE.Mesh(new THREE.BoxGeometry(0.3, chHeight, chDepth), endCapMat);
      capL.position.set(sideInset + 0.15, y, centerZ);
      capGroup.add(capL);
    }
    if (gola.hasRightEndCap) {
      const capR = new THREE.Mesh(new THREE.BoxGeometry(0.3, chHeight, chDepth), endCapMat);
      capR.position.set(width - sideInset - 0.15, y, centerZ);
      capGroup.add(capR);
    }
    group.add(capGroup);
  }
}

function addInnerDrawers3D(
  group: THREE.Group,
  mod: ModularItem,
  width: number,
  depth: number,
  bottomY: number,
  cavityHeight: number,
  count: number,
  frontMat: THREE.Material,
  boxMat: THREE.Material,
  railMat: THREE.Material,
  doorsOpen: boolean
) {
  if (count <= 0 || !supportsInnerDrawers(mod.baseType, mod.cornerVariant)) return;
  const sideClearanceCm = mod.baseType === 'DrawerPack' ? 6.0 : 9.6;
  const innerW = Math.max(10, width - 2 * KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm - sideClearanceCm);
  const boxDepth = Math.max(20, depth - 8);
  const slotH = cavityHeight / count;
  const boxH = Math.min(13, Math.max(8, slotH - 3));
  const pullZ = doorsOpen ? 6 : 0;

  for (let i = 0; i < count; i += 1) {
    const y = bottomY + 3 + i * slotH + boxH / 2;
    const zCenter = depth - 4 - boxDepth / 2 + pullZ;
    // Left/Right/Back/Bottom box walls
    const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(innerW, boxH - 1, boxDepth), boxMat);
    boxMesh.position.set(width / 2, y, zCenter);
    group.add(boxMesh);
    // Inner drawer front (melamine/matte)
    const frontMesh = new THREE.Mesh(new THREE.BoxGeometry(innerW, boxH, 1.8), frontMat);
    frontMesh.position.set(width / 2, y, zCenter + boxDepth / 2 + 0.9);
    group.add(frontMesh);
    // Top aluminum handle rail
    const railMesh = new THREE.Mesh(new THREE.BoxGeometry(innerW, 1.4, 2.0), railMat);
    railMesh.position.set(width / 2, y + boxH / 2 + 0.4, zCenter + boxDepth / 2 + 0.9);
    group.add(railMesh);
  }
}

function addStyledDoorFront(
  group: THREE.Group,
  style: DoorStyle | 'Glass',
  centerX: number,
  centerY: number,
  centerZ: number,
  width: number,
  height: number,
  depth: number,
  frontMaterial: THREE.Material,
  frameMaterial: THREE.Material,
  backingMaterial: THREE.Material,
  glassMaterial: THREE.Material,
  frameLimit = 5
) {
  const addPanel = (
    panelWidth: number,
    panelHeight: number,
    panelDepth: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material
  ) => {
    if (panelWidth <= 0 || panelHeight <= 0 || panelDepth <= 0) return;
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(panelWidth, panelHeight, panelDepth),
      material
    );
    panel.position.set(x, y, z);
    panel.castShadow = true;
    panel.receiveShadow = true;
    group.add(panel);
  };

  if (style === 'Shaker') {
    const frameWidth = Math.min(frameLimit, width / 4, height / 4);
    const panelWidth = width - frameWidth * 2;
    const panelHeight = height - frameWidth * 2;
    const panelDepth = Math.min(0.8, depth / 2);

    addPanel(frameWidth, height, depth, centerX - width / 2 + frameWidth / 2, centerY, centerZ, frontMaterial);
    addPanel(frameWidth, height, depth, centerX + width / 2 - frameWidth / 2, centerY, centerZ, frontMaterial);
    addPanel(panelWidth, frameWidth, depth, centerX, centerY + height / 2 - frameWidth / 2, centerZ, frontMaterial);
    addPanel(panelWidth, frameWidth, depth, centerX, centerY - height / 2 + frameWidth / 2, centerZ, frontMaterial);
    addPanel(
      panelWidth,
      panelHeight,
      panelDepth,
      centerX,
      centerY,
      centerZ + depth / 2 - 0.6 - panelDepth / 2,
      frontMaterial
    );
    return;
  }

  if (style === 'Classic') {
    const frameWidth = Math.min(5.5, width / 4, height / 4);
    const innerStepW = 1.6;
    const panelWidth = width - frameWidth * 2;
    const panelHeight = height - frameWidth * 2;
    // Outer frame
    addPanel(frameWidth, height, depth, centerX - width / 2 + frameWidth / 2, centerY, centerZ, frontMaterial);
    addPanel(frameWidth, height, depth, centerX + width / 2 - frameWidth / 2, centerY, centerZ, frontMaterial);
    addPanel(panelWidth, frameWidth, depth, centerX, centerY + height / 2 - frameWidth / 2, centerZ, frontMaterial);
    addPanel(panelWidth, frameWidth, depth, centerX, centerY - height / 2 + frameWidth / 2, centerZ, frontMaterial);
    // Inner stepped molding + raised center panel
    addPanel(panelWidth, panelHeight, depth * 0.55, centerX, centerY, centerZ - 0.2, frontMaterial);
    if (panelWidth > innerStepW * 4 && panelHeight > innerStepW * 4) {
      addPanel(
        panelWidth - innerStepW * 2,
        panelHeight - innerStepW * 2,
        depth * 0.85,
        centerX,
        centerY,
        centerZ + 0.15,
        frontMaterial
      );
    }
    return;
  }

  if (style === 'Slatted' || style === 'Fluted') {
    const isFluted = style === 'Fluted';
    const backingDepth = Math.min(1, depth);
    const slatDepth = isFluted ? 1.2 : Math.min(0.8, depth);
    const slatWidth = isFluted ? 1.9 : 2.2;
    const slatGap = isFluted ? 0.9 : 1.2;
    const slatCount = Math.max(1, Math.floor(width / (slatWidth + slatGap)));
    const totalSlatWidth = slatCount * slatWidth + (slatCount - 1) * slatGap;
    const firstSlatX = centerX - totalSlatWidth / 2 + slatWidth / 2;

    addPanel(width, height, backingDepth, centerX, centerY, centerZ, isFluted ? frontMaterial : backingMaterial);
    for (let index = 0; index < slatCount; index += 1) {
      addPanel(
        slatWidth,
        height,
        slatDepth,
        firstSlatX + index * (slatWidth + slatGap),
        centerY,
        centerZ + depth / 2 - slatDepth / 2 + (isFluted ? 0.2 : 0),
        frontMaterial
      );
    }
    return;
  }

  if (style === 'Glass' || style === 'FramedGlass') {
    const frameWidth = Math.min(style === 'FramedGlass' ? 2.8 : 4.5, width / 4, height / 4);
    const paneWidth = width - frameWidth * 2;
    const paneHeight = height - frameWidth * 2;
    const paneDepth = Math.min(0.4, depth / 2);

    addPanel(frameWidth, height, depth, centerX - width / 2 + frameWidth / 2, centerY, centerZ, frameMaterial);
    addPanel(frameWidth, height, depth, centerX + width / 2 - frameWidth / 2, centerY, centerZ, frameMaterial);
    addPanel(paneWidth, frameWidth, depth, centerX, centerY + height / 2 - frameWidth / 2, centerZ, frameMaterial);
    addPanel(paneWidth, frameWidth, depth, centerX, centerY - height / 2 + frameWidth / 2, centerZ, frameMaterial);
    addPanel(
      paneWidth,
      paneHeight,
      paneDepth,
      centerX,
      centerY,
      centerZ + depth / 2 - 0.6 - paneDepth / 2,
      glassMaterial
    );
    return;
  }

  addPanel(width, height, depth, centerX, centerY, centerZ, frontMaterial);
}

import { computeKitchenHandleBox, createUnifiedHandle3D } from '../services/unifiedHandleGeometry';
export { computeKitchenHandleBox };

function addKitchenHandle(
  group: THREE.Group,
  handleType: HandleType,
  orientation: 'vertical' | 'horizontal',
  x: number,
  y: number,
  z: number,
  panelW: number,
  panelH: number,
  material: THREE.Material,
  golaMaterial: THREE.Material,
  panelCenterX = x,
  panelCenterY = y
) {
  const box = computeKitchenHandleBox({
    handleType,
    orientation,
    x,
    y,
    panelW,
    panelH,
    panelCenterX,
    panelCenterY,
  });
  if (!box) return;

  if (
    handleType === 'LongVerticalBar' ||
    handleType === 'RingPull' ||
    handleType === 'HalfMoon' ||
    handleType === 'Butterfly'
  ) {
    const pbrHandle = createUnifiedHandle3D({
      type: handleType,
      orientation,
      lengthCm: orientation === 'horizontal' ? box.w : box.h,
      material,
    });
    pbrHandle.position.set(box.cx, box.cy, z + 0.1);
    group.add(pbrHandle);
    return;
  }

  if (handleType === 'Knob') {
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.4, 16), material);
    rose.rotation.x = Math.PI / 2;
    rose.position.set(box.cx, box.cy, z - 0.5);
    group.add(rose);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.9, 1.8, 16), material);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(box.cx, box.cy, z + 0.3);
    group.add(knob);
    return;
  }

  if (handleType === 'ProfileIncaso') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, 0.9), material);
    bar.position.set(box.cx, box.cy, z - 0.4);
    group.add(bar);
    return;
  }

  if (handleType === 'GolaProfile') {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, 1.4), golaMaterial);
    ch.position.set(box.cx, box.cy, z - 0.7);
    group.add(ch);
    return;
  }

  if (handleType === 'FingerPull') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, 1.4), material);
    lip.position.set(box.cx, box.cy, z + 0.1);
    group.add(lip);
    return;
  }

  // LinearBar
  const bar = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, 1.5), material);
  bar.position.set(box.cx, box.cy, z + 0.4);
  group.add(bar);
}

export const ThreePerspectiveView: React.FC<ThreePerspectiveViewProps> = ({
  canonicalParts,
  layoutShape,
  modulesA,
  modulesB,
  modulesC,
  islands = [],
  selectedId,
  onSelectModule,
  plinthHeightCm,
  plinthVariant = 'recessed',
  worktopThicknessCm,
  worktopMaterial = 'stone',
  backsplashMode = 'to_wall',
  ceilingHeightCm = RULES_CONFIG.ceiling.defaultHeightCm,
  topBoxEnabled = false,
  corniceEnabled = false,
  carcassMaterial = 'White',
  globalHandle,
  globalGolaConfig = DEFAULT_GOLA_CONFIG,
  globalDoorStyle,
  globalDoorsHidden,
  globalDoorsOpen,
  onToggleGlobalDoorsHidden,
  onToggleGlobalDoorsOpen,
  ambientIntensity = 1.05,
  edgedFaces = false,
  lrgxSettings,
  lrgxEnabled = false,
  lrgxKitchenWallIndex = null,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const { glError, setGlError, contextLost, retryCount, handleRetry, attachContextListeners } = useWebglGuard();
  const contextLostRef = useRef<boolean>(false);
  contextLostRef.current = contextLost;
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const ambientIntensityRef = useRef<number>(ambientIntensity);
  ambientIntensityRef.current = ambientIntensity;
  const edgedFacesRef = useRef<boolean>(edgedFaces);
  edgedFacesRef.current = edgedFaces;
  const kitchenGroupRef = useRef<THREE.Group | null>(null);
  const lrgxGroupRef = useRef<THREE.Group | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const reqAnimIdRef = useRef<number>(0);
  const lastCameraFrameKeyRef = useRef<string | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const onSelectRef = useRef(onSelectModule);
  onSelectRef.current = onSelectModule;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const { wrapperRef, isFullscreen, toggleFullscreen } = useViewportFullscreen();
  const [cameraFov, setCameraFov] = useState<number>(DEFAULT_VIEWPORT_FOV_DEG);
  const [activeCamPreset, setActiveCamPreset] = useState<ViewportCameraPreset>('isometric');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const showGridRef = useRef<boolean>(showGrid);
  showGridRef.current = showGrid;
  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
  const [exportTransparent, setExportTransparent] = useState<boolean>(true);
  const [copiedImage, setCopiedImage] = useState<boolean>(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState<boolean>(false);
  const [imageExportNotice, setImageExportNotice] = useState<{ text: string; isError?: boolean } | null>(null);
  const [localDoorsOpen, setLocalDoorsOpen] = useState<boolean>(false);
  const [localDoorsHidden, setLocalDoorsHidden] = useState<boolean>(false);

  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [cameraFov]);
  const effectiveDoorsHidden = globalDoorsHidden ?? localDoorsHidden;
  const effectiveDoorsOpen = !effectiveDoorsHidden && (globalDoorsOpen ?? localDoorsOpen);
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

  const isSoftwareGl = useRef<boolean>(detectSoftwareGl());

  useEffect(() => {
    isMountedRef.current = true;
    const timers = timersRef.current;
    return () => {
      isMountedRef.current = false;
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  // Initialize Three.js Scene, Camera, Renderer, Lighting
  useEffect(() => {
    if (!mountRef.current) return;
    const container = mountRef.current;
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    const softwareGl = detectSoftwareGl();
    isSoftwareGl.current = softwareGl;

    // 1. Scene - Balanced Architectural Studio Environment
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x323949); // Crisp slate studio backdrop for dark matte contrast
    scene.fog = new THREE.FogExp2(0x323949, 0.0009);
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(cameraFov, width / height, 1, 15000);
    camera.position.set(220, 180, 320);
    cameraRef.current = camera;

    // 3. Renderer
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl.current,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch (err) {
      setGlError(err instanceof Error ? err.message : 'WebGL nuk u inicializua.');
      return;
    }
    setGlError(null);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl.current ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = !isSoftwareGl.current;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    container.appendChild(renderer.domElement);
    const detachContextListeners = attachContextListeners(renderer);

    // Studio PBR environment reflections so dark Anthracite & matte edges read clearly
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 4. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(100, 70, 0);
    controls.maxPolarAngle = Math.PI / 2 + 0.05; // don't go below floor
    controls.minDistance = 60;
    controls.maxDistance = 6000;
    controlsRef.current = controls;

    // 5. Professional Studio Lighting Rig + Ambient & Dual Fill for Dark Matte Surfaces
    const ambientLight = new THREE.AmbientLight(0xffffff, ambientIntensityRef.current);
    ambientLightRef.current = ambientLight;
    scene.add(ambientLight);

    // A. HemisphereLight
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 1.3);
    hemiLight.position.set(0, 600, 0);
    scene.add(hemiLight);

    // B. Key Light (Warm directional light with soft shadows)
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.1);
    keyLight.position.set(200, 290, 260);
    keyLight.castShadow = !isSoftwareGl.current;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 50;
      keyLight.shadow.camera.far = 1000;
      const d = 350;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0001;
    }
    scene.add(keyLight);

    // C. Fill Light Left (Soft cool fill light for frontal shadows)
    const fillLight = new THREE.DirectionalLight(0xe0ecff, 1.35);
    fillLight.position.set(-240, 170, 220);
    scene.add(fillLight);

    // C2. Fill Light Right-Front (Illuminates tall fridge & interior cavities cleanly)
    const frontRightFill = new THREE.DirectionalLight(0xf1f5f9, 0.95);
    frontRightFill.position.set(260, 130, 240);
    scene.add(frontRightFill);

    // D. Rim / Edge Light (Back contour light highlighting top and rear edges)
    const rimLight = new THREE.DirectionalLight(0xffffff, 1.0);
    rimLight.position.set(0, 240, -200);
    scene.add(rimLight);

    // 6. Ground Studio Plane with Elegant Grid
    const floorGeo = new THREE.PlaneGeometry(1600, 1600);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x2a303f,
      roughness: 0.85,
      metalness: 0.05,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.1;
    floorMesh.receiveShadow = !isSoftwareGl.current;
    floorMesh.name = 'studio-floor-plane';
    floorMesh.userData.isFloorPlane = true;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(900, 90, 0x4b5568, 0x394150);
    gridHelper.position.y = 0.05;
    gridHelper.visible = showGridRef.current;
    gridHelper.name = 'studio-grid-helper';
    gridHelper.userData.isGridHelper = true;
    gridHelperRef.current = gridHelper;
    scene.add(gridHelper);

    // 7. Kitchen Group & LRGX Building Group
    const kitchenGroup = new THREE.Group();
    scene.add(kitchenGroup);
    kitchenGroupRef.current = kitchenGroup;

    const lrgxGroup = new THREE.Group();
    scene.add(lrgxGroup);
    lrgxGroupRef.current = lrgxGroup;

    // Animation Render Loop
    let running = true;
    const animate = () => {
      if (!running) return;
      if (!contextLostRef.current) {
        controls.update();
        renderer.render(scene, camera);
      }
      reqAnimIdRef.current = requestAnimationFrame(animate);
    };
    animate();

    // Click-to-select / click-again-or-empty-space-to-deselect via Raycaster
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
            onSelectRef.current(hitId === selectedIdRef.current ? null : hitId);
            return;
          }
          cur = cur.parent;
        }
      }
      if (selectedIdRef.current !== null) {
        onSelectRef.current(null);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const resizeObserver = new ResizeObserver(() => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      running = false;
      cancelAnimationFrame(reqAnimIdRef.current);
      resizeObserver.disconnect();
      detachContextListeners();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposeThreeSubtree(kitchenGroup);
      disposeThreeSubtree(lrgxGroup);
      floorGeo.dispose();
      floorMat.dispose();
      gridHelper.geometry.dispose();
      const gridMats = Array.isArray(gridHelper.material) ? gridHelper.material : [gridHelper.material];
      gridMats.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      ambientLightRef.current = null;
      gridHelperRef.current = null;
      kitchenGroupRef.current = null;
      lrgxGroupRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
      sceneRef.current = null;
      rendererRef.current = null;
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [retryCount, attachContextListeners, setGlError]);

  const { wallDisplayMode, placements } = useLrgxBuilding();
  const kitchenPlacement = placements.kitchen;
  const effectiveWallIndex =
    lrgxKitchenWallIndex !== null && lrgxKitchenWallIndex !== undefined
      ? lrgxKitchenWallIndex
      : kitchenPlacement?.wallIndex ?? null;

  // Ndërto dhe pastro ndërtesën LRGX kur lrgxEnabled është aktiv
  useEffect(() => {
    const lrgxGroup = lrgxGroupRef.current;
    if (!lrgxGroup) return;
    while (lrgxGroup.children.length > 0) {
      const child = lrgxGroup.children[0];
      lrgxGroup.remove(child);
      disposeThreeSubtree(child);
    }
    if (!lrgxEnabled || !lrgxSettings) return;
    const building = buildLrgxBuildingGroup(lrgxSettings, { wallDisplayMode });
    lrgxGroup.add(building);

    const box = new THREE.Box3().setFromObject(building);
    if (!box.isEmpty() && cameraRef.current && controlsRef.current) {
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 300);
      controlsRef.current.target.copy(center);
      cameraRef.current.position.set(center.x + maxDim * 1.1, center.y + maxDim * 0.85, center.z + maxDim * 1.1);
      controlsRef.current.update();
    }

    return () => {
      while (lrgxGroup.children.length > 0) {
        const child = lrgxGroup.children[0];
        lrgxGroup.remove(child);
        disposeThreeSubtree(child);
      }
    };
  }, [lrgxEnabled, lrgxSettings, wallDisplayMode, retryCount]);

  // Pozicionon grupin e kuzhinës te muri i brendshëm i zgjedhur LRGX (Wall Snapping)
  useEffect(() => {
    const kitchenGroup = kitchenGroupRef.current;
    if (!kitchenGroup) return;

    if (!lrgxEnabled || !lrgxSettings || effectiveWallIndex === null || effectiveWallIndex === undefined) {
      kitchenGroup.position.set(0, 0, 0);
      kitchenGroup.rotation.set(0, 0, 0);
      return;
    }

    applyLrgxPlacementToGroup(kitchenGroup, lrgxSettings, {
      moduleType: 'kitchen',
      level: kitchenPlacement?.level ?? 1,
      roomId: kitchenPlacement?.roomId ?? null,
      wallIndex: effectiveWallIndex,
      offsetCm: kitchenPlacement?.offsetCm ?? 0,
    });
  }, [
    lrgxEnabled,
    lrgxSettings,
    effectiveWallIndex,
    kitchenPlacement?.level,
    kitchenPlacement?.roomId,
    kitchenPlacement?.offsetCm,
    canonicalParts,
    layoutShape,
    modulesA,
    modulesB,
    modulesC,
    islands,
    retryCount,
  ]);

  // Update ambient light intensity live without recreating the WebGL context
  useEffect(() => {
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = ambientIntensity;
    }
  }, [ambientIntensity]);

  // Toggle floor grid visibility cleanly (useful for clean AI studio backgrounds)
  useEffect(() => {
    if (gridHelperRef.current) {
      gridHelperRef.current.visible = showGrid;
    }
  }, [showGrid, retryCount]);

  // Re-build 3D Kitchen Meshes whenever layout, modules, or settings change
  useEffect(() => {
    const kitchenGroup = kitchenGroupRef.current;
    if (!kitchenGroup) return;

    // Clear previous geometries & edged face overlays cleanly
    removeEdgedFacesFromGroup(kitchenGroup);
    while (kitchenGroup.children.length > 0) {
      const obj = kitchenGroup.children[0];
      kitchenGroup.remove(obj);
      disposeThreeSubtree(obj);
    }

    if(canonicalParts?.length){
      const palette:Record<string,number>={carcass:0xcdcdcd,back:0xb4b4b4,glass:0xb4dcf0,metal:0xbec3c8,appliance:0x202328,led:0xffebbe,worktop:0xebebeb};
      for(const part of canonicalParts){
        const data=canonicalMeshData(part);
        let geometry:THREE.BufferGeometry;
        if(data){geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));geometry.setIndex(data.indices);geometry.computeVertexNormals();}
        else {geometry=new THREE.BoxGeometry(part.w,part.h,part.d);geometry.translate(0,part.h/2,0);}
        const selected=part.moduleId===selectedId;
        const definition=CABINET_MATERIALS[part.material as CabinetMaterial];
        const realColor=definition?.colorHex??palette[part.material]??0xaaaaaa;
        const material=new THREE.MeshStandardMaterial({color:selected?0x2563eb:realColor,
          roughness:definition?.roughness??.4,metalness:part.material==='metal'?.85:definition?.metalness??.04,
          transparent:part.material==='glass',opacity:part.material==='glass'?.35:1});
        if(selected){material.userData.unselectedColorHex=realColor;}
        const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...maxPointToThree([part.x,part.y,part.z]));mesh.rotation.y=THREE.MathUtils.degToRad(part.rotation);
        mesh.name=part.name;mesh.userData.moduleId=part.moduleId;mesh.castShadow=true;mesh.receiveShadow=true;kitchenGroup.add(mesh);
      }
      const frameKey='canonical:'+JSON.stringify(canonicalParts.map(p=>[p.x,p.y,p.z,p.w,p.d,p.h]));
      if(lastCameraFrameKeyRef.current!==frameKey&&cameraRef.current&&controlsRef.current){
        const bounds=new THREE.Box3().setFromObject(kitchenGroup),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
        controlsRef.current.target.copy(center);cameraRef.current.position.copy(center).addScaledVector(new THREE.Vector3(1,.7,1).normalize(),Math.max(size.x,size.y,size.z)*1.8);
        controlsRef.current.update();lastCameraFrameKeyRef.current=frameKey;
      }
      applyEdgedFacesToGroup(kitchenGroup, edgedFacesRef.current);
      return;
    }

    // Material definitions (Studio PBR Shading)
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
      });
      carcassMatCache.set(resolved, mat);
      return mat;
    };
    const carcassMat = getCarcassMaterial(carcassMaterial);

    const worktopColorHex = worktopMaterial === 'wood' ? 0xb48a56 : worktopMaterial === 'laminate' ? 0xcbd5e1 : 0xf4f5f7;
    const worktopRough = worktopMaterial === 'wood' ? 0.52 : worktopMaterial === 'laminate' ? 0.42 : 0.15;
    const worktopMat = new THREE.MeshStandardMaterial({
      color: worktopColorHex,
      roughness: worktopRough,
      metalness: 0.08,
    });

    const backsplashMat = new THREE.MeshStandardMaterial({
      color: worktopMaterial === 'wood' ? 0x8f6b40 : 0xdbe2ea,
      roughness: 0.25,
      metalness: 0.04,
    });

    const plinthMat = new THREE.MeshStandardMaterial({
      color: plinthVariant === 'black' ? 0x0f1014 : 0x1e2025,
      roughness: 0.45,
      metalness: 0.2,
    });

    const aluBlackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.3, metalness: 0.85 });
    const aluBronzeMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.28, metalness: 0.8 });
    const golaCutterMat = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.85, metalness: 0.05 });
    const innerDrawerBoxMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.45 });
    const innerDrawerRailMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.25, metalness: 0.75 });
    const golaMatCache = new Map<GolaFinish, THREE.MeshStandardMaterial>();
    const getGolaMat = (finish: GolaFinish) => {
      if (!golaMatCache.has(finish)) {
        golaMatCache.set(
          finish,
          new THREE.MeshStandardMaterial({
            color: GOLA_FINISH_METAS[finish].colorHex,
            roughness: 0.26,
            metalness: 0.85,
          })
        );
      }
      return golaMatCache.get(finish)!;
    };

    // Metallic handles and appliances (Inox/Metal): #d8dce2, metalness: 0.85, roughness: 0.2
    const inoxMat = new THREE.MeshStandardMaterial({
      color: 0xd8dce2,
      roughness: 0.2,
      metalness: 0.85,
    });

    const basinMat = new THREE.MeshStandardMaterial({
      color: 0x2b303c,
      roughness: 0.2,
      metalness: 0.85,
    });

    const handleMat = new THREE.MeshStandardMaterial({
      color: 0xd8dce2,
      roughness: 0.2,
      metalness: 0.85,
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.4,
      roughness: 0.08,
      metalness: 0.1,
      transmission: isSoftwareGl.current ? 0 : 0.88,
      ior: 1.52,
    });

    const ledGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffeedd,
    });
    const ovenGlassMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.08,
      metalness: 0.4,
    });
    const ovenDisplayAccentMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    });

    // Dynamic PBR Front Material Factory
    const frontMatCache = new Map<string, THREE.MeshStandardMaterial>();

    const getFrontMaterial = (materialType: CabinetMaterial = 'MatteAnthracite', isSelected: boolean) => {
      const key = `${materialType}_${isSelected}`;
      if (frontMatCache.has(key)) return frontMatCache.get(key)!;

      if (isSelected) {
        const baseMat = getFrontMaterial(materialType, false);
        const selMat = new THREE.MeshStandardMaterial({
          color: 0x2563eb,
          roughness: 0.28,
          metalness: 0.2,
          emissive: 0x1d4ed8,
          emissiveIntensity: 0.3,
        });
        selMat.userData.unselectedMaterial = baseMat;
        frontMatCache.set(key, selMat);
        return selMat;
      }

      const matMeta = CABINET_MATERIALS[materialType] ?? CABINET_MATERIALS.MatteAnthracite;
      const mat = new THREE.MeshStandardMaterial({
        color: matMeta.colorHex,
        roughness: matMeta.roughness,
        metalness: matMeta.metalness,
      });

      frontMatCache.set(key, mat);
      return mat;
    };

    // Helper: Build a 3D module run in space
    const buildRun = (
      modulesList: ModularItem[],
      startX: number,
      startZ: number,
      rotationY: number,
      addCornerWallBridge = false,
      wallCabinetEndClearanceCm = 0,
      reverseModuleOrder = false,
      cornerWallBridgeExtensionCm = 0
    ) => {
      const runGroup = new THREE.Group();
      runGroup.position.set(startX, 0, startZ);
      runGroup.rotation.y = rotationY;

      let currentX = 0;
      const runLength = modulesList.reduce((total, item) => total + item.widthCm, 0);
      const plinthH = plinthHeightCm; // 10cm
      const worktopThk = worktopThicknessCm; // 3.8cm
      const baseH = 82; // 82cm
      const clearanceH = 60; // 60cm
      const wallBot = baseH + worktopThk + clearanceH; // 145.8cm
      const ovenBaseTopCm = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm
        + KITCHEN_PRODUCTION_STANDARDS.ovenBaseHeightCm;
      const ovenTopCm = ovenBaseTopCm + KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm;
      const microwaveTopCm = ovenTopCm + KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm;
      const fridgeOpeningTopCm = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm
        + KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
      const freezerTopCm = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm
        + KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm;
      const refrigeratorHeightCm = KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm
        - KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm;
      const fridgeUpperHeightCm = KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm
        - fridgeOpeningTopCm;

      modulesList.forEach((mod, moduleIndex) => {
        const isSelected = mod.id === selectedId;
        const width = mod.widthCm;
        const isTall = isTallModuleType(mod.baseType);
        const depth = isTall
          ? mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.tallDepthCm
          : mod.depthCm || KITCHEN_PRODUCTION_STANDARDS.baseDepthCm;
        const isFiller = mod.baseType === 'WallFiller';
        const isEndPanel = mod.baseType === 'EndPanel';
        const modStyle = mod.doorStyle ?? globalDoorStyle;
        const doorThk =
          modStyle === 'Fluted'
            ? FLUTED_STANDARDS.thicknessMm / 10
            : KITCHEN_PRODUCTION_STANDARDS.doorThicknessCm; // 2.2 cm for Fluted, 1.8 cm standard
        const modDoorsHidden = mod.doorsHidden ?? effectiveDoorsHidden;
        const modDoorsOpen = !modDoorsHidden && (mod.doorsOpen ?? effectiveDoorsOpen);
        const currentFrontMat = getFrontMaterial(mod.material, isSelected);
        const carcassMat = getCarcassMaterial(mod.carcassMaterial ?? carcassMaterial);
        const currentGlassFrameMat = mod.glassFrame === 'alu_bronze' ? aluBronzeMat : aluBlackMat;

        const spec = getKitchenModuleStructureSpec(
          { ...mod, handle: mod.handle ?? globalHandle },
          {
            plinthHeightCm: plinthH,
            worktopThicknessCm: worktopThk,
            ceilingHeightCm,
            topBoxEnabled,
          }
        );

        const modGroup = new THREE.Group();
        modGroup.userData.moduleId = mod.id;
        const moduleX = reverseModuleOrder ? runLength - currentX - width : currentX;
        modGroup.position.set(moduleX, 0, 0);

        if (addCornerWallBridge && moduleIndex === 0 && mod.wallType !== 'None') {
          const baseBridgeWidth = KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm;
          const bridgeWidth = baseBridgeWidth + cornerWallBridgeExtensionCm;
          const bridgeDepth = KITCHEN_PRODUCTION_STANDARDS.wallDepthCm;
          const bridgeHeight = Math.min(
            mod.wallHeightCm || 72,
            KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm - wallBot
          );
          const bridgeMat = getFrontMaterial(mod.material, false);
          const bridgeOffset = reverseModuleOrder
            ? width - baseBridgeWidth
            : -cornerWallBridgeExtensionCm;
          addHollowWallCarcass(
            modGroup,
            bridgeWidth,
            bridgeHeight,
            bridgeDepth,
            wallBot,
            bridgeOffset,
            carcassMat,
            !isSoftwareGl.current
          );
          const bridgeShelf = new THREE.Mesh(
            new THREE.BoxGeometry(Math.max(4, bridgeWidth - 3.6), 1.8, Math.max(4, bridgeDepth - 3)),
            carcassMat
          );
          bridgeShelf.position.set(bridgeOffset + bridgeWidth / 2, wallBot + bridgeHeight / 2, bridgeDepth / 2);
          modGroup.add(bridgeShelf);

          if (!modDoorsHidden) {
            const bridgePivot = new THREE.Group();
            bridgePivot.position.set(bridgeOffset, 0, bridgeDepth + doorThk / 2);
            const bridgeDoor = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(4, bridgeWidth - 0.4), Math.max(4, bridgeHeight - 0.4), doorThk),
              bridgeMat
            );
            bridgeDoor.userData = {
              role: 'blind_filler',
              canOpen: false,
              isOperable: false,
            };
            bridgeDoor.position.set(bridgeWidth / 2, wallBot + bridgeHeight / 2, 0);
            bridgePivot.add(bridgeDoor);
            modGroup.add(bridgePivot);
          }
        }

        // --- 1. BASE CARCASS ---
        if (isTall) {
          const modulePlinthH = KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm;
          const tallH = KITCHEN_PRODUCTION_STANDARDS.tallCarcassHeightCm;

          if (mod.baseType === 'TallDisplay') {
            addHollowWallCarcass(modGroup, width, tallH, depth, modulePlinthH, 0, carcassMat, !isSoftwareGl.current);

            if (!modDoorsHidden) {
              const displayPivot = new THREE.Group();
              displayPivot.position.set(0, 0, depth + doorThk / 2);
              if (modDoorsOpen) displayPivot.rotation.y = -Math.PI * 0.42;
              addStyledDoorFront(
                displayPivot,
                'FramedGlass',
                width / 2,
                modulePlinthH + tallH / 2,
                0,
                width - 0.4,
                tallH - 0.4,
                doorThk,
                currentFrontMat,
                currentGlassFrameMat,
                carcassMat,
                glassMat
              );
              modGroup.add(displayPivot);
            }
            spec.baseShelves.fractions.forEach((f) => {
              const sMesh = new THREE.Mesh(
                new THREE.BoxGeometry(width - 4, spec.baseShelves.thicknessCm, depth - 4),
                glassMat
              );
              sMesh.position.set(width / 2, modulePlinthH + tallH * f, depth / 2);
              modGroup.add(sMesh);
            });
            if (mod.hasLedStrip) {
              const ledBar = new THREE.Mesh(new THREE.BoxGeometry(1.2, tallH - 8, 1.2), ledGlowMat);
              ledBar.position.set(width / 2, modulePlinthH + tallH / 2, depth - 3);
              modGroup.add(ledBar);
            }
          } else if (mod.baseType === 'TallFridge' && mod.isFreestandingFridge) {
            // Open side walls + top bridging cabinet + freestanding steel fridge inside niche
            const pThk = 1.8;
            const nicheH = mod.fridgeNicheCm ?? KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
            const upperH = Math.max(20, tallH - nicheH);
            const leftSide = new THREE.Mesh(new THREE.BoxGeometry(pThk, tallH, depth), currentFrontMat);
            leftSide.position.set(pThk / 2, modulePlinthH + tallH / 2, depth / 2);
            const rightSide = new THREE.Mesh(new THREE.BoxGeometry(pThk, tallH, depth), currentFrontMat);
            rightSide.position.set(width - pThk / 2, modulePlinthH + tallH / 2, depth / 2);
            addHollowWallCarcass(
              modGroup,
              Math.max(8, width - pThk * 2),
              upperH,
              depth,
              modulePlinthH + nicheH,
              pThk,
              carcassMat,
              !isSoftwareGl.current
            );
            if (!modDoorsHidden) {
              const upperPivot = new THREE.Group();
              upperPivot.position.set(pThk, 0, depth + doorThk / 2);
              if (modDoorsOpen) upperPivot.rotation.y = -Math.PI * 0.42;
              addStyledDoorFront(
                upperPivot,
                modStyle,
                (width - pThk * 2) / 2,
                modulePlinthH + nicheH + upperH / 2,
                0,
                width - pThk * 2 - 0.4,
                upperH - 0.4,
                doorThk,
                currentFrontMat,
                currentGlassFrameMat,
                carcassMat,
                glassMat
              );
              modGroup.add(upperPivot);
            }
            const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(width - pThk * 2 - 2, nicheH - 2, depth - 1), inoxMat);
            fridgeBody.position.set(width / 2, modulePlinthH + (nicheH - 2) / 2, depth / 2);
            modGroup.add(leftSide, rightSide, fridgeBody);
          } else if (mod.baseType === 'TallPantry') {
            addHollowWallCarcass(modGroup, width, tallH, depth, modulePlinthH, 0, carcassMat, !isSoftwareGl.current);
            spec.baseShelves.fractions.forEach((fraction) => {
              const shelfGeo = new THREE.BoxGeometry(width - 4, 1.8, depth - 6);
              const shelf = new THREE.Mesh(shelfGeo, carcassMat);
              shelf.position.set(width / 2, modulePlinthH + tallH * fraction, depth / 2 - 1);
              modGroup.add(shelf);
            });
            addInnerDrawers3D(
              modGroup,
              mod,
              width,
              depth,
              modulePlinthH + 2,
              tallH * 0.45,
              mod.innerDrawerCount ?? 0,
              currentFrontMat,
              innerDrawerBoxMat,
              innerDrawerRailMat,
              modDoorsOpen || modDoorsHidden
            );
            if (!modDoorsHidden) {
              const modHandle = mod.handle ?? globalHandle;
              const gola = mod.golaConfig ?? globalGolaConfig;
              spec.baseDoors.forEach((doorSpec, doorIdx) => {
                const pantryPivot = new THREE.Group();
                pantryPivot.position.set(0, 0, depth + doorThk / 2);
                if (modDoorsOpen) pantryPivot.rotation.y = -Math.PI * 0.42;
                const leafCenterY = doorSpec.bottomCm + doorSpec.heightCm / 2;
                addStyledDoorFront(
                  pantryPivot,
                  modStyle,
                  width / 2,
                  leafCenterY,
                  0,
                  doorSpec.widthCm,
                  doorSpec.heightCm,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );
                const handleTargetY =
                  doorIdx === 0
                    ? doorSpec.bottomCm + doorSpec.heightCm * 0.82
                    : doorSpec.bottomCm + doorSpec.heightCm * 0.18;
                addKitchenHandle(
                  pantryPivot,
                  modHandle,
                  getEffectiveHandleOrientation(modHandle, 'tall_door'),
                  width - 3,
                  handleTargetY,
                  1.3,
                  doorSpec.widthCm,
                  doorSpec.heightCm,
                  handleMat,
                  getGolaMat(gola.finish),
                  width / 2,
                  leafCenterY
                );
                modGroup.add(pantryPivot);
              });
            }
          } else {
            addHollowWallCarcass(modGroup, width, tallH, depth, modulePlinthH, 0, carcassMat, !isSoftwareGl.current);

            if (!modDoorsHidden && mod.baseType !== 'TallFridge') {
              const lowerOvenH = KITCHEN_PRODUCTION_STANDARDS.ovenBaseHeightCm;
              const slots = mod.tallSlots ?? ['oven60', 'microwave'];
              const secondOpenH =
                slots[1] === 'compact45' ? 45.5 : KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm;
              const dynMicroTopCm = ovenTopCm + secondOpenH;
              const upperOvenH = Math.max(12, KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm - dynMicroTopCm);

              const lowerPivot = new THREE.Group();
              lowerPivot.position.set(0, 0, depth + doorThk / 2);
              if (modDoorsOpen) lowerPivot.rotation.y = -Math.PI * 0.42;
              addStyledDoorFront(
                lowerPivot,
                modStyle,
                width / 2,
                modulePlinthH + lowerOvenH / 2,
                0,
                width - 0.4,
                lowerOvenH - 0.4,
                doorThk,
                currentFrontMat,
                currentGlassFrameMat,
                carcassMat,
                glassMat
              );
              const upperPivot = new THREE.Group();
              upperPivot.position.set(0, 0, depth + doorThk / 2);
              if (modDoorsOpen) upperPivot.rotation.y = -Math.PI * 0.42;
              addStyledDoorFront(
                upperPivot,
                modStyle,
                width / 2,
                dynMicroTopCm + upperOvenH / 2,
                0,
                width - 0.4,
                upperOvenH - 0.4,
                doorThk,
                currentFrontMat,
                currentGlassFrameMat,
                carcassMat,
                glassMat
              );
              modGroup.add(lowerPivot, upperPivot);
            }

            // Oven / Appliance cutout inside tower
            if (mod.baseType === 'TallOvenTower') {
              const slots = mod.tallSlots ?? ['oven60', 'microwave'];
              const secondOpenH =
                slots[1] === 'compact45' ? 45.5 : KITCHEN_PRODUCTION_STANDARDS.microwaveOpeningHeightCm;
              const dynMicroTopCm = ovenTopCm + secondOpenH;
              const ovenGeo = new THREE.BoxGeometry(width - 8, KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm, 2);
              const ovenMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.9 });
              const ovenMesh = new THREE.Mesh(ovenGeo, ovenMat);
              ovenMesh.position.set(width / 2, ovenBaseTopCm + KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm / 2, depth + 0.6);
              modGroup.add(ovenMesh);

              const microwaveGeo = new THREE.BoxGeometry(width - 8, secondOpenH, 2);
              const microwaveMesh = new THREE.Mesh(microwaveGeo, ovenMat);
              microwaveMesh.position.set(width / 2, ovenTopCm + secondOpenH / 2, depth + 0.6);
              modGroup.add(microwaveMesh);

              [ovenBaseTopCm, ovenTopCm, dynMicroTopCm].forEach((level) => {
                const dividerGeo = new THREE.BoxGeometry(width - 3.6, 1.8, depth - 3);
                const divider = new THREE.Mesh(dividerGeo, carcassMat);
                divider.position.set(width / 2, level, depth / 2);
                modGroup.add(divider);
              });
            } else if (mod.baseType === 'TallFridge') {
              // Only render the structural shelf above the built-in fridge niche (no internal divider at freezerTopCm)
              const fridgeNicheH = mod.fridgeNicheCm ?? KITCHEN_PRODUCTION_STANDARDS.fridgeApplianceOpeningHeightCm;
              const dynFridgeTopCm = modulePlinthH + fridgeNicheH;
              const dividerGeo = new THREE.BoxGeometry(width - 3.6, 1.8, depth - 3);
              const divider = new THREE.Mesh(dividerGeo, carcassMat);
              divider.position.set(width / 2, dynFridgeTopCm, depth / 2);
              modGroup.add(divider);
              if (!modDoorsHidden) {
                const freezerPivot = new THREE.Group();
                freezerPivot.position.set(0, 0, depth + doorThk / 2);
                if (modDoorsOpen) freezerPivot.rotation.y = -Math.PI * 0.42;
                addStyledDoorFront(
                  freezerPivot, modStyle, width / 2, modulePlinthH + KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm / 2,
                  0, width - 0.4, KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm - 0.4, doorThk,
                  currentFrontMat, currentGlassFrameMat, carcassMat, glassMat
                );
                addKitchenHandle(
                  freezerPivot,
                  mod.handle ?? globalHandle,
                  getEffectiveHandleOrientation(mod.handle ?? globalHandle, 'tall_door'),
                  width - 3.5,
                  freezerTopCm - 12,
                  1.3,
                  width - 0.4,
                  KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm - 0.4,
                  handleMat,
                  getGolaMat((mod.golaConfig ?? globalGolaConfig).finish),
                  width / 2,
                  modulePlinthH + KITCHEN_PRODUCTION_STANDARDS.fridgeFreezerHeightCm / 2
                );

                const fridgePivot = new THREE.Group();
                fridgePivot.position.set(0, 0, depth + doorThk / 2);
                if (modDoorsOpen) fridgePivot.rotation.y = -Math.PI * 0.42;
                addStyledDoorFront(
                  fridgePivot, modStyle, width / 2, freezerTopCm + refrigeratorHeightCm / 2,
                  0, width - 0.4, refrigeratorHeightCm - 0.4, doorThk,
                  currentFrontMat, currentGlassFrameMat, carcassMat, glassMat
                );
                addKitchenHandle(
                  fridgePivot,
                  mod.handle ?? globalHandle,
                  getEffectiveHandleOrientation(mod.handle ?? globalHandle, 'tall_door'),
                  width - 3.5,
                  freezerTopCm + refrigeratorHeightCm * 0.35,
                  1.3,
                  width - 0.4,
                  refrigeratorHeightCm - 0.4,
                  handleMat,
                  getGolaMat((mod.golaConfig ?? globalGolaConfig).finish),
                  width / 2,
                  freezerTopCm + refrigeratorHeightCm / 2
                );

                const upperPivot = new THREE.Group();
                upperPivot.position.set(0, 0, depth + doorThk / 2);
                if (modDoorsOpen) upperPivot.rotation.y = -Math.PI * 0.42;
                addStyledDoorFront(
                  upperPivot, modStyle, width / 2, fridgeOpeningTopCm + fridgeUpperHeightCm / 2,
                  0, width - 0.4, fridgeUpperHeightCm - 0.4, doorThk,
                  currentFrontMat, currentGlassFrameMat, carcassMat, glassMat
                );
                modGroup.add(freezerPivot, fridgePivot, upperPivot);
              }
            }
          }

          // TOPBOX W5 & CORNICE F3 above tall units
          const tallTop = KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm;
          const topBoxH = topBoxEnabled ? ceilingHeightCm - tallTop - RULES_CONFIG.ceiling.topBoxGapCm : 0;
          if (topBoxEnabled && topBoxH >= RULES_CONFIG.ceiling.minTopBoxHeightCm) {
            addHollowWallCarcass(modGroup, width, topBoxH, depth, tallTop, 0, carcassMat, !isSoftwareGl.current);
            if (topBoxH >= 45) {
              const tbShelf = new THREE.Mesh(new THREE.BoxGeometry(Math.max(2, width - 3.6), 1.8, Math.max(4, depth - 3)), carcassMat);
              tbShelf.position.set(width / 2, tallTop + topBoxH / 2, depth / 2);
              modGroup.add(tbShelf);
            }
            if (width >= 80) {
              const tbDiv = new THREE.Mesh(new THREE.BoxGeometry(1.8, Math.max(2, topBoxH - 3.6), Math.max(4, depth - 3)), carcassMat);
              tbDiv.position.set(width / 2, tallTop + topBoxH / 2, depth / 2);
              modGroup.add(tbDiv);
            }
            if (!modDoorsHidden) {
              const tbPivot = new THREE.Group();
              tbPivot.position.set(0, tallTop + topBoxH, depth + doorThk / 2);
              if (modDoorsOpen) tbPivot.rotation.x = -Math.PI * 0.25;
              addStyledDoorFront(
                tbPivot,
                modStyle,
                width / 2,
                -topBoxH / 2,
                0,
                width - 0.4,
                topBoxH - 0.4,
                doorThk,
                currentFrontMat,
                currentGlassFrameMat,
                carcassMat,
                glassMat
              );
              modGroup.add(tbPivot);
            }
          }
          if (corniceEnabled) {
            const cY = topBoxEnabled && topBoxH >= RULES_CONFIG.ceiling.minTopBoxHeightCm ? ceilingHeightCm - 0.3 : tallTop;
            const cornice = new THREE.Mesh(new THREE.BoxGeometry(width, 8, depth + 3), currentFrontMat);
            cornice.position.set(width / 2, cY + 4, (depth + 3) / 2);
            modGroup.add(cornice);
          }
        } else if (isFiller || isEndPanel) {
          const fillH = isEndPanel ? mod.heightCm - plinthH : baseH - plinthH;
          const fillD = isEndPanel ? depth + doorThk : depth;
          const fillGeo = new THREE.BoxGeometry(width, fillH, fillD);
          const fillMesh = new THREE.Mesh(fillGeo, currentFrontMat);
          fillMesh.position.set(width / 2, plinthH + fillH / 2, fillD / 2);
          modGroup.add(fillMesh);
        } else {
          // Standard Base Cabinet (Carcass)
          const carcassH = baseH - plinthH; // 72cm
          if (mod.baseType === 'SinkUnit') {
            const panelThickness = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
            const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm;
            const innerW = Math.max(4, width - panelThickness * 2);
            const sinkCabinetPanels = [
              // 2 sides
              {
                size: [panelThickness, carcassH, depth],
                x: panelThickness / 2,
                y: plinthH + carcassH / 2,
                z: depth / 2,
              },
              {
                size: [panelThickness, carcassH, depth],
                x: width - panelThickness / 2,
                y: plinthH + carcassH / 2,
                z: depth / 2,
              },
              // Full melamine bottom
              {
                size: [innerW, panelThickness, depth],
                x: width / 2,
                y: plinthH + panelThickness / 2,
                z: depth / 2,
              },
              // 2 top traversa rails (NO closed top)
              {
                size: [innerW, panelThickness, 10],
                x: width / 2,
                y: plinthH + carcassH - panelThickness / 2,
                z: 5,
              },
              {
                size: [innerW, panelThickness, 10],
                x: width / 2,
                y: plinthH + carcassH - panelThickness / 2,
                z: depth - 5,
              },
              // Shortened 20cm lower plumbing back (open siphon/plumbing zone above)
              {
                size: [innerW, 20, backThk],
                x: width / 2,
                y: plinthH + panelThickness + 10,
                z: 1.5 + backThk / 2,
              },
            ];

            sinkCabinetPanels.forEach(({ size, x, y, z }) => {
              const panel = new THREE.Mesh(
                new THREE.BoxGeometry(size[0], size[1], size[2]),
                carcassMat
              );
              panel.position.set(x, y, z);
              panel.castShadow = !isSoftwareGl.current;
              panel.receiveShadow = !isSoftwareGl.current;
              modGroup.add(panel);
            });

            // Aluminum bottom liner plate protecting against sink leaks
            const aluLiner = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(4, innerW - 0.4), 0.25, Math.max(4, depth - 0.6)),
              inoxMat
            );
            aluLiner.position.set(width / 2, plinthH + panelThickness + 0.14, depth / 2);
            modGroup.add(aluLiner);
          } else if (mod.baseType === 'BaseDiagonalCorner') {
            const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
            const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm;
            const armW = width;
            const armD = depth;
            const polyXZ: Array<[number, number]> = [
              [0, 0],
              [armW, 0],
              [armW, armD],
              [armD, armW],
              [0, armW],
            ];
            const botGeo = createPolygonSlabGeometry(polyXZ, thk);
            const botMesh = new THREE.Mesh(botGeo, carcassMat);
            botMesh.position.y = plinthH;
            botMesh.castShadow = !isSoftwareGl.current;
            botMesh.receiveShadow = !isSoftwareGl.current;
            modGroup.add(botMesh);

            const topGeo = createPolygonSlabGeometry(polyXZ, thk);
            const topMesh = new THREE.Mesh(topGeo, carcassMat);
            topMesh.position.y = plinthH + carcassH - thk;
            modGroup.add(topMesh);

            const shelfPolyXZ: Array<[number, number]> = [
              [thk, thk],
              [armW - thk, thk],
              [armW - thk, armD - 1],
              [armD - 1, armW - thk],
              [thk, armW - thk],
            ];
            const shelfMesh = new THREE.Mesh(createPolygonSlabGeometry(shelfPolyXZ, thk), carcassMat);
            shelfMesh.position.y = plinthH + carcassH * 0.52;
            modGroup.add(shelfMesh);

            // 2 back walls & 2 chamfered connecting sides
            const backA = new THREE.Mesh(new THREE.BoxGeometry(armW - thk, carcassH - thk * 2, backThk), carcassMat);
            backA.position.set(armW / 2, plinthH + carcassH / 2, backThk / 2);
            const backB = new THREE.Mesh(new THREE.BoxGeometry(backThk, carcassH - thk * 2, armW - thk), carcassMat);
            backB.position.set(backThk / 2, plinthH + carcassH / 2, armW / 2);
            const sideR = new THREE.Mesh(new THREE.BoxGeometry(thk, carcassH, armD), carcassMat);
            sideR.position.set(armW - thk / 2, plinthH + carcassH / 2, armD / 2);
            const sideL = new THREE.Mesh(new THREE.BoxGeometry(armD, carcassH, thk), carcassMat);
            sideL.position.set(armD / 2, plinthH + carcassH / 2, armW - thk / 2);
            modGroup.add(backA, backB, sideR, sideL);
          } else if (mod.baseType === 'BaseCornerBiFold') {
            const thk = KITCHEN_PRODUCTION_STANDARDS.carcassThicknessCm;
            const backThk = KITCHEN_PRODUCTION_STANDARDS.backThicknessCm;
            const armW = width;
            const armD = depth;
            const polyXZ: Array<[number, number]> = [
              [0, 0],
              [armW, 0],
              [armW, armD],
              [armD, armD],
              [armD, armW],
              [0, armW],
            ];
            const botMesh = new THREE.Mesh(createPolygonSlabGeometry(polyXZ, thk), carcassMat);
            botMesh.position.y = plinthH;
            botMesh.castShadow = !isSoftwareGl.current;
            botMesh.receiveShadow = !isSoftwareGl.current;
            const topMesh = new THREE.Mesh(createPolygonSlabGeometry(polyXZ, thk), carcassMat);
            topMesh.position.y = plinthH + carcassH - thk;
            const shelfPolyXZ: Array<[number, number]> = [
              [thk, thk],
              [armW - thk, thk],
              [armW - thk, armD - 1],
              [armD - 1, armD - 1],
              [armD - 1, armW - thk],
              [thk, armW - thk],
            ];
            const shelfMesh = new THREE.Mesh(createPolygonSlabGeometry(shelfPolyXZ, thk), carcassMat);
            shelfMesh.position.y = plinthH + carcassH * 0.52;
            const backA = new THREE.Mesh(new THREE.BoxGeometry(armW - thk, carcassH - thk * 2, backThk), carcassMat);
            backA.position.set(armW / 2, plinthH + carcassH / 2, backThk / 2);
            const backB = new THREE.Mesh(new THREE.BoxGeometry(backThk, carcassH - thk * 2, armW - thk), carcassMat);
            backB.position.set(backThk / 2, plinthH + carcassH / 2, armW / 2);
            const sideR = new THREE.Mesh(new THREE.BoxGeometry(thk, carcassH, armD), carcassMat);
            sideR.position.set(armW - thk / 2, plinthH + carcassH / 2, armD / 2);
            const sideL = new THREE.Mesh(new THREE.BoxGeometry(armD, carcassH, thk), carcassMat);
            sideL.position.set(armD / 2, plinthH + carcassH / 2, armW - thk / 2);
            modGroup.add(botMesh, topMesh, shelfMesh, backA, backB, sideR, sideL);
          } else if (mod.baseType === 'DishwasherPanel') {
            // Freestanding/integrated appliance niche: recessed dark metallic appliance body behind door panel (no melamine carcass)
            const dwBody = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(10, width - 1.2), Math.max(10, carcassH - 1.2), Math.max(10, depth - 1.2)),
              basinMat
            );
            dwBody.position.set(width / 2, plinthH + carcassH / 2, (depth - 1.2) / 2);
            dwBody.castShadow = !isSoftwareGl.current;
            dwBody.receiveShadow = !isSoftwareGl.current;
            modGroup.add(dwBody);
          } else {
            const isOvenCooktop = mod.baseType === 'CooktopUnit' && spec.cooktop?.variant === 'oven_drawer';
            addHollowCarcass(modGroup, width, carcassH, depth, plinthH, carcassMat, !isSoftwareGl.current, isOvenCooktop);
            if (mod.baseType === 'StandardDoors' || mod.baseType === 'BaseBlindCorner') {
              const shelfMesh = new THREE.Mesh(new THREE.BoxGeometry(width - 4, 1.8, depth - 6), carcassMat);
              shelfMesh.position.set(width / 2, plinthH + carcassH * 0.52, depth / 2 - 1);
              modGroup.add(shelfMesh);
            } else if (mod.baseType === 'OpenShelfBase') {
              [0.33, 0.66].forEach((f) => {
                const shelfMesh = new THREE.Mesh(new THREE.BoxGeometry(width - 4, 1.8, depth - 4), currentFrontMat);
                shelfMesh.position.set(width / 2, plinthH + carcassH * f, depth / 2);
                modGroup.add(shelfMesh);
              });
              if (mod.hasLedStrip) {
                const ledBar = new THREE.Mesh(
                  new THREE.BoxGeometry(Math.max(4, width - 6), 1.0, 1.2),
                  ledGlowMat
                );
                ledBar.name = `LED_OpenShelf_${mod.id}`;
                ledBar.position.set(width / 2, plinthH + carcassH - 2.3, depth - 4);
                modGroup.add(ledBar);

                const nicheLight = new THREE.PointLight(0xffeedd, 0.9, 120, 2);
                nicheLight.position.set(width / 2, plinthH + carcassH - 5, depth / 2);
                modGroup.add(nicheLight);
              }
            } else if (mod.baseType === 'CornerBase') {
              const variant = mod.cornerVariant ?? 'meeting';
              if (variant === 'leMans') {
                const trayR = Math.min(width, depth) * 0.23;
                const post = new THREE.Mesh(
                  new THREE.CylinderGeometry(1.2, 1.2, Math.max(12, carcassH - 5), 14),
                  inoxMat
                );
                post.position.set(width * 0.32, plinthH + carcassH / 2, depth * 0.52);
                modGroup.add(post);
                [0.33, 0.67].forEach((frac) => {
                  const tray = new THREE.Mesh(
                    new THREE.CylinderGeometry(trayR, trayR, 1.2, 24),
                    innerDrawerBoxMat
                  );
                  tray.position.set(width * 0.52, plinthH + carcassH * frac, depth * 0.48);
                  modGroup.add(tray);
                });
              } else {
                const shelfMesh = new THREE.Mesh(new THREE.BoxGeometry(width - 4, 1.8, depth - 6), carcassMat);
                shelfMesh.position.set(width / 2, plinthH + carcassH * 0.52, depth / 2 - 1);
                modGroup.add(shelfMesh);
              }
            }
          }

          const modHandle = mod.handle ?? globalHandle;
          const modGola = mod.golaConfig ?? globalGolaConfig;
          const golaMat = getGolaMat(modGola.finish);

          // Front Door / Drawer Panels
          if (mod.baseType === 'CooktopUnit' && spec.cooktop?.variant === 'oven_drawer') {
            const ct = spec.cooktop;
            const shelfD = Math.max(16, depth - ct.ovenShelfDepthSetbackCm);
            const ovenShelf = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(8, width - 3.6), 1.8, shelfD),
              carcassMat
            );
            ovenShelf.position.set(
              width / 2,
              ct.ovenShelfBottomCm + 0.9,
              ct.ovenShelfDepthSetbackCm + shelfD / 2
            );
            ovenShelf.castShadow = !isSoftwareGl.current;
            ovenShelf.receiveShadow = !isSoftwareGl.current;
            modGroup.add(ovenShelf);

            const ovenGroup = createCooktopOvenPlaceholder3D({
              moduleId: mod.id,
              widthCm: width,
              depthCm: depth,
              cooktopSpec: ct,
              castShadow: !isSoftwareGl.current,
              materials: {
                chassisMat: basinMat,
                inoxMat,
                controlBandMat: inoxMat,
                displayMat: basinMat,
                displayAccentMat: ovenDisplayAccentMat,
                glassMat: ovenGlassMat,
                rackMat: inoxMat,
              },
            });
            if (ovenGroup) {
              modGroup.add(ovenGroup);
            }

            // Single shallow drawer below the oven
            if (!modDoorsHidden) {
              const pullOutZ = modDoorsOpen ? 18 : 0;
              if (pullOutZ > 0) {
                const boxH = Math.max(4, ct.drawerCavityHeightCm - 1.8);
                const boxD = Math.min(depth - 4, 46);
                const boxMesh = new THREE.Mesh(
                  new THREE.BoxGeometry(Math.max(8, width - 5.2), boxH, boxD),
                  innerDrawerBoxMat
                );
                boxMesh.position.set(width / 2, ct.drawerFrontCenterCm, depth - boxD / 2 + pullOutZ);
                modGroup.add(boxMesh);
              }

              addStyledDoorFront(
                modGroup,
                modStyle,
                width / 2,
                ct.drawerFrontCenterCm,
                depth + doorThk / 2 + pullOutZ,
                width - 0.4,
                ct.drawerFrontHeightCm,
                doorThk,
                currentFrontMat,
                currentGlassFrameMat,
                carcassMat,
                glassMat,
                modStyle === 'Shaker' ? 2.6 : 5
              );

              if (modHandle !== 'GolaProfile') {
                addKitchenHandle(
                  modGroup,
                  modHandle,
                  getEffectiveHandleOrientation(modHandle, 'drawer'),
                  width / 2,
                  ct.drawerFrontCenterCm,
                  depth + 2.2 + pullOutZ,
                  width - 0.4,
                  ct.drawerFrontHeightCm,
                  handleMat,
                  golaMat,
                  width / 2,
                  ct.drawerFrontCenterCm
                );
              }
            }

            if (modHandle === 'GolaProfile') {
              addGolaAsset(
                modGroup,
                modGola,
                width,
                ct.golaChannelCenterCm ?? ct.ovenNicheBottomCm - 1.0,
                depth,
                true,
                golaMat,
                golaCutterMat,
                golaMat
              );
            }
          } else if (mod.baseType === 'DrawerPack' || mod.baseType === 'CooktopUnit') {
            const drawerCount = mod.baseType === 'CooktopUnit' ? 2 : (mod.drawerCount ?? 3);
            const drawerHeights = getDrawerHeightsCm(carcassH, drawerCount);
            const drawerSplits = getDrawerFrontLayouts(plinthH, carcassH, drawerCount, modHandle);

            if (mod.baseType === 'DrawerPack') {
              addInnerDrawers3D(
                modGroup,
                mod,
                width,
                depth,
                baseH - drawerHeights[0] + 1,
                Math.max(10, drawerHeights[0] - 1),
                mod.innerDrawerCount ?? 0,
                currentFrontMat,
                innerDrawerBoxMat,
                innerDrawerRailMat,
                modDoorsOpen || modDoorsHidden
              );
            }

            if (!modDoorsHidden) {
              drawerSplits.forEach((split, dIdx) => {
                const pullOutZ = modDoorsOpen ? Math.max(8, 22 - dIdx * 4) : 0;
                if (pullOutZ > 0) {
                  const boxH = Math.min(split.panelHeightCm - 1.5, 16);
                  const boxD = Math.min(depth - 4, 46);
                  const boxMesh = new THREE.Mesh(
                    new THREE.BoxGeometry(Math.max(8, width - 5.2), boxH, boxD),
                    innerDrawerBoxMat
                  );
                  boxMesh.position.set(width / 2, split.centerY, depth - boxD / 2 + pullOutZ);
                  modGroup.add(boxMesh);
                }

                addStyledDoorFront(
                  modGroup,
                  modStyle,
                  width / 2,
                  split.centerY,
                  depth + doorThk / 2 + pullOutZ,
                  width - 0.4,
                  split.panelHeightCm,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat,
                  modStyle === 'Shaker' && split.panelHeightCm <= 16 ? 3.2 : 5
                );

                if (modHandle !== 'GolaProfile') {
                  addKitchenHandle(
                    modGroup,
                    modHandle,
                    getEffectiveHandleOrientation(modHandle, 'drawer'),
                    width / 2,
                    split.centerY,
                    depth + 2.2 + pullOutZ,
                    width - 0.4,
                    split.panelHeightCm,
                    handleMat,
                    golaMat,
                    width / 2,
                    split.centerY
                  );
                }
              });
            }

            if (modHandle === 'GolaProfile') {
              addGolaAsset(
                modGroup,
                modGola,
                width,
                baseH - 2.6,
                depth,
                false,
                golaMat,
                golaCutterMat,
                golaMat
              );
              if (drawerHeights.length >= 2) {
                addGolaAsset(
                  modGroup,
                  modGola,
                  width,
                  baseH - drawerHeights[0],
                  depth,
                  true,
                  golaMat,
                  golaCutterMat,
                  golaMat
                );
              }
            }
          } else if (mod.baseType !== 'OpenShelfBase') {
            if (mod.baseType === 'StandardDoors') {
              addInnerDrawers3D(
                modGroup,
                mod,
                width,
                depth,
                plinthH + 2,
                carcassH - 6,
                mod.innerDrawerCount ?? 0,
                currentFrontMat,
                innerDrawerBoxMat,
                innerDrawerRailMat,
                modDoorsOpen || modDoorsHidden
              );
            }

            const isDouble = width >= 80 && mod.baseType !== 'DishwasherPanel' && mod.baseType !== 'CornerBase';
            const golaTopOffset = modHandle === 'GolaProfile' ? 2.6 : 0;
            const doorH = carcassH - 0.4 - golaTopOffset;
            const doorCenterY = plinthH + (carcassH - golaTopOffset) / 2;
            const baseOrient = getEffectiveHandleOrientation(
              modHandle,
              mod.baseType === 'DishwasherPanel' ? 'dishwasher' : 'base_door'
            );

            if (mod.baseType === 'BaseSpiceCabinet') {
              const pullOutZ = modDoorsOpen ? 24 : 0;
              const pullOutGroup = new THREE.Group();
              pullOutGroup.position.set(0, 0, pullOutZ);
              const rackW = Math.max(8, width - 5.2);
              const rackD = Math.max(24, depth - 6);
              // 2 telescopic rails + 3-tier metal wire spice baskets
              [0.2, 0.8].forEach((fy) => {
                const rail = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, rackD), inoxMat);
                rail.position.set(2.4, plinthH + carcassH * fy, depth / 2);
                pullOutGroup.add(rail);
              });
              [0.2, 0.5, 0.8].forEach((fy) => {
                const tray = new THREE.Mesh(new THREE.BoxGeometry(rackW, 1.0, rackD), inoxMat);
                tray.position.set(width / 2, plinthH + carcassH * fy, depth / 2);
                const guard = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.5, rackD), inoxMat);
                guard.position.set(width / 2, plinthH + carcassH * fy + 5, depth / 2);
                const bottle = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 12, 10), glassMat);
                bottle.position.set(width / 2, plinthH + carcassH * fy + 6.5, depth * 0.6);
                pullOutGroup.add(tray, guard, bottle);
              });
              if (!modDoorsHidden) {
                addStyledDoorFront(
                  pullOutGroup,
                  modStyle,
                  width / 2,
                  doorCenterY,
                  depth + doorThk / 2,
                  width - 0.4,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );
                if (modHandle !== 'GolaProfile') {
                  const targetY =
                    baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
                  addKitchenHandle(
                    pullOutGroup,
                    modHandle,
                    baseOrient,
                    width / 2,
                    targetY,
                    depth + doorThk + 0.5,
                    width - 0.4,
                    doorH,
                    handleMat,
                    golaMat,
                    width / 2,
                    doorCenterY
                  );
                }
              }
              modGroup.add(pullOutGroup);
            } else if (mod.baseType === 'DustbinCabinet') {
              const pullOutZ = modDoorsOpen ? 24 : 0;
              const pullOutGroup = new THREE.Group();
              pullOutGroup.position.set(0, 0, pullOutZ);
              const rackW = Math.max(16, width - 5.2);
              const rackD = Math.max(24, depth - 6);
              const frame = new THREE.Mesh(new THREE.BoxGeometry(rackW, 2.0, rackD), inoxMat);
              frame.position.set(width / 2, plinthH + 4, depth / 2);
              const binW = Math.max(8, (rackW - 3) / 2);
              const binH = Math.min(34, carcassH * 0.55);
              const binD = Math.min(34, rackD - 4);
              const bin1 = new THREE.Mesh(new THREE.BoxGeometry(binW, binH, binD), basinMat);
              bin1.position.set(width / 2 - binW / 2 - 0.8, plinthH + 5 + binH / 2, depth / 2);
              const bin2 = new THREE.Mesh(new THREE.BoxGeometry(binW, binH, binD), ovenDisplayAccentMat);
              bin2.position.set(width / 2 + binW / 2 + 0.8, plinthH + 5 + binH / 2, depth / 2);
              pullOutGroup.add(frame, bin1, bin2);
              if (!modDoorsHidden) {
                addStyledDoorFront(
                  pullOutGroup,
                  modStyle,
                  width / 2,
                  doorCenterY,
                  depth + doorThk / 2,
                  width - 0.4,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );
                if (modHandle !== 'GolaProfile') {
                  const targetY =
                    baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
                  addKitchenHandle(
                    pullOutGroup,
                    modHandle,
                    baseOrient,
                    width / 2,
                    targetY,
                    depth + doorThk + 0.5,
                    width - 0.4,
                    doorH,
                    handleMat,
                    golaMat,
                    width / 2,
                    doorCenterY
                  );
                }
              }
              modGroup.add(pullOutGroup);
            } else if (!modDoorsHidden) {
              if (mod.baseType === 'BaseBlindCorner') {
                const blindSide = mod.blindSide ?? 'left';
                const blindW = mod.blindWidthCm ?? 60;
                const fillerW = mod.fillerWidthCm ?? 4;
                const activeDoorW = Math.max(25, width - blindW - fillerW - 0.4);
                const blindX = blindSide === 'left' ? blindW / 2 + 0.1 : width - blindW / 2 - 0.1;
                const fillerX = blindSide === 'left' ? blindW + fillerW / 2 : width - blindW - fillerW / 2;
                const doorStartX = blindSide === 'left' ? blindW + fillerW + 0.2 : 0.2;

                const blindMesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(10, blindW - 0.2), doorH, doorThk), currentFrontMat);
                blindMesh.position.set(blindX, doorCenterY, depth + doorThk / 2);
                const fillerMesh = new THREE.Mesh(new THREE.BoxGeometry(fillerW, doorH, doorThk), currentFrontMat);
                fillerMesh.position.set(fillerX, doorCenterY, depth + doorThk / 2);
                modGroup.add(blindMesh, fillerMesh);

                const blindPivot = new THREE.Group();
                const hingeAtLeft = blindSide === 'left';
                blindPivot.position.set(hingeAtLeft ? doorStartX : doorStartX + activeDoorW, 0, depth + doorThk / 2);
                if (modDoorsOpen) blindPivot.rotation.y = hingeAtLeft ? -Math.PI * 0.45 : Math.PI * 0.45;
                const localCX = hingeAtLeft ? activeDoorW / 2 : -activeDoorW / 2;
                addStyledDoorFront(
                  blindPivot,
                  modStyle,
                  localCX,
                  doorCenterY,
                  0,
                  activeDoorW,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );
                if (modHandle !== 'GolaProfile') {
                  const targetY =
                    baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
                  addKitchenHandle(
                    blindPivot,
                    modHandle,
                    baseOrient,
                    baseOrient === 'horizontal'
                      ? localCX
                      : hingeAtLeft
                        ? activeDoorW - 3.5
                        : -activeDoorW + 3.5,
                    targetY,
                    1.3,
                    activeDoorW,
                    doorH,
                    handleMat,
                    golaMat,
                    localCX,
                    doorCenterY
                  );
                }
                modGroup.add(blindPivot);
              } else if (mod.baseType === 'BaseDiagonalCorner') {
                const diagSpanCm = Math.SQRT2 * Math.max(10, width - depth);
                const diagDoorW = Math.max(25, diagSpanCm - 3.6);
                const diagCenterX = (width + depth) / 2 + (doorThk / 2) * Math.SQRT1_2;
                const diagCenterZ = (width + depth) / 2 + (doorThk / 2) * Math.SQRT1_2;
                const diagPivot = new THREE.Group();
                diagPivot.position.set(diagCenterX, 0, diagCenterZ);
                diagPivot.rotation.y = Math.PI / 4 + (modDoorsOpen ? -Math.PI * 0.38 : 0);
                addStyledDoorFront(
                  diagPivot,
                  modStyle,
                  0,
                  doorCenterY,
                  0,
                  diagDoorW,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );
                if (modHandle !== 'GolaProfile') {
                  const targetY =
                    baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
                  addKitchenHandle(
                    diagPivot,
                    modHandle,
                    baseOrient,
                    baseOrient === 'horizontal' ? 0 : diagDoorW / 2 - 3.5,
                    targetY,
                    1.3,
                    diagDoorW,
                    doorH,
                    handleMat,
                    golaMat,
                    0,
                    doorCenterY
                  );
                }
                modGroup.add(diagPivot);
              } else if (mod.baseType === 'BaseCornerBiFold') {
                const leafW = Math.max(20, width - depth - 2.0);
                const leaf1Pivot = new THREE.Group();
                leaf1Pivot.position.set(width - 0.2, 0, depth + doorThk / 2);
                if (modDoorsOpen) leaf1Pivot.rotation.y = Math.PI * 0.48;
                addStyledDoorFront(
                  leaf1Pivot,
                  modStyle,
                  -leafW / 2,
                  doorCenterY,
                  0,
                  leafW,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );
                if (modHandle !== 'GolaProfile') {
                  const targetY =
                    baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
                  addKitchenHandle(
                    leaf1Pivot,
                    modHandle,
                    baseOrient,
                    baseOrient === 'horizontal' ? -leafW / 2 : -leafW + 3.5,
                    targetY,
                    1.3,
                    leafW,
                    doorH,
                    handleMat,
                    golaMat,
                    -leafW / 2,
                    doorCenterY
                  );
                }
                const leaf2Pivot = new THREE.Group();
                leaf2Pivot.position.set(-leafW, 0, 0);
                leaf2Pivot.rotation.y = Math.PI / 2 - (modDoorsOpen ? Math.PI * 0.45 : 0);
                addStyledDoorFront(
                  leaf2Pivot,
                  modStyle,
                  -leafW / 2,
                  doorCenterY,
                  0,
                  leafW,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );
                leaf1Pivot.add(leaf2Pivot);
                modGroup.add(leaf1Pivot);
              } else if (isDouble) {
                const doorW = width / 2 - 0.3;
                const leftDoorCenterX = doorW / 2 + 0.1;
                const rightDoorCenterX = -doorW / 2 - 0.1;
                const leftPivot = new THREE.Group();
                leftPivot.position.set(0, 0, depth + doorThk / 2);
                if (modDoorsOpen) leftPivot.rotation.y = -Math.PI * 0.42;
                addStyledDoorFront(
                  leftPivot,
                  modStyle,
                  leftDoorCenterX,
                  doorCenterY,
                  0,
                  doorW,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );

                const rightPivot = new THREE.Group();
                rightPivot.position.set(width, 0, depth + doorThk / 2);
                if (modDoorsOpen) rightPivot.rotation.y = Math.PI * 0.42;
                addStyledDoorFront(
                  rightPivot,
                  modStyle,
                  rightDoorCenterX,
                  doorCenterY,
                  0,
                  doorW,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );

                if (modHandle !== 'GolaProfile') {
                  const targetY = baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : baseH - 14;
                  addKitchenHandle(
                    leftPivot,
                    modHandle,
                    baseOrient,
                    baseOrient === 'horizontal' ? leftDoorCenterX : doorW - 3.0,
                    targetY,
                    1.3,
                    doorW,
                    doorH,
                    handleMat,
                    golaMat,
                    leftDoorCenterX,
                    doorCenterY
                  );
                  addKitchenHandle(
                    rightPivot,
                    modHandle,
                    baseOrient,
                    baseOrient === 'horizontal' ? rightDoorCenterX : -doorW + 3.0,
                    targetY,
                    1.3,
                    doorW,
                    doorH,
                    handleMat,
                    golaMat,
                    rightDoorCenterX,
                    doorCenterY
                  );
                }
                modGroup.add(leftPivot, rightPivot);
              } else if (mod.baseType === 'CornerBase' && (mod.cornerVariant ?? 'meeting') === 'blind') {
                const doorSpec = spec.baseDoors[0];
                const cornerDoorW = doorSpec?.widthCm ?? Math.max(35, width * 0.45 - 0.4);
                const blindPanelW = Math.max(8, width - cornerDoorW - 0.4);
                const blindMesh = new THREE.Mesh(
                  new THREE.BoxGeometry(blindPanelW, doorH, doorThk),
                  currentFrontMat
                );
                blindMesh.position.set(width - blindPanelW / 2 - 0.2, doorCenterY, depth + doorThk / 2);
                modGroup.add(blindMesh);

                const blindPivot = new THREE.Group();
                blindPivot.position.set(0.2, 0, depth + doorThk / 2);
                if (modDoorsOpen) blindPivot.rotation.y = -Math.PI * 0.42;
                const leafCX = cornerDoorW / 2;
                addStyledDoorFront(
                  blindPivot,
                  modStyle,
                  leafCX,
                  doorCenterY,
                  0,
                  cornerDoorW,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );
                if (modHandle !== 'GolaProfile') {
                  const targetY =
                    baseOrient === 'horizontal' ? doorCenterY + doorH / 2 - 1.1 : doorCenterY + doorH / 2 - 14;
                  addKitchenHandle(
                    blindPivot,
                    modHandle,
                    baseOrient,
                    baseOrient === 'horizontal' ? leafCX : cornerDoorW - 3.5,
                    targetY,
                    1.3,
                    cornerDoorW,
                    doorH,
                    handleMat,
                    golaMat,
                    leafCX,
                    doorCenterY
                  );
                }
                modGroup.add(blindPivot);
              } else {
                const isDiagCorner = mod.baseType === 'CornerBase' && mod.cornerVariant === 'diagonal';
                const singleDoorW = isDiagCorner ? Math.max(24, width - 16) : width - 0.4;
                const singleDoorCenterX = width / 2;
                const isDishwasher = mod.baseType === 'DishwasherPanel';
                if (isDiagCorner) {
                  // Left and right 45° chamfered corner cheeks
                  const cheekW = (width - singleDoorW) / 2;
                  const lCheek = new THREE.Mesh(new THREE.BoxGeometry(cheekW, doorH, doorThk * 1.4), currentFrontMat);
                  lCheek.position.set(cheekW / 2, doorCenterY, depth);
                  lCheek.rotation.y = Math.PI * 0.16;
                  const rCheek = new THREE.Mesh(new THREE.BoxGeometry(cheekW, doorH, doorThk * 1.4), currentFrontMat);
                  rCheek.position.set(width - cheekW / 2, doorCenterY, depth);
                  rCheek.rotation.y = -Math.PI * 0.16;
                  modGroup.add(lCheek, rCheek);
                }
                const singlePivot = new THREE.Group();
                const doorAnchorX = isDiagCorner ? (width - singleDoorW) / 2 : 0;
                const doorZ = isDiagCorner ? depth + doorThk + 2.4 : depth + doorThk / 2;
                if (isDishwasher && modDoorsOpen) {
                  singlePivot.position.set(0, plinthH, doorZ);
                  singlePivot.rotation.x = Math.PI * 0.28;
                } else {
                  singlePivot.position.set(doorAnchorX, 0, doorZ);
                  if (modDoorsOpen) singlePivot.rotation.y = -Math.PI * 0.42;
                }
                const localCenterX = isDiagCorner ? singleDoorW / 2 : singleDoorCenterX;
                const localCenterY = isDishwasher && modDoorsOpen ? doorCenterY - plinthH : doorCenterY;
                addStyledDoorFront(
                  singlePivot,
                  modStyle,
                  localCenterX,
                  localCenterY,
                  0,
                  singleDoorW,
                  doorH,
                  doorThk,
                  currentFrontMat,
                  currentGlassFrameMat,
                  carcassMat,
                  glassMat
                );

                if (modHandle !== 'GolaProfile') {
                  const targetY =
                    baseOrient === 'horizontal' ? localCenterY + doorH / 2 - 1.1 : localCenterY + doorH / 2 - 14;
                  addKitchenHandle(
                    singlePivot,
                    modHandle,
                    baseOrient,
                    baseOrient === 'horizontal' ? localCenterX : singleDoorW - 3.5,
                    targetY,
                    1.3,
                    singleDoorW,
                    doorH,
                    handleMat,
                    golaMat,
                    localCenterX,
                    localCenterY
                  );
                }
                modGroup.add(singlePivot);
              }
            }

            if (modHandle === 'GolaProfile') {
              addGolaAsset(
                modGroup,
                modGola,
                width,
                baseH - 2.6,
                depth,
                false,
                golaMat,
                golaCutterMat,
                golaMat
              );
            }
          }

          // --- 2. WORKTOP SLAB (Canonical 59.8 cm = 56 + 1.8 + 2) ---
          const wtDepth = depth + doorThk + RULES_CONFIG.worktop.frontOverhangCm; // 59.8 cm
          const topY = baseH + worktopThk;
          const sinkOuterWidth = Math.min(76, width - 4);
          const sinkOuterDepth = Math.min(48, wtDepth - 4);
          const sinkOpeningWidth = sinkOuterWidth - 8;
          const sinkOpeningDepth = sinkOuterDepth - 8;
          const sinkCenterX = width / 2;
          const sinkCenterZ = wtDepth / 2;

          if (mod.baseType === 'SinkUnit') {
            const sideWidth = (width - sinkOpeningWidth) / 2;
            const frontDepth = (wtDepth - sinkOpeningDepth) / 2;
            const worktopPieces = [
              {
                pieceWidth: sideWidth,
                pieceDepth: wtDepth,
                x: sideWidth / 2,
                z: sinkCenterZ,
              },
              {
                pieceWidth: sideWidth,
                pieceDepth: wtDepth,
                x: width - sideWidth / 2,
                z: sinkCenterZ,
              },
              {
                pieceWidth: sinkOpeningWidth,
                pieceDepth: frontDepth,
                x: sinkCenterX,
                z: frontDepth / 2,
              },
              {
                pieceWidth: sinkOpeningWidth,
                pieceDepth: frontDepth,
                x: sinkCenterX,
                z: wtDepth - frontDepth / 2,
              },
            ];

            worktopPieces.forEach(({ pieceWidth, pieceDepth, x, z }) => {
              const piece = new THREE.Mesh(
                new THREE.BoxGeometry(pieceWidth, worktopThk, pieceDepth),
                worktopMat
              );
              piece.position.set(x, baseH + worktopThk / 2, z);
              piece.castShadow = !isSoftwareGl.current;
              piece.receiveShadow = !isSoftwareGl.current;
              modGroup.add(piece);
            });

            const rimThickness = 0.2;
            const rimBorder = (sinkOuterWidth - sinkOpeningWidth) / 2;
            const rimPieces = [
              {
                pieceWidth: rimBorder,
                pieceDepth: sinkOuterDepth,
                x: sinkCenterX - sinkOuterWidth / 2 + rimBorder / 2,
                z: sinkCenterZ,
              },
              {
                pieceWidth: rimBorder,
                pieceDepth: sinkOuterDepth,
                x: sinkCenterX + sinkOuterWidth / 2 - rimBorder / 2,
                z: sinkCenterZ,
              },
              {
                pieceWidth: sinkOpeningWidth,
                pieceDepth: rimBorder,
                x: sinkCenterX,
                z: sinkCenterZ - sinkOuterDepth / 2 + rimBorder / 2,
              },
              {
                pieceWidth: sinkOpeningWidth,
                pieceDepth: rimBorder,
                x: sinkCenterX,
                z: sinkCenterZ + sinkOuterDepth / 2 - rimBorder / 2,
              },
            ];

            rimPieces.forEach(({ pieceWidth, pieceDepth, x, z }) => {
              const rim = new THREE.Mesh(
                new THREE.BoxGeometry(pieceWidth, rimThickness, pieceDepth),
                inoxMat
              );
              rim.position.set(x, topY + rimThickness / 2, z);
              modGroup.add(rim);
            });
          } else if (mod.baseType === 'BaseDiagonalCorner') {
            const wtMesh = new THREE.Mesh(
              createPolygonSlabGeometry(
                [
                  [0, 0],
                  [width, 0],
                  [width, wtDepth],
                  [wtDepth, width],
                  [0, width],
                ],
                worktopThk
              ),
              worktopMat
            );
            wtMesh.position.y = baseH;
            wtMesh.castShadow = !isSoftwareGl.current;
            wtMesh.receiveShadow = !isSoftwareGl.current;
            modGroup.add(wtMesh);
          } else if (mod.baseType === 'BaseCornerBiFold') {
            const wtMesh = new THREE.Mesh(
              createPolygonSlabGeometry(
                [
                  [0, 0],
                  [width, 0],
                  [width, wtDepth],
                  [wtDepth, wtDepth],
                  [wtDepth, width],
                  [0, width],
                ],
                worktopThk
              ),
              worktopMat
            );
            wtMesh.position.y = baseH;
            wtMesh.castShadow = !isSoftwareGl.current;
            wtMesh.receiveShadow = !isSoftwareGl.current;
            modGroup.add(wtMesh);
          } else {
            const wtGeo = new THREE.BoxGeometry(width, worktopThk, wtDepth);
            const wtMesh = new THREE.Mesh(wtGeo, worktopMat);
            wtMesh.position.set(width / 2, baseH + worktopThk / 2, sinkCenterZ);
            wtMesh.castShadow = !isSoftwareGl.current;
            wtMesh.receiveShadow = !isSoftwareGl.current;
            modGroup.add(wtMesh);
          }

          // Appliance on worktop
          if (mod.baseType === 'SinkUnit') {
            const bowlDepth = 18;
            const bowlWallThickness = 2;
            const bowlCenterY = topY - bowlDepth / 2;
            const sideWallHeight = bowlDepth;
            const sideWallWidth = bowlWallThickness;
            const innerBowlWidth = sinkOpeningWidth - sideWallWidth * 2;
            const innerBowlDepth = sinkOpeningDepth - sideWallWidth * 2;
            const bowlWalls = [
              {
                size: [sideWallWidth, sideWallHeight, sinkOpeningDepth],
                x: sinkCenterX - sinkOpeningWidth / 2 + sideWallWidth / 2,
                z: sinkCenterZ,
              },
              {
                size: [sideWallWidth, sideWallHeight, sinkOpeningDepth],
                x: sinkCenterX + sinkOpeningWidth / 2 - sideWallWidth / 2,
                z: sinkCenterZ,
              },
              {
                size: [innerBowlWidth, sideWallHeight, sideWallWidth],
                x: sinkCenterX,
                z: sinkCenterZ - sinkOpeningDepth / 2 + sideWallWidth / 2,
              },
              {
                size: [innerBowlWidth, sideWallHeight, sideWallWidth],
                x: sinkCenterX,
                z: sinkCenterZ + sinkOpeningDepth / 2 - sideWallWidth / 2,
              },
            ];

            bowlWalls.forEach(({ size, x, z }) => {
              const wall = new THREE.Mesh(
                new THREE.BoxGeometry(size[0], size[1], size[2]),
                basinMat
              );
              wall.position.set(x, bowlCenterY, z);
              modGroup.add(wall);
            });

            const basinBottom = new THREE.Mesh(
              new THREE.BoxGeometry(innerBowlWidth, 0.8, innerBowlDepth),
              basinMat
            );
            basinBottom.position.set(sinkCenterX, topY - bowlDepth + 0.4, sinkCenterZ);
            modGroup.add(basinBottom);

            const drain = new THREE.Mesh(
              new THREE.CylinderGeometry(3, 3, 0.5, 24),
              inoxMat
            );
            drain.position.set(sinkCenterX, topY - bowlDepth + 0.9, sinkCenterZ);
            modGroup.add(drain);

            const faucetZ = sinkCenterZ - sinkOuterDepth / 2 + 3;
            const faucetBase = new THREE.Mesh(
              new THREE.CylinderGeometry(3, 3.4, 1.2, 20),
              inoxMat
            );
            faucetBase.position.set(sinkCenterX, topY + 0.6, faucetZ);
            modGroup.add(faucetBase);

            const faucetBody = new THREE.Mesh(
              new THREE.CylinderGeometry(2, 2.4, 18, 20),
              inoxMat
            );
            faucetBody.position.set(sinkCenterX, topY + 10, faucetZ);
            modGroup.add(faucetBody);

            const spoutCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(sinkCenterX, topY + 17, faucetZ),
              new THREE.Vector3(sinkCenterX, topY + 23, faucetZ),
              new THREE.Vector3(sinkCenterX, topY + 23, faucetZ + 5),
              new THREE.Vector3(sinkCenterX, topY + 19, faucetZ + 10),
              new THREE.Vector3(sinkCenterX, topY + 12, faucetZ + 10),
              new THREE.Vector3(sinkCenterX, topY + 10, faucetZ + 10),
            ]);
            const spout = new THREE.Mesh(
              new THREE.TubeGeometry(spoutCurve, 32, 1.3, 12, false),
              inoxMat
            );
            modGroup.add(spout);
          } else if (mod.baseType === 'CooktopUnit') {
            // Ceramic glass induction hob
            const hobGeo = new THREE.BoxGeometry(width - 6, 0.6, 50);
            const hobMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1, metalness: 0.9 });
            const hobMesh = new THREE.Mesh(hobGeo, hobMat);
            hobMesh.position.set(width / 2, baseH + worktopThk + 0.3, depth / 2 + 1);
            modGroup.add(hobMesh);
          }

          // --- 2B. BACKSPLASH PANEL (Unified via backsplashEngine at layout level) ---
          if (mod.hasHiddenBacksplashNiche && !isTall && !isFiller && !isEndPanel) {
            const nicheD = NICHE_BACKSPLASH_STANDARDS.depthCm; // 15 cm
            const outletBandH = NICHE_BACKSPLASH_STANDARDS.outletBandHeightCm; // 18 cm
            const nicheH = Math.max(16, clearanceH - outletBandH);
            const nicheBox = new THREE.Mesh(
              new THREE.BoxGeometry(Math.max(10, width - 0.4), nicheH, nicheD),
              carcassMat
            );
            nicheBox.position.set(width / 2, topY + outletBandH + nicheH / 2, nicheD / 2);
            modGroup.add(nicheBox);

            if (!modDoorsHidden) {
              const nicheDoor = new THREE.Mesh(
                new THREE.BoxGeometry(Math.max(10, width - 0.6), nicheH - 0.4, doorThk),
                currentFrontMat
              );
              nicheDoor.position.set(width / 2, topY + outletBandH + nicheH / 2, nicheD + doorThk / 2);
              modGroup.add(nicheDoor);
            }
          }

          // --- 3. UPPER WALL CABINET (suspended at +145.8cm) ---
          if (mod.wallType && mod.wallType !== 'None') {
            const wallH = mod.wallHeightCm || 72;
            const wallD = mod.wallDepthCm || 35;
            const hasCornerBridge = addCornerWallBridge && moduleIndex === 0;
            const wallOffset = hasCornerBridge && !reverseModuleOrder
              ? KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm
              : 0;
            const wallEndOffset = hasCornerBridge && reverseModuleOrder
              ? KITCHEN_PRODUCTION_STANDARDS.cornerWallBridgeWidthCm
              : 0;
            const wallEndLimit = modulesList.reduce((total, item) => total + item.widthCm, 0)
              - wallCabinetEndClearanceCm;
            const wallStart = currentX + wallOffset;
            const wallWidth = Math.max(0, Math.min(width - wallOffset - wallEndOffset, wallEndLimit - wallStart));
            if (wallWidth > 0) {
              const isGlass = mod.wallType === 'GlassCabinet';
              const isOpenWall = mod.wallType === 'OpenShelfWall';

              addHollowWallCarcass(modGroup, wallWidth, wallH, wallD, wallBot, wallOffset, carcassMat, !isSoftwareGl.current);
              const innerW = Math.max(4, wallWidth - 3.6);
              const shelfD = Math.max(4, wallD - 3);
              const hasWallPartition =
                wallWidth >= 80 &&
                mod.wallType !== 'LiftUp' &&
                mod.wallType !== 'WallCorner' &&
                mod.wallType !== 'HoodIntegrated';

              if (hasWallPartition) {
                const partMesh = new THREE.Mesh(
                  new THREE.BoxGeometry(1.8, Math.max(2, wallH - 3.6), shelfD),
                  carcassMat
                );
                partMesh.position.set(wallOffset + wallWidth / 2, wallBot + wallH / 2, wallD / 2);
                modGroup.add(partMesh);
              }

              const addPartitionedShelf = (shY: number, shThk: number, mat: THREE.Material, edgeMat?: THREE.Material) => {
                if (hasWallPartition) {
                  const bayW = Math.max(2, (wallWidth - 5.4) / 2);
                  [wallOffset + 1.8 + bayW / 2, wallOffset + wallWidth - 1.8 - bayW / 2].forEach((bx) => {
                    const sh = new THREE.Mesh(new THREE.BoxGeometry(bayW, shThk, shelfD), mat);
                    sh.position.set(bx, shY, wallD / 2);
                    modGroup.add(sh);
                    if (edgeMat) {
                      const trim = new THREE.Mesh(new THREE.BoxGeometry(bayW, shThk + 0.1, 0.8), edgeMat);
                      trim.position.set(bx, shY, wallD - 1.6);
                      modGroup.add(trim);
                    }
                  });
                } else {
                  const sh = new THREE.Mesh(new THREE.BoxGeometry(innerW, shThk, shelfD), mat);
                  sh.position.set(wallOffset + wallWidth / 2, shY, wallD / 2);
                  modGroup.add(sh);
                  if (edgeMat) {
                    const trim = new THREE.Mesh(new THREE.BoxGeometry(innerW, shThk + 0.1, 0.8), edgeMat);
                    trim.position.set(wallOffset + wallWidth / 2, shY, wallD - 1.6);
                    modGroup.add(trim);
                  }
                }
              };

              if (isOpenWall) {
                if (wallH >= 65) {
                  const sStep = (wallH - 3.6) / 3;
                  [1, 2].forEach((idx) => {
                    addPartitionedShelf(wallBot + 1.8 + idx * sStep, 1.8, currentFrontMat);
                  });
                } else {
                  addPartitionedShelf(wallBot + wallH / 2, 1.8, currentFrontMat);
                }
              } else if (isGlass) {
                const sCount = wallH >= 55 ? 2 : 1;
                const sStep = (wallH - 3.6) / (sCount + 1);
                for (let si = 1; si <= sCount; si += 1) {
                  addPartitionedShelf(wallBot + 1.8 + si * sStep, 0.6, glassMat, aluBlackMat);
                }
              } else if (mod.wallType === 'HoodIntegrated') {
                // Integrated Hood: Extractor hood unit box + duct + upper shelf
                const hoodBoxW = Math.min(52, innerW - 2);
                const hoodBoxH = 22;
                const hoodBoxD = Math.min(26, wallD - 4);
                const hoodMesh = new THREE.Mesh(new THREE.BoxGeometry(hoodBoxW, hoodBoxH, hoodBoxD), inoxMat);
                hoodMesh.position.set(wallOffset + wallWidth / 2, wallBot + 1.8 + hoodBoxH / 2, wallD / 2);
                const ductH = Math.max(10, wallH - hoodBoxH - 3.6);
                const duct = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, ductH, 16), inoxMat);
                duct.position.set(wallOffset + wallWidth / 2, wallBot + 1.8 + hoodBoxH + ductH / 2, wallD / 2);
                const upperShelf = new THREE.Mesh(new THREE.BoxGeometry(innerW, 1.8, shelfD), carcassMat);
                upperShelf.position.set(wallOffset + wallWidth / 2, wallBot + 1.8 + hoodBoxH + 4, wallD / 2);
                modGroup.add(hoodMesh, duct, upperShelf);
              } else if (mod.wallType === 'LiftUp') {
                // LiftUp: shelves and Aventos lift arm mechanisms on inner side walls
                const sCount = wallH >= 55 ? 2 : 1;
                const sStep = (wallH - 3.6) / (sCount + 1);
                for (let si = 1; si <= sCount; si += 1) {
                  addPartitionedShelf(wallBot + 1.8 + si * sStep, 1.8, carcassMat);
                }
                const mechGeo = new THREE.BoxGeometry(2.0, 10, 8);
                const lMech = new THREE.Mesh(mechGeo, handleMat);
                lMech.position.set(wallOffset + 2.8, wallBot + wallH / 2, wallD - 6);
                const rMech = new THREE.Mesh(mechGeo, handleMat);
                rMech.position.set(wallOffset + wallWidth - 2.8, wallBot + wallH / 2, wallD - 6);
                modGroup.add(lMech, rMech);
              } else {
                // StandardDoor / PocketDoors / WallCorner: shelves dividing compartments
                const sCount = wallH >= 55 ? 2 : 1;
                const sStep = (wallH - 3.6) / (sCount + 1);
                for (let si = 1; si <= sCount; si += 1) {
                  addPartitionedShelf(wallBot + 1.8 + si * sStep, 1.8, carcassMat);
                }
                if (mod.wallType === 'PocketDoors') {
                  // Side pocket channel guides
                  const guideGeo = new THREE.BoxGeometry(1.6, Math.max(4, wallH - 3.6), Math.max(4, wallD - 2));
                  const lGuide = new THREE.Mesh(guideGeo, handleMat);
                  lGuide.position.set(wallOffset + 2.6, wallBot + wallH / 2, wallD / 2);
                  const rGuide = new THREE.Mesh(guideGeo, handleMat);
                  rGuide.position.set(wallOffset + wallWidth - 2.6, wallBot + wallH / 2, wallD / 2);
                  modGroup.add(lGuide, rGuide);
                }
              }

              const wallDoorWidth = Math.max(0, wallWidth - 0.4);
              const modHandle = mod.handle ?? globalHandle;
              const wallGolaOffset = modHandle === 'GolaProfile' ? 2.2 : 0;
              if (!isOpenWall && !modDoorsHidden) {
                if (mod.wallType === 'LiftUp') {
                  const lowerH = Math.max(8, (wallH - 0.6) / 2 - wallGolaOffset);
                  const upperH = Math.max(8, (wallH - 0.6) / 2);
                  const lowerPivot = new THREE.Group();
                  lowerPivot.position.set(wallOffset, wallBot + wallGolaOffset + lowerH, wallD + doorThk / 2);
                  if (modDoorsOpen) lowerPivot.rotation.x = -Math.PI * 0.25;
                  addStyledDoorFront(
                    lowerPivot,
                    modStyle,
                    wallWidth / 2,
                    -lowerH / 2,
                    0,
                    wallDoorWidth,
                    lowerH,
                    doorThk,
                    currentFrontMat,
                    currentGlassFrameMat,
                    carcassMat,
                    glassMat
                  );
                  addKitchenHandle(
                    lowerPivot,
                    modHandle,
                    'horizontal',
                    wallWidth / 2,
                    -lowerH + 1.1,
                    1.3,
                    wallDoorWidth,
                    lowerH,
                    handleMat,
                    golaMat,
                    wallWidth / 2,
                    -lowerH / 2
                  );
                  const upperPivot = new THREE.Group();
                  upperPivot.position.set(wallOffset, wallBot + wallH, wallD + doorThk / 2);
                  if (modDoorsOpen) upperPivot.rotation.x = -Math.PI * 0.22;
                  addStyledDoorFront(
                    upperPivot,
                    modStyle,
                    wallWidth / 2,
                    -upperH / 2,
                    0,
                    wallDoorWidth,
                    upperH,
                    doorThk,
                    currentFrontMat,
                    currentGlassFrameMat,
                    carcassMat,
                    glassMat
                  );
                  modGroup.add(lowerPivot, upperPivot);
                } else {
                  const isWallDouble = wallWidth >= 80 && mod.wallType !== 'WallCorner';
                  const isPocket = mod.wallType === 'PocketDoors';
                  const wallDoorH = Math.max(10, wallH - 0.4 - wallGolaOffset);
                  const wallDoorCenterY = wallBot + wallGolaOffset + wallDoorH / 2;
                  const wallOrient = getEffectiveHandleOrientation(modHandle, 'wall_door');

                  if (isWallDouble) {
                    const leafW = wallWidth / 2 - 0.3;
                    const lCX = leafW / 2 + 0.1;
                    const rCX = -leafW / 2 - 0.1;
                    const lPivot = new THREE.Group();
                    lPivot.position.set(
                      wallOffset + (isPocket && modDoorsOpen ? 2.6 : 0),
                      0,
                      wallD + doorThk / 2 - (isPocket && modDoorsOpen ? wallD * 0.55 : 0)
                    );
                    if (modDoorsOpen) lPivot.rotation.y = isPocket ? Math.PI * 0.48 : -Math.PI * 0.42;
                    addStyledDoorFront(
                      lPivot,
                      isGlass ? 'FramedGlass' : modStyle,
                      lCX,
                      wallDoorCenterY,
                      0,
                      leafW,
                      wallDoorH,
                      doorThk,
                      currentFrontMat,
                      currentGlassFrameMat,
                      carcassMat,
                      glassMat
                    );
                    const rPivot = new THREE.Group();
                    rPivot.position.set(
                      wallOffset + wallWidth - (isPocket && modDoorsOpen ? 2.6 : 0),
                      0,
                      wallD + doorThk / 2 - (isPocket && modDoorsOpen ? wallD * 0.55 : 0)
                    );
                    if (modDoorsOpen) rPivot.rotation.y = isPocket ? -Math.PI * 0.48 : Math.PI * 0.42;
                    addStyledDoorFront(
                      rPivot,
                      isGlass ? 'FramedGlass' : modStyle,
                      rCX,
                      wallDoorCenterY,
                      0,
                      leafW,
                      wallDoorH,
                      doorThk,
                      currentFrontMat,
                      currentGlassFrameMat,
                      carcassMat,
                      glassMat
                    );
                    const hTargetY = wallOrient === 'horizontal' ? wallBot + wallGolaOffset + 1.1 : wallBot + wallGolaOffset + 14;
                    addKitchenHandle(
                      lPivot,
                      modHandle,
                      wallOrient,
                      wallOrient === 'horizontal' ? lCX : leafW - (isGlass ? 1.6 : 3.0),
                      hTargetY,
                      1.3,
                      leafW,
                      wallDoorH,
                      handleMat,
                      golaMat,
                      lCX,
                      wallDoorCenterY
                    );
                    addKitchenHandle(
                      rPivot,
                      modHandle,
                      wallOrient,
                      wallOrient === 'horizontal' ? rCX : -leafW + (isGlass ? 1.6 : 3.0),
                      hTargetY,
                      1.3,
                      leafW,
                      wallDoorH,
                      handleMat,
                      golaMat,
                      rCX,
                      wallDoorCenterY
                    );
                    modGroup.add(lPivot, rPivot);
                  } else {
                    const wallDoorCenterX = wallWidth / 2;
                    const singleWallPivot = new THREE.Group();
                    singleWallPivot.position.set(
                      wallOffset + (isPocket && modDoorsOpen ? 2.6 : 0),
                      0,
                      wallD + doorThk / 2 - (isPocket && modDoorsOpen ? wallD * 0.55 : 0)
                    );
                    if (modDoorsOpen) singleWallPivot.rotation.y = isPocket ? Math.PI * 0.48 : -Math.PI * 0.42;
                    addStyledDoorFront(
                      singleWallPivot,
                      isGlass ? 'FramedGlass' : modStyle,
                      wallDoorCenterX,
                      wallDoorCenterY,
                      0,
                      wallDoorWidth,
                      wallDoorH,
                      doorThk,
                      currentFrontMat,
                      currentGlassFrameMat,
                      carcassMat,
                      glassMat
                    );
                    const hTargetY = wallOrient === 'horizontal' ? wallBot + wallGolaOffset + 1.1 : wallBot + wallGolaOffset + 14;
                    addKitchenHandle(
                      singleWallPivot,
                      modHandle,
                      wallOrient,
                      wallOrient === 'horizontal' ? wallDoorCenterX : wallWidth - (isGlass ? 1.6 : 3.5),
                      hTargetY,
                      1.3,
                      wallDoorWidth,
                      wallDoorH,
                      handleMat,
                      golaMat,
                      wallDoorCenterX,
                      wallDoorCenterY
                    );
                    modGroup.add(singleWallPivot);
                  }
                }
              }

              if (mod.hasLedStrip) {
                const ledGeo = new THREE.BoxGeometry(Math.max(0, wallWidth - 4), 1.2, 2.5);
                const ledMesh = new THREE.Mesh(ledGeo, ledGlowMat);
                ledMesh.position.set(wallOffset + wallWidth / 2, wallBot - 0.6, wallD / 2);
                modGroup.add(ledMesh);

                const underCabinetLight = new THREE.PointLight(0xffeedd, 1.2, 160, 2);
                underCabinetLight.position.set(wallOffset + wallWidth / 2, wallBot - 3, wallD / 2);
                modGroup.add(underCabinetLight);
              }

              // TOPBOX W5 above wall unit
              const wallTopY = wallBot + wallH;
              const topBoxH = topBoxEnabled ? ceilingHeightCm - wallTopY - RULES_CONFIG.ceiling.topBoxGapCm : 0;
              if (topBoxEnabled && topBoxH >= RULES_CONFIG.ceiling.minTopBoxHeightCm) {
                addHollowWallCarcass(modGroup, wallWidth, topBoxH, wallD, wallTopY, wallOffset, carcassMat, !isSoftwareGl.current);
                if (topBoxH >= 45) {
                  const tbShelf = new THREE.Mesh(new THREE.BoxGeometry(Math.max(2, wallWidth - 3.6), 1.8, Math.max(4, wallD - 3)), carcassMat);
                  tbShelf.position.set(wallOffset + wallWidth / 2, wallTopY + topBoxH / 2, wallD / 2);
                  modGroup.add(tbShelf);
                }
                if (wallWidth >= 80) {
                  const tbDiv = new THREE.Mesh(new THREE.BoxGeometry(1.8, Math.max(2, topBoxH - 3.6), Math.max(4, wallD - 3)), carcassMat);
                  tbDiv.position.set(wallOffset + wallWidth / 2, wallTopY + topBoxH / 2, wallD / 2);
                  modGroup.add(tbDiv);
                }
                if (!modDoorsHidden) {
                  const tbPivot = new THREE.Group();
                  tbPivot.position.set(wallOffset, wallTopY + topBoxH, wallD + doorThk / 2);
                  if (modDoorsOpen) tbPivot.rotation.x = -Math.PI * 0.25;
                  addStyledDoorFront(
                    tbPivot,
                    modStyle,
                    wallWidth / 2,
                    -topBoxH / 2,
                    0,
                    wallDoorWidth,
                    topBoxH - 0.4,
                    doorThk,
                    currentFrontMat,
                    currentGlassFrameMat,
                    carcassMat,
                    glassMat
                  );
                  modGroup.add(tbPivot);
                }
              }

              // CORNICE F3
              if (corniceEnabled) {
                const cY = topBoxEnabled && topBoxH >= RULES_CONFIG.ceiling.minTopBoxHeightCm ? ceilingHeightCm - 0.3 : wallTopY;
                const cornice = new THREE.Mesh(new THREE.BoxGeometry(wallWidth, 8, wallD + 3), currentFrontMat);
                cornice.position.set(wallOffset + wallWidth / 2, cY + 4, (wallD + 3) / 2);
                modGroup.add(cornice);
              }
            }
          }
        }

        // --- 4. PLINTH ---
        const plinthSetback = plinthVariant === 'flush' ? 0 : 5;
        const modulePlinthH = isTall
          ? KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm
          : plinthH;
        const plinthGeo = new THREE.BoxGeometry(width, modulePlinthH, 1.8);
        const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
        plinthMesh.position.set(width / 2, modulePlinthH / 2, depth - plinthSetback);
        modGroup.add(plinthMesh);

        if ((mod.baseType === 'TallFridge' || plinthVariant === 'inset_grille') && !isFiller && !isEndPanel) {
          const grille = new THREE.Mesh(new THREE.BoxGeometry(Math.max(10, width - 10), 4, 2.1), inoxMat);
          grille.position.set(width / 2, modulePlinthH / 2, depth - plinthSetback + 0.3);
          modGroup.add(grille);
        }

        runGroup.add(modGroup);
        currentX += width;
      });

      kitchenGroup.add(runGroup);
      return currentX;
    };

    let totalRunALength = 0;
    const countertopTopYCm = 82 + worktopThicknessCm;
    const wallBottomYCm = countertopTopYCm + 60;

    // Build Layout according to shape (Straight, L-Shape, U-Shape)
    if (layoutShape === 'Straight') {
      totalRunALength = buildRun(modulesA, 0, 0, 0);
      kitchenGroup.add(
        buildBacksplashMeshes(
          {
            layoutShape: 'Straight',
            wallALengthCm: totalRunALength,
            countertopTopYCm,
            wallBottomYCm,
            ceilingHeightCm,
            backsplashMode,
          },
          backsplashMat,
          !isSoftwareGl.current
        )
      );
      if (controlsRef.current) {
        controlsRef.current.target.set(totalRunALength / 2, 85, islands.length ? 70 : -28);
      }
    } else if (layoutShape === 'LShape') {
      totalRunALength = buildRun(modulesA, 0, 0, 0, false);
      const cornerDepth = KITCHEN_PRODUCTION_STANDARDS.wallDepthCm;
      const runBLength = buildRun(modulesB, totalRunALength, cornerDepth, -Math.PI / 2, true);
      kitchenGroup.add(
        buildBacksplashMeshes(
          {
            layoutShape: 'LShape',
            wallALengthCm: totalRunALength,
            wallBLengthCm: cornerDepth + runBLength,
            countertopTopYCm,
            wallBottomYCm,
            ceilingHeightCm,
            backsplashMode,
          },
          backsplashMat,
          !isSoftwareGl.current
        )
      );

      const postSize = KITCHEN_PRODUCTION_STANDARDS.cornerPostSizeCm;
      const cornerPost = new THREE.Mesh(
        new THREE.BoxGeometry(postSize, KITCHEN_PRODUCTION_STANDARDS.baseCarcassHeightCm, postSize),
        carcassMat
      );
      cornerPost.position.set(
        totalRunALength - postSize / 2,
        KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm
          + KITCHEN_PRODUCTION_STANDARDS.baseCarcassHeightCm / 2,
        cornerDepth - postSize / 2
      );
      cornerPost.castShadow = !isSoftwareGl.current;
      kitchenGroup.add(cornerPost);

      if (controlsRef.current) {
        controlsRef.current.target.set(totalRunALength / 2, 85, 60);
      }
    } else if (layoutShape === 'UShape') {
      const runBLength = modulesB.reduce((total, module) => total + module.widthCm, 0);
      const runCLength = modulesC.reduce((total, module) => total + module.widthCm, 0);
      const worktopDepth = KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;
      const cornerWallBridgeExtensionCm = worktopDepth - KITCHEN_PRODUCTION_STANDARDS.wallDepthCm;
      buildRun(modulesB, 0, runBLength + worktopDepth, Math.PI / 2, true, 0, true, cornerWallBridgeExtensionCm);
      totalRunALength = buildRun(modulesA, 0, 0, 0, false, KITCHEN_PRODUCTION_STANDARDS.wallDepthCm);
      buildRun(modulesC, totalRunALength, worktopDepth, -Math.PI / 2, true, 0, false, cornerWallBridgeExtensionCm);
      kitchenGroup.add(
        buildBacksplashMeshes(
          {
            layoutShape: 'UShape',
            wallALengthCm: totalRunALength,
            wallBLengthCm: worktopDepth + runBLength,
            wallCLengthCm: worktopDepth + runCLength,
            countertopTopYCm,
            wallBottomYCm,
            ceilingHeightCm,
            backsplashMode,
          },
          backsplashMat,
          !isSoftwareGl.current
        )
      );

      if (controlsRef.current) {
        const runCLength = modulesC.reduce((total, module) => total + module.widthCm, 0);
        const frameKey = `${layoutShape}:${totalRunALength}:${runBLength}:${runCLength}:${islands.length}`;
        if (lastCameraFrameKeyRef.current !== frameKey) {
          const camera = cameraRef.current;
          if (camera) {
            const bounds = new THREE.Box3().setFromObject(kitchenGroup);
            const size = bounds.getSize(new THREE.Vector3());
            const center = bounds.getCenter(new THREE.Vector3());
            const verticalFov = THREE.MathUtils.degToRad(camera.fov);
            const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * camera.aspect);
            const fitDistance = Math.max(
              size.y / (2 * Math.tan(verticalFov / 2)),
              size.x / (2 * Math.tan(horizontalFov / 2)),
              size.z / (2 * Math.tan(horizontalFov / 2))
            ) * 1.2;
            const cameraDirection = new THREE.Vector3(1, 0.72, 1).normalize();
            controlsRef.current.target.copy(center);
            camera.position.copy(center).addScaledVector(cameraDirection, fitDistance);
            controlsRef.current.update();
          }
          lastCameraFrameKeyRef.current = frameKey;
        }
      }
    } else {
      lastCameraFrameKeyRef.current = null;
    }

    // Build Islands / Peninsulas (I1 / I2)
    let islandCursorZ = KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm;
    islands.forEach((isl) => {
      const islGroup = new THREE.Group();
      islGroup.userData.moduleId = isl.id;
      const isSelected = isl.id === selectedId;
      const islMat = getFrontMaterial(isl.material, isSelected);
      const carcassMat = getCarcassMaterial(isl.carcassMaterial ?? carcassMaterial);
      const islStyle = isl.frontStyle ?? globalDoorStyle;
      const plinthH = plinthHeightCm;
      const overhangCm = isl.seatingSide === 'back' ? isl.seatingOverhangCm : 0;
      const bodyDepth = Math.max(40, isl.depthCm - overhangCm);
      const carcassH = isl.heightCm - plinthH;
      const islZ = islandCursorZ + isl.walkwayClearanceCm;
      const islX = Math.max(0, (totalRunALength - isl.lengthCm) / 2);
      islandCursorZ = islZ + isl.depthCm;

      islGroup.position.set(islX, 0, islZ);

      // Plinth
      const plinthMesh = new THREE.Mesh(new THREE.BoxGeometry(isl.lengthCm - 6, plinthH, bodyDepth - 6), plinthMat);
      plinthMesh.position.set(isl.lengthCm / 2, plinthH / 2, bodyDepth / 2);
      islGroup.add(plinthMesh);

      // Main island carcass
      const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(isl.lengthCm - 3.6, carcassH, bodyDepth), carcassMat);
      bodyMesh.position.set(isl.lengthCm / 2, plinthH + carcassH / 2, bodyDepth / 2);
      bodyMesh.castShadow = !isSoftwareGl.current;
      bodyMesh.receiveShadow = !isSoftwareGl.current;
      islGroup.add(bodyMesh);

      // Front & Back styled fronts (with Fluted support for K07)
      addStyledDoorFront(
        islGroup,
        islStyle,
        isl.lengthCm / 2,
        plinthH + carcassH / 2,
        -0.9,
        isl.lengthCm - 3.6,
        carcassH - 0.4,
        1.8,
        islMat,
        aluBlackMat,
        carcassMat,
        glassMat
      );
      addStyledDoorFront(
        islGroup,
        islStyle,
        isl.lengthCm / 2,
        plinthH + carcassH / 2,
        bodyDepth + 0.9,
        isl.lengthCm - 3.6,
        carcassH - 0.4,
        1.8,
        islMat,
        aluBlackMat,
        carcassMat,
        glassMat
      );

      // Top worktop slab spanning full isl.depthCm (including seating overhang)
      const wtMesh = new THREE.Mesh(
        new THREE.BoxGeometry(isl.lengthCm, worktopThicknessCm, isl.depthCm),
        worktopMat
      );
      wtMesh.position.set(isl.lengthCm / 2, isl.heightCm + worktopThicknessCm / 2, isl.depthCm / 2);
      wtMesh.castShadow = !isSoftwareGl.current;
      wtMesh.receiveShadow = !isSoftwareGl.current;
      islGroup.add(wtMesh);

      // Waterfall side legs (left / right / both)
      if (isl.waterfall === 'left' || isl.waterfall === 'both') {
        const legL = new THREE.Mesh(
          new THREE.BoxGeometry(worktopThicknessCm, isl.heightCm + worktopThicknessCm, isl.depthCm),
          worktopMat
        );
        legL.position.set(worktopThicknessCm / 2, (isl.heightCm + worktopThicknessCm) / 2, isl.depthCm / 2);
        islGroup.add(legL);
      }
      if (isl.waterfall === 'right' || isl.waterfall === 'both') {
        const legR = new THREE.Mesh(
          new THREE.BoxGeometry(worktopThicknessCm, isl.heightCm + worktopThicknessCm, isl.depthCm),
          worktopMat
        );
        legR.position.set(isl.lengthCm - worktopThicknessCm / 2, (isl.heightCm + worktopThicknessCm) / 2, isl.depthCm / 2);
        islGroup.add(legR);
      }

      // Seating overhang support brackets
      if (overhangCm > 20) {
        [0.25, 0.5, 0.75].forEach((f) => {
          const bracket = new THREE.Mesh(new THREE.BoxGeometry(3, 1.5, overhangCm - 4), inoxMat);
          bracket.position.set(isl.lengthCm * f, isl.heightCm - 1, bodyDepth + (overhangCm - 4) / 2);
          islGroup.add(bracket);
        });
      }

      // Side open shelf / Wine rack end unit (I3)
      if (isl.hasSideOpenShelf || isl.hasWineRack) {
        const endCubby = new THREE.Mesh(new THREE.BoxGeometry(35, carcassH - 4, bodyDepth - 4), carcassMat);
        endCubby.position.set(-17.5, plinthH + carcassH / 2, bodyDepth / 2);
        islGroup.add(endCubby);
        if (isl.hasWineRack) {
          for (let r = 1; r <= 3; r++) {
            const shelf = new THREE.Mesh(new THREE.BoxGeometry(34, 1.8, bodyDepth - 6), islMat);
            shelf.position.set(-17.5, plinthH + (carcassH * r) / 4, bodyDepth / 2);
            islGroup.add(shelf);
          }
        }
      }

      // Island Fixture (Hob / Sink)
      const topSurfY = isl.heightCm + worktopThicknessCm;
      if (isl.fixture === 'hob') {
        const hob = new THREE.Mesh(
          new THREE.BoxGeometry(75, 0.6, 50),
          new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1, metalness: 0.9 })
        );
        hob.position.set(isl.lengthCm / 2, topSurfY + 0.3, bodyDepth / 2);
        islGroup.add(hob);
      } else if (isl.fixture === 'sink') {
        const sinkRim = new THREE.Mesh(new THREE.BoxGeometry(76, 0.4, 48), inoxMat);
        sinkRim.position.set(isl.lengthCm / 2, topSurfY + 0.2, bodyDepth / 2);
        const basin = new THREE.Mesh(new THREE.BoxGeometry(68, 16, 40), basinMat);
        basin.position.set(isl.lengthCm / 2, topSurfY - 8, bodyDepth / 2);
        const tap = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2, 22, 16), inoxMat);
        tap.position.set(isl.lengthCm / 2, topSurfY + 11, bodyDepth / 2 - 20);
        islGroup.add(sinkRim, basin, tap);
      }

      // Ceiling-suspended Island Cylinder Hood (HOOD_ISLAND_CYLINDER)
      if (isl.hoodType === 'island_cylinder') {
        const hoodBottomY = topSurfY + 75;
        const hoodDrumH = 42;
        const chimneyH = Math.max(20, ceilingHeightCm - (hoodBottomY + hoodDrumH));
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, hoodDrumH, 32), inoxMat);
        drum.position.set(isl.lengthCm / 2, hoodBottomY + hoodDrumH / 2, bodyDepth / 2);
        const chimney = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, chimneyH, 24), inoxMat);
        chimney.position.set(isl.lengthCm / 2, hoodBottomY + hoodDrumH + chimneyH / 2, bodyDepth / 2);
        islGroup.add(drum, chimney);
      }

      kitchenGroup.add(islGroup);
    });

    applyEdgedFacesToGroup(kitchenGroup, edgedFacesRef.current);
  }, [
    canonicalParts,
    layoutShape,
    modulesA,
    modulesB,
    modulesC,
    islands,
    selectedId,
    plinthHeightCm,
    plinthVariant,
    worktopThicknessCm,
    worktopMaterial,
    backsplashMode,
    ceilingHeightCm,
    topBoxEnabled,
    corniceEnabled,
    carcassMaterial,
    globalHandle,
    globalGolaConfig,
    globalDoorStyle,
    effectiveDoorsOpen,
    effectiveDoorsHidden,
    retryCount,
  ]);

  // Toggle Edged Faces polygon lines without rebuilding cabinet meshes
  useEffect(() => {
    const kitchenGroup = kitchenGroupRef.current;
    if (!kitchenGroup) return;
    applyEdgedFacesToGroup(kitchenGroup, edgedFaces);
  }, [edgedFaces, retryCount]);

  // Camera preset handler
  const setCameraPreset = (preset: 'isometric' | 'front' | 'top' | 'side') => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    setActiveCamPreset(preset);
    const target = controls.target;

    switch (preset) {
      case 'front':
        camera.position.set(target.x, target.y + 10, target.z + 320);
        break;
      case 'top':
        camera.position.set(target.x, target.y + 360, target.z + 0.1);
        break;
      case 'side':
        camera.position.set(target.x + 360, target.y + 10, target.z);
        break;
      case 'isometric':
      default:
        camera.position.set(target.x + 200, target.y + 160, target.z + 240);
        break;
    }
    controls.update();
  };

  const trackTimer = (fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      if (isMountedRef.current) fn();
    }, ms);
    timersRef.current.add(timer);
  };

  const handleExport3dImage = async () => {
    // 1. Çzgjidh automatikisht modulin aktiv për pastërti maksimale pa konture selektimi për AI
    if (selectedId !== null) {
      onSelectModule(null);
    }

    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera || glError || contextLost || isExportingImage) return;

    setIsExportingImage(true);
    setImageExportNotice(null);
    try {
      const captured = await runWithoutSelectionHighlight(scene, () =>
        captureThreeCanvasImage({
          renderer,
          scene,
          camera,
          targetWidthPx: isFullscreen ? 3840 : 1920,
          format: 'png',
          transparentBackground: exportTransparent,
          hideHelpers: true,
          isSoftwareGl: isSoftwareGl.current,
        })
      );
      if (!isMountedRef.current) return;
      const filename = buildThreeExportFilename('Kuzhina_3D_Perspektiva', 'png', exportTransparent);
      downloadImageBlob(captured.blob, filename, (t) => timersRef.current.add(t));
      setImageExportNotice({
        text: exportTransparent
          ? `Imazhi 3D PNG me sfond transparent (${captured.width}×${captured.height}) u shkarkua — moduli u çzgjodh për pastërti maksimale AI.`
          : `Imazhi 3D PNG (${captured.width}×${captured.height}) u shkarkua me sfond studioje — moduli u çzgjodh për pastërti maksimale AI.`,
      });
      trackTimer(() => setImageExportNotice(null), 4500);
    } catch (err) {
      if (isMountedRef.current) {
        setImageExportNotice({
          text: err instanceof Error ? err.message : 'Eksporti i imazhit 3D dështoi.',
          isError: true,
        });
        trackTimer(() => setImageExportNotice(null), 5000);
      }
    } finally {
      if (isMountedRef.current) setIsExportingImage(false);
    }
  };

  const handleCopy3dImage = async () => {
    // 1. Çzgjidh automatikisht modulin aktiv për pastërti maksimale pa konture selektimi për AI
    if (selectedId !== null) {
      onSelectModule(null);
    }

    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera || glError || contextLost || isExportingImage) return;

    setIsExportingImage(true);
    setImageExportNotice(null);
    try {
      const captured = await runWithoutSelectionHighlight(scene, () =>
        captureThreeCanvasImage({
          renderer,
          scene,
          camera,
          targetWidthPx: isFullscreen ? 3840 : 1920,
          format: 'png',
          transparentBackground: exportTransparent,
          hideHelpers: true,
          isSoftwareGl: isSoftwareGl.current,
        })
      );
      if (!isMountedRef.current) return;
      const ok = await copyImageBlobToClipboard(captured.blob);
      if (!isMountedRef.current) return;
      if (ok) {
        setCopiedImage(true);
        setImageExportNotice({
          text: exportTransparent
            ? `Imazhi 3D PNG me sfond transparent (${captured.width}×${captured.height}) u kopjua në clipboard — ngjite me Ctrl+V në Nano Banana / AI.`
            : `Imazhi 3D (${captured.width}×${captured.height}) u kopjua në clipboard — ngjite me Ctrl+V në Nano Banana / AI.`,
        });
        trackTimer(() => setCopiedImage(false), 2500);
        trackTimer(() => setImageExportNotice(null), 4500);
      } else {
        const filename = buildThreeExportFilename('Kuzhina_3D_Perspektiva', 'png', exportTransparent);
        downloadImageBlob(captured.blob, filename, (t) => timersRef.current.add(t));
        setImageExportNotice({
          text: 'Clipboard nuk mbështetet në këtë mjedis; imazhi PNG u shkarkua si skedar.',
        });
        trackTimer(() => setImageExportNotice(null), 4500);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setImageExportNotice({
          text: err instanceof Error ? err.message : 'Kopjimi i imazhit 3D dështoi.',
          isError: true,
        });
        trackTimer(() => setImageExportNotice(null), 5000);
      }
    } finally {
      if (isMountedRef.current) setIsExportingImage(false);
    }
  };

  useEffect(() => {
    const bridge = getMcpBridge();
    return bridge.setViewportCapturer(async (params) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera || glError || contextLost) {
        throw new Error('VIEWPORT_UNAVAILABLE: Skena 3D nuk është gati.');
      }
      const format = params.format ?? 'jpeg';
      const captured = await runWithoutSelectionHighlight(scene, () =>
        captureThreeCanvasImage({
          renderer,
          scene,
          camera,
          targetWidthPx: params.width ?? 1280,
          format,
          quality: params.quality ?? 0.85,
          transparentBackground: params.transparentBackground ?? false,
          hideHelpers: params.hideHelpers ?? true,
          isSoftwareGl: isSoftwareGl.current,
        })
      );
      const buffer = await captured.blob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const imageBase64 = btoa(binary);
      return {
        imageBase64,
        mimeType: format === 'png' ? 'image/png' : 'image/jpeg',
        format,
        width: captured.width,
        height: captured.height,
      };
    });
  }, [glError, contextLost]);

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[70] w-screen h-screen flex flex-col bg-zinc-950 rounded-none border-0 overflow-hidden shadow-2xl select-none'
          : 'flex flex-col h-full bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl relative select-none'
      }
    >
      {imageExportNotice && (
        <div
          role={imageExportNotice.isError ? 'alert' : 'status'}
          className={`px-4 py-1.5 text-xs border-b flex items-center justify-between gap-2 ${
            imageExportNotice.isError
              ? 'bg-red-950/80 border-red-800/70 text-red-200'
              : 'bg-emerald-950/70 border-emerald-800/60 text-emerald-200'
          }`}
        >
          <span>{imageExportNotice.text}</span>
          <button
            type="button"
            onClick={() => setImageExportNotice(null)}
            className="text-[11px] opacity-80 hover:opacity-100 underline"
          >
            Mbyll
          </button>
        </div>
      )}

      {/* WebGL Canvas Container */}
      <div className="flex-1 w-full h-full relative overflow-hidden">
        <div
          ref={mountRef}
          className="absolute inset-0 cursor-grab active:cursor-grabbing outline-none overflow-hidden"
        />
        <div className="absolute top-3 left-3 z-10 pointer-events-none hidden sm:flex items-center gap-2 text-[11px] font-medium text-zinc-200 bg-zinc-900/90 px-2.5 py-1 rounded-lg border border-zinc-700/60">
          <Box className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
          <span>Pamja 3D · {layoutShape}</span>
        </div>
        <UnifiedViewportHUD
          doorsHidden={effectiveDoorsHidden}
          onToggleDoorsHidden={toggleDoorsHidden}
          doorsOpen={effectiveDoorsOpen}
          onToggleDoorsOpen={toggleDoorsOpen}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid((v) => !v)}
          exportTransparent={exportTransparent}
          onToggleExportTransparent={() => setExportTransparent((v) => !v)}
          activeCamPreset={activeCamPreset}
          onSetCameraPreset={setCameraPreset}
          onResetCamera={() => setCameraPreset('isometric')}
          cameraFov={cameraFov}
          onChangeCameraFov={setCameraFov}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onOpenAiModal={() => setIsAiModalOpen(true)}
          onExportPng={handleExport3dImage}
          onCopyPng={handleCopy3dImage}
          isExportingImage={isExportingImage}
          copiedImage={copiedImage}
          disabledExport={contextLost}
          selectedId={selectedId}
          onDeselect={() => onSelectModule(null)}
        />
        {(glError || contextLost) && (
          <div
            role="alert"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/95 p-6 text-center"
          >
            <p className="text-sm font-semibold text-zinc-100">
              {contextLost ? 'Konteksti WebGL u ndërpre përkohësisht' : 'Pamja 3D nuk u ngarkua'}
            </p>
            <p className="max-w-sm text-xs text-zinc-400">
              {contextLost
                ? 'Shfletuesi ose drajveri grafik rivendosi kontekstin 3D. Klikoni për ta ringarkuar skenën.'
                : 'WebGL nuk është i disponueshëm në këtë panel (shpesh shkak është drajveri i GPU-së ose akselerimi harduerik i çaktivizuar). Pamjet 2D funksionojnë normalisht.'}
            </p>
            {glError && (
              <p className="max-w-sm break-words font-mono text-[11px] text-zinc-400">{glError}</p>
            )}
            <button
              type="button"
              onClick={handleRetry}
              className="px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg border border-zinc-700"
            >
              Provo përsëri
            </button>
          </div>
        )}
      </div>

      {/* 3D Viewport Footer Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-t border-zinc-800 text-xs text-zinc-400">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
            <span className="w-2 h-2 rounded-sm bg-blue-500"></span>
            <span>Baza 82cm</span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
            <span className="w-2 h-2 rounded-sm bg-amber-400"></span>
            <span>Banak 3.8cm</span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
            <span className="w-2 h-2 rounded-sm bg-sky-400"></span>
            <span>Hapësirë 60cm</span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
            <span className="w-2 h-2 rounded-sm bg-indigo-500"></span>
            <span>Të Sipërme 72cm</span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          <span>Studio 3-Point Lighting · PBR Shading · ACES Filmic Tone Mapping</span>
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


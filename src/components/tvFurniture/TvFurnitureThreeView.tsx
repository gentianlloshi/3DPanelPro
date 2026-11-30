/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CABINET_MATERIALS } from '../../types/kitchen';
import {
  TV_FURNITURE_PRODUCTION_STANDARDS,
  TV_SCREEN_DIMENSIONS_CM,
  TvFurnitureConfig,
  computeTvScreenBounds,
} from '../../types/tvFurniture';
import { createUnifiedHandle3D } from '../../services/unifiedHandleGeometry';
import { useWebglGuard } from '../../hooks/useWebglGuard';
import { detectSoftwareGl, disposeThreeSubtree } from '../../utils/webglUtils';
import { applyEdgedFacesToGroup, removeEdgedFacesFromGroup } from '../../utils/threeEdgedFaces';
import {
  buildThreeExportFilename,
  captureThreeCanvasImage,
  copyImageBlobToClipboard,
  downloadImageBlob,
  runWithoutSelectionHighlight,
} from '../../utils/webglImageExport';
import { Box } from 'lucide-react';
import { AiPromptExportModal } from '../preview/AiPromptExportModal';
import { UnifiedViewportHUD, type ViewportCameraPreset } from '../shared/UnifiedViewportHUD';
import { useLrgxRoomContext3D } from '../lrgx/useLrgxRoomContext3D';
import { useViewportFullscreen } from '../../hooks/useViewportFullscreen';

interface TvFurnitureThreeViewProps {
  config: TvFurnitureConfig;
  selectedBayId: string | null;
  onSelectBay: (id: string | null) => void;
  doorsHidden?: boolean;
  doorsOpen?: boolean;
  onToggleDoorsHidden?: (next: boolean) => void;
  onToggleDoorsOpen?: (next: boolean) => void;
  ambientIntensity?: number;
  edgedFaces?: boolean;
}

export const TvFurnitureThreeView: React.FC<TvFurnitureThreeViewProps> = ({
  config,
  selectedBayId,
  onSelectBay,
  doorsHidden,
  doorsOpen,
  onToggleDoorsHidden,
  onToggleDoorsOpen,
  ambientIntensity = 0.95,
  edgedFaces = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { wrapperRef, isFullscreen, toggleFullscreen } = useViewportFullscreen();
  const [cameraFov, setCameraFov] = useState<number>(42);
  const cameraFovRef = useRef<number>(cameraFov);
  cameraFovRef.current = cameraFov;
  const [localDoorsHidden, setLocalDoorsHidden] = useState(false);
  const [localDoorsOpen, setLocalDoorsOpen] = useState(false);
  const effectiveDoorsHidden = doorsHidden ?? localDoorsHidden;
  const effectiveDoorsOpen = doorsOpen ?? localDoorsOpen;
  const showDoors = !effectiveDoorsHidden;

  const [activeCamPreset, setActiveCamPreset] = useState<ViewportCameraPreset>('isometric');
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [exportTransparent, setExportTransparent] = useState(true);
  const [copiedImage, setCopiedImage] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const { glError, setGlError, contextLost, retryCount, handleRetry, attachContextListeners } = useWebglGuard();
  const contextLostRef = useRef<boolean>(false);
  contextLostRef.current = contextLost;

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const tvRootRef = useRef<THREE.Group | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const ambientIntensityRef = useRef<number>(ambientIntensity);
  ambientIntensityRef.current = ambientIntensity;
  const edgedFacesRef = useRef<boolean>(edgedFaces);
  edgedFacesRef.current = edgedFaces;
  const requestRenderRef = useRef<(() => void) | null>(null);
  const isSoftwareGlRef = useRef<boolean>(detectSoftwareGl());
  const isMountedRef = useRef<boolean>(true);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const onSelectRef = useRef(onSelectBay);
  onSelectRef.current = onSelectBay;
  const selectedIdRef = useRef<string | null>(selectedBayId);
  selectedIdRef.current = selectedBayId;
  const savedCameraRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const toggleDoorsHidden = () => {
    const next = !effectiveDoorsHidden;
    if (onToggleDoorsHidden) onToggleDoorsHidden(next);
    else setLocalDoorsHidden(next);
  };

  const toggleDoorsOpen = () => {
    const next = !effectiveDoorsOpen;
    if (next && effectiveDoorsHidden) {
      if (onToggleDoorsHidden) onToggleDoorsHidden(false);
      else setLocalDoorsHidden(false);
    }
    if (onToggleDoorsOpen) onToggleDoorsOpen(next);
    else setLocalDoorsOpen(next);
  };

  useEffect(() => {
    isMountedRef.current = true;
    const timers = timersRef.current;
    return () => {
      isMountedRef.current = false;
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = ambientIntensity;
      requestRenderRef.current?.();
    }
  }, [ambientIntensity]);

  useEffect(() => {
    const root = tvRootRef.current;
    if (!root) return;
    applyEdgedFacesToGroup(root, edgedFaces, { colorHex: 0xcbd5e1, opacity: 0.85 });
    requestRenderRef.current?.();
  }, [edgedFaces, retryCount]);

  useEffect(() => {
    if (gridHelperRef.current) {
      gridHelperRef.current.visible = showGrid;
      requestRenderRef.current?.();
    }
  }, [showGrid]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    isSoftwareGlRef.current = isSoftwareGl;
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
    rendererRef.current = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    const detachContextListeners = attachContextListeners(renderer);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color('#2a3140');
    scene.fog = new THREE.Fog('#2a3140', 550, 1250);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(cameraFovRef.current, width / height, 1, 15000);
    if (savedCameraRef.current) {
      camera.position.copy(savedCameraRef.current.pos);
    } else {
      camera.position.set(110, 145, 320);
    }
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    if (savedCameraRef.current) {
      controls.target.copy(savedCameraRef.current.target);
    } else {
      controls.target.set(0, 105, 0);
    }
    controls.minDistance = 80;
    controls.maxDistance = 6000;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controlsRef.current = controls;

    const ambientLight = new THREE.AmbientLight(0xffffff, ambientIntensityRef.current);
    ambientLightRef.current = ambientLight;
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight('#f1f5f9', '#64748b', 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fffaf2', 1.85);
    keyLight.position.set(180, 320, 260);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#e0ecff', 1.1);
    fillLight.position.set(-220, 160, 220);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#ffffff', 0.85);
    rimLight.position.set(-200, 200, -180);
    scene.add(rimLight);

    const floorGeo = new THREE.PlaneGeometry(1400, 1400);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#222836',
      roughness: 0.85,
      metalness: 0.05,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'studio-floor-plane';
    floor.userData.isFloorPlane = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(900, 36, '#4b5568', '#394150');
    grid.position.y = 0.05;
    grid.name = 'studio-grid-helper';
    grid.userData.isGridHelper = true;
    grid.visible = showGrid;
    gridHelperRef.current = grid;
    scene.add(grid);

    const tvRoot = new THREE.Group();
    tvRootRef.current = tvRoot;
    scene.add(tvRoot);

    const S = TV_FURNITURE_PRODUCTION_STANDARDS;
    const t = S.carcassThicknessCm;
    const carcassMeta = CABINET_MATERIALS[config.carcassMaterial] ?? CABINET_MATERIALS.MatteAnthracite;
    const frontMeta = CABINET_MATERIALS[config.frontMaterial] ?? CABINET_MATERIALS.OakWood;
    const slatsMeta = CABINET_MATERIALS[config.slatsMaterial] ?? CABINET_MATERIALS.WalnutWood;

    const carcassMat = new THREE.MeshStandardMaterial({
      color: carcassMeta.colorHex,
      roughness: carcassMeta.category === 'gloss' ? 0.18 : 0.62,
      metalness: carcassMeta.category === 'gloss' ? 0.08 : 0.03,
    });
    const frontMat = new THREE.MeshStandardMaterial({
      color: frontMeta.colorHex,
      roughness: frontMeta.category === 'gloss' ? 0.18 : 0.58,
      metalness: frontMeta.category === 'gloss' ? 0.08 : 0.04,
    });
    const slatsMat = new THREE.MeshStandardMaterial({
      color: slatsMeta.colorHex,
      roughness: 0.64,
      metalness: 0.03,
    });
    const slatBackMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.88 });
    const backMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.8 });
    const drawerBoxMat = new THREE.MeshStandardMaterial({ color: '#d4d4d8', roughness: 0.72 });
    const handleMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.22 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#93c5fd',
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      metalness: 0.15,
    });
    const tvFrameMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.35, metalness: 0.45 });
    const tvScreenMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.12,
      metalness: 0.25,
      emissive: '#0f172a',
      emissiveIntensity: 0.35,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#fbbf24',
      emissiveIntensity: 1.9,
    });
    const grommetMat = new THREE.MeshStandardMaterial({ color: '#27272a', metalness: 0.65, roughness: 0.35 });

    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      bayId?: string
    ) => {
      if (w <= 0 || h <= 0 || d <= 0) return null;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      if (bayId) mesh.userData = { bayId };
      parent.add(mesh);
      return mesh;
    };

    const totalW = config.widthCm;
    const startX = -totalW / 2;
    const zBack = -24;
    const d = config.depthCm;
    const plinth = config.plinthHeightCm;
    const bodyH = Math.max(20, config.lowboardHeightCm - plinth);

    // Plinth (recessed 3.5 cm)
    if (plinth > 0) {
      addBox(tvRoot, totalW - 0.4, plinth, Math.max(10, d - 3.5), 0, plinth / 2, zBack + (d - 3.5) / 2, carcassMat);
    }

    // Lowboard Carcass
    addBox(tvRoot, t, bodyH, d, startX + t / 2, plinth + bodyH / 2, zBack + d / 2, carcassMat);
    addBox(tvRoot, t, bodyH, d, startX + totalW - t / 2, plinth + bodyH / 2, zBack + d / 2, carcassMat);
    addBox(tvRoot, totalW - 2 * t, t, d, 0, plinth + t / 2, zBack + d / 2, carcassMat);
    addBox(tvRoot, totalW - 2 * t, t, d, 0, plinth + bodyH - t / 2, zBack + d / 2, carcassMat);
    addBox(tvRoot, totalW - 2 * t, Math.max(10, bodyH - 2 * t), 0.4, 0, plinth + bodyH / 2, zBack + 1.2, backMat);

    // Lowboard Bays
    let cursorX = startX;
    config.lowboardBays.forEach((bay, idx) => {
      const bayCenterX = cursorX + bay.widthCm / 2;
      if (idx > 0) {
        addBox(
          tvRoot,
          t,
          Math.max(10, bodyH - 2 * t),
          d - 1.5,
          cursorX,
          plinth + bodyH / 2,
          zBack + (d + 0.5) / 2,
          carcassMat,
          bay.id
        );
      }

      // Clickable invisible/subtle bounding hit zone for open shelf bay selection
      const hitMesh = addBox(
        tvRoot,
        bay.widthCm - t,
        bodyH - 2 * t,
        d - 2,
        bayCenterX,
        plinth + bodyH / 2,
        zBack + d / 2,
        carcassMat,
        bay.id
      );
      if (hitMesh) {
        hitMesh.visible = false;
      }

      // Cable Grommet on top deck
      if (bay.hasCableGrommet) {
        const grommetGeo = new THREE.CylinderGeometry(3.0, 3.0, 0.5, 20);
        const grommet = new THREE.Mesh(grommetGeo, grommetMat);
        grommet.position.set(bayCenterX, config.lowboardHeightCm + 0.1, zBack + 6);
        grommet.userData = { bayId: bay.id };
        tvRoot.add(grommet);
      }

      // Internal shelves inside bay
      if (bay.shelfCount > 0) {
        const innerSpanH = bodyH - 2 * t;
        for (let si = 0; si < bay.shelfCount; si += 1) {
          const sy = plinth + t + ((si + 1) * innerSpanH) / (bay.shelfCount + 1);
          addBox(tvRoot, Math.max(8, bay.widthCm - t * 1.2), t, d - 3, bayCenterX, sy, zBack + d / 2, carcassMat, bay.id);
        }
      }

      // Doors / Drawers
      const frontH = Math.max(14, bodyH - 0.4);
      const frontW = Math.max(14, bay.widthCm - 0.4);
      const frontY = plinth + bodyH / 2;
      const frontZ = zBack + d + t / 2;

      if (bay.kind === 'Drawers') {
        const drwCount = Math.max(1, bay.drawerCount || 1);
        const eachH = (frontH - (drwCount - 1) * 0.3) / drwCount;
        for (let di = 0; di < drwCount; di += 1) {
          const dy = plinth + 0.2 + eachH / 2 + di * (eachH + 0.3);
          const drwGroup = new THREE.Group();
          drwGroup.position.set(0, 0, effectiveDoorsOpen ? Math.min(26, d * 0.55) : 0);
          const boxD = Math.max(20, d - 6);
          const boxW = Math.max(12, bay.widthCm - t * 2 - 2);
          const boxH = Math.max(8, eachH - 3);
          addBox(drwGroup, 1.2, boxH, boxD, bayCenterX - boxW / 2 + 0.6, dy, zBack + d - boxD / 2, drawerBoxMat, bay.id);
          addBox(drwGroup, 1.2, boxH, boxD, bayCenterX + boxW / 2 - 0.6, dy, zBack + d - boxD / 2, drawerBoxMat, bay.id);
          addBox(drwGroup, boxW - 2.4, boxH, 1.2, bayCenterX, dy, zBack + d - boxD + 0.6, drawerBoxMat, bay.id);
          addBox(drwGroup, boxW - 2.4, 0.5, boxD, bayCenterX, dy - boxH / 2 + 0.25, zBack + d - boxD / 2, drawerBoxMat, bay.id);

          if (showDoors) {
            addBox(drwGroup, frontW, eachH, t, bayCenterX, dy, frontZ, frontMat, bay.id);
            if (config.handleType !== 'None') {
              const hMesh = createUnifiedHandle3D({
                type: config.handleType,
                orientation: 'horizontal',
                lengthCm: Math.min(18, frontW * 0.35),
                material: handleMat,
              });
              hMesh.position.set(bayCenterX, dy + eachH * 0.28, frontZ + t / 2);
              hMesh.userData = { bayId: bay.id };
              drwGroup.add(hMesh);
            }
          }
          tvRoot.add(drwGroup);
        }
      } else if (showDoors && bay.kind === 'DropDownDoor') {
        const pivot = new THREE.Group();
        pivot.position.set(bayCenterX, plinth + 0.2, zBack + d);
        if (effectiveDoorsOpen) {
          pivot.rotation.x = Math.PI * 0.42;
        }
        addBox(pivot, frontW, frontH, t, 0, frontH / 2, t / 2, frontMat, bay.id);
        if (config.handleType !== 'None') {
          const hMesh = createUnifiedHandle3D({
            type: config.handleType,
            orientation: 'horizontal',
            lengthCm: Math.min(22, frontW * 0.35),
            material: handleMat,
          });
          hMesh.position.set(0, frontH - 3.2, t);
          hMesh.userData = { bayId: bay.id };
          pivot.add(hMesh);
        }
        tvRoot.add(pivot);
      } else if (showDoors && bay.kind === 'HingedDoors') {
        const leaves = bay.widthCm >= 70 ? 2 : 1;
        const leafW = bay.widthCm / leaves - 0.3;
        for (let li = 0; li < leaves; li += 1) {
          const isLeft = li === 0;
          const leafCenterX = cursorX + li * (bay.widthCm / leaves) + bay.widthCm / (leaves * 2);
          const hingeX = isLeft ? leafCenterX - leafW / 2 : leafCenterX + leafW / 2;
          const pivot = new THREE.Group();
          pivot.position.set(hingeX, frontY, zBack + d);
          if (effectiveDoorsOpen) {
            pivot.rotation.y = isLeft ? -Math.PI * 0.38 : Math.PI * 0.38;
          }
          addBox(pivot, leafW, frontH, t, leafCenterX - hingeX, 0, t / 2, frontMat, bay.id);
          if (config.handleType !== 'None') {
            const handleLocalX = isLeft ? leafW - 3.5 : -leafW + 3.5;
            const hMesh = createUnifiedHandle3D({
              type: config.handleType,
              orientation: 'vertical',
              lengthCm: Math.min(14, frontH * 0.4),
              isLeftLeaf: isLeft,
              material: handleMat,
            });
            hMesh.position.set(handleLocalX, 0, t);
            hMesh.userData = { bayId: bay.id };
            pivot.add(hMesh);
          }
          tvRoot.add(pivot);
        }
      }

      if (bay.id === selectedBayId) {
        const localBox = new THREE.Box3(
          new THREE.Vector3(cursorX, 0, zBack),
          new THREE.Vector3(cursorX + bay.widthCm, config.lowboardHeightCm, zBack + d + t)
        );
        const helper = new THREE.Box3Helper(localBox, new THREE.Color('#38bdf8'));
        helper.userData.isSelectionHighlight = true;
        tvRoot.add(helper);
      }

      cursorX += bay.widthCm;
    });

    // Acoustic Slatted Wall Panel + LED Backlight
    const upperStopY = config.hasUpperCabinets
      ? config.heightCm - config.upperCabinetHeightCm
      : config.heightCm;
    const panelH = Math.max(80, upperStopY - config.lowboardHeightCm);
    const panelCenterY = config.lowboardHeightCm + panelH / 2;

    if (config.hasAcousticSlats) {
      const zoneW = Math.min(totalW, config.acousticZoneWidthCm);
      addBox(tvRoot, zoneW, panelH, 1.2, 0, panelCenterY, zBack + 0.6, slatBackMat);

      const pitchCm = (S.slatWidthMm + S.slatGapMm) / 10;
      const slatCount = Math.max(6, Math.floor(zoneW / pitchCm));
      const zoneStartX = -zoneW / 2;
      for (let s = 0; s < slatCount; s += 1) {
        addBox(
          tvRoot,
          S.slatWidthMm / 10,
          panelH,
          2.2,
          zoneStartX + s * pitchCm + (S.slatWidthMm / 10) / 2 + 0.5,
          panelCenterY,
          zBack + 1.2 + 1.1,
          slatsMat
        );
      }

      if (config.hasLedBacklight) {
        addBox(tvRoot, 0.8, panelH - 4, 0.8, -zoneW / 2 - 0.5, panelCenterY, zBack + 1.0, ledMat);
        addBox(tvRoot, 0.8, panelH - 4, 0.8, zoneW / 2 + 0.5, panelCenterY, zBack + 1.0, ledMat);
      }
    }

    // VESA Wall Mount + TV Screen
    const screen = TV_SCREEN_DIMENSIONS_CM[config.tvScreenSizeInch] ?? TV_SCREEN_DIMENSIONS_CM[65];
    const bounds = computeTvScreenBounds(config);
    const tvWallOffsetZ = zBack + (config.hasAcousticSlats ? 3.4 : 0);
    addBox(tvRoot, 38, 26, 4.2, 0, config.tvMountCenterYCm, tvWallOffsetZ + 2.1, tvFrameMat);
    addBox(
      tvRoot,
      screen.widthCm,
      screen.heightCm,
      screen.depthCm,
      0,
      (bounds.tvBottomCm + bounds.tvTopCm) / 2,
      tvWallOffsetZ + 4.2 + screen.depthCm / 2,
      tvFrameMat
    );
    addBox(
      tvRoot,
      screen.widthCm - 2.4,
      screen.heightCm - 2.4,
      0.5,
      0,
      (bounds.tvBottomCm + bounds.tvTopCm) / 2,
      tvWallOffsetZ + 4.2 + screen.depthCm + 0.1,
      tvScreenMat
    );
    if (config.hasLedBacklight) {
      addBox(
        tvRoot,
        screen.widthCm - 8,
        screen.heightCm - 8,
        0.6,
        0,
        (bounds.tvBottomCm + bounds.tvTopCm) / 2,
        tvWallOffsetZ + 3.6,
        ledMat
      );
    }

    // Upper Cabinets
    if (config.hasUpperCabinets && config.upperBays.length > 0) {
      const upD = config.upperCabinetDepthCm;
      const upH = config.upperCabinetHeightCm;
      const upBottomY = config.heightCm - upH;
      const upCenterY = upBottomY + upH / 2;
      let uCursorX = startX;

      config.upperBays.forEach((ub) => {
        const uw = ub.widthCm;
        const ucx = uCursorX + uw / 2;
        addBox(tvRoot, t, upH, upD, uCursorX + t / 2, upCenterY, zBack + upD / 2, carcassMat, ub.id);
        addBox(tvRoot, t, upH, upD, uCursorX + uw - t / 2, upCenterY, zBack + upD / 2, carcassMat, ub.id);
        addBox(tvRoot, uw - 2 * t, t, upD, ucx, upBottomY + t / 2, zBack + upD / 2, carcassMat, ub.id);
        addBox(tvRoot, uw - 2 * t, t, upD, ucx, upBottomY + upH - t / 2, zBack + upD / 2, carcassMat, ub.id);
        addBox(tvRoot, uw - 2 * t, upH - 2 * t, 0.4, ucx, upCenterY, zBack + 1.2, backMat, ub.id);

        if (ub.shelfCount > 0) {
          const spanH = upH - 2 * t;
          for (let si = 0; si < ub.shelfCount; si += 1) {
            const sy = upBottomY + t + ((si + 1) * spanH) / (ub.shelfCount + 1);
            addBox(
              tvRoot,
              uw - 2 * t - 0.4,
              ub.kind === 'GlassVitrine' ? 0.6 : t,
              upD - 3,
              ucx,
              sy,
              zBack + upD / 2,
              ub.kind === 'GlassVitrine' ? glassMat : carcassMat,
              ub.id
            );
          }
        }

        if (ub.hasLedStrip) {
          addBox(tvRoot, uw - 4, 0.7, 1.0, ucx, upBottomY - 0.35, zBack + upD - 3, ledMat, ub.id);
        }

        if (showDoors && (ub.kind === 'ClosedCabinet' || ub.kind === 'GlassVitrine')) {
          const leaves = uw >= 75 ? 2 : 1;
          const leafW = uw / leaves - 0.3;
          for (let li = 0; li < leaves; li += 1) {
            const isLeft = li === 0;
            const lx = uCursorX + li * (uw / leaves) + uw / (leaves * 2);
            const hingeX = isLeft ? lx - leafW / 2 : lx + leafW / 2;
            const pivot = new THREE.Group();
            pivot.position.set(hingeX, upCenterY, zBack + upD);
            if (effectiveDoorsOpen) {
              pivot.rotation.y = isLeft ? -Math.PI * 0.35 : Math.PI * 0.35;
            }
            addBox(
              pivot,
              leafW,
              upH - 0.4,
              t,
              lx - hingeX,
              0,
              t / 2,
              ub.kind === 'GlassVitrine' ? glassMat : frontMat,
              ub.id
            );
            tvRoot.add(pivot);
          }
        }

        if (ub.id === selectedBayId) {
          const localBox = new THREE.Box3(
            new THREE.Vector3(uCursorX, upBottomY, zBack),
            new THREE.Vector3(uCursorX + uw, upBottomY + upH, zBack + upD + t)
          );
          const helper = new THREE.Box3Helper(localBox, new THREE.Color('#38bdf8'));
          helper.userData.isSelectionHighlight = true;
          tvRoot.add(helper);
        }

        uCursorX += uw;
      });
    }

    if (edgedFacesRef.current) {
      applyEdgedFacesToGroup(tvRoot, true, { colorHex: 0xcbd5e1, opacity: 0.85 });
    }

    let animId = 0;
    let disposed = false;
    const renderFrame = () => {
      animId = 0;
      if (disposed || contextLostRef.current) return;
      controls.update();
      renderer.render(scene, camera);
    };
    const requestRender = () => {
      if (disposed || contextLostRef.current) return;
      if (!animId) animId = requestAnimationFrame(renderFrame);
    };
    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);
    requestRender();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(tvRoot.children, true);
      const hitBay = hits.find((h) => typeof h.object.userData?.bayId === 'string');
      if (hitBay?.object.userData?.bayId) {
        const hitId = hitBay.object.userData.bayId as string;
        onSelectRef.current(hitId === selectedIdRef.current ? null : hitId);
      } else if (selectedIdRef.current !== null) {
        onSelectRef.current(null);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container || disposed) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (!cw || !ch) return;
      const safeW = Math.max(300, cw);
      const safeH = Math.max(240, ch);
      camera.aspect = safeW / safeH;
      camera.updateProjectionMatrix();
      renderer.setSize(safeW, safeH);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      savedCameraRef.current = {
        pos: camera.position.clone(),
        target: controls.target.clone(),
      };
      if (animId) cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', onResize);
      detachContextListeners();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      removeEdgedFacesFromGroup(tvRoot);
      disposeThreeSubtree(tvRoot);
      carcassMat.dispose();
      frontMat.dispose();
      slatsMat.dispose();
      slatBackMat.dispose();
      backMat.dispose();
      drawerBoxMat.dispose();
      handleMat.dispose();
      glassMat.dispose();
      tvFrameMat.dispose();
      tvScreenMat.dispose();
      ledMat.dispose();
      grommetMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      grid.geometry.dispose();
      const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
      gridMats.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      ambientLightRef.current = null;
      tvRootRef.current = null;
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      requestRenderRef.current = null;
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [config, selectedBayId, showDoors, effectiveDoorsOpen, retryCount, attachContextListeners, setGlError]);

  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
      requestRenderRef.current?.();
    }
  }, [cameraFov]);

  const handleExport3dImage = async () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera || glError || contextLost || isExportingImage) return;

    if (selectedBayId !== null) {
      onSelectBay(null);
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
          transparentBackground: exportTransparent,
          hideHelpers: true,
          isSoftwareGl: isSoftwareGlRef.current,
        })
      );
      if (!isMountedRef.current) return;
      downloadImageBlob(
        captured.blob,
        buildThreeExportFilename('Mobilje_TV_3D', 'png', exportTransparent),
        (t) => timersRef.current.add(t)
      );
    } finally {
      if (isMountedRef.current) setIsExportingImage(false);
    }
  };

  const handleCopy3dImage = async () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera || glError || contextLost || isExportingImage) return;
    setIsExportingImage(true);
    try {
      const captured = await runWithoutSelectionHighlight(scene, () =>
        captureThreeCanvasImage({
          renderer,
          scene,
          camera,
          targetWidthPx: isFullscreen ? 3840 : 1600,
          format: 'png',
          transparentBackground: exportTransparent,
          hideHelpers: true,
          isSoftwareGl: isSoftwareGlRef.current,
        })
      );
      if (await copyImageBlobToClipboard(captured.blob)) {
        setCopiedImage(true);
        window.setTimeout(() => setCopiedImage(false), 1800);
      }
    } finally {
      if (isMountedRef.current) setIsExportingImage(false);
    }
  };

  const handleResetCamera = () => {
    setActiveCamPreset('isometric');
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(110, 145, 320);
    controlsRef.current.target.set(0, 105, 0);
    controlsRef.current.update();
    requestRenderRef.current?.();
  };

  useLrgxRoomContext3D({
    sceneRef,
    furnitureGroupRef: tvRootRef,
    moduleType: 'tvFurniture',
    requestRenderRef,
    geometryVersion: config,
  });

  const handleCameraPreset = (preset: ViewportCameraPreset) => {
    setActiveCamPreset(preset);
    if (!cameraRef.current || !controlsRef.current) return;
    if (preset === 'isometric') {
      cameraRef.current.position.set(110, 145, 320);
    } else if (preset === 'front') {
      cameraRef.current.position.set(0, 105, 350);
    } else if (preset === 'top') {
      cameraRef.current.position.set(0, 410, 20);
    } else if (preset === 'side') {
      cameraRef.current.position.set(350, 105, 0);
    }
    controlsRef.current.target.set(0, 105, 0);
    controlsRef.current.update();
    requestRenderRef.current?.();
  };

  if (glError || contextLost) {
    return (
      <div
        role="alert"
        className="w-full h-full flex flex-col items-center justify-center gap-2 bg-zinc-950 text-zinc-400 p-6 text-center"
      >
        <Box className="w-10 h-10 mb-1 text-zinc-600" />
        <div className="text-sm font-semibold text-zinc-200">
          {contextLost ? 'Konteksti WebGL u ndërpre përkohësisht' : 'WebGL 3D nuk është i disponueshëm'}
        </div>
        <p className="text-xs max-w-sm">
          {contextLost
            ? 'Shfletuesi ose drajveri grafik rivendosi kontekstin 3D.'
            : 'Shfletuesi ose ambienti aktual nuk mbështet WebGL. Përdorni pamjet 2D Ballore / Lart / Anësore.'}
        </p>
        {glError && <span className="font-mono text-[11px] text-zinc-500 max-w-sm break-words">{glError}</span>}
        <button
          type="button"
          onClick={handleRetry}
          className="mt-1 px-3 py-1.5 text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-100 rounded-lg border border-zinc-700"
        >
          Provo përsëri
        </button>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[70] w-screen h-screen overflow-hidden bg-zinc-950 rounded-none border-0'
          : 'relative w-full h-full overflow-hidden bg-zinc-950'
      }
    >
      <div ref={containerRef} className="w-full h-full" />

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
        onSetCameraPreset={handleCameraPreset}
        onResetCamera={handleResetCamera}
        cameraFov={cameraFov}
        onChangeCameraFov={setCameraFov}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onOpenAiModal={() => setIsAiModalOpen(true)}
        onExportPng={handleExport3dImage}
        onCopyPng={handleCopy3dImage}
        isExportingImage={isExportingImage}
        copiedImage={copiedImage}
        disabledExport={Boolean(glError) || contextLost}
        selectedId={selectedBayId}
        onDeselect={() => onSelectBay(null)}
        deselectAriaLabel="Çzgjidh ndarjen"
      />

      <AiPromptExportModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        vertical="tvFurniture"
        config={config}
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

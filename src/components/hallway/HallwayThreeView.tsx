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
  HALLWAY_CUSHION_COLORS,
  HALLWAY_PRODUCTION_STANDARDS,
  HallwayConfig,
  HallwayModule,
} from '../../types/hallway';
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
import {
  addHallwayHangingRod3D,
  addHallwayHardwareHandle3D,
  collectHallwayPanelAndHandleSpecs,
  computeHallwayBayBounds,
} from './hallwayHandleHelpers';
import { Box } from 'lucide-react';
import { AiPromptExportModal } from '../preview/AiPromptExportModal';
import { UnifiedViewportHUD, type ViewportCameraPreset } from '../shared/UnifiedViewportHUD';
import { useLrgxRoomContext3D } from '../lrgx/useLrgxRoomContext3D';
import { useViewportFullscreen } from '../../hooks/useViewportFullscreen';

interface HallwayThreeViewProps {
  config: HallwayConfig;
  selectedId: string | null;
  onSelectModule: (id: string | null) => void;
  doorsHidden?: boolean;
  doorsOpen?: boolean;
  onToggleDoorsHidden?: (next: boolean) => void;
  onToggleDoorsOpen?: (next: boolean) => void;
  ambientIntensity?: number;
  edgedFaces?: boolean;
}

export const HallwayThreeView: React.FC<HallwayThreeViewProps> = ({
  config,
  selectedId,
  onSelectModule,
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
  const hallwayRootRef = useRef<THREE.Group | null>(null);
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
  const onSelectRef = useRef(onSelectModule);
  onSelectRef.current = onSelectModule;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;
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
    const hallwayRoot = hallwayRootRef.current;
    if (!hallwayRoot) return;
    applyEdgedFacesToGroup(hallwayRoot, edgedFaces, { colorHex: 0xcbd5e1, opacity: 0.85 });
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
      camera.position.set(140, 165, 330);
    }
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    if (savedCameraRef.current) {
      controls.target.copy(savedCameraRef.current.target);
    } else {
      controls.target.set(0, 110, 0);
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

    const hallwayRoot = new THREE.Group();
    hallwayRootRef.current = hallwayRoot;
    scene.add(hallwayRoot);

    const t = HALLWAY_PRODUCTION_STANDARDS.carcassThicknessCm;
    const handleMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.88,
      roughness: 0.22,
    });
    const golaMat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.85,
      roughness: 0.28,
    });
    const drawerBoxMat = new THREE.MeshStandardMaterial({
      color: '#d4d4d8',
      roughness: 0.72,
      metalness: 0.05,
    });
    const hookMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      metalness: 0.8,
      roughness: 0.3,
    });
    const rodMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.9,
      roughness: 0.2,
    });
    const mirrorMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.92,
      roughness: 0.08,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#93c5fd',
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      metalness: 0.15,
    });
    const backMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.8 });
    const slatBackMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85 });
    const ledMat = new THREE.MeshStandardMaterial({
      color: '#fde68a',
      emissive: '#fbbf24',
      emissiveIntensity: 1.8,
    });

    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      moduleId: string
    ) => {
      if (w <= 0 || h <= 0 || d <= 0) return null;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      mesh.userData = { moduleId };
      parent.add(mesh);
      return mesh;
    };

    const renderDoorLeafVisual = (
      parent: THREE.Object3D,
      doorStyle: HallwayModule['doorStyle'],
      cx: number,
      cy: number,
      cz: number,
      leafW: number,
      leafH: number,
      carcassMat: THREE.Material,
      moduleId: string
    ) => {
      const leafMat = doorStyle === 'Mirror' ? mirrorMat : carcassMat;
      if (doorStyle === 'Glass') {
        const frameT = Math.min(4.2, leafW / 4, leafH / 4);
        addBox(parent, frameT, leafH, t, cx - leafW / 2 + frameT / 2, cy, cz, carcassMat, moduleId);
        addBox(parent, frameT, leafH, t, cx + leafW / 2 - frameT / 2, cy, cz, carcassMat, moduleId);
        addBox(parent, leafW - 2 * frameT, frameT, t, cx, cy + leafH / 2 - frameT / 2, cz, carcassMat, moduleId);
        addBox(parent, leafW - 2 * frameT, frameT, t, cx, cy - leafH / 2 + frameT / 2, cz, carcassMat, moduleId);
        addBox(parent, leafW - 2 * frameT, leafH - 2 * frameT, 0.5, cx, cy, cz, glassMat, moduleId);
        return;
      }

      addBox(parent, leafW, leafH, t, cx, cy, cz, leafMat, moduleId);

      if (doorStyle === 'Shaker') {
        const st = Math.min(5.5, leafW / 4, leafH / 4);
        const rz = cz + t / 2 + 0.35;
        addBox(parent, st, leafH - 2, 0.7, cx - leafW / 2 + st / 2, cy, rz, carcassMat, moduleId);
        addBox(parent, st, leafH - 2, 0.7, cx + leafW / 2 - st / 2, cy, rz, carcassMat, moduleId);
        addBox(parent, leafW - 2 * st, st, 0.7, cx, cy + leafH / 2 - st / 2, rz, carcassMat, moduleId);
        addBox(parent, leafW - 2 * st, st, 0.7, cx, cy - leafH / 2 + st / 2, rz, carcassMat, moduleId);
      } else if (doorStyle === 'Slatted') {
        const slatCount = Math.max(4, Math.floor((leafW - 4) / 3.4));
        const step = (leafW - 4) / slatCount;
        for (let s = 0; s < slatCount; s += 1) {
          addBox(
            parent,
            1.5,
            leafH - 4,
            0.8,
            cx - leafW / 2 + 2.5 + s * step,
            cy,
            cz + t / 2 + 0.4,
            carcassMat,
            moduleId
          );
        }
      }
    };

    const buildHallwayModuleGroup = (
      mod: HallwayModule,
      xLeft: number,
      zBack: number,
      rotY: number
    ) => {
      const modGroup = new THREE.Group();
      modGroup.position.set(xLeft, 0, zBack);
      modGroup.rotation.y = rotY;
      modGroup.userData = { moduleId: mod.id };

      const w = mod.widthCm;
      const d = mod.depthCm;
      const h = mod.heightCm;
      const plinth = mod.plinthCm;
      const topBox = mod.topBoxCm;
      const isBench = mod.presetKind === 'BenchWithCoatRack';
      const isOpenPanel =
        mod.presetKind === 'SlattedCoatPanel' || mod.presetKind === 'MirrorPanel';

      const spec = collectHallwayPanelAndHandleSpecs(mod, config.globalHandle);
      const { zones, doors, topBoxDoors, drawers, handles, channels } = spec;
      const mainBodyH = zones.mainBodyH;

      const matMeta = CABINET_MATERIALS[mod.material ?? config.globalMaterial] ?? CABINET_MATERIALS.OakWood;
      const isGloss = matMeta.category === 'gloss';
      const carcassMat = new THREE.MeshStandardMaterial({
        color: matMeta.colorHex,
        roughness: isGloss ? 0.18 : 0.62,
        metalness: isGloss ? 0.08 : 0.03,
      });

      // Plinth
      if (plinth > 0) {
        addBox(modGroup, w - 0.4, plinth, Math.max(8, d - 3), w / 2, plinth / 2, (d - 3) / 2, carcassMat, mod.id);
      }

      // Main cabinet carcass
      addBox(modGroup, t, mainBodyH, d, t / 2, plinth + mainBodyH / 2, d / 2, carcassMat, mod.id);
      addBox(modGroup, t, mainBodyH, d, w - t / 2, plinth + mainBodyH / 2, d / 2, carcassMat, mod.id);
      addBox(modGroup, w - 2 * t, t, d, w / 2, plinth + t / 2, d / 2, carcassMat, mod.id);
      addBox(modGroup, w - 2 * t, t, d, w / 2, plinth + mainBodyH - t / 2, d / 2, carcassMat, mod.id);
      addBox(modGroup, w - 2 * t, mainBodyH - 2 * t, 0.4, w / 2, plinth + mainBodyH / 2, 1.0, backMat, mod.id);

      // Raft ndarës strukturor nën zonën e sirtarëve kur moduli ka dhe sirtarë dhe dyer
      if (zones.drawerSeparatorY !== null) {
        addBox(modGroup, w - 2 * t, t, d - 1, w / 2, zones.drawerSeparatorY, d / 2, carcassMat, mod.id);
      }

      // Vertical dividers inside door cavity
      const bays = Math.max(1, (mod.verticalDividers ?? 0) + 1);
      const dividerSpanH =
        zones.drawerSeparatorY !== null
          ? Math.max(10, zones.drawerSeparatorY - t / 2 - (plinth + t))
          : mainBodyH - 2 * t;
      const dividerCenterY = plinth + t + dividerSpanH / 2;
      for (let vd = 0; vd < mod.verticalDividers; vd += 1) {
        const divX = ((vd + 1) * w) / bays;
        addBox(
          modGroup,
          t,
          dividerSpanH,
          d - 2,
          divX,
          dividerCenterY,
          d / 2 + 0.5,
          carcassMat,
          mod.id
        );
      }

      // Bench cushion
      if (mod.hasBenchCushion) {
        const cushionHex = HALLWAY_CUSHION_COLORS[mod.cushionColor]?.colorHex ?? '#3f3f46';
        const cushionMat = new THREE.MeshStandardMaterial({ color: cushionHex, roughness: 0.9 });
        addBox(
          modGroup,
          w - 1,
          HALLWAY_PRODUCTION_STANDARDS.cushionThicknessCm,
          d - 1,
          w / 2,
          plinth + mainBodyH + HALLWAY_PRODUCTION_STANDARDS.cushionThicknessCm / 2,
          d / 2,
          cushionMat,
          mod.id
        );
      }

      // Slatted back panel above bench/console
      if (mod.hasSlattedBack) {
        const panelStartY = isBench || isOpenPanel ? mod.benchHeightCm : plinth + mainBodyH;
        const panelH = Math.max(60, h - panelStartY - topBox);
        addBox(modGroup, w, panelH, 1.2, w / 2, panelStartY + panelH / 2, 0.6, slatBackMat, mod.id);

        const pitch = HALLWAY_PRODUCTION_STANDARDS.slatWidthCm + HALLWAY_PRODUCTION_STANDARDS.slatGapCm;
        const slatCount = Math.max(4, Math.floor(w / pitch));
        for (let s = 0; s < slatCount; s += 1) {
          addBox(
            modGroup,
            HALLWAY_PRODUCTION_STANDARDS.slatWidthCm,
            panelH,
            2.2,
            s * pitch + HALLWAY_PRODUCTION_STANDARDS.slatWidthCm / 2 + 0.8,
            panelStartY + panelH / 2,
            2.3,
            carcassMat,
            mod.id
          );
        }
      }

      // Hat shelf at top of BenchWithCoatRack or SlattedCoatPanel
      if (mod.presetKind === 'BenchWithCoatRack' || mod.presetKind === 'SlattedCoatPanel') {
        const shelfD = Math.min(d, 30);
        const hatY = h - topBox - 24;
        addBox(modGroup, w, t, shelfD, w / 2, hatY, shelfD / 2, carcassMat, mod.id);
        if (mod.hasLedStrip) {
          addBox(modGroup, w - 4, 0.8, 1.2, w / 2, hatY - t / 2 - 0.4, shelfD - 2, ledMat, mod.id);
        }
      } else if (mod.hasLedStrip) {
        addBox(modGroup, w - 4, 0.8, 1.2, w / 2, plinth + mainBodyH - t - 0.5, d - 2.5, ledMat, mod.id);
      }

      // Coat hooks
      if (mod.hookCount > 0) {
        for (let k = 0; k < mod.hookCount; k += 1) {
          const hx = ((k + 1) * w) / (mod.hookCount + 1);
          addBox(modGroup, 2, 5.5, 1.2, hx, 160, 4.2, hookMat, mod.id);
          addBox(modGroup, 1.4, 1.6, 3.8, hx, 161.5, 6.2, hookMat, mod.id);
        }
      }

      // Full-length Mirror Panel
      if (mod.hasMirror) {
        const startY = mod.benchHeightCm + 2;
        const mirrorH = Math.max(120, h - startY - topBox - 2);
        addBox(modGroup, w - 1, mirrorH, 1.8, w / 2, startY + mirrorH / 2, 1.5, carcassMat, mod.id);
        addBox(modGroup, w - 3, mirrorH - 2, 0.5, w / 2, startY + mirrorH / 2, 2.7, mirrorMat, mod.id);
        if (mod.hasLedStrip) {
          addBox(modGroup, 1.0, mirrorH - 6, 1.0, 1.5, startY + mirrorH / 2, 2.0, ledMat, mod.id);
          addBox(modGroup, 1.0, mirrorH - 6, 1.0, w - 1.5, startY + mirrorH / 2, 2.0, ledMat, mod.id);
        }
      }

      // Interior shelves, shoe shelves & parallel-to-back hanging rods inside each bay
      const bayList = computeHallwayBayBounds(w, mod.verticalDividers, t);
      const interiorStartY = plinth + t;
      const interiorSpanH = dividerSpanH;
      for (let i = 0; i < mod.shelfCount; i += 1) {
        const sy = interiorStartY + ((i + 1) * interiorSpanH) / (mod.shelfCount + 1);
        for (const bay of bayList) {
          addBox(modGroup, bay.innerW, t, d - 3, bay.centerX, sy, d / 2, carcassMat, mod.id);
        }
      }
      for (let i = 0; i < mod.shoeShelfCount; i += 1) {
        const sy = interiorStartY + ((i + 1) * interiorSpanH) / (mod.shoeShelfCount + 1);
        for (const bay of bayList) {
          const shoeMesh = addBox(
            modGroup,
            bay.innerW,
            t * 0.85,
            d - 4,
            bay.centerX,
            sy,
            d / 2,
            carcassMat,
            mod.id
          );
          if (shoeMesh) shoeMesh.rotation.x = 0.24;
        }
      }

      if (mod.hasHangingRod) {
        addHallwayHangingRod3D({
          parent: modGroup,
          mod,
          zones,
          rodMat,
          flangeMat: handleMat,
          castShadow: !isSoftwareGl,
        });
      }

      // Gola recessed channels inside carcass (remain visible when doors hidden)
      for (const ch of channels) {
        addBox(modGroup, ch.w, ch.h, ch.d, ch.cx, ch.cy, ch.cz, golaMat, mod.id);
      }

      // Sirtarët me hapje pull-out (+Z), kuti e brendshme 3D dhe doreza të plota sipas HandleType
      for (const drw of drawers) {
        const drwGroup = new THREE.Group();
        drwGroup.position.set(0, 0, effectiveDoorsOpen ? drw.pullOutZ : 0);
        drwGroup.userData = { moduleId: mod.id, isDrawerGroup: true, drawerKey: drw.key };

        // Kutia e brendshme e sirtarit (anësoret, prapa, fundi)
        const boxCenterZ = d - drw.boxD / 2;
        const wallT = 1.2;
        addBox(
          drwGroup,
          wallT,
          drw.boxH,
          drw.boxD,
          drw.cx - drw.boxW / 2 + wallT / 2,
          drw.cy,
          boxCenterZ,
          drawerBoxMat,
          mod.id
        );
        addBox(
          drwGroup,
          wallT,
          drw.boxH,
          drw.boxD,
          drw.cx + drw.boxW / 2 - wallT / 2,
          drw.cy,
          boxCenterZ,
          drawerBoxMat,
          mod.id
        );
        addBox(
          drwGroup,
          drw.boxW - 2 * wallT,
          drw.boxH,
          wallT,
          drw.cx,
          drw.cy,
          boxCenterZ - drw.boxD / 2 + wallT / 2,
          drawerBoxMat,
          mod.id
        );
        addBox(
          drwGroup,
          drw.boxW - 2 * wallT,
          0.6,
          drw.boxD,
          drw.cx,
          drw.cy - drw.boxH / 2 + 0.3,
          boxCenterZ,
          drawerBoxMat,
          mod.id
        );

        // Ballina e sirtarit (ndjek stilin kur nuk është pasqyrë/xham ose me ballinë të pastër)
        addBox(drwGroup, drw.w, drw.h, drw.d, drw.cx, drw.cy, drw.cz, carcassMat, mod.id);

        // Doreza e sirtarit (lëviz së bashku me sirtarin)
        const drwHandles = handles.filter(
          (hs) => hs.targetKind === 'drawer' && hs.drawerGroupKey === drw.key
        );
        for (const hs of drwHandles) {
          addHallwayHardwareHandle3D({
            parent: drwGroup,
            spec: hs,
            localCenterX: hs.box.cx,
            localCenterY: hs.box.cy,
            frontFaceLocalZ: drw.cz + drw.d / 2,
            handleMat,
            golaMat,
            castShadow: !isSoftwareGl,
          });
        }

        modGroup.add(drwGroup);
      }

      // TopBox (hollow panel-by-panel carcass + vertical dividers + interior shelf + pivoting doors)
      if (topBox > 0) {
        const tbStartY = h - topBox;
        addBox(modGroup, t, topBox, d, t / 2, tbStartY + topBox / 2, d / 2, carcassMat, mod.id);
        addBox(modGroup, t, topBox, d, w - t / 2, tbStartY + topBox / 2, d / 2, carcassMat, mod.id);
        addBox(modGroup, Math.max(4, w - 2 * t), t, d, w / 2, tbStartY + t / 2, d / 2, carcassMat, mod.id);
        addBox(modGroup, Math.max(4, w - 2 * t), t, d, w / 2, tbStartY + topBox - t / 2, d / 2, carcassMat, mod.id);
        addBox(
          modGroup,
          Math.max(4, w - 2 * t),
          Math.max(4, topBox - 2 * t),
          0.4,
          w / 2,
          tbStartY + topBox / 2,
          1.5,
          carcassMat,
          mod.id
        );

        for (let b = 1; b < bays; b += 1) {
          addBox(
            modGroup,
            t,
            Math.max(4, topBox - 2 * t),
            Math.max(4, d - 2),
            (b * w) / bays,
            tbStartY + topBox / 2,
            d / 2,
            carcassMat,
            mod.id
          );
        }

        if (topBox >= 45) {
          for (const bay of bayList) {
            addBox(
              modGroup,
              Math.max(4, bay.innerW),
              t,
              Math.max(4, d - 3),
              bay.centerX,
              tbStartY + topBox / 2,
              d / 2,
              carcassMat,
              mod.id
            );
          }
        }

        if (showDoors && topBoxDoors.length > 0) {
          for (const tbDoor of topBoxDoors) {
            const tbPivot = new THREE.Group();
            tbPivot.position.set(tbDoor.hingeX, tbDoor.hingeY, tbDoor.hingeZ);
            if (effectiveDoorsOpen) {
              tbPivot.rotation.y = tbDoor.openRotY;
            }
            tbPivot.userData = { moduleId: mod.id, isDoorPivot: true, pivotKey: tbDoor.key };
            renderDoorLeafVisual(
              tbPivot,
              mod.doorStyle,
              tbDoor.cx - tbDoor.hingeX,
              tbDoor.cy - tbDoor.hingeY,
              0,
              tbDoor.w,
              tbDoor.h,
              carcassMat,
              mod.id
            );
            modGroup.add(tbPivot);
          }
        }
      }

      // Main doors inside hinge pivots + attached handles
      if (showDoors && doors.length > 0) {
        for (const doorSpec of doors) {
          const doorPivot = new THREE.Group();
          doorPivot.position.set(doorSpec.hingeX, doorSpec.hingeY, doorSpec.hingeZ);
          if (effectiveDoorsOpen) {
            doorPivot.rotation.y = doorSpec.openRotY;
          }
          doorPivot.userData = { moduleId: mod.id, isDoorPivot: true, pivotKey: doorSpec.key };

          const localDoorX = doorSpec.cx - doorSpec.hingeX;
          const localDoorY = doorSpec.cy - doorSpec.hingeY;

          renderDoorLeafVisual(
            doorPivot,
            mod.doorStyle,
            localDoorX,
            localDoorY,
            0,
            doorSpec.w,
            doorSpec.h,
            carcassMat,
            mod.id
          );

          const attachedHandles = handles.filter(
            (hs) => hs.targetKind === 'door' && hs.pivotGroupKey === doorSpec.key
          );
          for (const hs of attachedHandles) {
            addHallwayHardwareHandle3D({
              parent: doorPivot,
              spec: hs,
              localCenterX: hs.box.cx - doorSpec.hingeX,
              localCenterY: hs.box.cy - doorSpec.hingeY,
              frontFaceLocalZ: t / 2,
              handleMat,
              golaMat,
              castShadow: !isSoftwareGl,
            });
          }

          modGroup.add(doorPivot);
        }
      }

      // Highlight outline in local module bounds
      if (mod.id === selectedId) {
        const localBox = new THREE.Box3(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(w, h, d + t)
        );
        const helper = new THREE.Box3Helper(localBox, new THREE.Color('#38bdf8'));
        helper.userData.isSelectionHighlight = true;
        modGroup.add(helper);
      }

      hallwayRoot.add(modGroup);
    };

    const totalW = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
    const maxDepthA = Math.max(30, ...config.modulesA.map((m) => m.depthCm));
    const startX = -totalW / 2;
    const zBack = -30;
    let cursorX = startX;
    config.modulesA.forEach((mod) => {
      buildHallwayModuleGroup(mod, cursorX, zBack, 0);
      cursorX += mod.widthCm;
    });

    if (config.layoutShape === 'LShape') {
      const zCornerStart = zBack + maxDepthA;
      let cursorB = 0;
      config.modulesB.forEach((mod) => {
        buildHallwayModuleGroup(mod, startX, zCornerStart + cursorB + mod.widthCm, Math.PI / 2);
        cursorB += mod.widthCm;
      });
    }

    if (edgedFacesRef.current) {
      applyEdgedFacesToGroup(hallwayRoot, true, { colorHex: 0xcbd5e1, opacity: 0.85 });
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
      const hits = raycaster.intersectObjects(hallwayRoot.children, true);
      const hitMod = hits.find((h) => typeof h.object.userData?.moduleId === 'string');
      if (hitMod?.object.userData?.moduleId) {
        const hitId = hitMod.object.userData.moduleId as string;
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
      removeEdgedFacesFromGroup(hallwayRoot);
      disposeThreeSubtree(hallwayRoot);
      handleMat.dispose();
      golaMat.dispose();
      drawerBoxMat.dispose();
      hookMat.dispose();
      rodMat.dispose();
      mirrorMat.dispose();
      glassMat.dispose();
      backMat.dispose();
      slatBackMat.dispose();
      ledMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      grid.geometry.dispose();
      const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
      gridMats.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      ambientLightRef.current = null;
      hallwayRootRef.current = null;
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      requestRenderRef.current = null;
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [config, selectedId, showDoors, effectiveDoorsOpen, retryCount, attachContextListeners, setGlError]);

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

    if (selectedId !== null) {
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
          transparentBackground: exportTransparent,
          hideHelpers: true,
          isSoftwareGl: isSoftwareGlRef.current,
        })
      );
      if (!isMountedRef.current) return;
      downloadImageBlob(
        captured.blob,
        buildThreeExportFilename('Garderobe_3D_Perspektiva', 'png', exportTransparent),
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
    cameraRef.current.position.set(140, 165, 330);
    controlsRef.current.target.set(0, 110, 0);
    controlsRef.current.update();
    requestRenderRef.current?.();
  };

  useLrgxRoomContext3D({
    sceneRef,
    furnitureGroupRef: hallwayRootRef,
    moduleType: 'hallway',
    requestRenderRef,
    geometryVersion: config,
  });

  const handleCameraPreset = (preset: ViewportCameraPreset) => {
    setActiveCamPreset(preset);
    if (!cameraRef.current || !controlsRef.current) return;
    if (preset === 'isometric') {
      cameraRef.current.position.set(140, 165, 330);
    } else if (preset === 'front') {
      cameraRef.current.position.set(0, 115, 360);
    } else if (preset === 'top') {
      cameraRef.current.position.set(0, 420, 20);
    } else if (preset === 'side') {
      cameraRef.current.position.set(360, 115, 0);
    }
    controlsRef.current.target.set(0, 110, 0);
    controlsRef.current.update();
    requestRenderRef.current?.();
  };

  if (glError || contextLost) {
    return (
      <div role="alert" className="w-full h-full flex flex-col items-center justify-center gap-2 bg-zinc-950 text-zinc-400 p-6 text-center">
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
        selectedId={selectedId}
        onDeselect={() => onSelectModule(null)}
      />

      <AiPromptExportModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        vertical="hallway"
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

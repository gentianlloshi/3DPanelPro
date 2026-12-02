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
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeConfig,
  WardrobeModule,
  getEffectiveModuleBays,
  getHingedDoorWidthMm,
  getModuleTopBoxTotalCm,
  isWardrobeCompositeKind,
} from '../../types/wardrobe';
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

interface WardrobeThreeViewProps {
  config: WardrobeConfig;
  selectedId: string | null;
  onSelectModule: (id: string | null) => void;
  doorsHidden?: boolean;
  doorsOpen?: boolean;
  onToggleDoorsHidden?: (next: boolean) => void;
  onToggleDoorsOpen?: (next: boolean) => void;
  ambientIntensity?: number;
  edgedFaces?: boolean;
}

export const WardrobeThreeView: React.FC<WardrobeThreeViewProps> = ({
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
  const effectiveDoorsOpen = !effectiveDoorsHidden && (doorsOpen ?? localDoorsOpen);
  const showDoors = !effectiveDoorsHidden;
  const toggleDoorsHidden = () => {
    const next = !effectiveDoorsHidden;
    if (onToggleDoorsHidden) onToggleDoorsHidden(next);
    else setLocalDoorsHidden(next);
  };
  const toggleDoorsOpen = () => {
    if (effectiveDoorsHidden) {
      if (onToggleDoorsHidden) onToggleDoorsHidden(false);
      else setLocalDoorsHidden(false);
    }
    const next = !effectiveDoorsOpen;
    if (onToggleDoorsOpen) onToggleDoorsOpen(next);
    else setLocalDoorsOpen(next);
  };
  const [showGrid, setShowGrid] = useState(true);
  const [exportTransparent, setExportTransparent] = useState(true);
  const [copiedImage, setCopiedImage] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [activeCamPreset, setActiveCamPreset] = useState<ViewportCameraPreset>('isometric');
  const [isExportingImage, setIsExportingImage] = useState(false);
  const { glError, setGlError, contextLost, retryCount, handleRetry, attachContextListeners } = useWebglGuard();
  const contextLostRef = useRef<boolean>(false);
  contextLostRef.current = contextLost;

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const wardrobeRootRef = useRef<THREE.Group | null>(null);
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
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
      requestRenderRef.current?.();
    }
  }, [cameraFov]);

  useEffect(() => {
    const wardrobeRoot = wardrobeRootRef.current;
    if (!wardrobeRoot) return;
    applyEdgedFacesToGroup(wardrobeRoot, edgedFaces, { colorHex: 0xcbd5e1, opacity: 0.85 });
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
      camera.position.set(160, 175, 360);
    }
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    if (savedCameraRef.current) {
      controls.target.copy(savedCameraRef.current.target);
    } else {
      controls.target.set(0, 115, 0);
    }
    controls.minDistance = 80;
    controls.maxDistance = 6000;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controlsRef.current = controls;

    // Ambient fill & 3-point warm/cool studio rig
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

    // Floor & Grid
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

    const wardrobeRoot = new THREE.Group();
    wardrobeRootRef.current = wardrobeRoot;
    scene.add(wardrobeRoot);

    const t = WARDROBE_PRODUCTION_STANDARDS.carcassThicknessCm;

    const buildWardrobeModuleGroup = (
      mod: WardrobeModule,
      xLeft: number,
      zFront: number,
      rotY: number
    ) => {
      const grp = new THREE.Group();
      grp.userData.moduleId = mod.id;

      const matMeta = CABINET_MATERIALS[mod.material ?? config.globalMaterial ?? 'OakWood'];
      const secMeta = CABINET_MATERIALS[mod.secondaryMaterial ?? mod.material ?? config.globalMaterial ?? 'OakWood'];
      const bodyMat = new THREE.MeshStandardMaterial({
        color: matMeta.colorHex,
        roughness: matMeta.roughness,
        metalness: matMeta.metalness,
      });
      const frontMat = new THREE.MeshPhysicalMaterial({
        color: matMeta.colorHex,
        roughness: matMeta.roughness,
        metalness: matMeta.metalness,
        clearcoat: matMeta.clearcoat ?? 0,
      });
      const secFrontMat = new THREE.MeshPhysicalMaterial({
        color: secMeta.colorHex,
        roughness: secMeta.roughness,
        metalness: secMeta.metalness,
        clearcoat: secMeta.clearcoat ?? 0,
      });
      const mirrorMat = new THREE.MeshPhysicalMaterial({
        color: '#e2e8f0',
        metalness: 0.92,
        roughness: 0.06,
        clearcoat: 1.0,
      });
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: '#bae6fd',
        metalness: 0.05,
        roughness: 0.12,
        transparent: true,
        opacity: isSoftwareGl ? 0.35 : 0.45,
        transmission: isSoftwareGl ? 0 : 0.75,
        depthWrite: false,
      });
      const metalMat = new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        metalness: 0.85,
        roughness: 0.25,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: '#d4af37',
        metalness: 0.62,
        roughness: 0.28,
      });
      const blackFrameMat = new THREE.MeshStandardMaterial({
        color: '#0f172a',
        metalness: 0.65,
        roughness: 0.35,
      });
      const darkTrimMat = new THREE.MeshStandardMaterial({
        color: '#1e293b',
        metalness: 0.75,
        roughness: 0.35,
      });
      const plinthMat = new THREE.MeshStandardMaterial({
        color: '#18181b',
        roughness: 0.65,
        metalness: 0.1,
      });
      const backMat = new THREE.MeshStandardMaterial({
        color: '#27272a',
        roughness: 0.7,
        metalness: 0.05,
      });
      const fabricMat = new THREE.MeshStandardMaterial({
        color: mod.composite?.upholsteredColor ?? '#475569',
        roughness: 0.92,
        metalness: 0.02,
      });
      const mattressMat = new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        roughness: 0.85,
        metalness: 0.02,
      });
      const tvScreenMat = new THREE.MeshPhysicalMaterial({
        color: '#090d16',
        roughness: 0.15,
        metalness: 0.2,
        clearcoat: 0.9,
      });
      const ledMat = new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fbbf24',
        emissiveIntensity: 1.4,
      });

      const w = mod.widthCm;
      const d = mod.depthCm;
      const h = mod.heightCm;
      const plinth = mod.plinthCm;
      const topBoxTotal = getModuleTopBoxTotalCm(mod);
      const hc = Math.max(30, h - plinth - topBoxTotal);
      const isComposite = isWardrobeCompositeKind(mod.presetKind);
      const isScribe = mod.presetKind === 'ScribeFiller';
      const ledZones = mod.hasLedStrip ? (mod.ledZones?.length ? mod.ledZones : ['inside_hanging']) : [];

      const addBox = (
        bw: number,
        bh: number,
        bd: number,
        cx: number,
        cy: number,
        cz: number,
        mat: THREE.Material,
        targetGrp: THREE.Group = grp
      ) => {
        if (bw <= 0 || bh <= 0 || bd <= 0) return;
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
        m.position.set(cx, cy, cz);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.moduleId = mod.id;
        targetGrp.add(m);
      };

      const addRoundedShelf = (bw: number, bd: number, cy: number, radius: number, mat: THREE.Material) => {
        const r = Math.min(radius, bw * 0.48, bd * 0.75);
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(bw, 0);
        shape.lineTo(bw, bd - r);
        shape.quadraticCurveTo(bw, bd, bw - r, bd);
        shape.lineTo(0, bd);
        shape.closePath();
        const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 16 });
        geo.rotateX(Math.PI / 2);
        const m = new THREE.Mesh(geo, mat);
        m.position.set(0, cy + t / 2, 0);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.moduleId = mod.id;
        grp.add(m);
      };

      const addWardrobeStyledDoor = (
        dw: number,
        dh: number,
        dt: number,
        cx: number,
        cy: number,
        cz: number,
        style: WardrobeModule['doorStyle'],
        useSecondary = false,
        targetGrp: THREE.Group = grp
      ) => {
        const activeFront = useSecondary ? secFrontMat : frontMat;
        if (style === 'Shaker') {
          const fw = Math.min(5.5, dw / 4, dh / 4);
          const innerW = dw - fw * 2;
          const innerH = dh - fw * 2;
          const innerD = Math.min(0.8, dt * 0.5);
          addBox(fw, dh, dt, cx - dw / 2 + fw / 2, cy, cz, activeFront, targetGrp);
          addBox(fw, dh, dt, cx + dw / 2 - fw / 2, cy, cz, activeFront, targetGrp);
          addBox(innerW, fw, dt, cx, cy + dh / 2 - fw / 2, cz, activeFront, targetGrp);
          addBox(innerW, fw, dt, cx, cy - dh / 2 + fw / 2, cz, activeFront, targetGrp);
          addBox(innerW, innerH, innerD, cx, cy, cz - (dt - innerD) / 2, activeFront, targetGrp);
          return;
        }
        if (style === 'Glass' || style === 'BlackFrameGlass') {
          const fw = style === 'BlackFrameGlass' ? 3.2 : Math.min(4.2, dw / 4, dh / 4);
          const innerW = dw - fw * 2;
          const innerH = dh - fw * 2;
          const frameMat = style === 'BlackFrameGlass' ? blackFrameMat : darkTrimMat;
          addBox(fw, dh, dt, cx - dw / 2 + fw / 2, cy, cz, frameMat, targetGrp);
          addBox(fw, dh, dt, cx + dw / 2 - fw / 2, cy, cz, frameMat, targetGrp);
          addBox(innerW, fw, dt, cx, cy + dh / 2 - fw / 2, cz, frameMat, targetGrp);
          addBox(innerW, fw, dt, cx, cy - dh / 2 + fw / 2, cz, frameMat, targetGrp);
          addBox(innerW, innerH, 0.5, cx, cy, cz, glassMat, targetGrp);
          return;
        }
        if (style === 'Slatted' || style === 'PartialFluted') {
          const slatW = 2.4;
          const slatGap = 1.2;
          const slatD = Math.min(0.75, dt * 0.45);
          const backD = Math.max(0.7, dt - slatD);
          const slatH = style === 'PartialFluted' ? dh * 0.44 : dh;
          const slatCy = style === 'PartialFluted' ? cy - dh * 0.28 : cy;
          addBox(dw, dh, backD, cx, cy, cz - slatD / 2, style === 'PartialFluted' ? activeFront : backMat, targetGrp);
          if (style === 'PartialFluted') {
            addBox(dw, 1.4, slatD, cx, cy - dh * 0.06, cz + backD / 2, activeFront, targetGrp);
          }
          const count = Math.max(1, Math.floor((dw - 2) / (slatW + slatGap)));
          const totalSlatW = count * slatW + (count - 1) * slatGap;
          const firstX = cx - totalSlatW / 2 + slatW / 2;
          for (let s = 0; s < count; s += 1) {
            addBox(slatW, slatH, slatD, firstX + s * (slatW + slatGap), slatCy, cz + backD / 2, activeFront, targetGrp);
          }
          return;
        }
        if (style === 'Arched') {
          const backD = dt * 0.56;
          const frameD = dt * 0.44;
          // Recessed inner backing panel (slightly darker/contrasting tone or bodyMat)
          addBox(dw, dh, backD, cx, cy, cz - frameD / 2, bodyMat, targetGrp);
          // Extruded outer frame with a crisp semicircular arched window cutout
          const fw = Math.min(5.2, dw * 0.16);
          const bh = Math.min(6.0, dh * 0.08);
          const innerW = Math.max(8, dw - fw * 2);
          const rArch = innerW / 2;
          const innerBottom = -dh / 2 + bh;
          const springY = Math.max(innerBottom + 6, dh / 2 - fw - rArch);

          const outer = new THREE.Shape();
          outer.moveTo(-dw / 2, -dh / 2);
          outer.lineTo(dw / 2, -dh / 2);
          outer.lineTo(dw / 2, dh / 2);
          outer.lineTo(-dw / 2, dh / 2);
          outer.closePath();

          const hole = new THREE.Path();
          hole.moveTo(-rArch, innerBottom);
          hole.lineTo(rArch, innerBottom);
          hole.lineTo(rArch, springY);
          hole.absarc(0, springY, rArch, 0, Math.PI, false);
          hole.lineTo(-rArch, innerBottom);
          outer.holes.push(hole);

          const frameGeo = new THREE.ExtrudeGeometry(outer, {
            depth: frameD,
            bevelEnabled: false,
            curveSegments: 24,
          });
          const frameMesh = new THREE.Mesh(frameGeo, activeFront);
          frameMesh.position.set(cx, cy, cz + backD / 2 - dt / 2);
          frameMesh.castShadow = true;
          frameMesh.receiveShadow = true;
          frameMesh.userData.moduleId = mod.id;
          targetGrp.add(frameMesh);
          return;
        }
        if (style === 'MilledInlay') {
          addBox(dw, dh, dt, cx, cy, cz, activeFront, targetGrp);
          addBox(0.75, dh - 14, 0.3, cx + dw * 0.2, cy, cz + dt / 2 + 0.1, goldMat, targetGrp);
          return;
        }
        if (style === 'Mirror') {
          const trim = 1.2;
          addBox(dw, dh, dt * 0.65, cx, cy, cz - dt * 0.15, darkTrimMat, targetGrp);
          addBox(Math.max(4, dw - trim * 2), Math.max(4, dh - trim * 2), 0.5, cx, cy, cz + dt * 0.25, mirrorMat, targetGrp);
          return;
        }
        addBox(dw, dh, dt, cx, cy, cz, activeFront, targetGrp);
      };

      const addWardrobeHandle = (
        hx: number,
        cy: number,
        cz: number,
        handleType: WardrobeModule['handle'],
        doorH: number,
        isSliding: boolean,
        isLeftLeaf = true,
        targetGrp: THREE.Group = grp
      ) => {
        if (handleType === 'None') return;
        if (handleType === 'Knob') {
          const rose = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.5, 16), metalMat);
          rose.rotation.x = Math.PI / 2;
          rose.position.set(hx, cy, cz + 0.25);
          targetGrp.add(rose);
          const knob = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.1, 2.2, 16), metalMat);
          knob.rotation.x = Math.PI / 2;
          knob.position.set(hx, cy, cz + 1.3);
          targetGrp.add(knob);
          return;
        }
        if (handleType === 'RingPull') {
          const rose = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.4, 14), goldMat);
          rose.rotation.x = Math.PI / 2;
          rose.position.set(hx, cy + 2.4, cz + 0.2);
          targetGrp.add(rose);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.42, 10, 24), goldMat);
          ring.position.set(hx, cy, cz + 0.65);
          targetGrp.add(ring);
          return;
        }
        if (handleType === 'HalfMoon') {
          const r = 4.2;
          const shape = new THREE.Shape();
          if (isLeftLeaf) {
            shape.moveTo(0, -r);
            shape.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, true);
            shape.closePath();
          } else {
            shape.moveTo(0, -r);
            shape.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
            shape.closePath();
          }
          const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.2, bevelEnabled: false, curveSegments: 18 });
          const mesh = new THREE.Mesh(geo, goldMat);
          mesh.position.set(isLeftLeaf ? hx + 1.5 : hx - 1.5, cy, cz + 0.1);
          targetGrp.add(mesh);
          return;
        }
        if (handleType === 'Butterfly') {
          const wing = new THREE.Shape();
          wing.moveTo(0, -0.8);
          wing.quadraticCurveTo(2.4, -2.5, 3.4, -1.0);
          wing.quadraticCurveTo(3.8, 0.4, 2.0, 1.0);
          wing.quadraticCurveTo(3.2, 2.4, 1.8, 3.0);
          wing.quadraticCurveTo(0.4, 2.5, 0, 0.8);
          wing.quadraticCurveTo(-0.4, 2.5, -1.8, 3.0);
          wing.quadraticCurveTo(-3.2, 2.4, -2.0, 1.0);
          wing.quadraticCurveTo(-3.8, 0.4, -3.4, -1.0);
          wing.quadraticCurveTo(-2.4, -2.5, 0, -0.8);
          const geo = new THREE.ExtrudeGeometry(wing, { depth: 1.1, bevelEnabled: false, curveSegments: 14 });
          const mesh = new THREE.Mesh(geo, goldMat);
          mesh.position.set(hx, cy, cz + 0.25);
          targetGrp.add(mesh);
          addBox(0.7, 3.6, 1.4, hx, cy + 0.4, cz + 0.85, darkTrimMat, targetGrp);
          return;
        }
        if (handleType === 'LongVerticalBar') {
          addBox(1.5, Math.max(55, doorH * 0.55), isSliding ? 1.0 : 2.2, hx, cy, cz + (isSliding ? 0.5 : 1.1), metalMat, targetGrp);
          return;
        }
        if (handleType === 'ProfileIncaso') {
          addBox(1.5, Math.max(24, doorH * 0.72), 0.7, hx, cy, cz + 0.25, metalMat, targetGrp);
          return;
        }
        if (handleType === 'GolaProfile') {
          addBox(1.8, doorH - 0.6, 1.0, hx, cy, cz - 0.1, darkTrimMat, targetGrp);
          return;
        }
        if (handleType === 'FingerPull') {
          addBox(1.6, 14, isSliding ? 0.8 : 1.5, hx, cy, cz + (isSliding ? 0.35 : 0.75), metalMat, targetGrp);
          return;
        }
        addBox(1.3, 28, isSliding ? 1.0 : 2.2, hx, cy, cz + (isSliding ? 0.5 : 1.1), metalMat, targetGrp);
      };

      const addStyledDoorRow = (
        rowStartY: number,
        rowHeight: number,
        cnt: number,
        doorZ: number
      ) => {
        if (!showDoors || mod.doorSystem === 'Open' || cnt <= 0 || rowHeight < 14) return;
        const doorW = getHingedDoorWidthMm(w * 10, cnt) / 10;
        const doorCy = rowStartY + rowHeight / 2;
        for (let i = 0; i < cnt; i += 1) {
          const isLeft = i % 2 === 0;
          const useSecondary = mod.doorStyle === 'TwoTone' && i % 2 === 1;
          if (doorsOpen) {
            const hingeX = isLeft ? i * (w / cnt) : (i + 1) * (w / cnt);
            const pivot = new THREE.Group();
            pivot.position.set(hingeX, 0, doorZ);
            pivot.rotation.y = isLeft ? -Math.PI * 0.42 : Math.PI * 0.42;

            const localDoorX = isLeft ? doorW / 2 : -doorW / 2;
            addWardrobeStyledDoor(doorW, rowHeight, t, localDoorX, doorCy, 0, mod.doorStyle, useSecondary, pivot);
            if (mod.handle !== 'None') {
              const localHx = isLeft ? doorW - 4 : -doorW + 4;
              addWardrobeHandle(localHx, doorCy, t / 2 + 0.1, mod.handle, rowHeight, false, isLeft, pivot);
            }
            grp.add(pivot);
          } else {
            const cx = (i + 0.5) * (w / cnt);
            addWardrobeStyledDoor(doorW, rowHeight, t, cx, doorCy, doorZ, mod.doorStyle, useSecondary, grp);
            if (mod.handle !== 'None') {
              const hx = isLeft ? cx + doorW / 2 - 4 : cx - doorW / 2 + 4;
              addWardrobeHandle(hx, doorCy, doorZ + t / 2 + 0.1, mod.handle, rowHeight, false, isLeft, grp);
            }
          }
        }
      };

      // Scribe filler strip
      if (isScribe) {
        addBox(w, h, t, w / 2, h / 2, d - t / 2, frontMat);
        grp.position.set(xLeft, 0, zFront);
        grp.rotation.y = rotY;
        return grp;
      }

      // Crown cornice (at very top)
      if (mod.composite?.hasCornice) {
        addBox(w + 2, 5.5, d + 4, w / 2, h + 2.75, d / 2 + 2, frontMat);
      }

      // COMPOSITES (BedBridge, IntegratedDesk, VanityTable, TvTower, Nightstand)
      if (isComposite) {
        const clearCm = mod.composite?.bridgeClearanceCm ?? (mod.presetKind === 'BedBridge' ? 150 : 75);
        const upperTopY = plinth + hc;

        if (mod.presetKind === 'BedBridge') {
          // Left & right structural bridge end panels to floor (no bottom plinth blocking bed!)
          addBox(t, upperTopY, d, t / 2, upperTopY / 2, d / 2, bodyMat);
          addBox(t, upperTopY, d, w - t / 2, upperTopY / 2, d / 2, bodyMat);
          // Back panel inside alcove + bridge
          addBox(w - 2 * t, upperTopY - t, 0.6, w / 2, upperTopY / 2, 1.4, backMat);

          // Overhead Bridge Cabinet (clearCm .. upperTopY)
          const bridgeH = Math.max(36, upperTopY - clearCm);
          addBox(w - 2 * t, t, d, w / 2, clearCm + t / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, upperTopY - t / 2, d / 2, bodyMat);
          const cols = Math.max(2, Math.round(w / 60));
          for (let ci = 1; ci < cols; ci += 1) {
            addBox(t, bridgeH - 2 * t, d - 2, (ci * w) / cols, clearCm + bridgeH / 2, d / 2 + 1, bodyMat);
          }
          if (!showDoors) {
            addBox(w - 2 * t, t, d - 3, w / 2, clearCm + bridgeH / 2, d / 2, bodyMat);
          }
          addStyledDoorRow(clearCm + 0.2, bridgeH - 0.4, cols, d + t / 2 + 0.1);

          // Upholstered Headboard Panel
          if (mod.composite?.hasUpholsteredPanel !== false) {
            const headH = Math.max(55, clearCm - 52);
            const segs = 4;
            const segW = (w - 10) / segs;
            for (let si = 0; si < segs; si += 1) {
              addBox(
                segW - 0.8,
                headH,
                4.5,
                5 + segW * (si + 0.5),
                44 + headH / 2,
                4,
                fabricMat
              );
            }
          }
          // Bed Base with Drawers & Mattress
          if (mod.composite?.hasBedDrawers !== false) {
            const bedW = w - 10;
            const bedD = Math.min(d + 22, 82);
            addBox(bedW, 28, bedD, w / 2, 14, bedD / 2 + 3, secFrontMat);
            // 2 Under-bed drawer fronts & handles
            const drW = (bedW - 2) / 2;
            addBox(drW - 0.6, 22, 1.4, 5 + drW / 2, 15, bedD + 3.6, frontMat);
            addBox(drW - 0.6, 22, 1.4, w - 5 - drW / 2, 15, bedD + 3.6, frontMat);
            addBox(14, 1.2, 1.4, 5 + drW / 2, 15, bedD + 4.8, metalMat);
            addBox(14, 1.2, 1.4, w - 5 - drW / 2, 15, bedD + 4.8, metalMat);
            // Mattress & Pillows
            addBox(bedW - 2, 14, bedD - 2, w / 2, 35, bedD / 2 + 3, mattressMat);
            addBox(bedW * 0.36, 6, 22, w * 0.29, 45, 18, fabricMat);
            addBox(bedW * 0.36, 6, 22, w * 0.71, 45, 18, fabricMat);
          }
          if (ledZones.includes('under_bridge_niche')) {
            addBox(w - 2 * t, 0.5, 0.7, w / 2, clearCm - 0.3, d * 0.65, ledMat);
          }
        } else if (mod.presetKind === 'IntegratedDesk' || mod.presetKind === 'VanityTable') {
          const overheadY = Math.min(upperTopY - 40, Math.max(clearCm + 92, 170));
          const overheadH = Math.max(36, upperTopY - overheadY);
          // Full side panels down to floor (open leg space under desk!)
          addBox(t, upperTopY, d, t / 2, upperTopY / 2, d / 2, bodyMat);
          addBox(t, upperTopY, d, w - t / 2, upperTopY / 2, d / 2, bodyMat);
          addBox(w - 2 * t, upperTopY - t, 0.6, w / 2, upperTopY / 2, 1.4, backMat);

          // Desk / Vanity Worktop at clearCm
          const topD = d + 6;
          addBox(w - 2 * t, 2.8, topD, w / 2, clearCm, topD / 2, secFrontMat);
          // Under-desk slim 2-drawer apron (leaves full knee space below ~62 cm!)
          const apronH = 12;
          addBox(w - 2 * t, apronH, d - 4, w / 2, clearCm - 1.4 - apronH / 2, (d - 4) / 2 + 2, bodyMat);
          const drW = (w - 2 * t - 0.6) / 2;
          addBox(drW, apronH - 0.6, t, t + drW / 2, clearCm - 1.4 - apronH / 2, d - 1.2, frontMat);
          addBox(drW, apronH - 0.6, t, w - t - drW / 2, clearCm - 1.4 - apronH / 2, d - 1.2, frontMat);
          addBox(12, 1.1, 1.4, t + drW / 2, clearCm - 1.4 - apronH / 2, d - 0.1, metalMat);
          addBox(12, 1.1, 1.4, w - t - drW / 2, clearCm - 1.4 - apronH / 2, d - 0.1, metalMat);

          // Overhead Closed Cabinet
          addBox(w - 2 * t, t, d, w / 2, overheadY + t / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, upperTopY - t / 2, d / 2, bodyMat);
          const cabDoors = Math.max(2, Math.round(w / 55));
          addStyledDoorRow(overheadY + 0.2, overheadH - 0.4, cabDoors, d + t / 2 + 0.1);

          if (mod.presetKind === 'VanityTable') {
            if (mod.composite?.mirrorShape === 'rect') {
              addBox(w * 0.56, 66, 1.4, w / 2, clearCm + 42, 4, mirrorMat);
              addBox(w * 0.58, 68, 0.7, w / 2, clearCm + 42, 3.1, ledMat);
            } else {
              const r = Math.min(w * 0.28, 32);
              const mCyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.4, 28), mirrorMat);
              mCyl.rotation.x = Math.PI / 2;
              mCyl.position.set(w / 2, clearCm + r + 14, 4.5);
              mCyl.userData.moduleId = mod.id;
              grp.add(mCyl);
              const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.8, 0.6, 10, 32), ledMat);
              ring.position.set(w / 2, clearCm + r + 14, 3.8);
              grp.add(ring);
            }
            if (mod.composite?.hasStool !== false) {
              const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 8, 20), fabricMat);
              stoolSeat.position.set(w / 2, 42, d + 16);
              grp.add(stoolSeat);
              for (const offsetX of [-11, 11]) {
                for (const offsetZ of [-11, 11]) {
                  const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 38, 12), goldMat);
                  leg.position.set(w / 2 + offsetX, 19, d + 16 + offsetZ);
                  grp.add(leg);
                }
              }
            }
          } else if (mod.composite?.hasFloatingShelves !== false) {
            addBox(w - 2 * t, 2.2, 24, w / 2, clearCm + 38, 13, bodyMat);
            addBox(w - 2 * t, 2.2, 24, w / 2, clearCm + 70, 13, bodyMat);
          }
          if (ledZones.includes('under_bridge_niche')) {
            addBox(w - 2 * t, 0.5, 0.7, w / 2, overheadY - 0.3, d * 0.65, ledMat);
          }
        } else if (mod.presetKind === 'TvTower') {
          const consoleTopY = Math.max(plinth + 42, Math.min(72, clearCm));
          const overheadY = Math.min(upperTopY - 40, consoleTopY + 105);
          const overheadH = Math.max(36, upperTopY - overheadY);

          // Plinth + Side Panels + Top + Console Top + Overhead Floor
          if (plinth > 0 && mod.plinthSideMode !== 'sidesToFloor') {
            addBox(w - 0.4, plinth, d - 5, w / 2, plinth / 2, d / 2 - 1.5, plinthMat);
          }
          const sStart = mod.plinthSideMode === 'sidesToFloor' ? 0 : plinth;
          const sH = mod.plinthSideMode === 'sidesToFloor' ? upperTopY : hc;
          addBox(t, sH, d, t / 2, sStart + sH / 2, d / 2, bodyMat);
          addBox(t, sH, d, w - t / 2, sStart + sH / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, plinth + t / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, consoleTopY - t / 2, d / 2, secFrontMat);
          addBox(w - 2 * t, t, d, w / 2, overheadY + t / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, upperTopY - t / 2, d / 2, bodyMat);
          addBox(w - 2.4, hc - 2.4, 0.6, w / 2, plinth + hc / 2, 1.4, backMat);

          // Lower Console: 2 External Drawers
          const drH = consoleTopY - t - plinth;
          const drW = (w - 0.6) / 2;
          for (let di = 0; di < 2; di += 1) {
            const dcx = 0.15 + drW / 2 + di * (drW + 0.3);
            addBox(drW, drH - 0.3, t, dcx, plinth + drH / 2, d + t / 2 + 0.1, secFrontMat);
            addBox(14, 1.2, 1.6, dcx, plinth + drH / 2, d + t + 0.9, metalMat);
          }

          // Center TV Niche: Inset TV Backing Panel + Mounted Flat-Screen TV + Halo LED
          const tvPanelW = w - 2 * t;
          const tvPanelH = overheadY - consoleTopY - 2;
          addBox(tvPanelW, tvPanelH, 2.0, w / 2, consoleTopY + tvPanelH / 2, d * 0.28, secFrontMat);
          const tvW = Math.min(w * 0.78, 125);
          const tvH = Math.min(tvPanelH * 0.68, 62);
          const tvCy = consoleTopY + tvPanelH * 0.5;
          addBox(tvW + 1.4, tvH + 1.4, 1.2, w / 2, tvCy, d * 0.31, blackFrameMat);
          addBox(tvW, tvH, 1.0, w / 2, tvCy, d * 0.325, tvScreenMat);
          addBox(16, 4, 2, w / 2, consoleTopY + 6, d * 0.31, darkTrimMat);
          if (ledZones.includes('under_bridge_niche')) {
            addBox(tvW, 0.6, 0.6, w / 2, tvCy + tvH / 2 + 1.5, d * 0.3, ledMat);
            addBox(w - 2 * t, 0.5, 0.7, w / 2, overheadY - 0.3, d * 0.75, ledMat);
          }

          // Upper Closed Cabinet Doors
          const cabDoors = Math.max(2, Math.round(w / 55));
          addStyledDoorRow(overheadY + 0.2, overheadH - 0.4, cabDoors, d + t / 2 + 0.1);
        } else if (mod.presetKind === 'Nightstand') {
          if (plinth > 0) {
            addBox(w - 0.4, plinth, d - 5, w / 2, plinth / 2, d / 2 - 1.5, plinthMat);
          }
          addBox(t, hc, d, t / 2, plinth + hc / 2, d / 2, bodyMat);
          addBox(t, hc, d, w - t / 2, plinth + hc / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, plinth + t / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, plinth + hc - t / 2, d / 2, bodyMat);
          addBox(w - 2.4, hc - 2.4, 0.4, w / 2, plinth + hc / 2, 1.4, backMat);
          const drZoneH = Math.round(hc * 0.66);
          addBox(w - 2 * t, t, d - 2, w / 2, plinth + drZoneH + t / 2, d / 2, bodyMat);
          const eachH = drZoneH / 2;
          for (let di = 0; di < 2; di += 1) {
            const dcy = plinth + (di + 0.5) * eachH;
            addBox(w - 0.3, eachH - 0.3, t, w / 2, dcy, d + t / 2 + 0.1, secFrontMat);
            addBox(12, 1.2, 1.6, w / 2, dcy, d + t + 0.9, metalMat);
          }
          if (mod.hasLedStrip) {
            addBox(w - 2 * t, 0.5, 0.6, w / 2, plinth + hc - t - 0.3, d - 3, ledMat);
          }
        }

        if (mod.id === selectedId) {
          const selMat = new THREE.MeshBasicMaterial({ color: '#3b82f6' });
          const marker = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, 1.4), selMat);
          marker.position.set(w / 2, 0.4, d + 3);
          marker.userData.moduleId = mod.id;
          marker.userData.isSelectionHighlight = true;
          grp.add(marker);
        }

        grp.position.set(xLeft, 0, zFront);
        grp.rotation.y = rotY;
        return grp;
      }

      // STANDARD & SPECIALTY WARDROBES
      // Plinth (setback 3 cm)
      if (plinth > 0 && mod.plinthSideMode !== 'sidesToFloor') {
        addBox(
          w - 0.4,
          plinth,
          d - WARDROBE_PRODUCTION_STANDARDS.plinthSetbackCm - 2,
          w / 2,
          plinth / 2,
          d / 2 - WARDROBE_PRODUCTION_STANDARDS.plinthSetbackCm / 2,
          plinthMat
        );
      }

      const sideStartY = mod.plinthSideMode === 'sidesToFloor' ? 0 : plinth;
      const sideH = mod.plinthSideMode === 'sidesToFloor' ? hc + plinth : hc;
      const isCurvedOpenEnd = !!mod.hasCurvedEnd && (mod.presetKind === 'OpenTower' || mod.doorSystem === 'Open');
      const curvedRadius = Math.min(w * 0.45, d * 0.68);

      // Carcass
      addBox(t, sideH, d, t / 2, sideStartY + sideH / 2, d / 2, bodyMat);
      if (isCurvedOpenEnd) {
        // Curved-end open tower: rounded bottom/top boards + slim curved rear-right corner post (never solid block!)
        addRoundedShelf(w, d, plinth + t / 2, curvedRadius, bodyMat);
        addRoundedShelf(w, d, plinth + hc - t / 2, curvedRadius, bodyMat);
        addBox(t, hc - 2 * t, t, w - t / 2, plinth + hc / 2, t / 2 + 1.4, bodyMat);
        addBox(w - 2 * t, hc - 2 * t, 0.4, w / 2, plinth + hc / 2, 1.4, backMat);
      } else {
        addBox(t, sideH, d, w - t / 2, sideStartY + sideH / 2, d / 2, bodyMat);
        addBox(w - 2 * t, t, d, w / 2, plinth + t / 2, d / 2, bodyMat);
        addBox(w - 2 * t, t, d, w / 2, plinth + hc - t / 2, d / 2, bodyMat);
        addBox(w - 2.4, hc - 2.4, 0.4, w / 2, plinth + hc / 2, 1.4, backMat);
      }

      // Bays & Zones (N-02 + N-09)
      const bays = getEffectiveModuleBays(mod);
      let bayX = 0;
      let maxExternalDrawerCm = 0;

      bays.forEach((bay, bIdx) => {
        const bw = bay.widthCm;
        if (bIdx > 0) {
          addBox(t, hc - 2 * t, d - 2, bayX, plinth + hc / 2, d / 2 + 1, bodyMat);
        }

        let yCur = plinth + t;
        bay.zones.forEach((zone, zIdx) => {
          if (zIdx > 0) {
            addBox(Math.max(10, bw - t), t, d - 2, bayX + bw / 2, yCur + t / 2, d / 2 + 1, bodyMat);
            yCur += t;
          }

          if (zone.kind === 'Shelves' || zone.kind === 'ShoeRack') {
            const count = zone.shelfCount ?? 4;
            const step = zone.heightCm / (count + 1);
            for (let s = 1; s <= count; s += 1) {
              const shelfY = yCur + s * step;
              if (isCurvedOpenEnd && bIdx === bays.length - 1) {
                addRoundedShelf(bw - t, d - 2, shelfY, curvedRadius, bodyMat);
              } else {
                addBox(Math.max(10, bw - 2 * t), t, d - 4, bayX + bw / 2, shelfY, d / 2 + 1, bodyMat);
              }
              if (ledZones.includes('shelf_edge')) {
                addBox(
                  Math.max(8, bw - 2 * t - (isCurvedOpenEnd ? curvedRadius * 0.5 : 2)),
                  0.45,
                  0.55,
                  bayX + (isCurvedOpenEnd ? (bw - curvedRadius * 0.3) / 2 : bw / 2),
                  shelfY - t / 2 - 0.25,
                  d - 3.5,
                  ledMat
                );
              }
            }
          } else if (
            zone.kind === 'HangLong' ||
            zone.kind === 'HangShort' ||
            zone.kind === 'HangDouble'
          ) {
            const rodGeo = new THREE.CylinderGeometry(1.1, 1.1, Math.max(10, bw - 2 * t), 12);
            const rod = new THREE.Mesh(rodGeo, metalMat);
            rod.rotation.z = Math.PI / 2;
            rod.position.set(bayX + bw / 2, yCur + zone.heightCm - 5, d * 0.55);
            rod.userData.moduleId = mod.id;
            grp.add(rod);

            if (ledZones.includes('inside_hanging')) {
              addBox(Math.max(10, bw - 2 * t - 2), 0.45, 0.6, bayX + bw / 2, yCur + zone.heightCm - 0.4, d - 4, ledMat);
            }

            if (zone.kind === 'HangDouble') {
              const rod2 = new THREE.Mesh(rodGeo, metalMat);
              rod2.rotation.z = Math.PI / 2;
              rod2.position.set(bayX + bw / 2, yCur + zone.heightCm * 0.45, d * 0.55);
              rod2.userData.moduleId = mod.id;
              grp.add(rod2);
            }
          } else if (zone.kind === 'Drawers') {
            const count = zone.drawerCount ?? 4;
            const isExt = zone.frontType === 'external';
            const extStartY = isExt && zIdx === 0 ? plinth + 0.15 : yCur;
            const extTotalH = isExt && zIdx === 0 ? zone.heightCm + t - 0.15 : zone.heightCm;
            const eachH = extTotalH / count;
            if (isExt && zIdx === 0) {
              maxExternalDrawerCm = Math.max(maxExternalDrawerCm, zone.heightCm + t);
            }
            for (let di = 0; di < count; di += 1) {
              const dCy = extStartY + di * eachH + eachH / 2;
              addBox(
                isExt ? Math.max(10, bw - 0.3) : Math.max(10, bw - 2 * t - 0.6),
                eachH - 0.3,
                t,
                bayX + bw / 2,
                dCy,
                isExt ? d + t / 2 + 0.1 : d - 3.5,
                isExt && mod.doorStyle === 'TwoTone' ? secFrontMat : frontMat
              );
              if (isExt) {
                addBox(12, 1.1, 1.6, bayX + bw / 2, dCy, d + t + 0.9, metalMat);
              }
            }
          }
          yCur += zone.heightCm;
        });

        bayX += bw;
      });

      // Vertical LED profile (L3)
      if (ledZones.includes('vertical_profile')) {
        addBox(0.5, hc - 6, 0.55, t + 0.4, plinth + hc / 2, d - 3.5, ledMat);
      }

      // TopRows (1-2 independent tiers) with hollow carcass, back panel, and interior partitions
      if (topBoxTotal > 0) {
        const rows =
          mod.topRows && mod.topRows.length > 0
            ? mod.topRows
            : [{ id: 'tr', heightCm: topBoxTotal, doorCount: Math.max(1, mod.doorCount) }];
        let trY = plinth + hc;
        rows.forEach((tr) => {
          const doorCnt = Math.max(1, tr.doorCount);
          // Left & right sides, bottom, top
          addBox(t, tr.heightCm, d, t / 2, trY + tr.heightCm / 2, d / 2, bodyMat);
          addBox(t, tr.heightCm, d, w - t / 2, trY + tr.heightCm / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, trY + t / 2, d / 2, bodyMat);
          addBox(w - 2 * t, t, d, w / 2, trY + tr.heightCm - t / 2, d / 2, bodyMat);
          // Recessed back panel
          addBox(w - 2.4, Math.max(2, tr.heightCm - 2 * t), 0.4, w / 2, trY + tr.heightCm / 2, 1.4, backMat);

          // Interior vertical partition dividers between doors/compartments
          for (let k = 1; k < doorCnt; k += 1) {
            const divX = (k * w) / doorCnt;
            addBox(t, Math.max(2, tr.heightCm - 2 * t), Math.max(4, d - 3), divX, trY + tr.heightCm / 2, d / 2, bodyMat);
          }

          // Interior horizontal shelf inside each compartment if height >= 45 cm
          if (tr.heightCm >= 45) {
            for (let k = 0; k < doorCnt; k += 1) {
              const bayW = w / doorCnt - t;
              const bayCx = (k + 0.5) * (w / doorCnt);
              addBox(Math.max(4, bayW - 0.4), t, Math.max(4, d - 4), bayCx, trY + tr.heightCm / 2, d / 2, bodyMat);
            }
          }

          addStyledDoorRow(trY + 0.15, tr.heightCm - 0.3, doorCnt, d + t / 2 + 0.1);
          trY += tr.heightCm;
        });
      }

      // Doors (Hinged / Sliding) with interactive opening
      if (showDoors && mod.doorSystem !== 'Open' && mod.doorCount > 0) {
        const doorH = Math.max(30, hc - maxExternalDrawerCm - 0.3);
        const doorCy = plinth + maxExternalDrawerCm + doorH / 2 + 0.1;

        if (mod.doorSystem === 'Hinged') {
          const doorW = getHingedDoorWidthMm(w * 10, mod.doorCount) / 10;
          for (let i = 0; i < mod.doorCount; i += 1) {
            const isLeft = i % 2 === 0;
            const doorZ = d + t / 2 + 0.1;
            const useSecondary = mod.doorStyle === 'TwoTone' && i % 2 === 1;

            if (doorsOpen) {
              const hingeX = isLeft ? i * (w / mod.doorCount) : (i + 1) * (w / mod.doorCount);
              const pivot = new THREE.Group();
              pivot.position.set(hingeX, 0, doorZ);
              pivot.rotation.y = isLeft ? -Math.PI * 0.42 : Math.PI * 0.42;

              const localDoorX = isLeft ? doorW / 2 : -doorW / 2;
              addWardrobeStyledDoor(doorW, doorH, t, localDoorX, doorCy, 0, mod.doorStyle, useSecondary, pivot);

              if (mod.handle !== 'None') {
                const localHx = isLeft ? doorW - 4 : -doorW + 4;
                addWardrobeHandle(localHx, doorCy, t / 2 + 0.15, mod.handle, doorH, false, isLeft, pivot);
              }
              grp.add(pivot);
            } else {
              const cx = (i + 0.5) * (w / mod.doorCount);
              addWardrobeStyledDoor(doorW, doorH, t, cx, doorCy, doorZ, mod.doorStyle, useSecondary, grp);

              if (mod.handle !== 'None') {
                const hx = isLeft ? cx + doorW / 2 - 4 : cx - doorW / 2 + 4;
                addWardrobeHandle(hx, doorCy, d + t + 0.15, mod.handle, doorH, false, isLeft, grp);
              }
            }
          }
        } else {
          const overlap = WARDROBE_PRODUCTION_STANDARDS.slidingOverlapCm;
          const doorW = (w + (mod.doorCount - 1) * overlap) / mod.doorCount;
          for (let i = 0; i < mod.doorCount; i += 1) {
            const trackZ = i % 2 === 0 ? d - 1.2 : d + 1.4;
            const openShift = doorsOpen ? (i % 2 === 0 ? doorW * 0.65 : -doorW * 0.65) : 0;
            const cx = doorW / 2 + i * (doorW - overlap) + openShift;
            const useSecondary = mod.doorStyle === 'TwoTone' && i % 2 === 1;
            addWardrobeStyledDoor(doorW, hc - 0.4, t, cx, plinth + hc / 2, trackZ, mod.doorStyle, useSecondary, grp);

            if (mod.handle !== 'None') {
              const isLeft = i % 2 === 0;
              const hx = isLeft ? cx - doorW / 2 + 2.5 : cx + doorW / 2 - 2.5;
              addWardrobeHandle(hx, plinth + hc * 0.48, trackZ + t / 2 + 0.05, mod.handle, hc - 0.4, true, isLeft, grp);
            }
          }
        }
      }

      // Selected marker
      if (mod.id === selectedId) {
        const selMat = new THREE.MeshBasicMaterial({ color: '#3b82f6' });
        const marker = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, 1.4), selMat);
        marker.position.set(w / 2, 0.4, d + 3);
        marker.userData.moduleId = mod.id;
        marker.userData.isSelectionHighlight = true;
        grp.add(marker);
      }

      grp.position.set(xLeft, 0, zFront);
      grp.rotation.y = rotY;
      return grp;
    };

    // Place arms A, B, C with exact connected L/U corners
    const totalA = config.modulesA.reduce((s, m) => s + m.widthCm, 0);
    const maxDepthA = Math.max(60, ...config.modulesA.map((m) => m.depthCm));
    const backWallZ = -30;
    let cursorX = -totalA / 2;
    config.modulesA.forEach((mod) => {
      wardrobeRoot.add(buildWardrobeModuleGroup(mod, cursorX, backWallZ, 0));
      cursorX += mod.widthCm;
    });

    if (config.layoutShape === 'LShape' || config.layoutShape === 'UShape') {
      let cursorB = backWallZ + maxDepthA;
      config.modulesB.forEach((mod) => {
        // +Math.PI/2 rotates local +X to -Z and +Z to +X (facing room); place at cursorB + mod.widthCm
        wardrobeRoot.add(buildWardrobeModuleGroup(mod, -totalA / 2, cursorB + mod.widthCm, Math.PI / 2));
        cursorB += mod.widthCm;
      });
    }

    if (config.layoutShape === 'UShape') {
      let cursorC = backWallZ + maxDepthA;
      config.modulesC.forEach((mod) => {
        // -Math.PI/2 rotates local +X to +Z and +Z to -X (facing room)
        wardrobeRoot.add(buildWardrobeModuleGroup(mod, totalA / 2, cursorC, -Math.PI / 2));
        cursorC += mod.widthCm;
      });
    }

    if (edgedFacesRef.current) {
      applyEdgedFacesToGroup(wardrobeRoot, true, { colorHex: 0xcbd5e1, opacity: 0.85 });
    }

    // Coalesced on-demand rendering
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl?.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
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
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed && !contextLostRef.current) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(wardrobeRoot.children, true);
      const hitMod = hits.find((h) => typeof h.object.userData?.moduleId === 'string');
      if (hitMod) {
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
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      const safeW = Math.max(300, w);
      const safeH = Math.max(240, h);
      camera.aspect = safeW / safeH;
      camera.updateProjectionMatrix();
      renderer.setSize(safeW, safeH);
      requestRender();
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      savedCameraRef.current = {
        pos: camera.position.clone(),
        target: controls.target.clone(),
      };
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', onResize);
      detachContextListeners();
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      removeEdgedFacesFromGroup(wardrobeRoot);
      disposeThreeSubtree(wardrobeRoot);
      floorGeo.dispose();
      floorMat.dispose();
      grid.geometry.dispose();
      const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
      gridMats.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      ambientLightRef.current = null;
      wardrobeRootRef.current = null;
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      requestRenderRef.current = null;
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [config, selectedId, showDoors, effectiveDoorsOpen, showGrid, retryCount, attachContextListeners, setGlError]);

  const handleExport3dImage = async () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera || glError || contextLost || isExportingImage) return;

    // Çzgjidh kabinetin aktiv për pastërti maksimale të imazhit AI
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
        buildThreeExportFilename('Dollap_3D_Perspektiva', 'png', exportTransparent),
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

  const setCameraPreset = (pos: [number, number, number], target: [number, number, number]) => {
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(...pos);
    controlsRef.current.target.set(...target);
    controlsRef.current.update();
    requestRenderRef.current?.();
  };

  useLrgxRoomContext3D({
    sceneRef,
    furnitureGroupRef: wardrobeRootRef,
    moduleType: 'wardrobe',
    requestRenderRef,
    geometryVersion: config,
  });

  const handleCameraPreset = (preset: ViewportCameraPreset) => {
    setActiveCamPreset(preset);
    if (preset === 'isometric') {
      setCameraPreset([160, 175, 360], [0, 115, 0]);
    } else if (preset === 'front') {
      setCameraPreset([0, 125, 380], [0, 120, 0]);
    } else if (preset === 'top') {
      setCameraPreset([0, 440, 20], [0, 115, 0]);
    } else if (preset === 'side') {
      setCameraPreset([380, 125, 0], [0, 120, 0]);
    }
  };

  if (glError || contextLost) {
    return (
      <div role="alert" className="h-full flex flex-col items-center justify-center gap-2 bg-zinc-950 text-zinc-400 text-xs p-6 text-center">
        <Box className="w-8 h-8 text-zinc-500" />
        <span className="font-semibold text-zinc-200">
          {contextLost
            ? 'Konteksti WebGL u ndërpre përkohësisht.'
            : 'Pamja 3D (WebGL) nuk është e disponueshme në këtë mjedis.'}
        </span>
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
          : 'relative h-full w-full overflow-hidden bg-zinc-950'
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
        onResetCamera={() => handleCameraPreset('isometric')}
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
        vertical="wardrobe"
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

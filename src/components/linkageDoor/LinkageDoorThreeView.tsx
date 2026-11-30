/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  LinkageDoorInput,
  SYSTEM_CONSTANTS,
  LinkageDoorSolution,
} from '../../types/linkageDoor';
import { createUnifiedHandle3D } from '../../services/unifiedHandleGeometry';
import { solveLinkageSystem } from '../../services/linkageDoorSolver';
import { useWebglGuard } from '../../hooks/useWebglGuard';
import { detectSoftwareGl, disposeThreeSubtree } from '../../utils/webglUtils';
import { applyEdgedFacesToGroup } from '../../utils/threeEdgedFaces';
import {
  buildThreeExportFilename,
  captureThreeCanvasImage,
  copyImageBlobToClipboard,
  downloadImageBlob,
  runWithoutSelectionHighlight,
} from '../../utils/webglImageExport';
import { Box, ShieldAlert } from 'lucide-react';
import { AiPromptExportModal } from '../preview/AiPromptExportModal';
import { UnifiedViewportHUD, type ViewportCameraPreset } from '../shared/UnifiedViewportHUD';
import { useLrgxRoomContext3D } from '../lrgx/useLrgxRoomContext3D';
import { useViewportFullscreen } from '../../hooks/useViewportFullscreen';

interface LinkageDoorThreeViewProps {
  input: LinkageDoorInput;
  onChangeInput: (updater: Partial<LinkageDoorInput>) => void;
  doorsHidden?: boolean;
  onToggleDoorsHidden?: (next: boolean) => void;
}

export const LinkageDoorThreeView: React.FC<LinkageDoorThreeViewProps> = ({
  input,
  onChangeInput,
  doorsHidden,
  onToggleDoorsHidden,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { wrapperRef, isFullscreen, toggleFullscreen } = useViewportFullscreen();
  const [cameraFov, setCameraFov] = useState<number>(42);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const isSoftwareGlRef = useRef<boolean>(detectSoftwareGl());

  const { glError, setGlError, contextLost, attachContextListeners, handleRetry } =
    useWebglGuard();

  const [activeCamPreset, setActiveCamPreset] = useState<ViewportCameraPreset>('isometric');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [exportTransparent, setExportTransparent] = useState<boolean>(true);
  const [ambientIntensity, setAmbientIntensity] = useState<number>(0.85);
  const [edgedFaces, setEdgedFaces] = useState<boolean>(false);
  const [localDoorsHidden, setLocalDoorsHidden] = useState<boolean>(false);
  const effectiveDoorsHidden = doorsHidden ?? localDoorsHidden;
  const showDoors = !effectiveDoorsHidden;
  const effectiveDoorsOpen = !effectiveDoorsHidden && input.openRatio > 0.1;
  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
  const [copiedImage, setCopiedImage] = useState<boolean>(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState<boolean>(false);
  const [imageNotice, setImageNotice] = useState<{ text: string; isError?: boolean } | null>(
    null
  );

  const toggleDoorsHidden = () => {
    const next = !effectiveDoorsHidden;
    if (onToggleDoorsHidden) onToggleDoorsHidden(next);
    else setLocalDoorsHidden(next);
  };

  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [cameraFov]);

  const solution = useMemo(() => solveLinkageSystem(input), [input]);

  const trackTimer = (fn: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timersRef.current.delete(timer);
      if (isMountedRef.current) fn();
    }, ms);
    timersRef.current.add(timer);
  };

  // 1. Inicializimi i skenës Three.js
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    isMountedRef.current = true;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x272c38);
    scene.fog = new THREE.FogExp2(0x272c38, 0.00015);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(cameraFov, width / height, 10, 25000);
    camera.position.set(2200, 2000, 3200);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGlRef.current,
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
    renderer.setPixelRatio(isSoftwareGlRef.current ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGlRef.current;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);
    const detachContextListeners = attachContextListeners(renderer);

    // Studio Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Studio 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444955, 1.15);
    hemiLight.position.set(0, 3500, 0);
    scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, ambientIntensity);
    ambientLightRef.current = ambientLight;
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff8f0, 2.0);
    keyLight.position.set(2500, 3800, 3200);
    keyLight.castShadow = !isSoftwareGlRef.current;
    if (keyLight.shadow) {
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.bias = -0.0001;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd0e0ff, 1.2);
    fillLight.position.set(-3000, 2200, 2500);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.9);
    rimLight.position.set(0, 3200, -2500);
    scene.add(rimLight);

    // Dyshemeja Studio dhe Rrjeta
    const floorGeo = new THREE.PlaneGeometry(16000, 16000);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1f232d,
      roughness: 0.85,
      metalness: 0.05,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.5;
    floorMesh.receiveShadow = !isSoftwareGlRef.current;
    floorMesh.name = 'studio-floor-plane';
    floorMesh.userData.isFloorPlane = true;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(12000, 120, 0x475569, 0x334155);
    gridHelper.position.y = 0.2;
    gridHelper.name = 'studio-grid-helper';
    gridHelper.userData.isGridHelper = true;
    gridHelperRef.current = gridHelper;
    scene.add(gridHelper);

    // Grupi dinamik për dyert dhe karkasën
    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGlRef.current;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 + 0.02;
    controls.target.set(1200, 1300, 0);
    controls.update();
    controlsRef.current = controls;

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animId);
      detachContextListeners();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      disposeThreeSubtree(scene);
    };
  }, [attachContextListeners, setGlError]);

  useEffect(() => {
    if (ambientLightRef.current) ambientLightRef.current.intensity = ambientIntensity;
  }, [ambientIntensity]);

  // 2. Ndërtimi i gjeometrive 3D për Linkage Pocket Door
  useEffect(() => {
    const dynamicGroup = dynamicGroupRef.current;
    if (!dynamicGroup) return;

    // Pastro objektet e mëparshme
    while (dynamicGroup.children.length > 0) {
      const child = dynamicGroup.children[0];
      dynamicGroup.remove(child);
      disposeThreeSubtree(child);
    }

    const C = SYSTEM_CONSTANTS;
    const sol = solution;
    const castShadow = !isSoftwareGlRef.current;

    // Materialet PBR Studio
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x22252c, // Black Anodized 6063-T5
      roughness: 0.35,
      metalness: 0.45,
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x2b3036, // Fume Tinted Glass
      transmission: 0.82,
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
      ior: 1.52,
    });

    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x475569, // Extruded Aluminum Ceiling Track
      roughness: 0.28,
      metalness: 0.7,
    });

    const damperMat = new THREE.MeshStandardMaterial({
      color: 0x10b981, // Teal/Green Soft-close Damper Body
      roughness: 0.3,
      metalness: 0.5,
    });

    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8, // Stainless / Polyoxymethylene Wheel
      roughness: 0.25,
      metalness: 0.8,
    });

    const handleMat = new THREE.MeshStandardMaterial({
      color: 0xd8dce2, // Brushed Inox Handle
      roughness: 0.2,
      metalness: 0.9,
    });

    const woodPocketMat = new THREE.MeshStandardMaterial({
      color: 0x6b4f3b, // Natural Walnut / Architectural Wood
      roughness: 0.6,
      metalness: 0.02,
    });

    const floorStripMat = new THREE.MeshStandardMaterial({
      color: 0xb45309, // Brass / Satin Inox Floor Strip
      roughness: 0.25,
      metalness: 0.85,
    });

    // A. Shina e Fshehur në Tavan (Concealed Top Track)
    const trackWidth = sol.glassCavityWidth;
    const trackLength = sol.totalTrackLength;
    const trackHeight = C.topTrackRecess; // 50mm

    const trackGroup = new THREE.Group();
    // Kutia kryesore e shinës
    const trackBody = new THREE.Mesh(
      new THREE.BoxGeometry(trackLength, trackHeight, trackWidth),
      trackMat
    );
    trackBody.position.set(trackLength / 2, input.H_opening - trackHeight / 2, trackWidth / 2);
    trackBody.castShadow = castShadow;
    trackGroup.add(trackBody);

    // Amortizatorët Soft-Close/Soft-Open në çdo kanal
    for (let i = 0; i < sol.N; i += 1) {
      const zSlot = (i + 0.5) * sol.trackPitch;
      // Amortizatori i brendshëm në xhep
      const damperIn = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 120, 16), damperMat);
      damperIn.rotation.z = Math.PI / 2;
      damperIn.position.set(80, input.H_opening - 25, zSlot);
      trackGroup.add(damperIn);

      // Amortizatori i jashtëm në mbyllje
      const damperOut = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 120, 16), damperMat);
      damperOut.rotation.z = Math.PI / 2;
      damperOut.position.set(trackLength - 80, input.H_opening - 25, zSlot);
      trackGroup.add(damperOut);
    }
    dynamicGroup.add(trackGroup);

    // B. Shiriti Mbrojtës i Dyshemesë (Floor Protection Strip)
    if (input.hasFloorStrip) {
      const stripMesh = new THREE.Mesh(
        new THREE.BoxGeometry(trackLength, 3, trackWidth),
        floorStripMat
      );
      stripMesh.position.set(trackLength / 2, 1.5, trackWidth / 2);
      stripMesh.receiveShadow = castShadow;
      dynamicGroup.add(stripMesh);
    }

    // C. Karkasa e Xhepit prej Druri (Pocket Cabinet)
    if (input.isPocketMode) {
      const pocketGroup = new THREE.Group();
      const pD = input.D_pocket;
      const pW = sol.totalPocketBlockWidth;
      const pH = input.H_opening;
      const t = C.dividerThickness; // 18mm

      // Paneli i pasmë i xhepit (Back Wall)
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(t, pH, pW), woodPocketMat);
      backWall.position.set(t / 2, pH / 2, pW / 2);
      backWall.castShadow = castShadow;
      pocketGroup.add(backWall);

      // Paneli i tavanit të xhepit (Top Cap)
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(pD, t, pW), woodPocketMat);
      topCap.position.set(pD / 2, pH - t / 2, pW / 2);
      pocketGroup.add(topCap);

      // Faqja anësore e jashtme e majtë
      const leftOuter = new THREE.Mesh(new THREE.BoxGeometry(pD, pH, t), woodPocketMat);
      leftOuter.position.set(pD / 2, pH / 2, t / 2);
      pocketGroup.add(leftOuter);

      // Faqja anësore e jashtme e djathtë
      const rightOuter = new THREE.Mesh(new THREE.BoxGeometry(pD, pH, t), woodPocketMat);
      rightOuter.position.set(pD / 2, pH / 2, pW - t / 2);
      pocketGroup.add(rightOuter);

      // Paneli ndarës MDF 18mm mes zgavrës së xhamave dhe kanalit 60mm të derës mbuluese
      if (input.hasCoverDoor) {
        const divider = new THREE.Mesh(new THREE.BoxGeometry(pD, pH, t), woodPocketMat);
        const zDiv = sol.glassCavityWidth + t + t / 2;
        divider.position.set(pD / 2, pH / 2, zDiv);
        pocketGroup.add(divider);

        // Kanati mbulues Pivot & Slide (Salice Exedra Gravity / Hawa Concepta)
        // Logjika e pozicionit me coverDoorRatio:
        // 0.0 = derë e mbyllur para grykës së xhepit; 1.0 = e tërhequr brenda kanalit 60mm
        const effectiveCoverRatio = effectiveDoorsOpen ? 1.0 : sol.canCloseCoverDoor ? input.coverDoorRatio : 1.0;
        const coverDoorW = Math.max(300, pW);
        const coverDoorH = pH - 24;
        const coverDoorGroup = new THREE.Group();
        coverDoorGroup.name = 'linkage-door-cover';
        coverDoorGroup.visible = showDoors;

        // Paneli i derës
        const coverDoorMesh = new THREE.Mesh(
          new THREE.BoxGeometry(20, coverDoorH, coverDoorW),
          woodPocketMat
        );
        coverDoorMesh.castShadow = castShadow;

        // Kinematika e Pivot & Slide:
        // Kur effectiveCoverRatio = 0 -> Rrotullim 0 gradë, rri para grykës së xhepit në X = pD + 10
        // Kur effectiveCoverRatio = 1 -> Rrotullohet 90 gradë dhe futet thellë brenda kanalit Z
        if (effectiveCoverRatio >= 0.99) {
          // E futur brenda kanalit
          coverDoorGroup.position.set(pD / 2 + 10, pH / 2, pW - C.coverPocketWidth / 2);
          coverDoorMesh.rotation.y = Math.PI / 2;
        } else {
          // Lëvizje interpoluese
          const rot = effectiveCoverRatio * (Math.PI / 2);
          const xPos = (pD + 10) * (1 - effectiveCoverRatio) + (pD / 2) * effectiveCoverRatio;
          const zPos = (coverDoorW / 2) * (1 - effectiveCoverRatio) + (pW - 30) * effectiveCoverRatio;
          coverDoorGroup.position.set(xPos, pH / 2, zPos);
          coverDoorMesh.rotation.y = rot;
        }
        coverDoorGroup.add(coverDoorMesh);
        pocketGroup.add(coverDoorGroup);
      }

      dynamicGroup.add(pocketGroup);
    }

    // D. Kanatet Teleskopike të Aluminit & Xhamit (Linkage Panels)
    const pW = sol.panelWidth;
    const pH = sol.panelHeight;
    const faceW = C.frameFaceWidth; // 20mm
    const fDepth = C.frameDepth;    // 40mm
    const gW = sol.glassW;
    const gH = sol.glassH;
    const gThk = C.glassThickness;  // 8mm

    sol.kinematics.forEach((k) => {
      const panelGroup = new THREE.Group();
      panelGroup.name = 'linkage-door-panel';
      panelGroup.visible = showDoors;
      panelGroup.position.set(k.xCurrent, C.bottomWheelGap, k.zOffset);

      // Korniza e hollë alumini me 4 profile (Left/Right stiles, Top/Bottom rails)
      // 1. Stile i majtë
      const leftStile = new THREE.Mesh(new THREE.BoxGeometry(faceW, pH, fDepth), frameMat);
      leftStile.position.set(faceW / 2, pH / 2, fDepth / 2);
      leftStile.castShadow = castShadow;
      panelGroup.add(leftStile);

      // 2. Stile i djathtë
      const rightStile = new THREE.Mesh(new THREE.BoxGeometry(faceW, pH, fDepth), frameMat);
      rightStile.position.set(pW - faceW / 2, pH / 2, fDepth / 2);
      rightStile.castShadow = castShadow;
      panelGroup.add(rightStile);

      // 3. Rail i sipërm
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(pW - 2 * faceW, faceW, fDepth), frameMat);
      topRail.position.set(pW / 2, pH - faceW / 2, fDepth / 2);
      topRail.castShadow = castShadow;
      panelGroup.add(topRail);

      // 4. Rail i poshtëm
      const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(pW - 2 * faceW, faceW, fDepth), frameMat);
      bottomRail.position.set(pW / 2, faceW / 2, fDepth / 2);
      bottomRail.castShadow = castShadow;
      panelGroup.add(bottomRail);

      // Fleta e xhamit 8mm
      const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, gThk), glassMat);
      glassMesh.position.set(pW / 2, pH / 2, fDepth / 2);
      glassMesh.castShadow = false;
      glassMesh.receiveShadow = castShadow;
      panelGroup.add(glassMesh);

      // Rrotat udhëzuese të poshtme (Anti-Sway Guides)
      const wheel1 = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 14, 16), wheelMat);
      wheel1.rotation.x = Math.PI / 2;
      wheel1.position.set(faceW * 2, -C.bottomWheelGap / 2, fDepth / 2);
      panelGroup.add(wheel1);

      const wheel2 = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 14, 16), wheelMat);
      wheel2.rotation.x = Math.PI / 2;
      wheel2.position.set(pW - faceW * 2, -C.bottomWheelGap / 2, fDepth / 2);
      panelGroup.add(wheel2);

      // Dorezë e inkasuar vetëm te Paneli 1 (Kanati ballor)
      if (k.panelIndex === 1) {
        const handleMesh = createUnifiedHandle3D({
          type: 'flush_handle',
          lengthCm: 320,
          widthCm: 6,
          depthCm: 16,
          material: handleMat,
        });
        handleMesh.position.set(pW - faceW - 4, pH / 2, fDepth / 2);
        handleMesh.castShadow = castShadow;
        panelGroup.add(handleMesh);
      }

      dynamicGroup.add(panelGroup);
    });

    // E. Treguesi vizual i protrusion-it nëse kanatet dalin jashtë xhepit
    if (sol.protrusion > 0 && input.isPocketMode) {
      const alertLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(input.D_pocket, 40, -40),
        new THREE.Vector3(input.D_pocket + sol.protrusion, 40, -40),
      ]);
      const alertLine = new THREE.Line(
        alertLineGeo,
        new THREE.LineBasicMaterial({ color: 0xef4444, linewidth: 3 })
      );
      dynamicGroup.add(alertLine);
    }
  }, [input, solution, showDoors, effectiveDoorsOpen]);

  useEffect(() => {
    if (dynamicGroupRef.current) {
      applyEdgedFacesToGroup(dynamicGroupRef.current, edgedFaces, { colorHex: 0xcbd5e1, opacity: 0.85 });
    }
  }, [edgedFaces, solution]);

  // Ndërrimi i kamerës me preset
  const setCameraPreset = (preset: 'isometric' | 'front' | 'top' | 'side') => {
    setActiveCamPreset(preset);
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const midX = solution.totalTrackLength / 2;
    const midY = input.H_opening / 2;
    const midZ = solution.glassCavityWidth / 2;

    controls.target.set(midX, midY, midZ);

    if (preset === 'isometric') {
      camera.position.set(midX + 2400, midY + 1600, midZ + 3200);
    } else if (preset === 'front') {
      camera.position.set(midX, midY, midZ + 4200);
    } else if (preset === 'top') {
      camera.position.set(midX, midY + 4800, midZ + 50);
    } else if (preset === 'side') {
      camera.position.set(midX + 4200, midY, midZ);
    }
    controls.update();
  };

  // Toggle për Grid
  useEffect(() => {
    if (gridHelperRef.current) {
      gridHelperRef.current.visible = showGrid;
    }
  }, [showGrid]);

  // Eksporti i Imazhit 3D PNG me sfond transparent dhe deselect automatik
  const handleExport3dImage = async () => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera || glError || contextLost || isExportingImage) return;

    setIsExportingImage(true);
    setImageNotice(null);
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
      const filename = buildThreeExportFilename('LinkageDoor_3D', 'png', exportTransparent);
      downloadImageBlob(captured.blob, filename, (t) => timersRef.current.add(t));
      setImageNotice({
        text: exportTransparent
          ? `Imazhi 3D PNG me sfond transparent (${captured.width}×${captured.height}) u shkarkua për AI generation.`
          : `Imazhi 3D PNG (${captured.width}×${captured.height}) u shkarkua me sfond studioje.`,
      });
      trackTimer(() => setImageNotice(null), 4500);
    } catch (err) {
      if (isMountedRef.current) {
        setImageNotice({
          text: err instanceof Error ? err.message : 'Eksporti i imazhit 3D dështoi.',
          isError: true,
        });
        trackTimer(() => setImageNotice(null), 5000);
      }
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
    setImageNotice(null);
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
      const ok = await copyImageBlobToClipboard(captured.blob);
      if (!isMountedRef.current) return;
      if (ok) {
        setCopiedImage(true);
        setImageNotice({
          text: exportTransparent
            ? `Imazhi 3D PNG me sfond transparent (${captured.width}×${captured.height}) u kopjua në clipboard.`
            : `Imazhi 3D (${captured.width}×${captured.height}) u kopjua në clipboard.`,
        });
        trackTimer(() => setCopiedImage(false), 2500);
        trackTimer(() => setImageNotice(null), 4500);
      } else {
        const filename = buildThreeExportFilename('LinkageDoor_3D', 'png', exportTransparent);
        downloadImageBlob(captured.blob, filename, (t) => timersRef.current.add(t));
        setImageNotice({
          text: 'Clipboard nuk mbështetet në këtë shfletues; imazhi u shkarkua si skedar.',
        });
        trackTimer(() => setImageNotice(null), 4500);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setImageNotice({
          text: err instanceof Error ? err.message : 'Kopjimi i imazhit dështoi.',
          isError: true,
        });
        trackTimer(() => setImageNotice(null), 5000);
      }
    } finally {
      if (isMountedRef.current) setIsExportingImage(false);
    }
  };

  useLrgxRoomContext3D({
    sceneRef,
    furnitureGroupRef: dynamicGroupRef,
    moduleType: 'linkageDoor',
    geometryVersion: input,
  });

  if (glError || contextLost) {
    return (
      <div
        role="alert"
        className="h-full flex flex-col items-center justify-center gap-3 bg-zinc-950 text-zinc-400 text-xs p-6 text-center"
      >
        <Box className="w-9 h-9 text-zinc-500" />
        <span className="font-semibold text-zinc-200">
          {contextLost
            ? 'Konteksti WebGL u ndërpre përkohësisht.'
            : 'Pamja 3D (WebGL) nuk është e disponueshme në këtë pajisje.'}
        </span>
        {glError && <span className="font-mono text-[11px] text-zinc-500">{glError}</span>}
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
          ? 'fixed inset-0 z-[70] w-screen h-screen flex flex-col bg-zinc-950 rounded-none border-0 overflow-hidden shadow-2xl select-none'
          : 'flex flex-col h-full bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl relative select-none'
      }
    >
      {imageNotice && (
        <div
          role={imageNotice.isError ? 'alert' : 'status'}
          className={`px-4 py-1.5 text-xs border-b flex items-center justify-between gap-2 z-10 ${
            imageNotice.isError
              ? 'bg-red-950/80 border-red-800/70 text-red-200'
              : 'bg-emerald-950/70 border-emerald-800/60 text-emerald-200'
          }`}
        >
          <span>{imageNotice.text}</span>
          <button
            type="button"
            onClick={() => setImageNotice(null)}
            className="text-[11px] opacity-80 hover:opacity-100 underline"
          >
            Mbyll
          </button>
        </div>
      )}

      {/* Warning Alert Banner nëse kanatet dalin jashtë xhepit */}
      {solution.warning && (
        <div className="bg-amber-950/80 border-b border-amber-800/80 px-4 py-1.5 text-xs text-amber-200 flex items-center gap-2 z-10">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            <strong>Kujdes inxhinierik:</strong> {solution.warning}
          </span>
        </div>
      )}

      {/* Three.js Canvas Container */}
      <div className="flex-1 w-full h-full relative overflow-hidden">
        <div ref={containerRef} className="w-full h-full" />

        {/* Ambient & Edged Faces + Info badge at top-left */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 flex-wrap bg-zinc-900/80 backdrop-blur-md px-2.5 py-1 rounded-xl border border-zinc-700/60 shadow-lg">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
            <Box className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Linkage Pocket Door 3D</span>
          </div>
          <span className="text-[11px] text-zinc-400 font-mono hidden 2xl:inline">
            · N = <strong className="text-sky-400">{solution.N}</strong> · W_p ={' '}
            <strong className="text-emerald-400">{solution.panelWidth}mm</strong>
          </span>
          <label className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] text-zinc-300 rounded-lg border border-zinc-800 bg-zinc-950" title="Intensiteti i dritës ambientale">
            <span>Ambient</span>
            <input type="range" min="0" max="2" step="0.05" value={ambientIntensity} onChange={(event) => setAmbientIntensity(Number(event.target.value))} className="w-14 accent-sky-500" aria-label="Intensiteti Ambient" />
          </label>
          <button type="button" onClick={() => setEdgedFaces((v) => !v)} aria-pressed={edgedFaces} title="Shfaq ose fshih vijat e skajeve" className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-lg border ${edgedFaces ? 'bg-sky-600/20 border-sky-500/50 text-sky-300' : 'bg-zinc-950 border-zinc-800 text-zinc-400'}`}>
            <span>Edged Faces</span>
          </button>
        </div>

        <UnifiedViewportHUD
          doorsHidden={effectiveDoorsHidden}
          onToggleDoorsHidden={toggleDoorsHidden}
          doorsOpen={effectiveDoorsOpen}
          onToggleDoorsOpen={() => {
            if (effectiveDoorsHidden) {
              if (onToggleDoorsHidden) onToggleDoorsHidden(false);
              else setLocalDoorsHidden(false);
            }
            const next = !effectiveDoorsOpen;
            onChangeInput({ openRatio: next ? 1 : 0 });
          }}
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
        />
      </div>

      <AiPromptExportModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        vertical="linkageDoor"
        config={input}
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

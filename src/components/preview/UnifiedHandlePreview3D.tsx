/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  computeHandleBoundsSummary,
  type UnifiedHandleBoundsSummary,
  type UnifiedHandleSpec,
  type UnifiedPanelSpec,
} from '../../types/handlePreview';
import {
  createHandlePalette,
  createUnifiedHandle3D,
  type HandlePalette,
} from '../../services/unifiedHandleGeometry';
import { applyEdgedFacesToGroup, removeEdgedFacesFromGroup } from '../../utils/threeEdgedFaces';
import { useWebglGuard } from '../../hooks/useWebglGuard';
import { detectSoftwareGl, disposeThreeSubtree } from '../../utils/webglUtils';
import {
  buildThreeExportFilename,
  captureThreeCanvasImage,
  downloadImageBlob,
  runWithoutSelectionHighlight,
} from '../../utils/webglImageExport';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  Crosshair,
  DoorOpen,
  Eye,
  EyeOff,
  ImageDown,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sun,
  XCircle,
  Sparkles,
} from 'lucide-react';
import { AiPromptExportModal } from './AiPromptExportModal';
import {
  computeLensMmFromFov,
  MAX_VIEWPORT_FOV_DEG,
  MIN_VIEWPORT_FOV_DEG,
  useViewportFullscreen,
} from '../../hooks/useViewportFullscreen';

export type CameraPreset = 'iso' | 'front' | 'top' | 'handles';

export interface UnifiedHandlePreview3DProps {
  title?: string;
  subtitle?: string;
  handles: UnifiedHandleSpec[];
  panels?: UnifiedPanelSpec[];
  customSceneBuilder?: (
    group: THREE.Group,
    options: {
      ghostPanels: boolean;
      doorsOpen: boolean;
      doorsHidden: boolean;
      edgedFaces: boolean;
      selectedId: string | null;
      palette: HandlePalette;
    }
  ) => void;
  bounds?: { center: THREE.Vector3; size: THREE.Vector3 };
  selectedId?: string | null;
  onSelectModule?: (id: string | null) => void;
  doorsHidden?: boolean;
  doorsOpen?: boolean;
  onToggleDoorsHidden?: (next: boolean) => void;
  onToggleDoorsOpen?: (next: boolean) => void;
  ambientIntensity?: number;
  edgedFaces?: boolean;
  className?: string;
  exportFilenamePrefix?: string;
  vertical?: 'kitchen' | 'wardrobe' | 'hallway' | 'tvFurniture' | 'linkageDoor';
  config?: unknown;
}

export const UnifiedHandlePreview3D: React.FC<UnifiedHandlePreview3DProps> = ({
  title = 'Pamja 3D e Dorezave & Kufijve',
  subtitle,
  handles,
  panels = [],
  customSceneBuilder,
  bounds,
  selectedId = null,
  onSelectModule,
  doorsHidden,
  doorsOpen,
  onToggleDoorsHidden,
  onToggleDoorsOpen,
  ambientIntensity = 1.0,
  edgedFaces = false,
  className = 'h-full min-h-[500px] w-full',
  exportFilenamePrefix = '3dpanel-dorezat',
  vertical,
  config,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const contentGroupRef = useRef<THREE.Group | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const isSoftwareGlRef = useRef<boolean>(detectSoftwareGl());

  const { glError, setGlError, contextLost, retryCount, handleRetry, attachContextListeners } = useWebglGuard();
  const { wrapperRef, isFullscreen, toggleFullscreen } = useViewportFullscreen();
  const [cameraFov, setCameraFov] = useState<number>(40);

  const [ghostPanels, setGhostPanels] = useState(true);
  const [localDoorsHidden, setLocalDoorsHidden] = useState(false);
  const [localDoorsOpen, setLocalDoorsOpen] = useState(false);
  const [localAmbient, setLocalAmbient] = useState(ambientIntensity);
  const [localEdgedFaces, setLocalEdgedFaces] = useState(edgedFaces);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
      requestRenderRef.current();
    }
  }, [cameraFov]);

  const previewVertical: 'kitchen' | 'wardrobe' | 'hallway' | 'tvFurniture' | 'linkageDoor' =
    vertical ??
    (exportFilenamePrefix.toLowerCase().includes('wardrobe') || exportFilenamePrefix.toLowerCase().includes('dollap')
      ? 'wardrobe'
      : exportFilenamePrefix.toLowerCase().includes('tv')
      ? 'tvFurniture'
      : exportFilenamePrefix.toLowerCase().includes('hallway') || exportFilenamePrefix.toLowerCase().includes('garderob')
      ? 'hallway'
      : exportFilenamePrefix.toLowerCase().includes('linkage') || exportFilenamePrefix.toLowerCase().includes('xhep')
      ? 'linkageDoor'
      : 'kitchen');

  const effectiveDoorsHidden = doorsHidden ?? localDoorsHidden;
  const effectiveDoorsOpen = doorsOpen ?? localDoorsOpen;

  const cameraTargetGoalRef = useRef<THREE.Vector3 | null>(null);
  const cameraPosGoalRef = useRef<THREE.Vector3 | null>(null);

  const summary: UnifiedHandleBoundsSummary = useMemo(() => {
    return computeHandleBoundsSummary(handles);
  }, [handles]);

  // Llogarit kutinë e përgjithshme (bounding box) për kamerën
  const sceneBounds = useMemo(() => {
    if (bounds) return bounds;
    const center = new THREE.Vector3(0, 100, 0);
    const size = new THREE.Vector3(200, 220, 70);
    return { center, size };
  }, [bounds]);

  // Kamera e dedikuar për afër dorezave
  const handleClusterCenter = useMemo(() => {
    let count = 0;
    const sum = new THREE.Vector3();
    for (const p of panels) {
      sum.x += p.cx;
      sum.y += p.cy;
      sum.z += p.cz;
      count += 1;
    }
    if (count > 0) {
      sum.divideScalar(count);
      return sum;
    }
    return sceneBounds.center.clone();
  }, [panels, sceneBounds.center]);

  const applyCameraGoal = (preset: CameraPreset) => {
    const ctr = sceneBounds.center;
    const sz = sceneBounds.size;
    const maxDim = Math.max(sz.x, sz.y, sz.z, 100);

    if (preset === 'iso') {
      cameraTargetGoalRef.current = ctr.clone();
      cameraPosGoalRef.current = new THREE.Vector3(
        ctr.x + maxDim * 1.15,
        ctr.y + maxDim * 0.7,
        ctr.z + maxDim * 1.35
      );
    } else if (preset === 'front') {
      cameraTargetGoalRef.current = ctr.clone();
      cameraPosGoalRef.current = new THREE.Vector3(
        ctr.x,
        ctr.y,
        ctr.z + maxDim * 1.85
      );
    } else if (preset === 'top') {
      cameraTargetGoalRef.current = ctr.clone();
      cameraPosGoalRef.current = new THREE.Vector3(
        ctr.x,
        ctr.y + maxDim * 2.0,
        ctr.z + 1.0
      );
    } else if (preset === 'handles') {
      // Afër Dorezave: zoom i afërt dhe i detajuar
      const target = handleClusterCenter.clone();
      cameraTargetGoalRef.current = target;
      cameraPosGoalRef.current = new THREE.Vector3(
        target.x + 35,
        target.y + 20,
        target.z + 55
      );
    }
    requestRenderRef.current();
  };

  const handleToggleDoorsHidden = () => {
    const next = !effectiveDoorsHidden;
    if (onToggleDoorsHidden) onToggleDoorsHidden(next);
    else setLocalDoorsHidden(next);
  };

  const handleToggleDoorsOpen = () => {
    const next = !effectiveDoorsOpen;
    if (onToggleDoorsOpen) onToggleDoorsOpen(next);
    else setLocalDoorsOpen(next);
  };

  const handleExport3dImage = async () => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;
    try {
      setIsExportingImage(true);
      await runWithoutSelectionHighlight(contentGroupRef.current, async () => {
        if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;
        const captured = await captureThreeCanvasImage({
          renderer: rendererRef.current,
          scene: sceneRef.current,
          camera: cameraRef.current,
          targetWidthPx: isFullscreen ? 3840 : 2560,
          transparentBackground: true,
          hideHelpers: true,
          isSoftwareGl: isSoftwareGlRef.current,
        });
        const filename = buildThreeExportFilename(exportFilenamePrefix, 'png');
        downloadImageBlob(captured.blob, filename);
      });
    } catch (err) {
      console.error('Dështoi eksportimi i imazhit 3D:', err);
    } finally {
      setIsExportingImage(false);
      requestRenderRef.current();
    }
  };

  const handleCopyToClipboard = async () => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;
    try {
      setIsExportingImage(true);
      await runWithoutSelectionHighlight(contentGroupRef.current, async () => {
        if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;
        const captured = await captureThreeCanvasImage({
          renderer: rendererRef.current,
          scene: sceneRef.current,
          camera: cameraRef.current,
          targetWidthPx: isFullscreen ? 3840 : 1920,
          transparentBackground: true,
          hideHelpers: true,
          isSoftwareGl: isSoftwareGlRef.current,
        });
        if (navigator.clipboard && window.ClipboardItem) {
          const item = new ClipboardItem({ [captured.mimeType]: captured.blob });
          await navigator.clipboard.write([item]);
          setCopyFeedback('Kopjuar!');
          setTimeout(() => setCopyFeedback(null), 2500);
        }
      });
    } catch (err) {
      console.error('Kopjimi në clipboard dështoi:', err);
      setCopyFeedback('Dështoi');
      setTimeout(() => setCopyFeedback(null), 2500);
    } finally {
      setIsExportingImage(false);
      requestRenderRef.current();
    }
  };

  // Three.js Mount Setup
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x18181b);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(cameraFov, width / height, 0.5, 3000);
    const ctr = sceneBounds.center;
    const sz = sceneBounds.size;
    const maxDim = Math.max(sz.x, sz.y, sz.z, 100);
    camera.position.set(ctr.x + maxDim * 1.15, ctr.y + maxDim * 0.7, ctr.z + maxDim * 1.35);
    camera.lookAt(ctr);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGlRef.current,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch (err) {
      setGlError(err instanceof Error ? err.message : 'WebGL nuk mund të inicializohet.');
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);
    const detachListeners = attachContextListeners(renderer);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.copy(ctr);
    controlsRef.current = controls;

    // Environment & Lights
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
      pmrem.dispose();
    } catch {
      // fallback
    }

    const ambientLight = new THREE.AmbientLight(0xffffff, localAmbient);
    scene.add(ambientLight);
    ambientLightRef.current = ambientLight;

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(120, 240, 180);
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    const backLight = new THREE.DirectionalLight(0xa5c4f5, 0.6);
    backLight.position.set(-150, 100, -100);
    scene.add(backLight);

    // Floor grid
    const grid = new THREE.GridHelper(300, 30, 0x3f3f46, 0x27272a);
    grid.position.y = 0;
    scene.add(grid);

    const contentGroup = new THREE.Group();
    contentGroup.name = 'unifiedHandleContentRoot';
    scene.add(contentGroup);
    contentGroupRef.current = contentGroup;

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);

      // Smooth camera interpolation
      if (cameraPosGoalRef.current && cameraRef.current) {
        cameraRef.current.position.lerp(cameraPosGoalRef.current, 0.12);
        if (cameraRef.current.position.distanceTo(cameraPosGoalRef.current) < 0.2) {
          cameraPosGoalRef.current = null;
        }
      }
      if (cameraTargetGoalRef.current && controlsRef.current) {
        controlsRef.current.target.lerp(cameraTargetGoalRef.current, 0.12);
        if (controlsRef.current.target.distanceTo(cameraTargetGoalRef.current) < 0.2) {
          cameraTargetGoalRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container || !cameraRef.current || !rendererRef.current) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onSelectModule) {
        onSelectModule(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      detachListeners();
      controls.dispose();
      disposeThreeSubtree(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      rendererRef.current = null;
      contentGroupRef.current = null;
    };
  }, []);

  // Përditëso intensitetin e dritës
  useEffect(() => {
    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = localAmbient;
    }
  }, [localAmbient]);

  // Ndërto skenën 3D kur ndryshojnë të dhënat
  useEffect(() => {
    const root = contentGroupRef.current;
    if (!root) return;

    // Pastro përmbajtjen e mëparshme
    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      disposeThreeSubtree(child);
    }

    const palette = createHandlePalette();

    if (customSceneBuilder) {
      customSceneBuilder(root, {
        ghostPanels,
        doorsOpen: effectiveDoorsOpen,
        doorsHidden: effectiveDoorsHidden,
        edgedFaces: localEdgedFaces,
        selectedId,
        palette,
      });
    } else {
      // Default builder bazuar në panels dhe handles
      const panelMat = ghostPanels
        ? new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.28,
            roughness: 0.4,
          })
        : new THREE.MeshStandardMaterial({
            color: 0xe4e4e7,
            roughness: 0.6,
          });

      const pivotGroups = new Map<string, THREE.Group>();
      const drawerGroups = new Map<string, THREE.Group>();

      if (!effectiveDoorsHidden) {
        for (const p of panels) {
          const panelMesh = new THREE.Mesh(
            new THREE.BoxGeometry(p.w, p.h, p.d),
            panelMat
          );
          panelMesh.userData = { panelId: p.id, moduleId: p.moduleId };

          if (p.pivotGroupKey) {
            let pivot = pivotGroups.get(p.pivotGroupKey);
            if (!pivot) {
              pivot = new THREE.Group();
              const pivX = p.pivotX ?? (p.isLeftLeaf ? p.cx - p.w / 2 : p.cx + p.w / 2);
              const pivY = p.pivotY ?? p.cy;
              const pivZ = p.pivotZ ?? (p.cz - p.d / 2);
              pivot.position.set(pivX, pivY, pivZ);
              if (effectiveDoorsOpen) {
                if (p.openRotY !== undefined) pivot.rotation.y = p.openRotY;
                if (p.openRotX !== undefined) pivot.rotation.x = p.openRotX;
              }
              pivotGroups.set(p.pivotGroupKey, pivot);
              root.add(pivot);
            }
            panelMesh.position.set(p.cx - pivot.position.x, p.cy - pivot.position.y, p.cz - pivot.position.z);
            pivot.add(panelMesh);
          } else if (p.drawerGroupKey || (p.pullOutZ && p.pullOutZ > 0)) {
            const key = p.drawerGroupKey ?? p.id;
            let drwGroup = drawerGroups.get(key);
            if (!drwGroup) {
              drwGroup = new THREE.Group();
              const zShift = effectiveDoorsOpen && p.pullOutZ ? p.pullOutZ : 0;
              drwGroup.position.set(0, 0, zShift);
              drawerGroups.set(key, drwGroup);
              root.add(drwGroup);
            }
            panelMesh.position.set(p.cx, p.cy, p.cz);
            drwGroup.add(panelMesh);
          } else {
            panelMesh.position.set(p.cx, p.cy, p.cz);
            root.add(panelMesh);
          }
        }
      }

      const panelById = new Map<string, (typeof panels)[number]>();
      for (const p of panels) {
        panelById.set(p.id, p);
      }

      // Shto dorezat
      for (const h of handles) {
        if (h.handleType === 'None') continue;
        const panel = panelById.get(h.panelId);
        const handle3D = createUnifiedHandle3D(
          {
            type: h.handleType,
            orientation: h.orientation ?? 'vertical',
            lengthCm:
              h.orientation === 'horizontal'
                ? h.handleBoundsCm.maxX - h.handleBoundsCm.minX
                : h.handleBoundsCm.maxY - h.handleBoundsCm.minY,
            warn: h.isOutOfBounds,
          },
          palette
        );

        const localMidX = (h.handleBoundsCm.minX + h.handleBoundsCm.maxX) / 2;
        const localMidY = (h.handleBoundsCm.minY + h.handleBoundsCm.maxY) / 2;
        const worldX = h.worldX ?? (panel ? panel.cx - panel.w / 2 + localMidX : localMidX);
        const worldY = h.worldY ?? (panel ? panel.cy - panel.h / 2 + localMidY : localMidY);
        const worldZ = h.worldZ ?? (panel ? panel.cz + panel.d / 2 + 0.6 : 0.6);

        if (h.pivotGroupKey && pivotGroups.has(h.pivotGroupKey)) {
          const pivot = pivotGroups.get(h.pivotGroupKey)!;
          if (h.localInPivot && h.localX !== undefined) {
            handle3D.position.set(h.localX, h.localY ?? 0, h.localZ ?? (panel ? panel.d : 1.8));
          } else {
            handle3D.position.set(worldX - pivot.position.x, worldY - pivot.position.y, worldZ - pivot.position.z);
          }
          pivot.add(handle3D);
        } else if (h.drawerGroupKey && drawerGroups.has(h.drawerGroupKey)) {
          const drwGroup = drawerGroups.get(h.drawerGroupKey)!;
          handle3D.position.set(worldX, worldY, worldZ);
          drwGroup.add(handle3D);
        } else {
          const zShift = effectiveDoorsOpen && h.pullOutZ ? h.pullOutZ : 0;
          handle3D.position.set(worldX, worldY, worldZ + zShift);
          root.add(handle3D);
        }
      }
    }

    applyEdgedFacesToGroup(root, localEdgedFaces);
  }, [
    handles,
    panels,
    customSceneBuilder,
    ghostPanels,
    effectiveDoorsOpen,
    effectiveDoorsHidden,
    localEdgedFaces,
    selectedId,
  ]);

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[70] w-screen h-screen flex flex-col bg-zinc-950 rounded-none border-0 overflow-hidden'
          : `relative flex flex-col bg-zinc-950 border border-zinc-800 rounded-lg overflow-hidden ${className}`
      }
    >
      {/* Top Banner / Summary */}
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900 border-b border-zinc-800 text-xs">
        <div className="flex items-center gap-3">
          <div>
            <div className="font-semibold text-zinc-100">{title}</div>
            {subtitle && <div className="text-zinc-400 text-[11px]">{subtitle}</div>}
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 font-mono">
              Gjithsej: {summary.totalHandles} doreza
            </span>

            {summary.outOfBoundsCount === 0 ? (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 font-medium">
                <CheckCircle2 className="w-3 h-3" />
                <span>{summary.totalHandles} doreza · 0 dalje jashtë kanateve</span>
              </span>
            ) : (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-500/50 text-amber-300 font-semibold animate-pulse">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{summary.totalHandles} doreza · {summary.outOfBoundsCount} jashtë kanateve!</span>
              </span>
            )}
          </div>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Presets */}
          <div className="inline-flex rounded-md bg-zinc-800 p-0.5">
            <button
              type="button"
              onClick={() => {
                setCameraPreset('iso');
                applyCameraGoal('iso');
              }}
              title="Pamja Izometrike"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                cameraPreset === 'iso' ? 'bg-amber-500 text-zinc-950 font-bold' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <RotateCcw className="w-3 h-3 inline mr-1" />
              Izo
            </button>
            <button
              type="button"
              onClick={() => {
                setCameraPreset('front');
                applyCameraGoal('front');
              }}
              title="Pamja Ballore"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                cameraPreset === 'front' ? 'bg-amber-500 text-zinc-950 font-bold' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Eye className="w-3 h-3 inline mr-1" />
              Ballë
            </button>
            <button
              type="button"
              onClick={() => {
                setCameraPreset('handles');
                applyCameraGoal('handles');
              }}
              title="Kamera e dedikuar afër Dorezave"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                cameraPreset === 'handles' ? 'bg-amber-500 text-zinc-950 font-bold' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Crosshair className="w-3 h-3 inline mr-1" />
              Dorezat
            </button>
          </div>

          {/* Ghost Panels */}
          <button
            type="button"
            onClick={() => setGhostPanels((v) => !v)}
            aria-label="Panele Transparente"
            aria-pressed={ghostPanels}
            title="Kalo midis paneleve transparente dhe solide"
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
              ghostPanels
                ? 'bg-sky-950/70 border-sky-600/60 text-sky-300'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <Layers className="w-3 h-3" />
            <span>{ghostPanels ? 'Panele Transparente' : 'Panele Solide'}</span>
          </button>

          {/* Toggle Doors Hidden */}
          <button
            type="button"
            onClick={handleToggleDoorsHidden}
            aria-label={effectiveDoorsHidden ? 'Shfaq Dyert' : 'Fshih Dyert'}
            aria-pressed={effectiveDoorsHidden}
            title={effectiveDoorsHidden ? 'Shfaq të gjitha dyert' : 'Fshih dyert për të parë brendësinë'}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
              effectiveDoorsHidden
                ? 'bg-amber-600 border-amber-500 text-white'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <EyeOff className="w-3 h-3" />
            <span>{effectiveDoorsHidden ? 'Shfaq Dyert' : 'Fshih Dyert'}</span>
          </button>

          {/* Toggle Doors Open */}
          <button
            type="button"
            onClick={handleToggleDoorsOpen}
            aria-label="Hap Dyert (Brendësia)"
            aria-pressed={effectiveDoorsOpen}
            title={effectiveDoorsOpen ? 'Mbyll dyert dhe sirtarët' : 'Hap dyert dhe sirtarët'}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
              effectiveDoorsOpen
                ? 'bg-cyan-600 border-cyan-500 text-white'
                : 'bg-zinc-800 border-zinc-700 text-zinc-300 hover:bg-zinc-700'
            }`}
          >
            <DoorOpen className="w-3 h-3" />
            <span>{effectiveDoorsOpen ? 'Mbyll Dyert' : 'Hap Dyert (Brendësia)'}</span>
          </button>

          {/* Edged Faces Toggle */}
          <button
            type="button"
            onClick={() => setLocalEdgedFaces((v) => !v)}
            title="Kufijtë e faqeve poligone (Edged Faces)"
            className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
              localEdgedFaces
                ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300'
                : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:bg-zinc-700'
            }`}
          >
            Kufijtë
          </button>

          {/* Ambient light slider */}
          <div className="hidden lg:flex items-center gap-1 px-1.5 py-0.5 bg-zinc-800/80 rounded border border-zinc-700">
            <Sun className="w-3 h-3 text-amber-400" />
            <input
              type="range"
              min="0.2"
              max="2.5"
              step="0.1"
              value={localAmbient}
              onChange={(e) => setLocalAmbient(parseFloat(e.target.value))}
              className="w-14 h-1 accent-amber-500 cursor-pointer"
              title={`Ndriçimi: ${Math.round(localAmbient * 100)}%`}
            />
          </div>

          {/* FOV Slider */}
          <div
            className="flex items-center gap-1 px-1.5 py-0.5 bg-zinc-800/80 rounded border border-zinc-700"
            title="Ndrysho këndin e kamerës (FOV / Gjatesia Fokale)"
          >
            <Camera className="w-3 h-3 text-sky-400 shrink-0" aria-hidden="true" />
            <input
              type="range"
              min={MIN_VIEWPORT_FOV_DEG}
              max={MAX_VIEWPORT_FOV_DEG}
              step={1}
              value={cameraFov}
              onChange={(e) => setCameraFov(Number(e.target.value))}
              aria-label="Këndi i Kamerës (FOV)"
              className="w-14 h-1 accent-sky-500 cursor-pointer"
            />
            <span className="text-[10px] font-mono text-zinc-200 tabular-nums whitespace-nowrap">
              {cameraFov}° · ~{computeLensMmFromFov(cameraFov)}mm
            </span>
          </div>

          {/* Deselect module */}
          {selectedId && onSelectModule && (
            <button
              type="button"
              onClick={() => onSelectModule(null)}
              title="Çzgjidh modulin (Deselect / Esc)"
              className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-amber-600/20 border border-amber-500/60 text-amber-200 hover:bg-amber-600/30 transition-colors"
            >
              <XCircle className="w-3 h-3" />
              <span className="hidden md:inline">Çzgjidh</span>
            </button>
          )}

          {/* Copy to Clipboard */}
          <button
            type="button"
            onClick={handleCopyToClipboard}
            disabled={isExportingImage || Boolean(glError) || contextLost}
            title="Kopjo screenshot-in HD të skenës në Clipboard"
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 transition-colors"
          >
            <Copy className="w-3 h-3" />
            <span>{copyFeedback ?? 'Kopjo'}</span>
          </button>

          {/* Export PNG */}
          <button
            type="button"
            onClick={handleExport3dImage}
            disabled={isExportingImage || Boolean(glError) || contextLost}
            title="Shkarko pamjen 3D si skedar PNG me rezolucion të lartë"
            className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors disabled:opacity-40"
          >
            <ImageDown className="w-3.5 h-3.5" />
            <span>{isExportingImage ? 'PNG...' : 'PNG HD'}</span>
          </button>

          {/* AI Export */}
          <button
            type="button"
            onClick={() => setIsAiModalOpen(true)}
            disabled={isExportingImage || contextLost}
            aria-label="Eksporto për AI (Prompt & PNG)"
            title="Gjenero prompt arkitekturor fotorealist dhe eksporto PNG transparente për AI"
            className="flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-gradient-to-r from-indigo-600 to-rose-600 hover:from-indigo-500 hover:to-rose-500 text-white transition-all disabled:opacity-40 cursor-pointer shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Prompt ✨</span>
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Dil nga Ekrani i Plotë' : 'Ekran i Plotë'}
            aria-pressed={isFullscreen}
            title={isFullscreen ? 'Dil nga Ekrani i Plotë (Esc)' : 'Hap pamjen 3D në Ekran të Plotë (4K PNG)'}
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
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

      {/* 3D Canvas Mount */}
      <div ref={mountRef} className="flex-1 w-full h-full relative cursor-grab active:cursor-grabbing" />

      {/* WebGL Error / Context Loss Overlay */}
      {(contextLost || glError) && (
        <div className="absolute inset-0 bg-zinc-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-20">
          <AlertTriangle className="w-10 h-10 text-amber-400 mb-2" />
          <h4 className="text-zinc-100 font-semibold mb-1">Konteksti WebGL u Ndërpre</h4>
          <p className="text-zinc-400 text-xs max-w-md mb-4">
            Pajisja juaj grafike rifilloi shërbimin ose memoria grafike është e tejngopur.
          </p>
          <button
            type="button"
            onClick={handleRetry}
            className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium rounded-md transition-colors"
          >
            Riprovo Ngarkimin
          </button>
        </div>
      )}

      <AiPromptExportModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        vertical={previewVertical}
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

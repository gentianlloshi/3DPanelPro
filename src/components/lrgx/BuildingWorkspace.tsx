/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-4: Workspace i pavarur për Ndërtesën & Ambientet LRGX (`activeModule === 'building'`).
 * Konsumon kontekstin global `useLrgxBuilding()` dhe shfaq skenën 3D të ndërtesës + BuildingGeneratorPanel.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ArrowLeft, BarChart3, Building2, Camera, ImageDown, Maximize2, Minimize2 } from 'lucide-react';
import { useLrgxBuilding } from '../../context/LrgxBuildingContext';
import { getMcpBridge } from '../../bridge/mcpClientBridge';
import { disposeThreeSubtree } from '../../utils/webglUtils';
import {
  buildThreeExportFilename,
  captureThreeCanvasImage,
  downloadImageBlob,
} from '../../utils/webglImageExport';
import {
  computeLensMmFromFov,
  DEFAULT_VIEWPORT_FOV_DEG,
  MAX_VIEWPORT_FOV_DEG,
  MIN_VIEWPORT_FOV_DEG,
  useViewportFullscreen,
} from '../../hooks/useViewportFullscreen';
import { buildLrgxBuildingGroup } from './buildLrgxBuilding';
import { BuildingGeneratorPanel } from './BuildingGeneratorPanel';
import { LrgxModuleDistributionChart } from './LrgxModuleDistributionChart';

export interface BuildingWorkspaceProps {
  onBackToHome: () => void;
}

export const BuildingWorkspace: React.FC<BuildingWorkspaceProps> = ({ onBackToHome }) => {
  const { settings, setSettings, enabled, setEnabled, wallDisplayMode } = useLrgxBuilding();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const { wrapperRef, isFullscreen, toggleFullscreen } = useViewportFullscreen();
  const [cameraFov, setCameraFov] = useState<number>(DEFAULT_VIEWPORT_FOV_DEG);
  const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
  const [isChartOpen, setIsChartOpen] = useState<boolean>(false);

  useEffect(() => {
    if (cameraRef.current) {
      cameraRef.current.fov = cameraFov;
      cameraRef.current.updateProjectionMatrix();
    }
  }, [cameraFov]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e293b);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(cameraFov, w / h, 1, 20000);
    camera.position.set(900, 700, 900);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      return;
    }
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(800, 1200, 600);
    scene.add(dirLight);

    const grid = new THREE.GridHelper(2400, 24, 0x475569, 0x334155);
    scene.add(grid);

    const buildingRoot = new THREE.Group();
    scene.add(buildingRoot);
    groupRef.current = buildingRoot;

    const bridge = getMcpBridge();
    const unregisterCapturer = bridge.setViewportCapturer(async (_params) => {
      renderer?.render(scene, camera);
      const dataUrl = (renderer?.domElement.toDataURL('image/jpeg', 0.85)) ?? '';
      const imageBase64 = dataUrl.replace(/^data:image\/\w+;base64,/, '');
      return {
        imageBase64,
        mimeType: 'image/jpeg',
        format: 'jpeg',
        width: renderer?.domElement.width ?? 0,
        height: renderer?.domElement.height ?? 0,
      };
    });

    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      controls.update();
      renderer?.render(scene, camera);
    };
    loop();

    const ro = new ResizeObserver(() => {
      if (!container || !renderer) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (!cw || !ch) return;
      camera.aspect = cw / ch;
      camera.updateProjectionMatrix();
      renderer.setSize(cw, ch);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      unregisterCapturer();
      controls.dispose();
      disposeThreeSubtree(buildingRoot);
      grid.geometry.dispose();
      renderer?.dispose();
      if (renderer?.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
      groupRef.current = null;
      sceneRef.current = null;
      rendererRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  const handleExportBuildingPng = async () => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current || isExportingImage) return;
    setIsExportingImage(true);
    try {
      const captured = await captureThreeCanvasImage({
        renderer: rendererRef.current,
        scene: sceneRef.current,
        camera: cameraRef.current,
        targetWidthPx: isFullscreen ? 3840 : 2560,
        format: 'png',
        transparentBackground: false,
        hideHelpers: false,
      });
      downloadImageBlob(captured.blob, buildThreeExportFilename('Ndertesa_LRGX_3D', 'png', false));
    } finally {
      setIsExportingImage(false);
    }
  };

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;
    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      disposeThreeSubtree(child);
    }
    const building = buildLrgxBuildingGroup(settings, { wallDisplayMode });
    root.add(building);

    const box = new THREE.Box3().setFromObject(building);
    if (!box.isEmpty() && cameraRef.current && controlsRef.current) {
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 350);
      controlsRef.current.target.copy(center);
      cameraRef.current.position.set(center.x + maxDim * 1.1, center.y + maxDim * 0.85, center.z + maxDim * 1.1);
      controlsRef.current.update();
    }
  }, [settings, wallDisplayMode]);

  return (
    <div data-testid="building-workspace" className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <header className="h-12 shrink-0 border-b border-slate-800 bg-slate-900 px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ballina
          </button>
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-sky-400" />
            <span className="text-sm font-semibold">Ndërtesa & Ambientet (LRGX 0.6)</span>
          </div>
        </div>
        <div className="text-xs text-slate-400">
          {settings.stories} kat(e) · {(settings.rooms ?? []).length} dhoma · {(settings.interiorWalls ?? []).length} mure ndarëse
        </div>
      </header>

      <div className="flex-1 min-h-0 flex">
        <div
          ref={wrapperRef}
          className={
            isFullscreen
              ? 'fixed inset-0 z-[70] w-screen h-screen bg-slate-950 overflow-hidden'
              : 'flex-1 min-w-0 h-full relative'
          }
        >
          <div ref={mountRef} className="w-full h-full" />

          <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 flex-wrap rounded-xl bg-zinc-900/95 border border-zinc-700/80 px-2.5 py-1.5 shadow-xl">
            <div
              className="flex items-center gap-1.5 pr-1.5 border-r border-zinc-700/80"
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
                className="w-20 accent-sky-500 cursor-pointer h-1.5"
              />
              <span className="text-[11px] font-mono text-zinc-200 tabular-nums whitespace-nowrap">
                {cameraFov}° · ~{computeLensMmFromFov(cameraFov)}mm
              </span>
            </div>

            <button
              type="button"
              onClick={handleExportBuildingPng}
              disabled={isExportingImage}
              aria-label="Eksporto Pamjen 3D si Imazh (PNG)"
              title="Shkarko imazhin 3D PNG të ndërtesës me rezolucion HD / 4K"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white transition-colors cursor-pointer"
            >
              <ImageDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExportingImage ? 'PNG...' : 'Eksporto PNG'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsChartOpen(true)}
              aria-label="Analiza e Shpërndarjes së Moduleve (Recharts)"
              title="Shfaq grafikun Recharts të shpërndarjes së moduleve në mure"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Analiza Recharts</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Dil nga Ekrani i Plotë' : 'Ekran i Plotë'}
              aria-pressed={isFullscreen}
              title={isFullscreen ? 'Dil nga Ekrani i Plotë (Esc)' : 'Hap pamjen 3D në Ekran të Plotë (4K PNG)'}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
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
        <BuildingGeneratorPanel
          isOpen={true}
          onClose={onBackToHome}
          settings={settings}
          enabled={enabled}
          onToggleEnabled={setEnabled}
          onChangeSettings={setSettings}
          embedded={true}
        />
      </div>
      <LrgxModuleDistributionChart isOpen={isChartOpen} onClose={() => setIsChartOpen(false)} />
    </div>
  );
};

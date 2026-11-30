/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-4: Workspace i pavarur për Ndërtesën & Ambientet LRGX (`activeModule === 'building'`).
 * Konsumon kontekstin global `useLrgxBuilding()` dhe shfaq skenën 3D të ndërtesës + BuildingGeneratorPanel.
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ArrowLeft, Building2 } from 'lucide-react';
import { useLrgxBuilding } from '../../context/LrgxBuildingContext';
import { getMcpBridge } from '../../bridge/mcpClientBridge';
import { disposeThreeSubtree } from '../../utils/webglUtils';
import { buildLrgxBuildingGroup } from './buildLrgxBuilding';
import { BuildingGeneratorPanel } from './BuildingGeneratorPanel';

export interface BuildingWorkspaceProps {
  onBackToHome: () => void;
}

export const BuildingWorkspace: React.FC<BuildingWorkspaceProps> = ({ onBackToHome }) => {
  const { settings, setSettings, enabled, setEnabled } = useLrgxBuilding();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 600;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1e293b);

    const camera = new THREE.PerspectiveCamera(45, w / h, 1, 20000);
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
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;
    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      disposeThreeSubtree(child);
    }
    const building = buildLrgxBuildingGroup(settings);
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
  }, [settings]);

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
        <div ref={mountRef} className="flex-1 min-w-0 h-full relative" />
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
    </div>
  );
};

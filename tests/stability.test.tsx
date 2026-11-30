/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import * as THREE from 'three';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { ThreePerspectiveView } from '../src/components/ThreePerspectiveView';
import App from '../src/App';
import { disposeThreeSubtree } from '../src/utils/webglUtils';
import {
  buildThreeExportFilename,
  captureThreeCanvasImage,
  copyImageBlobToClipboard,
  downloadImageBlob,
  runWithoutSelectionHighlight,
} from '../src/utils/webglImageExport';
import { parseProject, serializeProject } from '../src/services/projectStorage';
import { parseWardrobeProject, serializeWardrobeProject } from '../src/services/wardrobeStorage';
import { parseHallwayProject, serializeHallwayProject } from '../src/services/hallwayStorage';
import { REFERENCE_SCENARIOS } from '../src/config/referenceScenarios';
import { WARDROBE_PRESETS } from '../src/config/wardrobePresets';
import { INITIAL_HALLWAY_CONFIG } from '../src/config/hallwayPresets';

const Thrower: React.FC<{ shouldThrow: boolean }> = ({ shouldThrow }) => {
  if (shouldThrow) {
    throw new Error('Simulim gabimi në render');
  }
  return <div data-testid="recovered-child">OK</div>;
};

describe('Stability: ErrorBoundary isolation & recovery', () => {
  it('catches child errors, renders Albanian fallback, and recovers via retry, resetKey, and Home', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onReset = vi.fn();
    const onBackToHome = vi.fn();

    let shouldThrow = true;
    const DynamicChild = () => <Thrower shouldThrow={shouldThrow} />;

    const { rerender } = render(
      <ErrorBoundary resetKey="tab-1" onReset={onReset} onBackToHome={onBackToHome}>
        <DynamicChild />
      </ErrorBoundary>
    );

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Ndodhi një gabim i papritur në pamje');
    expect(alert.textContent).toContain('Simulim gabimi në render');

    // Clicking "Kthehu në Home" invokes callback
    fireEvent.click(screen.getByRole('button', { name: 'Kthehu në Home' }));
    expect(onBackToHome).toHaveBeenCalledTimes(1);

    // Re-trigger error and recover via "Provo përsëri"
    shouldThrow = true;
    rerender(
      <ErrorBoundary resetKey="tab-1" onReset={onReset} onBackToHome={onBackToHome}>
        <DynamicChild />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toBeTruthy();

    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Provo përsëri' }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('recovered-child').textContent).toBe('OK');

    // Re-trigger error and recover automatically when resetKey changes
    shouldThrow = true;
    rerender(
      <ErrorBoundary resetKey="tab-1" onReset={onReset}>
        <DynamicChild />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toBeTruthy();

    shouldThrow = false;
    rerender(
      <ErrorBoundary resetKey="tab-2" onReset={onReset}>
        <DynamicChild />
      </ErrorBoundary>
    );
    expect(screen.getByTestId('recovered-child').textContent).toBe('OK');

    errSpy.mockRestore();
  });
});

describe('Stability: Storage JSON parsers & structural guards', () => {
  it('rejects oversized, malformed, and invalid Kitchen project payloads and normalizes missing arrays', () => {
    expect(() => parseProject('x'.repeat(1024 * 1024 + 1))).toThrow(/tepër i madh/);
    expect(() => parseProject('{not-json')).toThrow();
    expect(() => parseProject('[]')).toThrow(/pavlefshme/);
    expect(() => parseProject('null')).toThrow(/pavlefshme/);
    expect(() => parseProject(JSON.stringify({ schema: 'unknown', config: {} }))).toThrow(/nuk mbështetet/);
    expect(() => parseProject(JSON.stringify({ schema: '3dpanel.kitchen.v2', config: [] }))).toThrow(/pavlefsh/);
    expect(() =>
      parseProject(JSON.stringify({ schema: '3dpanel.kitchen.v2', config: { layoutShape: 'Straight' } }))
    ).toThrow(/modulesA/);

    const baseJson = JSON.parse(serializeProject(REFERENCE_SCENARIOS[0].config)) as Record<string, unknown>;
    const rawConfig = { ...(baseJson.config as Record<string, unknown>) };
    delete rawConfig.modulesB;
    delete rawConfig.modulesC;
    delete rawConfig.islands;
    const parsed = parseProject(JSON.stringify({ ...baseJson, config: rawConfig }));
    expect(parsed.modulesB).toEqual([]);
    expect(parsed.modulesC).toEqual([]);
    expect(parsed.islands).toEqual([]);
  });

  it('rejects oversized and invalid Wardrobe payloads and normalizes optional runs', () => {
    expect(() => parseWardrobeProject('x'.repeat(1024 * 1024 + 1))).toThrow(/tepër i madh/);
    expect(() => parseWardrobeProject('[]')).toThrow(/Dollap/);
    expect(() =>
      parseWardrobeProject(JSON.stringify({ schema: '3dpanel.wardrobe.v1', config: { kind: 'kitchen' } }))
    ).toThrow(/Dollap/);

    const validCfg = WARDROBE_PRESETS[0].buildConfig();
    const raw = JSON.parse(serializeWardrobeProject(validCfg)) as Record<string, unknown>;
    const cfg = { ...(raw.config as Record<string, unknown>) };
    delete cfg.modulesB;
    delete cfg.modulesC;
    const parsed = parseWardrobeProject(JSON.stringify({ ...raw, config: cfg }));
    expect(parsed.kind).toBe('wardrobe');
    expect(parsed.modulesB).toEqual([]);
    expect(parsed.modulesC).toEqual([]);
  });

  it('safely returns null for invalid/oversized Hallway payloads and normalizes modulesB', () => {
    expect(parseHallwayProject('x'.repeat(1024 * 1024 + 1))).toBeNull();
    expect(parseHallwayProject('{bad-json')).toBeNull();
    expect(parseHallwayProject('null')).toBeNull();
    expect(
      parseHallwayProject(JSON.stringify({ kind: 'hallway', modulesA: [], wallLengthCm: '200', roomHeightCm: 265 }))
    ).toBeNull();
    expect(
      parseHallwayProject(JSON.stringify({ kind: 'hallway', modulesA: [], wallLengthCm: NaN, roomHeightCm: 265 }))
    ).toBeNull();

    const raw = JSON.parse(serializeHallwayProject(INITIAL_HALLWAY_CONFIG)) as Record<string, unknown>;
    const cfg = { ...(raw.config as Record<string, unknown>) };
    delete cfg.modulesB;
    const parsed = parseHallwayProject(JSON.stringify({ ...raw, config: cfg }));
    expect(parsed).not.toBeNull();
    expect(parsed!.modulesB).toEqual([]);
  });
});

describe('Stability: Three.js resource disposal (disposeThreeSubtree)', () => {
  it('disposes geometries, materials, arrays of materials, textures, and LineSegments without double-disposing shared resources', () => {
    expect(() => disposeThreeSubtree(null)).not.toThrow();
    expect(() => disposeThreeSubtree(undefined)).not.toThrow();

    const root = new THREE.Group();

    const sharedGeo = new THREE.BoxGeometry(1, 1, 1);
    const sharedGeoSpy = vi.spyOn(sharedGeo, 'dispose');

    const tex = new THREE.Texture();
    const texSpy = vi.spyOn(tex, 'dispose');

    const sharedMat = new THREE.MeshStandardMaterial({ map: tex });
    const sharedMatSpy = vi.spyOn(sharedMat, 'dispose');

    const mesh1 = new THREE.Mesh(sharedGeo, sharedMat);
    const mesh2 = new THREE.Mesh(sharedGeo, sharedMat);

    const arrGeo = new THREE.BoxGeometry(2, 2, 2);
    const arrGeoSpy = vi.spyOn(arrGeo, 'dispose');
    const arrMat1 = new THREE.MeshStandardMaterial();
    const arrMat2 = new THREE.MeshStandardMaterial();
    const arrMat1Spy = vi.spyOn(arrMat1, 'dispose');
    const arrMat2Spy = vi.spyOn(arrMat2, 'dispose');
    const multiMatMesh = new THREE.Mesh(arrGeo, [arrMat1, arrMat2]);

    const edgeGeo = new THREE.EdgesGeometry(sharedGeo);
    const edgeGeoSpy = vi.spyOn(edgeGeo, 'dispose');
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff });
    const edgeMatSpy = vi.spyOn(edgeMat, 'dispose');
    const edges = new THREE.LineSegments(edgeGeo, edgeMat);

    root.add(mesh1, mesh2, multiMatMesh, edges);
    disposeThreeSubtree(root);

    expect(sharedGeoSpy).toHaveBeenCalledTimes(1);
    expect(sharedMatSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
    expect(arrGeoSpy).toHaveBeenCalledTimes(1);
    expect(arrMat1Spy).toHaveBeenCalledTimes(1);
    expect(arrMat2Spy).toHaveBeenCalledTimes(1);
    expect(edgeGeoSpy).toHaveBeenCalledTimes(1);
    expect(edgeMatSpy).toHaveBeenCalledTimes(1);
  });
});

describe('Feature: 3D Perspective AI Image Export (PNG & Clipboard)', () => {
  it('renders synchronously before reading buffer, supersamples pixelRatio, falls back to toDataURL, and restores state', async () => {
    let pixelRatio = 1;
    let cssW = 960;
    let cssH = 540;
    const canvas = document.createElement('canvas');
    canvas.width = cssW;
    canvas.height = cssH;
    // Simulate environment where toBlob returns null so toDataURL fallback is exercised
    canvas.toBlob = ((cb: BlobCallback) => cb(null)) as typeof canvas.toBlob;
    canvas.toDataURL = vi.fn(() => 'data:image/png;base64,iVBORw0KGgo=');

    const mockRenderer = {
      domElement: canvas,
      capabilities: { maxTextureSize: 4096 },
      getSize: vi.fn((target: THREE.Vector2) => target.set(cssW, cssH)),
      getPixelRatio: vi.fn(() => pixelRatio),
      setPixelRatio: vi.fn((pr: number) => {
        pixelRatio = pr;
      }),
      setSize: vi.fn((w: number, h: number) => {
        cssW = w;
        cssH = h;
        canvas.width = Math.round(w * pixelRatio);
        canvas.height = Math.round(h * pixelRatio);
      }),
      render: vi.fn(),
    } as unknown as THREE.WebGLRenderer;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 1, 1000);

    const captured = await captureThreeCanvasImage({
      renderer: mockRenderer,
      scene,
      camera,
      targetWidthPx: 1920,
      format: 'png',
    });

    expect(captured.mimeType).toBe('image/png');
    expect(captured.width).toBe(1920);
    expect(captured.height).toBe(1080);
    expect(captured.blob.size).toBeGreaterThan(0);
    // Rendered before capture and restored back to original pixelRatio (1)
    expect(mockRenderer.render).toHaveBeenCalledTimes(2);
    expect(pixelRatio).toBe(1);
    expect(canvas.width).toBe(960);
  });

  it('builds timestamped AI export filenames, downloads blobs, and handles clipboard gracefully', async () => {
    const filename = buildThreeExportFilename('Kuzhina_3D_Perspektiva', 'png');
    expect(filename).toMatch(/^3DPanel_Kuzhina_3D_Perspektiva_\d{4}-\d{2}-\d{2}_\d{6}\.png$/);

    const transparentFilename = buildThreeExportFilename('Kuzhina_3D_Perspektiva', 'png', true);
    expect(transparentFilename).toMatch(/^3DPanel_Kuzhina_3D_Perspektiva_Transparent_\d{4}-\d{2}-\d{2}_\d{6}\.png$/);

    const createObjSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-3d-png');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    vi.useFakeTimers();
    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    downloadImageBlob(blob, filename);
    expect(createObjSpy).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1600);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-3d-png');
    vi.useRealTimers();

    createObjSpy.mockRestore();
    revokeSpy.mockRestore();
    clickSpy.mockRestore();

    // Clipboard unavailable in default jsdom -> returns false without throwing
    expect(await copyImageBlobToClipboard(blob)).toBe(false);
  });

  it('handles transparent background export: clears scene.background and fog, hides floor plane and helpers, and restores state cleanly', async () => {
    let clearColorVal = 0x323949;
    let clearAlphaVal = 1.0;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    canvas.toBlob = ((cb: BlobCallback) => cb(new Blob(['png-data'], { type: 'image/png' }))) as typeof canvas.toBlob;

    const mockRenderer = {
      domElement: canvas,
      capabilities: { maxTextureSize: 4096 },
      getSize: vi.fn((target: THREE.Vector2) => target.set(640, 360)),
      getPixelRatio: vi.fn(() => 1),
      setPixelRatio: vi.fn(),
      setSize: vi.fn(),
      getClearColor: vi.fn((target: THREE.Color) => target.setHex(clearColorVal)),
      getClearAlpha: vi.fn(() => clearAlphaVal),
      setClearColor: vi.fn((color: THREE.Color | number, alpha: number) => {
        clearColorVal = typeof color === 'number' ? color : color.getHex();
        clearAlphaVal = alpha;
      }),
      render: vi.fn(),
    } as unknown as THREE.WebGLRenderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x323949);
    scene.fog = new THREE.FogExp2(0x323949, 0.001);

    const floorPlane = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshBasicMaterial());
    floorPlane.name = 'studio-floor-plane';
    floorPlane.userData.isFloorPlane = true;

    const grid = new THREE.GridHelper(50, 10);
    grid.name = 'studio-grid-helper';
    grid.userData.isGridHelper = true;

    scene.add(floorPlane, grid);
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 1, 1000);

    const observedBgRenders: Array<THREE.Color | THREE.Texture | null> = [];
    const observedFogRenders: Array<THREE.Fog | THREE.FogExp2 | null> = [];
    const observedFloorRenders: boolean[] = [];
    const observedGridRenders: boolean[] = [];
    const observedClearAlphaRenders: number[] = [];

    (mockRenderer.render as ReturnType<typeof vi.fn>).mockImplementation(() => {
      observedBgRenders.push(scene.background);
      observedFogRenders.push(scene.fog);
      observedFloorRenders.push(floorPlane.visible);
      observedGridRenders.push(grid.visible);
      observedClearAlphaRenders.push(clearAlphaVal);
    });

    const result = await captureThreeCanvasImage({
      renderer: mockRenderer,
      scene,
      camera,
      format: 'png',
      transparentBackground: true,
      hideHelpers: true,
    });

    expect(result.mimeType).toBe('image/png');
    // First render call was the capture pass with transparency and helpers hidden
    expect(observedBgRenders[0]).toBeNull();
    expect(observedFogRenders[0]).toBeNull();
    expect(observedClearAlphaRenders[0]).toBe(0);
    expect(observedFloorRenders[0]).toBe(false);
    expect(observedGridRenders[0]).toBe(false);

    // After capture, live state restored cleanly
    expect(scene.background).toBeInstanceOf(THREE.Color);
    expect((scene.background as THREE.Color).getHex()).toBe(0x323949);
    expect(scene.fog).toBeInstanceOf(THREE.FogExp2);
    expect(clearColorVal).toBe(0x323949);
    expect(clearAlphaVal).toBe(1.0);
    expect(floorPlane.visible).toBe(true);
    expect(grid.visible).toBe(true);
  });

  it('renders AI image export buttons, transparent toggle & grid toggle, and deselects active module on export click', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    const onSelect = vi.fn();
    render(
      <ThreePerspectiveView
        layoutShape={k01.layoutShape}
        modulesA={k01.modulesA}
        modulesB={k01.modulesB ?? []}
        modulesC={k01.modulesC ?? []}
        selectedId={k01.modulesA[0].id}
        onSelectModule={onSelect}
        plinthHeightCm={k01.plinthHeightCm}
        worktopThicknessCm={k01.worktopThicknessCm}
        globalHandle={k01.globalHandle}
        globalDoorStyle={k01.globalDoorStyle}
      />
    );

    const exportBtn = screen.getByRole('button', { name: 'Eksporto Pamjen 3D si Imazh (PNG)' }) as HTMLButtonElement;
    const copyBtn = screen.getByRole('button', { name: 'Kopjo imazhin 3D për AI' });
    const gridBtn = screen.getByRole('button', { name: /Rrjeta/i });
    const bgToggleBtn = screen.getByRole('button', { name: 'Sfondi i eksportit' });

    expect(exportBtn).toBeTruthy();
    expect(exportBtn.disabled).toBe(false);
    expect(exportBtn.textContent).toContain('Eksporto PNG (Transparent)');
    expect(copyBtn).toBeTruthy();
    expect(gridBtn.getAttribute('aria-pressed')).toBe('true');
    expect(bgToggleBtn.getAttribute('aria-pressed')).toBe('true');
    expect(bgToggleBtn.textContent).toContain('Sfond Transparent');

    // Toggle background to Studio mode
    fireEvent.click(bgToggleBtn);
    expect(bgToggleBtn.getAttribute('aria-pressed')).toBe('false');
    expect(bgToggleBtn.textContent).toContain('Sfond Studio');
    expect(exportBtn.textContent).toBe('Eksporto PNG');

    // Toggle back to Transparent mode
    fireEvent.click(bgToggleBtn);
    expect(bgToggleBtn.getAttribute('aria-pressed')).toBe('true');
    expect(bgToggleBtn.textContent).toContain('Sfond Transparent');

    // Clicking export automatically deselects active module
    fireEvent.click(exportBtn);
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('strips selection highlight materials, colors, and marker objects during capture and restores them afterward', async () => {
    const root = new THREE.Group();
    const trueMat = new THREE.MeshStandardMaterial({ color: 0xb48a56 });
    const selMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.3 });
    selMat.userData.unselectedMaterial = trueMat;

    const frontMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 2), selMat);
    const canonicalSelMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.25 });
    canonicalSelMat.userData.unselectedColorHex = 0x5c4033;
    const canonicalMesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 2), canonicalSelMat);

    const highlightMarker = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 1), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
    highlightMarker.userData.isSelectionHighlight = true;

    root.add(frontMesh, canonicalMesh, highlightMarker);

    await runWithoutSelectionHighlight(root, async () => {
      expect(frontMesh.material).toBe(trueMat);
      expect(canonicalSelMat.color.getHex()).toBe(0x5c4033);
      expect(canonicalSelMat.emissiveIntensity).toBe(0);
      expect(highlightMarker.visible).toBe(false);
    });

    // Restored cleanly after capture
    expect(frontMesh.material).toBe(selMat);
    expect(canonicalSelMat.color.getHex()).toBe(0x2563eb);
    expect(canonicalSelMat.emissiveIntensity).toBe(0.25);
    expect(highlightMarker.visible).toBe(true);
  });

  it('renders Çzgjidh (deselect) button in ThreePerspectiveView with proper disabled state', () => {
    const k01 = REFERENCE_SCENARIOS[0].config;
    const onSelect = vi.fn();
    const { rerender } = render(
      <ThreePerspectiveView
        layoutShape={k01.layoutShape}
        modulesA={k01.modulesA}
        modulesB={k01.modulesB ?? []}
        modulesC={k01.modulesC ?? []}
        selectedId={k01.modulesA[0].id}
        onSelectModule={onSelect}
        plinthHeightCm={k01.plinthHeightCm}
        worktopThicknessCm={k01.worktopThicknessCm}
        globalHandle={k01.globalHandle}
        globalDoorStyle={k01.globalDoorStyle}
      />
    );

    const deselectBtn = screen.getByRole('button', { name: 'Çzgjidh modulin' }) as HTMLButtonElement;
    expect(deselectBtn.disabled).toBe(false);
    fireEvent.click(deselectBtn);
    expect(onSelect).toHaveBeenCalledWith(null);

    rerender(
      <ThreePerspectiveView
        layoutShape={k01.layoutShape}
        modulesA={k01.modulesA}
        modulesB={k01.modulesB ?? []}
        modulesC={k01.modulesC ?? []}
        selectedId={null}
        onSelectModule={onSelect}
        plinthHeightCm={k01.plinthHeightCm}
        worktopThicknessCm={k01.worktopThicknessCm}
        globalHandle={k01.globalHandle}
        globalDoorStyle={k01.globalDoorStyle}
      />
    );
    expect((screen.getByRole('button', { name: 'Çzgjidh modulin' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('supports deselecting the active module via 3D Çzgjidh button and Escape key in App', () => {
    localStorage.removeItem('3dpanel.project.v2');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Kuzhina/ }));
    expect(screen.getByText(/Inspektori i Modulit/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Pamja 3D/i }));
    const view3dDeselectBtns = screen.getAllByRole('button', { name: 'Çzgjidh modulin' });
    fireEvent.click(view3dDeselectBtns[0]);
    expect(screen.getByText(/Nuk ka modul të zgjedhur/i)).toBeTruthy();

    // Re-select first module from timeline, then deselect with Escape key
    const modButtons = screen.getAllByRole('button').filter((b) => /^Moduli 1:/.test(b.getAttribute('aria-label') || ''));
    fireEvent.click(modButtons[0]);
    expect(screen.getByText(/Inspektori i Modulit/i)).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByText(/Nuk ka modul të zgjedhur/i)).toBeTruthy();
  });
});


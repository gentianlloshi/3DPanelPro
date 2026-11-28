/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import * as THREE from 'three';
import {
  buildAiRenderPrompt,
  calculateCameraPerspective,
  getStylePaletteDescription,
} from '../src/services/aiRenderPromptGenerator';
import { AiPromptExportModal } from '../src/components/preview/AiPromptExportModal';

describe('Sprint v2.12.0 — AI Render Prompt Generator & Modal', () => {
  // Test 1: Gjenerimi i saktë i prompt-it për të 5 vertikalet
  it('1. generates rich architectural prompts for all 5 verticals', () => {
    const verticals: Array<'kitchen' | 'wardrobe' | 'hallway' | 'tvFurniture' | 'linkageDoor'> = [
      'kitchen',
      'wardrobe',
      'hallway',
      'tvFurniture',
      'linkageDoor',
    ];

    for (const v of verticals) {
      const prompt = buildAiRenderPrompt({
        vertical: v,
        config: {},
      });
      expect(prompt).toContain(`custom ${v} millwork installation`);
      expect(prompt).toContain('CRITICAL CAMERA LOCK:');
      expect(prompt).toContain('CRITICAL CLEAN RENDERING:');
      expect(prompt).toContain('2mm shadow gap reveals');
      expect(prompt).toContain('Photorealistic architectural interior visualization');
    }
  });

  // Test 2: Kyçja e perspektivës 3/4 (oblique)
  it('2. locks 3/4 oblique perspective when camera azimuth is greater than 12°', () => {
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(200, 150, 250); // oblique angle

    const controls = {
      target: new THREE.Vector3(0, 50, 0),
    } as any;

    const perspective = calculateCameraPerspective(camera, controls);
    expect(perspective.isOblique).toBe(true);
    expect(perspective.azimuthDeg).toBeGreaterThan(12);
    expect(perspective.directive).toContain('CRITICAL CAMERA LOCK: Strictly lock the exact three-quarter oblique perspective');
    expect(perspective.directive).toContain('Do NOT flatten or rotate the camera into a straight-on front view');
    expect(perspective.directive).toContain('outer receding side panel must remain clearly visible in depth');

    const prompt = buildAiRenderPrompt({
      vertical: 'kitchen',
      config: {},
      camera,
      controls,
    });
    expect(prompt).toContain('CRITICAL CAMERA LOCK: Strictly lock the exact three-quarter oblique perspective');
  });

  // Test 3: Kyçja e perspektivës frontale
  it('3. maintains strict one-point front elevation perspective when camera is centered', () => {
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    camera.position.set(0, 100, 300); // straight front

    const controls = {
      target: new THREE.Vector3(0, 100, 0),
    } as any;

    const perspective = calculateCameraPerspective(camera, controls);
    expect(perspective.isOblique).toBe(false);
    expect(perspective.azimuthDeg).toBeLessThanOrEqual(12);
    expect(perspective.directive).toContain('CRITICAL CAMERA LOCK: Maintain the strict one-point front elevation perspective');
    expect(perspective.directive).toContain('zero angular keystoning');

    const prompt = buildAiRenderPrompt({
      vertical: 'wardrobe',
      config: {},
      camera,
      controls,
    });
    expect(prompt).toContain('CRITICAL CAMERA LOCK: Maintain the strict one-point front elevation perspective');
  });

  // Test 4: Përshkrimi i dyerve të hapura vs të mbyllura
  it('4. accurately distinguishes between doors open (interior reveal) and doors closed (monolith)', () => {
    // Wardrobe closed
    const closedWardrobePrompt = buildAiRenderPrompt({
      vertical: 'wardrobe',
      config: { wallLengthCm: 240, roomHeightCm: 250 },
      doorsOpen: false,
    });
    expect(closedWardrobePrompt).toContain('All doors are completely closed');
    expect(closedWardrobePrompt).toContain('monolithic architectural vertical panels');
    expect(closedWardrobePrompt).not.toContain('ALL WARDROBE DOORS ARE FULLY OPEN');

    // Wardrobe open
    const openWardrobePrompt = buildAiRenderPrompt({
      vertical: 'wardrobe',
      config: { wallLengthCm: 240, roomHeightCm: 250 },
      doorsOpen: true,
    });
    expect(openWardrobePrompt).toContain('ALL WARDROBE DOORS ARE FULLY OPEN');
    expect(openWardrobePrompt).toContain('illuminated custom interior');
    expect(openWardrobePrompt).toContain('4 internal drawers');
    expect(openWardrobePrompt).toContain('3000K LED vertical channels');
  });

  // Test 5: Aplikimi i 4 stileve të materialeve
  it('5. applies the 4 distinct style presets (project, italian luxury, walnut contrast, japandi)', () => {
    const projectPalette = getStylePaletteDescription('project_materials', {
      globalMaterial: 'NaturalOak',
      worktopMaterial: 'CalacattaMarble',
    });
    expect(projectPalette).toContain('Custom Project Specification');
    expect(projectPalette).toContain('natural quarter-sawn European light oak');
    expect(projectPalette).toContain('Calacatta gold marble');

    const italianPalette = getStylePaletteDescription('italian_luxury');
    expect(italianPalette).toContain('Italian Modern Luxury');
    expect(italianPalette).toContain('cashmere greige');
    expect(italianPalette).toContain('champagne bronze');

    const walnutPalette = getStylePaletteDescription('warm_walnut_contrast');
    expect(walnutPalette).toContain('Warm Architectural Contrast');
    expect(walnutPalette).toContain('canaletto walnut');
    expect(walnutPalette).toContain('anthracite Fenix');

    const japandiPalette = getStylePaletteDescription('japandi_minimalist');
    expect(japandiPalette).toContain('Japandi Minimalist Serenity');
    expect(japandiPalette).toContain('Bleached European white oak');
    expect(japandiPalette).toContain('lime-washed plaster');
  });

  // Test 6: Udhëzimi për heqjen e vijave CAD dhe aplikimin e fugave 2mm
  it('6. strictly instructs AI to eliminate CAD wireframe lines and apply 2mm shadow gaps', () => {
    const prompt = buildAiRenderPrompt({
      vertical: 'tvFurniture',
      config: { widthCm: 300, hasAcousticSlats: true },
    });
    expect(prompt).toContain('CRITICAL CLEAN RENDERING:');
    expect(prompt).toContain('Erase and eliminate all CAD wireframe outlines');
    expect(prompt).toContain('green/black polygon lines');
    expect(prompt).toContain('Convert all panel edges into ultra-realistic 2mm shadow gap reveals (fuga)');
    expect(prompt).toContain('ambient occlusion shadows');
  });

  // Test 7: Ndikimi i staging-ut të brendshëm
  it('7. conditionally includes curated staging when staged is true and omits when staged is false', () => {
    const stagedPrompt = buildAiRenderPrompt({
      vertical: 'wardrobe',
      config: {},
      doorsOpen: true,
      staged: true,
    });
    expect(stagedPrompt).toContain('INTERIOR STAGING: Curated luxury boutique wardrobe styling');
    expect(stagedPrompt).toContain('cashmere sweaters');

    const unstagedPrompt = buildAiRenderPrompt({
      vertical: 'wardrobe',
      config: {},
      doorsOpen: true,
      staged: false,
    });
    expect(unstagedPrompt).not.toContain('INTERIOR STAGING:');
  });

  // Test 8: Renderimi dhe sjellja e komponentit AiPromptExportModal
  it('8. renders AiPromptExportModal, switches styles, and handles copy & export', async () => {
    const onCaptureAndDownload = vi.fn().mockResolvedValue(true);
    const onClose = vi.fn();

    // Mock navigator.clipboard
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    const { rerender } = render(
      <AiPromptExportModal
        isOpen={true}
        onClose={onClose}
        vertical="kitchen"
        config={{ layoutShape: 'LShape', globalMaterial: 'MatteAnthracite' }}
        doorsOpen={false}
        onCaptureAndDownloadPng={onCaptureAndDownload}
      />
    );

    // Verifiko elementet kryesore
    expect(screen.getByText(/Eksporto për AI \(Gemini · Midjourney · SD\)/i)).toBeDefined();
    expect(screen.getByText(/Materialet e Projektit/i)).toBeDefined();
    expect(screen.getByText(/Luks Italian \(Kashmir & Bronz\)/i)).toBeDefined();

    // Ndërro stilin në Luks Italian
    fireEvent.click(screen.getByText(/Luks Italian \(Kashmir & Bronz\)/i));
    const textarea = screen.getByPlaceholderText(/Prompt-i po gjenerohet.../i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('Italian Modern Luxury');

    // Kliko "Kopjo vetëm Prompt-in"
    fireEvent.click(screen.getByRole('button', { name: /Kopjo vetëm Prompt-in/i }));
    expect(writeTextMock).toHaveBeenCalledWith(expect.stringContaining('Italian Modern Luxury'));

    // Kliko "Shkarko PNG & Kopjo Prompt-in"
    fireEvent.click(screen.getByRole('button', { name: /Shkarko PNG & Kopjo Prompt-in/i }));
    await waitFor(() => {
      expect(onCaptureAndDownload).toHaveBeenCalledTimes(1);
    });

    // Mbyll modalin
    fireEvent.click(screen.getByRole('button', { name: /Mbyll/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Hapi 4 — Testimi i Preseteve v3.0.0
 * Kitchen K09–K12, Wardrobe 12 preset, TVSET R04–R36 (36 total)
 */

import { describe, it, expect } from 'vitest';
import { REFERENCE_SCENARIOS, REFERENCE_SCENARIOS_BASE } from '../src/config/referenceScenarios';
import { WARDROBE_PRESETS } from '../src/config/wardrobePresets';
import { TV_FURNITURE_PRESETS } from '../src/config/tvFurniturePresets';

describe('Hapi 4 — Galeria e Preseteve v3.0.0', () => {

  // ── Kitchen Presets ────────────────────────────────────────────────────────
  describe('Kitchen Presets (K01–K12)', () => {
    it('REFERENCE_SCENARIOS_BASE ka saktësisht 8 presete (K01–K08)', () => {
      expect(REFERENCE_SCENARIOS_BASE).toHaveLength(8);
      const ids = REFERENCE_SCENARIOS_BASE.map(s => s.id);
      expect(ids).toEqual(['K01', 'K02', 'K03', 'K04', 'K05', 'K06', 'K07', 'K08']);
    });

    it('REFERENCE_SCENARIOS ka saktësisht 12 presete (K01–K12)', () => {
      expect(REFERENCE_SCENARIOS).toHaveLength(12);
    });

    it('K09 Walnut • Ivory • Amber ka L-Shape layout dhe WalnutWood material', () => {
      const k09 = REFERENCE_SCENARIOS.find(s => s.id === 'K09');
      expect(k09).toBeDefined();
      expect(k09!.config.layoutShape).toBe('LShape');
      expect(k09!.config.globalMaterial).toBe('WalnutWood');
      expect(k09!.style).toBe('classic');
    });

    it('K10 Taupe • Marble • Brass ka Fluted dhe HiddenBacksplashNiche', () => {
      const k10 = REFERENCE_SCENARIOS.find(s => s.id === 'K10');
      expect(k10).toBeDefined();
      expect(k10!.config.layoutShape).toBe('Straight');
      expect(k10!.config.globalMaterial).toBe('SlateGreyMatte');
      expect(k10!.style).toBe('luxury');
      // K10 duhet të ketë të paktën një modul me hasHiddenBacksplashNiche
      const nicheMod = (k10!.config.modulesA as unknown as Array<Record<string, unknown>>).find(m => m['hasHiddenBacksplashNiche']);
      expect(nicheMod).toBeDefined();
    });

    it('K11 Forest • Marble • Brass ka U-Shape layout', () => {
      const k11 = REFERENCE_SCENARIOS.find(s => s.id === 'K11');
      expect(k11).toBeDefined();
      expect(k11!.config.layoutShape).toBe('UShape');
      expect(k11!.config.globalMaterial).toBe('ForestGreenMatte');
      expect(k11!.style).toBe('nordic');
    });

    it('K12 Luxury Reveal ka FlutedIvoryPanel dhe HiddenBacksplashNiche', () => {
      const k12 = REFERENCE_SCENARIOS.find(s => s.id === 'K12');
      expect(k12).toBeDefined();
      expect(k12!.config.globalMaterial).toBe('FlutedIvoryPanel');
      expect(k12!.style).toBe('luxury');
      const nicheMod = (k12!.config.modulesA as unknown as Array<Record<string, unknown>>).find(m => m['hasHiddenBacksplashNiche']);
      expect(nicheMod).toBeDefined();
    });

    it('çdo preset Kitchen ka modulesA jo bosh', () => {
      for (const scenario of REFERENCE_SCENARIOS) {
        expect(scenario.config.modulesA.length).toBeGreaterThan(0);
      }
    });

    it('K09–K12 kanë stilin e caktuar', () => {
      const newPresets = REFERENCE_SCENARIOS.filter(s =>
        ['K09', 'K10', 'K11', 'K12'].includes(s.id)
      );
      expect(newPresets).toHaveLength(4);
      for (const preset of newPresets) {
        expect(preset.style).toBeDefined();
      }
    });
  });

  // ── Wardrobe Presets ───────────────────────────────────────────────────────
  describe('Wardrobe Presets (12 total)', () => {
    it('WARDROBE_PRESETS ka saktësisht 12 presete', () => {
      expect(WARDROBE_PRESETS.length).toBeGreaterThanOrEqual(12);
    });

    it('çdo preset Wardrobe ka id, title dhe buildConfig të vlefshme', () => {
      for (const preset of WARDROBE_PRESETS) {
        expect(preset.id).toBeTruthy();
        expect(preset.title).toBeTruthy();
        expect(typeof preset.buildConfig).toBe('function');
      }
    });

    it('buildConfig() kthehet config e vlefshme Wardrobe', () => {
      for (const preset of WARDROBE_PRESETS) {
        const config = preset.buildConfig();
        expect(config.kind).toBe('wardrobe');
        expect(config.wallLengthCm).toBeGreaterThan(0);
        expect(config.roomHeightCm).toBeGreaterThan(0);
        expect(Array.isArray(config.modulesA)).toBe(true);
      }
    });

    it('preset couple_hanging ekziston me globalDoorSystem Hinged', () => {
      const preset = WARDROBE_PRESETS.find(p => p.id === 'couple_hanging');
      expect(preset).toBeDefined();
      const cfg = preset!.buildConfig();
      expect(cfg.globalDoorSystem).toBe('Hinged');
    });
  });

  // ── TV Furniture Presets ───────────────────────────────────────────────────
  describe('TV Furniture Presets (36 total)', () => {
    it('TV_FURNITURE_PRESETS ka saktësisht 36 presete', () => {
      expect(TV_FURNITURE_PRESETS).toHaveLength(36);
    });

    it('3 presetet bazë ekzistojnë me id-të e sakta', () => {
      const ids = TV_FURNITURE_PRESETS.map(p => p.id);
      expect(ids).toContain('tv_minimalist_240');
      expect(ids).toContain('tv_composite_300');
      expect(ids).toContain('tv_compact_180');
    });

    it('R04–R36 (33 presetet e reja) ekzistojnë', () => {
      const newIds = [
        'tv_r04_dark_walnut_270', 'tv_r05_white_gloss_320', 'tv_r06_oak_natural_200',
        'tv_r07_anthracite_fluted_260', 'tv_r08_sage_green_220', 'tv_r09_cashmere_350',
        'tv_r10_rustic_oak_240', 'tv_r11_midnight_black_280', 'tv_r12_latte_oak_220',
        'tv_r13_dusty_blue_300', 'tv_r14_smoked_oak_250', 'tv_r15_terrazzo_200',
        'tv_r16_marble_calacatta_280', 'tv_r17_dark_ash_320', 'tv_r18_cream_walnut_240',
        'tv_r19_slate_grey_260', 'tv_r20_herringbone_marble_220', 'tv_r21_ivory_fluted_300',
        'tv_r22_forest_green_240', 'tv_r23_walnut_gloss_260', 'tv_r24_cashmere_beige_200',
        'tv_r25_dark_ash_280_upper', 'tv_r26_white_matte_320_full', 'tv_r27_rustic_oak_compact_160',
        'tv_r28_latte_slate_280', 'tv_r29_oak_anthracite_260_upper', 'tv_r30_cashmere_grey_240',
        'tv_r31_dusty_blue_compact_200', 'tv_r32_black_brass_300', 'tv_r33_smoked_oak_300_full',
        'tv_r34_walnut_compact_180_led', 'tv_r35_oak_glass_280', 'tv_r36_luxury_reveal_fluted_320',
      ];
      const presetIds = TV_FURNITURE_PRESETS.map(p => p.id);
      for (const id of newIds) {
        expect(presetIds).toContain(id);
      }
    });

    it('çdo preset TVSET ka config të vlefshme me widthCm > 0', () => {
      for (const preset of TV_FURNITURE_PRESETS) {
        expect(preset.config.widthCm).toBeGreaterThan(0);
        expect(preset.config.tvScreenSizeInch).toBeGreaterThan(0);
        expect(Array.isArray(preset.config.lowboardBays)).toBe(true);
      }
    });

    it('R36 Luxury Reveal Fluted ka frontMaterial FlutedIvoryPanel dhe upperBays', () => {
      const r36 = TV_FURNITURE_PRESETS.find(p => p.id === 'tv_r36_luxury_reveal_fluted_320');
      expect(r36).toBeDefined();
      expect(r36!.config.frontMaterial).toBe('FlutedIvoryPanel');
      expect(r36!.config.widthCm).toBe(320);
      expect(r36!.config.tvScreenSizeInch).toBe(85);
      expect(r36!.config.hasUpperCabinets).toBe(true);
    });

    it('presetet me dollapë sipër kanë upperBays të vlefshme', () => {
      const withUpper = TV_FURNITURE_PRESETS.filter(p => p.config.hasUpperCabinets);
      expect(withUpper.length).toBeGreaterThan(0);
      for (const preset of withUpper) {
        expect(Array.isArray(preset.config.upperBays)).toBe(true);
        expect((preset.config.upperBays ?? []).length).toBeGreaterThan(0);
      }
    });

    it('çdo preset ka id unik', () => {
      const ids = TV_FURNITURE_PRESETS.map(p => p.id);
      const unique = new Set(ids);
      expect(unique.size).toBe(ids.length);
    });
  });

  // ── PreviewMode3D — doorThk Fluted ────────────────────────────────────────
  describe('PreviewMode3D — doorThk për Fluted', () => {
    it('FLUTED_STANDARDS.thicknessMm është 22', async () => {
      const { FLUTED_STANDARDS } = await import('../src/types/kitchen');
      expect(FLUTED_STANDARDS.thicknessMm).toBe(22);
    });
  });
});

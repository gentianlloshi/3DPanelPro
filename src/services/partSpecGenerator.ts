/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  PartSpec,
  EdgeBandsMm,
  ModularItem,
  BASE_MODULE_METAS,
  WALL_MODULE_METAS,
  KITCHEN_PRODUCTION_STANDARDS,
  FLUTED_STANDARDS,
  RULES_CONFIG,
  DEFAULT_GOLA_CONFIG,
  GOLA_VARIANT_METAS,
  isTallModuleType,
  supportsInnerDrawers,
  getDrawerFrontLayouts,
  type DoorStyle,
} from '../types/kitchen';
import type { KitchenBuildConfig } from './kitchenBuildRequest';
import { getKitchenModuleStructureSpec } from './kitchenInteriorSpec';

const VISIBLE_2MM: EdgeBandsMm = { top: 2, bottom: 2, left: 2, right: 2, front: 0, back: 0 };
const FRONT_ONLY_2MM: EdgeBandsMm = { top: 0.4, bottom: 0.4, left: 0.4, right: 2, front: 0, back: 0 };
const INTERNAL_04MM: EdgeBandsMm = { top: 0, bottom: 0, left: 0.4, right: 0.4, front: 0, back: 0 };
const NO_EDGE: EdgeBandsMm = { top: 0, bottom: 0, left: 0, right: 0, front: 0, back: 0 };

export function formatEdgeBands(eb: EdgeBandsMm): string {
  const sides = [eb.top, eb.bottom, eb.left, eb.right].filter((v) => v > 0);
  if (sides.length === 0) return '-';
  const count2 = sides.filter((v) => v >= 2).length;
  const count04 = sides.filter((v) => v > 0 && v < 2).length;
  const parts: string[] = [];
  if (count2 > 0) parts.push(`${count2}×2mm`);
  if (count04 > 0) parts.push(`${count04}×0.4mm`);
  return parts.join(' + ');
}

/**
 * Principle A4: Single PartSpec list drives geometry checks & BOM.
 * Principle A5: Appliances & LED are fixtures (in extractFixturesFromConfig), NOT cutting pieces.
 */
export function generatePartSpecs(config: KitchenBuildConfig): PartSpec[] {
  const parts: PartSpec[] = [];
  const plinthH = config.plinthHeightCm ?? RULES_CONFIG.plinth.defaultHeightCm;
  const worktopThk = config.worktopThicknessCm ?? RULES_CONFIG.worktop.defaultThicknessCm;
  const ceilingH = config.ceilingHeightCm ?? RULES_CONFIG.ceiling.defaultHeightCm;
  const carThk = RULES_CONFIG.carcassThicknessCm;
  const backThk = RULES_CONFIG.backThicknessCm;

  const activeRuns: Array<{ label: 'A' | 'B' | 'C'; modules: ModularItem[]; originX: number; originY: number }> = [
    { label: 'A', modules: config.modulesA, originX: 0, originY: 0 },
  ];
  if (config.layoutShape !== 'Straight') {
    activeRuns.push({ label: 'B', modules: config.modulesB, originX: 0, originY: 200 });
  }
  if (config.layoutShape === 'UShape') {
    activeRuns.push({ label: 'C', modules: config.modulesC, originX: 0, originY: 400 });
  }

  let runningModIndex = 0;

  for (const run of activeRuns) {
    let cursorX = run.originX;
    const baseY = run.originY;

    for (const mod of run.modules) {
      runningModIndex += 1;
      const modIdx = runningModIndex;
      const meta = BASE_MODULE_METAS[mod.baseType];
      const wMm = Math.round(mod.widthCm * 10);
      const dMm = Math.round(mod.depthCm * 10);
      const frontMat = mod.material ?? config.globalMaterial ?? 'MatteAnthracite';
      const carcassMatKey = mod.carcassMaterial ?? config.globalCarcassMaterial ?? 'White';
      const carcassMatId = carcassMatKey === 'White' ? 'carcass_melamine' : `carcass_${carcassMatKey}`;
      const tall = isTallModuleType(mod.baseType);
      const spec = getKitchenModuleStructureSpec(
        { ...mod, handle: mod.handle ?? config.globalHandle },
        {
          plinthHeightCm: plinthH,
          worktopThicknessCm: worktopThk,
          ceilingHeightCm: ceilingH,
          topBoxEnabled: config.topBoxEnabled,
        }
      );

      if (mod.baseType === 'WallFiller' || mod.baseType === 'EndPanel') {
        const panelH = mod.heightCm - plinthH;
        parts.push({
          id: `p_${mod.id}_panel`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: meta.label,
          partName: mod.baseType === 'EndPanel' ? 'Panel Anësor Dekorativ' : 'Fashë Muri (Filler)',
          role: mod.baseType === 'EndPanel' ? 'end_panel' : 'filler',
          materialId: frontMat,
          grain: 'vertical',
          thicknessMm: 18,
          lengthMm: Math.round(panelH * 10),
          widthMm: wMm,
          quantity: 1,
          edgeBandsMm: VISIBLE_2MM,
          boundsCm: { x: cursorX, y: baseY, z: plinthH, w: mod.widthCm, d: mod.depthCm, h: panelH },
          operations: [],
          notes: mod.baseType === 'EndPanel' ? 'Buzë 2mm në anët e dukshme' : 'Përshtatje me murin në montim',
        });
        cursorX += mod.widthCm;
        continue;
      }

      if (tall) {
        const tallH = (mod.heightCm || KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm) - plinthH;
        const tallHMm = Math.round(tallH * 10);
        const innerW = Math.max(100, wMm - 36);

        const golaCfg = mod.handle === 'GolaProfile' ? (mod.golaConfig ?? config.globalGolaConfig ?? DEFAULT_GOLA_CONFIG) : null;
        const hasGolaThroughCut = Boolean(golaCfg && golaCfg.runMode === 'through');

        // Left & right sides (non-overlapping bounds)
        parts.push({
          id: `p_${mod.id}_sides`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: meta.label,
          partName: 'Faqe Anësore Kolone',
          role: 'side',
          materialId: mod.baseType === 'TallDisplay' ? frontMat : carcassMatId,
          grain: 'vertical',
          thicknessMm: 18,
          lengthMm: tallHMm,
          widthMm: dMm,
          quantity: 2,
          edgeBandsMm: mod.baseType === 'TallDisplay' ? VISIBLE_2MM : FRONT_ONLY_2MM,
          boundsCm: { x: cursorX, y: baseY, z: plinthH, w: carThk, d: mod.depthCm, h: tallH },
          operations: [
            { kind: 'cnc_notch', label: 'CNC Notch Plinth 10×5cm' },
            ...(hasGolaThroughCut && golaCfg
              ? [{ kind: 'cnc_notch' as const, label: `Freze Gola Cutter (${GOLA_VARIANT_METAS[golaCfg.variant].label})` }]
              : []),
          ],
          notes: hasGolaThroughCut ? 'CNC Notch Plinth 10x5 + Freze Gola Through' : 'CNC Notch Plinth 10x5 cm',
        });

        parts.push({
          id: `p_${mod.id}_top_bot`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: meta.label,
          partName: 'Fund & Tavan Kolone',
          role: 'bottom',
          materialId: carcassMatId,
          grain: 'horizontal',
          thicknessMm: 18,
          lengthMm: innerW,
          widthMm: dMm,
          quantity: 2,
          edgeBandsMm: FRONT_ONLY_2MM,
          boundsCm: { x: cursorX + carThk, y: baseY, z: plinthH, w: mod.widthCm - carThk * 2, d: mod.depthCm, h: carThk },
          operations: [],
          notes: 'Minifix / Rafix',
        });

        const shelfCount = Math.max(1, spec.baseShelves.count);
        if (spec.baseShelves.count > 0) {
          parts.push({
            id: `p_${mod.id}_shelves`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: mod.baseType === 'TallOvenTower' ? 'Ndarje Fikse Pajisjesh' : 'Rafte Kolone',
            role: mod.baseType === 'TallOvenTower' ? 'partition' : spec.baseShelves.materialKind === 'glass' ? 'glass' : 'shelf',
            materialId: spec.baseShelves.materialKind === 'glass' ? 'glass_clear' : carcassMatId,
            grain: 'horizontal',
            thicknessMm: Math.round(spec.baseShelves.thicknessCm * 10),
            lengthMm: innerW - 2,
            widthMm: dMm - 30,
            quantity: shelfCount,
            edgeBandsMm: spec.baseShelves.materialKind === 'glass' ? NO_EDGE : FRONT_ONLY_2MM,
            boundsCm: {
              x: cursorX + carThk + 0.1,
              y: baseY + 2,
              z: plinthH + 40,
              w: mod.widthCm - carThk * 2 - 0.2,
              d: mod.depthCm - 3,
              h: spec.baseShelves.thicknessCm,
            },
            operations: [],
            notes: mod.baseType === 'TallOvenTower' ? 'Ventilim pas 50mm' : 'Rafte të rregullueshme',
          });
        }

        if (spec.hasBackPanel) {
          parts.push({
            id: `p_${mod.id}_back`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Shpindë HDF 3mm',
            role: 'back',
            materialId: 'hdf_3mm',
            grain: 'none',
            thicknessMm: 3,
            lengthMm: tallHMm - 10,
            widthMm: wMm - 6,
            quantity: 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + carThk, y: baseY + mod.depthCm - backThk, z: plinthH + carThk, w: mod.widthCm - carThk * 2, d: backThk, h: tallH - carThk * 2 },
            operations: [],
            notes: 'Kanal 3mm',
          });
        }

        if (mod.baseType === 'TallDisplay') {
          parts.push({
            id: `p_${mod.id}_glass_front`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: `Xham Vitrine (${mod.glassFinish ?? 'clear'})`,
            role: 'glass',
            materialId: `glass_${mod.glassFinish ?? 'clear'}`,
            grain: 'none',
            thicknessMm: 4,
            lengthMm: tallHMm - 80,
            widthMm: wMm - 80,
            quantity: 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + 4, y: baseY - 1.8, z: plinthH + 4, w: mod.widthCm - 8, d: 0.4, h: tallH - 8 },
            operations: [],
            notes: `Kornizë ${mod.glassFrame ?? 'alu_black'}`,
          });
          parts.push({
            id: `p_${mod.id}_glass_frame`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: `Kornizë Alumini Vitrine (${mod.glassFrame ?? 'alu_black'})`,
            role: 'frame_profile',
            materialId: mod.glassFrame ?? 'alu_black',
            grain: 'none',
            thicknessMm: 20,
            lengthMm: (tallHMm + wMm) * 2,
            widthMm: 20,
            quantity: 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: tallH - 0.4 },
            operations: [
              { kind: 'miter_45', label: 'Prerje 45° profili alumini' },
              { kind: 'hinge_cup', label: 'Shpim menteshe profil alumini' },
            ],
            notes: 'Profil alumini me mentesha',
          });
        } else if (mod.baseType === 'TallPantry') {
          parts.push({
            id: `p_${mod.id}_doors`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Dyer Kolone (Poshtë + Sipër)',
            role: 'panel',
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: Math.round((tallHMm - 10) / 2),
            widthMm: wMm - 4,
            quantity: 2,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: tallH - 0.4 },
            operations: [{ kind: 'hinge_cup', label: 'Shpim menteshe 35mm' }],
            notes: 'Dyer të ndara sipër–poshtë',
          });
        } else if (mod.baseType === 'TallOvenTower' || mod.baseType === 'TallFridge') {
          for (const door of spec.baseDoors) {
            parts.push({
              id: `p_${mod.id}_${door.key}_door`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: meta.label,
              partName: door.label,
              role: 'panel',
              materialId: frontMat,
              grain: 'vertical',
              thicknessMm: 18,
              lengthMm: Math.round(door.heightCm * 10),
              widthMm: Math.round(door.widthCm * 10),
              quantity: 1,
              edgeBandsMm: VISIBLE_2MM,
              boundsCm: {
                x: cursorX + door.xOffsetCm,
                y: baseY - 1.8,
                z: door.bottomCm,
                w: door.widthCm,
                d: 1.8,
                h: door.heightCm,
              },
              operations: door.hasHingeCup ? [{ kind: 'hinge_cup', label: 'Shpim menteshe 35mm' }] : [],
              notes: door.label,
            });
          }
        }

        if (mod.baseType === 'TallPantry' && (mod.innerDrawerCount ?? 0) > 0) {
          const innerCount = mod.innerDrawerCount ?? 0;
          const drawerSystem = mod.drawerSystem ?? 'metal';
          const innerDrawerBoxW = Math.max(120, innerW - 96);
          const innerDrawerDepthMm = Math.max(350, dMm - 80);

          parts.push({
            id: `p_${mod.id}_inner_drawer_fronts`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Front Sirtari i Brendshëm',
            role: 'drawer_front',
            materialId: frontMat,
            grain: 'horizontal',
            thicknessMm: 18,
            lengthMm: 110,
            widthMm: innerDrawerBoxW,
            quantity: innerCount,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + carThk + 2.5, y: baseY + 2, z: plinthH + 16, w: Math.max(12, mod.widthCm - carThk * 2 - 5), d: 1.8, h: 11 },
            operations: [],
            notes: 'Me largësi menteshe 25mm (hapësirë hapjeje)',
          });

          parts.push({
            id: `p_${mod.id}_inner_drawer_backs`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Shpindë Sirtari i Brendshëm',
            role: 'drawer_back',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 16,
            lengthMm: innerDrawerBoxW,
            widthMm: 100,
            quantity: innerCount,
            edgeBandsMm: INTERNAL_04MM,
            boundsCm: { x: cursorX + carThk + 2.5, y: baseY + 5, z: plinthH + 16, w: Math.max(12, mod.widthCm - carThk * 2 - 5), d: 1.6, h: 10 },
            operations: [],
            notes: `Sistem ${drawerSystem}`,
          });

          parts.push({
            id: `p_${mod.id}_inner_drawer_bottoms`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Fund Sirtari i Brendshëm 16mm',
            role: 'drawer_bottom',
            materialId: carcassMatId,
            grain: 'none',
            thicknessMm: 16,
            lengthMm: innerDrawerBoxW,
            widthMm: innerDrawerDepthMm,
            quantity: innerCount,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + carThk + 2.5, y: baseY + 5, z: plinthH + 14, w: Math.max(12, mod.widthCm - carThk * 2 - 5), d: innerDrawerDepthMm / 10, h: 1.6 },
            operations: [],
            notes: 'Fund sirtari të brendshëm',
          });

          if (drawerSystem === 'board') {
            parts.push({
              id: `p_${mod.id}_inner_drawer_sides`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: meta.label,
              partName: 'Anë Druri Sirtari i Brendshëm',
              role: 'drawer_side',
              materialId: carcassMatId,
              grain: 'horizontal',
              thicknessMm: 16,
              lengthMm: innerDrawerDepthMm,
              widthMm: 100,
              quantity: innerCount * 2,
              edgeBandsMm: INTERNAL_04MM,
              boundsCm: { x: cursorX + carThk + 2.5, y: baseY + 5, z: plinthH + 16, w: 1.6, d: innerDrawerDepthMm / 10, h: 10 },
              operations: [],
              notes: 'Kuti druri sirtari i brendshëm',
            });
          }
        }

        // Plinth for tall module
        parts.push({
          id: `p_${mod.id}_plinth`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: meta.label,
          partName: mod.baseType === 'TallFridge' ? 'Plint me Grilë Ventilimi' : 'Plint Kolone',
          role: 'plinth',
          materialId: 'plinth_pvc',
          grain: 'horizontal',
          thicknessMm: 18,
          lengthMm: wMm,
          widthMm: Math.round(plinthH * 10),
          quantity: 1,
          edgeBandsMm: VISIBLE_2MM,
          boundsCm: { x: cursorX, y: baseY + 5, z: 0, w: mod.widthCm, d: 1.8, h: plinthH },
          operations: mod.baseType === 'TallFridge' ? [{ kind: 'cutout', label: 'Prerje grilë ventilimi' }] : [],
          notes: mod.baseType === 'TallFridge' ? 'Grilë ventilimi frigoriferi' : 'Plint i tërhequr 5cm',
        });

        // TOPBOX W5 above tall unit (hollow panel-by-panel)
        if (spec.topBox?.enabled) {
          const tb = spec.topBox;
          const tbHMm = Math.round(tb.heightCm * 10);
          const tbD = mod.depthCm;
          const tbDMm = dMm;
          const tbInnerW = mod.widthCm - carThk * 2;
          parts.push({
            id: `p_${mod.id}_topbox_sides`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'TOPBOX (Deri në Tavan)',
            partName: 'Faqe Anësore Topbox',
            role: 'side',
            materialId: carcassMatId,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: tbHMm,
            widthMm: tbDMm,
            quantity: 2,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: { x: cursorX, y: baseY, z: tb.bottomCm, w: carThk, d: tbD, h: tb.heightCm },
            operations: [],
            notes: `Topbox ${tb.heightCm}cm deri në tavan ${ceilingH}cm`,
          });
          parts.push({
            id: `p_${mod.id}_topbox_tb`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'TOPBOX (Deri në Tavan)',
            partName: 'Bazë & Tavan Topbox',
            role: 'top',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 18,
            lengthMm: innerW,
            widthMm: tbDMm,
            quantity: 2,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: { x: cursorX + carThk, y: baseY, z: tb.bottomCm + tb.heightCm - carThk, w: tbInnerW, d: tbD, h: carThk },
            operations: [],
            notes: 'Bazë & tavan Topbox',
          });
          parts.push({
            id: `p_${mod.id}_topbox_back`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'TOPBOX (Deri në Tavan)',
            partName: 'Shpindë Topbox HDF 3mm',
            role: 'back',
            materialId: 'hdf_3mm',
            grain: 'none',
            thicknessMm: 3,
            lengthMm: tbHMm - 10,
            widthMm: wMm - 6,
            quantity: 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + carThk, y: baseY + tbD - backThk, z: tb.bottomCm + carThk, w: tbInnerW, d: backThk, h: tb.heightCm - carThk * 2 },
            operations: [],
            notes: 'Kanal 3mm',
          });
          if (tb.hasVerticalPartition) {
            parts.push({
              id: `p_${mod.id}_topbox_partition`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: 'TOPBOX (Deri në Tavan)',
              partName: 'Ndarje Vertikale Topbox',
              role: 'partition',
              materialId: carcassMatId,
              grain: 'vertical',
              thicknessMm: 18,
              lengthMm: tbHMm - 36,
              widthMm: tbDMm - 40,
              quantity: 1,
              edgeBandsMm: FRONT_ONLY_2MM,
              boundsCm: { x: cursorX + mod.widthCm / 2 - carThk / 2, y: baseY + 0.5, z: tb.bottomCm + carThk + 0.1, w: carThk, d: Math.max(4, tbD - 4), h: tb.heightCm - carThk * 2 - 0.2 },
              operations: [],
              notes: 'Ndarje qendrore (gjerësi >= 80cm)',
            });
          }
          if (tb.hasShelf) {
            const shelfBayW = tb.hasVerticalPartition ? (mod.widthCm - carThk * 3) / 2 - 0.2 : tbInnerW - 0.2;
            parts.push({
              id: `p_${mod.id}_topbox_shelf`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: 'TOPBOX (Deri në Tavan)',
              partName: 'Raft Topbox',
              role: 'shelf',
              materialId: carcassMatId,
              grain: 'horizontal',
              thicknessMm: 18,
              lengthMm: Math.round(shelfBayW * 10),
              widthMm: tbDMm - 40,
              quantity: tb.hasVerticalPartition ? 2 : 1,
              edgeBandsMm: FRONT_ONLY_2MM,
              boundsCm: { x: cursorX + carThk + 0.1, y: baseY + 0.5, z: tb.bottomCm + tb.heightCm / 2 - 0.9, w: shelfBayW, d: Math.max(4, tbD - 4), h: 1.8 },
              operations: [],
              notes: 'Raft Topbox',
            });
          }
          parts.push({
            id: `p_${mod.id}_topbox_front`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'TOPBOX (Deri në Tavan)',
            partName: tb.doorCount === 2 ? 'Dyer Topbox (Palë)' : 'Derë Topbox',
            role: 'panel',
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: tbHMm - 4,
            widthMm: tb.doorCount === 2 ? Math.floor(wMm / 2) - 3 : wMm - 4,
            quantity: tb.doorCount,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: tb.bottomCm + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: tb.heightCm - 0.4 },
            operations: [{ kind: 'hinge_cup', label: 'Shpim menteshe 35mm' }],
            notes: `Topbox ${tb.heightCm}cm deri në tavan ${ceilingH}cm`,
          });
        }

        if (config.corniceEnabled) {
          const cZ = spec.topBox?.enabled ? ceilingH - 0.3 : KITCHEN_PRODUCTION_STANDARDS.tallOverallHeightCm;
          parts.push({
            id: `p_${mod.id}_cornice`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'Kornishë Klasike (F3)',
            partName: 'Profil Kornishe 10cm',
            role: 'cornice',
            materialId: frontMat,
            grain: 'horizontal',
            thicknessMm: 22,
            lengthMm: wMm,
            widthMm: RULES_CONFIG.cornice.defaultHeightCm * 10,
            quantity: 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX, y: baseY - 2, z: cZ, w: mod.widthCm, d: 4, h: RULES_CONFIG.cornice.defaultHeightCm },
            operations: [{ kind: 'miter_45', label: 'Prerje 45° në qoshe' }],
            notes: 'Kornishë dekorative',
          });
        }

        cursorX += mod.widthCm;
        continue;
      }

      // Base Cabinet (B1..B7)
      const baseH = mod.heightCm - plinthH; // 72cm
      const baseHMm = Math.round(baseH * 10);
      const innerWMm = Math.max(100, wMm - 36);

      if (mod.baseType === 'DishwasherPanel') {
        // B5: No bottom, no shelf, just front panel + rails
        parts.push({
          id: `p_${mod.id}_dw_panel`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: meta.label,
          partName: 'Panel Front Lavastovilje',
          role: 'panel',
          materialId: frontMat,
          grain: 'vertical',
          thicknessMm: 18,
          lengthMm: baseHMm - 4,
          widthMm: wMm - 4,
          quantity: 1,
          edgeBandsMm: VISIBLE_2MM,
          boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: baseH - 0.4 },
          operations: [],
          notes: 'Pa fund dhe pa raft; pajisje e integruar',
        });
      } else {
        const golaCfg = mod.handle === 'GolaProfile' ? (mod.golaConfig ?? config.globalGolaConfig ?? DEFAULT_GOLA_CONFIG) : null;
        const hasGolaThroughCut = Boolean(golaCfg && golaCfg.runMode === 'through');

        const isDiagonalCorner = mod.baseType === 'BaseDiagonalCorner';
        const isBiFoldCorner = mod.baseType === 'BaseCornerBiFold';
        const isCncCornerShape = isDiagonalCorner || isBiFoldCorner;
        const cornerNotchMm = Math.max(100, wMm - dMm);
        const diagSpanMm = Math.round(Math.SQRT2 * cornerNotchMm);

        // 2 Sides
        parts.push({
          id: `p_${mod.id}_sides`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: meta.label,
          partName: isCncCornerShape ? 'Faqe Anësore Lidhëse Qoshe' : 'Faqe Anësore Karkase',
          role: 'side',
          materialId: mod.baseType === 'OpenShelfBase' ? frontMat : carcassMatId,
          grain: 'vertical',
          thicknessMm: 18,
          lengthMm: baseHMm,
          widthMm: dMm,
          quantity: 2,
          edgeBandsMm: mod.baseType === 'OpenShelfBase' ? VISIBLE_2MM : FRONT_ONLY_2MM,
          boundsCm: { x: cursorX, y: baseY, z: plinthH, w: carThk, d: mod.depthCm, h: baseH },
          operations: [
            { kind: 'cnc_notch', label: 'CNC Notch Plinth 10×5cm' },
            ...(isDiagonalCorner ? [{ kind: 'miter_45' as const, label: 'Këndim 45° në ballin anësor' }] : []),
            ...(hasGolaThroughCut && golaCfg
              ? [{ kind: 'cnc_notch' as const, label: `Freze Gola Cutter (${GOLA_VARIANT_METAS[golaCfg.variant].label})` }]
              : []),
          ],
          notes: hasGolaThroughCut ? 'Notch 10x5cm Variant B + Freze Gola Through' : 'Notch 10x5cm Variant B',
        });

        // Bottom (SinkUnit keeps melamine bottom for aluminum protection liner; CNC corners get shaped slab)
        parts.push({
          id: `p_${mod.id}_bottom`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: meta.label,
          partName: isDiagonalCorner
            ? 'Fund CNC Pesëkëndor 45°'
            : isBiFoldCorner
              ? 'Fund CNC Formë L 90°'
              : 'Fund / Bazë Moduli',
          role: 'bottom',
          materialId: carcassMatId,
          grain: 'horizontal',
          thicknessMm: 18,
          lengthMm: isCncCornerShape ? wMm : innerWMm,
          widthMm: isCncCornerShape ? wMm : dMm,
          quantity: 1,
          edgeBandsMm: FRONT_ONLY_2MM,
          boundsCm: { x: cursorX + carThk, y: baseY, z: plinthH, w: mod.widthCm - carThk * 2, d: mod.depthCm, h: carThk },
          operations: isDiagonalCorner
            ? [
                {
                  kind: 'cutout',
                  label: `Prerje CNC pesëkëndore 45° (${cornerNotchMm}×${cornerNotchMm}mm)`,
                  lengthMm: cornerNotchMm,
                  widthMm: cornerNotchMm,
                },
              ]
            : isBiFoldCorner
              ? [
                  {
                    kind: 'cutout',
                    label: `Prerje CNC formë L (${cornerNotchMm}×${cornerNotchMm}mm)`,
                    lengthMm: cornerNotchMm,
                    widthMm: cornerNotchMm,
                  },
                ]
              : [],
          notes:
            mod.baseType === 'SinkUnit'
              ? 'Fund me mbrojtje alumini kundër ujit'
              : isDiagonalCorner
                ? `Këmbë ${wMm}×${wMm}mm (krah ${dMm}mm, brinjë diagonale ${diagSpanMm}mm)`
                : isBiFoldCorner
                  ? `Këmbë ${wMm}×${wMm}mm (prerje L ${cornerNotchMm}×${cornerNotchMm}mm)`
                  : 'Minifix / Tubolar',
        });

        // Top rails / CNC top frames (SinkUnit has 2 rails & NO closed top; oven_drawer uses 1 rear rail)
        const isOvenCooktop = mod.baseType === 'CooktopUnit' && spec.cooktop?.variant === 'oven_drawer';
        if (isCncCornerShape) {
          parts.push({
            id: `p_${mod.id}_rails`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: isDiagonalCorner ? 'Kornizë / Tavan CNC 45°' : 'Kornizë / Tavan CNC Formë L',
            role: 'top',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 18,
            lengthMm: wMm,
            widthMm: wMm,
            quantity: 1,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: {
              x: cursorX + carThk,
              y: baseY,
              z: mod.heightCm - carThk,
              w: mod.widthCm - carThk * 2,
              d: mod.depthCm,
              h: carThk,
            },
            operations: [
              {
                kind: 'cutout',
                label: isDiagonalCorner
                  ? `Prerje CNC kornizë pesëkëndore 45° (${cornerNotchMm}×${cornerNotchMm}mm)`
                  : `Prerje CNC kornizë L 90° (${cornerNotchMm}×${cornerNotchMm}mm)`,
                lengthMm: cornerNotchMm,
                widthMm: cornerNotchMm,
              },
            ],
            notes: 'Tavan / kornizë qoshe CNC',
          });
        } else {
          parts.push({
            id: `p_${mod.id}_rails`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: isOvenCooktop ? 'Trarë Mbështetës i Pasëm' : 'Trarë Mbështetës Sipër',
            role: 'rail',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 18,
            lengthMm: innerWMm,
            widthMm: 100,
            quantity: isOvenCooktop ? 1 : 2,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: {
              x: cursorX + carThk,
              y: isOvenCooktop ? baseY + Math.max(0, mod.depthCm - 10) : baseY,
              z: mod.heightCm - carThk,
              w: mod.widthCm - carThk * 2,
              d: 10,
              h: carThk,
            },
            operations: [],
            notes: isOvenCooktop
              ? 'Traversë e pasme (hapur sipër për furrë & vatër)'
              : mod.baseType === 'SinkUnit'
                ? '2 traversa 100mm (pa tavan të mbyllur për lavaman)'
                : 'Traversa banaku',
          });
        }

        // Back HDF 3mm (S-01); SinkUnit uses shortened 20cm lower plumbing back; oven_drawer open behind oven
        if (mod.baseType === 'SinkUnit') {
          parts.push({
            id: `p_${mod.id}_back_plumbing`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Shpindë e Shkurtuar Hidraulike HDF 3mm',
            role: 'back',
            materialId: 'hdf_3mm',
            grain: 'none',
            thicknessMm: 3,
            lengthMm: 200,
            widthMm: wMm - 6,
            quantity: 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: {
              x: cursorX + carThk,
              y: baseY + mod.depthCm - backThk,
              z: plinthH + carThk,
              w: mod.widthCm - carThk * 2,
              d: backThk,
              h: 20,
            },
            operations: [{ kind: 'cutout', label: 'Zonë hidraulike / sifoni (pa shpinë lart)' }],
            notes: 'Shpindë 20cm poshtë; zona e sipërme e hapur për tubacionet',
          });
        } else {
          const backH = isOvenCooktop && spec.cooktop
            ? Math.max(4, spec.cooktop.ovenShelfBottomCm - (plinthH + carThk))
            : baseH - carThk * 2;
          parts.push({
            id: `p_${mod.id}_back`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: isCncCornerShape
              ? 'Shpindë Qoshe HDF 3mm (2 Copë)'
              : isOvenCooktop
                ? 'Shpindë Zonë Sirtari HDF 3mm'
                : 'Shpindë HDF 3mm',
            role: 'back',
            materialId: 'hdf_3mm',
            grain: 'none',
            thicknessMm: 3,
            lengthMm: Math.round(backH * 10),
            widthMm: isCncCornerShape ? wMm - 18 : wMm - 6,
            quantity: isCncCornerShape ? 2 : 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: {
              x: cursorX + carThk,
              y: baseY + mod.depthCm - backThk,
              z: plinthH + carThk,
              w: mod.widthCm - carThk * 2,
              d: backThk,
              h: backH,
            },
            operations: [],
            notes: isCncCornerShape
              ? '2 shpinda HDF 3mm në të dy muret e qoshes'
              : isOvenCooktop
                ? 'Kanal 3mm (hapur pas furrës për ventilim)'
                : 'Kanal 3mm',
          });
        }

        // Fronts & interior for each base type
        if (mod.baseType === 'CooktopUnit' && spec.cooktop?.variant === 'oven_drawer') {
          const ct = spec.cooktop;
          const drawerSystem = mod.drawerSystem ?? 'metal';
          const drawerDepthMm = Math.max(350, dMm - 110);
          const shelfDepthCm = Math.max(20, mod.depthCm - ct.ovenShelfDepthSetbackCm);

          // Oven support shelf with rear ventilation gap
          parts.push({
            id: `p_${mod.id}_oven_shelf`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Panel Mbështetës Furre (me Ventilim)',
            role: 'shelf',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 18,
            lengthMm: innerWMm,
            widthMm: Math.round(shelfDepthCm * 10),
            quantity: 1,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: {
              x: cursorX + carThk,
              y: baseY,
              z: ct.ovenShelfBottomCm,
              w: mod.widthCm - carThk * 2,
              d: shelfDepthCm,
              h: carThk,
            },
            operations: [{ kind: 'cutout', label: 'Prerje ventilimi 60mm pas furrës' }],
            notes: 'Mbështetje furre 59.5cm + hendek ventilimi 60mm pas',
          });

          // Single shallow drawer below oven
          parts.push({
            id: `p_${mod.id}_drawer_fronts`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Ballë Sirtari të Cekët (Poshtë Furrës)',
            role: 'drawer_front',
            materialId: frontMat,
            grain: 'horizontal',
            thicknessMm: 18,
            lengthMm: Math.round(ct.drawerFrontHeightCm * 10),
            widthMm: wMm - 4,
            quantity: 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: {
              x: cursorX + 0.2,
              y: baseY - 1.8,
              z: ct.drawerFrontBottomCm,
              w: mod.widthCm - 0.4,
              d: 1.8,
              h: ct.drawerFrontHeightCm,
            },
            operations: [],
            notes: 'Sirtar i cekët poshtë furrës së integruar',
          });

          const shallowBoxHeightCm = Math.min(
            6.5,
            Math.max(4.0, Math.round((ct.drawerCavityHeightCm - 2.4) * 10) / 10)
          );
          const shallowBoxHeightMm = Math.round(shallowBoxHeightCm * 10);

          parts.push({
            id: `p_${mod.id}_drawer_backs`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Shpindë Sirtari të Cekët',
            role: 'drawer_back',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 16,
            lengthMm: innerWMm - 60,
            widthMm: shallowBoxHeightMm,
            quantity: 1,
            edgeBandsMm: INTERNAL_04MM,
            boundsCm: {
              x: cursorX + 3,
              y: baseY + 5,
              z: ct.drawerZoneBottomCm + 2,
              w: mod.widthCm - 6,
              d: 1.6,
              h: shallowBoxHeightCm,
            },
            operations: [],
            notes: `Sistem ${drawerSystem}`,
          });

          parts.push({
            id: `p_${mod.id}_drawer_bottoms`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Fund Sirtari të Cekët 16mm',
            role: 'drawer_bottom',
            materialId: carcassMatId,
            grain: 'none',
            thicknessMm: 16,
            lengthMm: innerWMm - 60,
            widthMm: drawerDepthMm,
            quantity: 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: {
              x: cursorX + 3,
              y: baseY + 5,
              z: ct.drawerZoneBottomCm + 0.4,
              w: mod.widthCm - 6,
              d: drawerDepthMm / 10,
              h: 1.6,
            },
            operations: [],
            notes: 'Fund sirtari poshtë furrës',
          });

          if (drawerSystem === 'board') {
            parts.push({
              id: `p_${mod.id}_drawer_sides`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: meta.label,
              partName: 'Anë Druri Sirtari të Cekët',
              role: 'drawer_side',
              materialId: carcassMatId,
              grain: 'horizontal',
              thicknessMm: 16,
              lengthMm: drawerDepthMm,
              widthMm: shallowBoxHeightMm,
              quantity: 2,
              edgeBandsMm: INTERNAL_04MM,
              boundsCm: {
                x: cursorX + 2.5,
                y: baseY + 5,
                z: ct.drawerZoneBottomCm + 2,
                w: 1.6,
                d: drawerDepthMm / 10,
                h: shallowBoxHeightCm,
              },
              operations: [],
              notes: 'Kuti druri e cekët',
            });
          }
        } else if (mod.baseType === 'DrawerPack' || mod.baseType === 'CooktopUnit') {
          const drawerCount = mod.baseType === 'CooktopUnit' ? 2 : (mod.drawerCount ?? 3);
          const drawerSystem = mod.drawerSystem ?? 'metal';
          const drawerDepthMm = mod.baseType === 'CooktopUnit' ? Math.max(350, dMm - 110) : Math.max(350, dMm - 60);

          if (mod.baseType === 'DrawerPack') {
            const layouts = getDrawerFrontLayouts(
              plinthH,
              baseH,
              drawerCount as 2 | 3 | 4,
              mod.handle ?? config.globalHandle
            );
            if (drawerCount === 2) {
              const eachHMm = Math.round(layouts[0].panelHeightCm * 10);
              parts.push({
                id: `p_${mod.id}_drawer_fronts`,
                moduleId: mod.id,
                moduleIndex: modIdx,
                moduleName: meta.label,
                partName: 'Fronte Sirtarësh (2 copë)',
                role: 'drawer_front',
                materialId: frontMat,
                grain: 'horizontal',
                thicknessMm: 18,
                lengthMm: eachHMm,
                widthMm: wMm - 4,
                quantity: 2,
                edgeBandsMm: VISIBLE_2MM,
                boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: baseH - 0.4 },
                operations: [],
                notes: '2 sirtarë të barabartë',
              });
            } else {
              const shallowCount = drawerCount === 4 ? 2 : 1;
              const shallowLayout = layouts[0];
              const deepLayout = layouts[layouts.length - 1];
              const shallowHMm = Math.round(shallowLayout.panelHeightCm * 10);
              const deepHMm = Math.round(deepLayout.panelHeightCm * 10);

              parts.push({
                id: `p_${mod.id}_drawer_fronts`,
                moduleId: mod.id,
                moduleIndex: modIdx,
                moduleName: meta.label,
                partName:
                  drawerCount === 3
                    ? 'Ballë Sirtari i Sipërm i Cekët (1+2)'
                    : 'Balle Sirtarësh të Sipërm të Cekët (1+1+2)',
                role: 'drawer_front',
                materialId: frontMat,
                grain: 'horizontal',
                thicknessMm: 18,
                lengthMm: shallowHMm,
                widthMm: wMm - 4,
                quantity: shallowCount,
                edgeBandsMm: VISIBLE_2MM,
                boundsCm: {
                  x: cursorX + 0.2,
                  y: baseY - 1.8,
                  z: shallowLayout.bottomEdgeCm,
                  w: mod.widthCm - 0.4,
                  d: 1.8,
                  h: shallowLayout.panelHeightCm,
                },
                operations: [],
                notes:
                  drawerCount === 3
                    ? `Konfigurim 1+2 (${shallowHMm}mm sipër)`
                    : `Konfigurim 1+1+2 (${shallowHMm}mm sipër)`,
              });

              parts.push({
                id: `p_${mod.id}_drawer_fronts_deep`,
                moduleId: mod.id,
                moduleIndex: modIdx,
                moduleName: meta.label,
                partName: 'Balle Sirtarësh të Poshtëm të Thellë',
                role: 'drawer_front',
                materialId: frontMat,
                grain: 'horizontal',
                thicknessMm: 18,
                lengthMm: deepHMm,
                widthMm: wMm - 4,
                quantity: 2,
                edgeBandsMm: VISIBLE_2MM,
                boundsCm: {
                  x: cursorX + 0.2,
                  y: baseY - 1.8,
                  z: plinthH + 0.2,
                  w: mod.widthCm - 0.4,
                  d: 1.8,
                  h: deepLayout.panelHeightCm,
                },
                operations: [],
                notes: `2 sirtarë të thellë (${deepHMm}mm)`,
              });
            }
          } else {
            const eachH = Math.floor((baseHMm - (drawerCount - 1) * 3) / drawerCount);
            parts.push({
              id: `p_${mod.id}_drawer_fronts`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: meta.label,
              partName: `Fronte Sirtarësh (${drawerCount} copë)`,
              role: 'drawer_front',
              materialId: frontMat,
              grain: 'horizontal',
              thicknessMm: 18,
              lengthMm: eachH,
              widthMm: wMm - 4,
              quantity: drawerCount,
              edgeBandsMm: VISIBLE_2MM,
              boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: baseH - 0.4 },
              operations: [],
              notes: 'Me hapësirë ventilimi për induksion',
            });
          }

          parts.push({
            id: `p_${mod.id}_drawer_backs`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Shpindë Sirtari',
            role: 'drawer_back',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 16,
            lengthMm: innerWMm - 60,
            widthMm: 120,
            quantity: drawerCount,
            edgeBandsMm: INTERNAL_04MM,
            boundsCm: { x: cursorX + 3, y: baseY + 5, z: plinthH + 5, w: mod.widthCm - 6, d: 1.6, h: 12 },
            operations: [],
            notes: `Sistem ${drawerSystem}`,
          });

          parts.push({
            id: `p_${mod.id}_drawer_bottoms`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Fund Sirtari 16mm',
            role: 'drawer_bottom',
            materialId: carcassMatId,
            grain: 'none',
            thicknessMm: 16,
            lengthMm: innerWMm - 60,
            widthMm: drawerDepthMm,
            quantity: drawerCount,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + 3, y: baseY + 5, z: plinthH + 3, w: mod.widthCm - 6, d: drawerDepthMm / 10, h: 1.6 },
            operations: [],
            notes: 'Fund sirtari',
          });

          if (drawerSystem === 'board') {
            parts.push({
              id: `p_${mod.id}_drawer_sides`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: meta.label,
              partName: 'Anë Druri Sirtari',
              role: 'drawer_side',
              materialId: carcassMatId,
              grain: 'horizontal',
              thicknessMm: 16,
              lengthMm: drawerDepthMm,
              widthMm: 120,
              quantity: drawerCount * 2,
              edgeBandsMm: INTERNAL_04MM,
              boundsCm: { x: cursorX + 2.5, y: baseY + 5, z: plinthH + 5, w: 1.6, d: drawerDepthMm / 10, h: 12 },
              operations: [],
              notes: 'Kuti druri',
            });
          }
        } else if (mod.baseType === 'BaseBlindCorner') {
          const blindSide = mod.blindSide ?? 'left';
          const blindWidthCm = mod.blindWidthCm ?? 60;
          const fillerWidthCm = mod.fillerWidthCm ?? 4;
          const doorW = Math.max(25, Math.round((mod.widthCm - blindWidthCm - fillerWidthCm - 0.4) * 10) / 10);
          const doorHMm = mod.handle === 'GolaProfile' ? baseHMm - 26 : baseHMm - 4;
          const doorX = blindSide === 'left' ? cursorX + blindWidthCm + fillerWidthCm + 0.2 : cursorX + 0.2;
          const fillerX = blindSide === 'left' ? cursorX + blindWidthCm : cursorX + doorW + 0.4;
          const blindX = blindSide === 'left' ? cursorX + 0.1 : cursorX + doorW + fillerWidthCm + 0.5;

          parts.push({
            id: `p_${mod.id}_blind_panel`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Panel i Verbër (Blind)',
            role: 'blind_filler',
            canOpen: false,
            isOperable: false,
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: baseHMm - 4,
            widthMm: Math.round(blindWidthCm * 10),
            quantity: 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: blindX, y: baseY - 1.8, z: plinthH + 0.2, w: Math.max(10, blindWidthCm - 0.2), d: 1.8, h: baseH - 0.4 },
            operations: [],
            notes: `Zonë e verbër (${blindSide === 'left' ? 'majtas' : 'djathtas'} ${blindWidthCm}cm)`,
          });
          parts.push({
            id: `p_${mod.id}_blind_filler`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Fashë Ndërmjetëse Qoshe (Filler)',
            role: 'blind_filler',
            canOpen: false,
            isOperable: false,
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: baseHMm - 4,
            widthMm: Math.round(fillerWidthCm * 10),
            quantity: 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: fillerX, y: baseY - 1.8, z: plinthH + 0.2, w: fillerWidthCm, d: 1.8, h: baseH - 0.4 },
            operations: [],
            notes: `Distancë hapjeje ${fillerWidthCm}cm`,
          });
          parts.push({
            id: `p_${mod.id}_doors`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Derë Qoshe e Verbër',
            role: 'panel',
            canOpen: true,
            isOperable: true,
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: doorHMm,
            widthMm: Math.round(doorW * 10),
            quantity: 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: doorX, y: baseY - 1.8, z: plinthH + 0.2, w: doorW, d: 1.8, h: doorHMm / 10 },
            operations: [{ kind: 'hinge_cup', label: 'Shpim menteshe këndore blind 90°–95°' }],
            notes: `Derë aktive ${Math.round(doorW * 10)}mm`,
          });
        } else if (mod.baseType === 'BaseDiagonalCorner') {
          const diagSpanMm = Math.round(Math.SQRT2 * Math.max(100, wMm - dMm));
          const doorWMm = Math.max(250, diagSpanMm - 36);
          const doorHMm = mod.handle === 'GolaProfile' ? baseHMm - 26 : baseHMm - 4;
          parts.push({
            id: `p_${mod.id}_doors`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Derë Diagonale 45°',
            role: 'panel',
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: doorHMm,
            widthMm: doorWMm,
            quantity: 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: doorHMm / 10 },
            operations: [
              { kind: 'hinge_cup', label: 'Shpim menteshe këndore 45°' },
              { kind: 'miter_45', label: 'Prerje/kantim 45° qoshe diagonale' },
            ],
            notes: `Gjerësi diagonale ~${doorWMm}mm`,
          });
        } else if (mod.baseType === 'BaseCornerBiFold') {
          const leafWMm = Math.max(200, wMm - dMm - 20);
          const doorHMm = mod.handle === 'GolaProfile' ? baseHMm - 26 : baseHMm - 4;
          parts.push({
            id: `p_${mod.id}_doors`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Dyer Bi-Fold L 90° (Palë)',
            role: 'panel',
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: doorHMm,
            widthMm: leafWMm,
            quantity: 2,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: doorHMm / 10 },
            operations: [{ kind: 'hinge_cup', label: 'Shpim menteshe 165° + Bi-Fold 135°' }],
            notes: `2 kanate ${leafWMm}mm të palosshme në kënd 90°`,
          });
        } else if (mod.baseType === 'BaseSpiceCabinet') {
          const doorHMm = mod.handle === 'GolaProfile' ? baseHMm - 26 : baseHMm - 4;
          parts.push({
            id: `p_${mod.id}_spice_front`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Front Erëzuesi Tërheqës',
            role: 'panel',
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: doorHMm,
            widthMm: wMm - 4,
            quantity: 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: doorHMm / 10 },
            operations: [],
            notes: 'Montim në shportë metalike 3-katëshe (pa mentesha)',
          });
        } else if (mod.baseType === 'DustbinCabinet') {
          const doorHMm = mod.handle === 'GolaProfile' ? baseHMm - 26 : baseHMm - 4;
          const binLitres = mod.widthCm >= 50 ? '20L' : '16L';
          parts.push({
            id: `p_${mod.id}_dustbin_front`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Front Koshi Tërheqës',
            role: 'panel',
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: doorHMm,
            widthMm: wMm - 4,
            quantity: 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: doorHMm / 10 },
            operations: [],
            notes: `Montim në mekanizëm teleskopik 40kg (2× ${binLitres}, pa mentesha)`,
          });
        } else if (mod.baseType !== 'OpenShelfBase') {
          const isDouble = mod.widthCm >= 80 && mod.baseType !== 'CornerBase';
          const doorW = isDouble ? Math.floor(wMm / 2) - 3 : wMm - 4;
          parts.push({
            id: `p_${mod.id}_doors`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: isDouble ? 'Dyer Baze (Palë)' : 'Derë Baze',
            role: 'panel',
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: baseHMm - 4,
            widthMm: doorW,
            quantity: isDouble ? 2 : 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY - 1.8, z: plinthH + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: baseH - 0.4 },
            operations:
              mod.cornerVariant === 'diagonal'
                ? [
                    { kind: 'hinge_cup', label: 'Shpim menteshe këndore 45°' },
                    { kind: 'miter_45', label: 'Prerje 45° qoshe diagonale' },
                  ]
                : [{ kind: 'hinge_cup', label: 'Shpim menteshe 35mm' }],
            notes: mod.baseType === 'CornerBase' ? `Qoshe: ${mod.cornerVariant ?? 'meeting'}` : 'Buzë 2mm të 4 anët',
          });
        }

        if (spec.baseShelves.count > 0) {
          const shelfCutoutMm = Math.max(80, cornerNotchMm - 18);
          parts.push({
            id: `p_${mod.id}_shelf`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: isDiagonalCorner
              ? 'Raft CNC Pesëkëndor 45°'
              : isBiFoldCorner
                ? 'Raft CNC Formë L 90°'
                : 'Raft i Brendshëm',
            role: 'shelf',
            materialId: mod.baseType === 'OpenShelfBase' ? frontMat : carcassMatId,
            grain: 'horizontal',
            thicknessMm: Math.round(spec.baseShelves.thicknessCm * 10),
            lengthMm: isCncCornerShape ? wMm - 36 : innerWMm - 2,
            widthMm: isCncCornerShape ? wMm - 36 : dMm - 40,
            quantity: spec.baseShelves.count,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: { x: cursorX + carThk + 0.1, y: baseY + 2, z: plinthH + 36, w: mod.widthCm - carThk * 2 - 0.2, d: mod.depthCm - 4, h: spec.baseShelves.thicknessCm },
            operations: isDiagonalCorner
              ? [
                  {
                    kind: 'cutout',
                    label: `Prerje CNC rafti pesëkëndor 45° (${shelfCutoutMm}×${shelfCutoutMm}mm)`,
                    lengthMm: shelfCutoutMm,
                    widthMm: shelfCutoutMm,
                  },
                ]
              : isBiFoldCorner
                ? [
                    {
                      kind: 'cutout',
                      label: `Prerje CNC rafti formë L 90° (${shelfCutoutMm}×${shelfCutoutMm}mm)`,
                      lengthMm: shelfCutoutMm,
                      widthMm: shelfCutoutMm,
                    },
                  ]
                : [],
            notes: mod.baseType === 'CornerBase' ? 'Raft qosheje (Mbajtëse 5mm)' : 'Mbajtëse 5mm',
          });
        }

        // Inner Drawers for Base Modules (StandardDoors or DrawerPack)
        const innerCount = mod.innerDrawerCount ?? 0;
        if (innerCount > 0 && supportsInnerDrawers(mod.baseType, mod.cornerVariant)) {
          const hasHinges = mod.baseType === 'StandardDoors';
          const drawerSystem = mod.drawerSystem ?? 'metal';
          const innerDrawerBoxW = Math.max(120, innerWMm - (hasHinges ? 96 : 60));
          const innerDrawerDepthMm = Math.max(350, dMm - 80);

          parts.push({
            id: `p_${mod.id}_inner_drawer_fronts`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Front Sirtari i Brendshëm',
            role: 'drawer_front',
            materialId: frontMat,
            grain: 'horizontal',
            thicknessMm: 18,
            lengthMm: 110,
            widthMm: innerDrawerBoxW,
            quantity: innerCount,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + carThk + (hasHinges ? 2.5 : 1), y: baseY + 2, z: plinthH + 14, w: Math.max(12, mod.widthCm - carThk * 2 - (hasHinges ? 5 : 2)), d: 1.8, h: 11 },
            operations: [],
            notes: hasHinges ? 'Me largësi menteshe 25mm (hapësirë hapjeje)' : 'Sirtar i brendshëm brenda sirtarit të sipërm',
          });

          parts.push({
            id: `p_${mod.id}_inner_drawer_backs`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Shpindë Sirtari i Brendshëm',
            role: 'drawer_back',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 16,
            lengthMm: innerDrawerBoxW,
            widthMm: 100,
            quantity: innerCount,
            edgeBandsMm: INTERNAL_04MM,
            boundsCm: { x: cursorX + carThk + (hasHinges ? 2.5 : 1), y: baseY + 5, z: plinthH + 14, w: Math.max(12, mod.widthCm - carThk * 2 - (hasHinges ? 5 : 2)), d: 1.6, h: 10 },
            operations: [],
            notes: `Sistem ${drawerSystem}`,
          });

          parts.push({
            id: `p_${mod.id}_inner_drawer_bottoms`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: meta.label,
            partName: 'Fund Sirtari i Brendshëm 16mm',
            role: 'drawer_bottom',
            materialId: carcassMatId,
            grain: 'none',
            thicknessMm: 16,
            lengthMm: innerDrawerBoxW,
            widthMm: innerDrawerDepthMm,
            quantity: innerCount,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + carThk + (hasHinges ? 2.5 : 1), y: baseY + 5, z: plinthH + 12, w: Math.max(12, mod.widthCm - carThk * 2 - (hasHinges ? 5 : 2)), d: innerDrawerDepthMm / 10, h: 1.6 },
            operations: [],
            notes: 'Fund sirtari të brendshëm',
          });

          if (drawerSystem === 'board') {
            parts.push({
              id: `p_${mod.id}_inner_drawer_sides`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: meta.label,
              partName: 'Anë Druri Sirtari i Brendshëm',
              role: 'drawer_side',
              materialId: carcassMatId,
              grain: 'horizontal',
              thicknessMm: 16,
              lengthMm: innerDrawerDepthMm,
              widthMm: 100,
              quantity: innerCount * 2,
              edgeBandsMm: INTERNAL_04MM,
              boundsCm: { x: cursorX + carThk + (hasHinges ? 2.5 : 1), y: baseY + 5, z: plinthH + 14, w: 1.6, d: innerDrawerDepthMm / 10, h: 10 },
              operations: [],
              notes: 'Kuti druri sirtari i brendshëm',
            });
          }
        }
      }

      // Canonical worktop (X1: depth = 59.8cm per D-03) with X4 cutout operations
      const wtDepthCm = KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm; // 59.8 cm
      const wtDepthMm = Math.round(wtDepthCm * 10);
      const isDiagCornerWt = mod.baseType === 'BaseDiagonalCorner';
      const isBiFoldCornerWt = mod.baseType === 'BaseCornerBiFold';
      const wtCornerNotchMm = Math.max(100, wMm - wtDepthMm);
      const wtOps: PartSpec['operations'] = [];
      if (mod.baseType === 'SinkUnit') {
        wtOps.push({
          kind: 'cutout',
          label: 'Prerje Lavamani (X4)',
          lengthMm: Math.min(760, wMm - 40),
          widthMm: 480,
          cornerRadiusMm: RULES_CONFIG.worktop.cutoutCornerRadiusMm,
        });
      } else if (mod.baseType === 'CooktopUnit') {
        wtOps.push({
          kind: 'cutout',
          label: 'Prerje Pjate Gatimi (X4)',
          lengthMm: mod.widthCm >= 80 ? 750 : 560,
          widthMm: 490,
          cornerRadiusMm: RULES_CONFIG.worktop.cutoutCornerRadiusMm,
        });
      } else if (isDiagCornerWt) {
        wtOps.push({
          kind: 'cutout',
          label: `Prerje CNC banaku pesëkëndor 45° (${wtCornerNotchMm}×${wtCornerNotchMm}mm)`,
          lengthMm: wtCornerNotchMm,
          widthMm: wtCornerNotchMm,
        });
      } else if (isBiFoldCornerWt) {
        wtOps.push({
          kind: 'cutout',
          label: `Prerje CNC banaku formë L 90° (${wtCornerNotchMm}×${wtCornerNotchMm}mm)`,
          lengthMm: wtCornerNotchMm,
          widthMm: wtCornerNotchMm,
        });
      }
      parts.push({
        id: `p_${mod.id}_worktop`,
        moduleId: mod.id,
        moduleIndex: modIdx,
        moduleName: meta.label,
        partName: `Banak ${worktopThk}cm (${config.worktopMaterial ?? 'stone'})`,
        role: 'worktop',
        materialId: config.worktopMaterial ?? 'stone',
        grain: 'horizontal',
        thicknessMm: Math.round(worktopThk * 10),
        lengthMm: wMm,
        widthMm: isDiagCornerWt || isBiFoldCornerWt ? wMm : wtDepthMm,
        quantity: 1,
        edgeBandsMm: { top: 0, bottom: 0, left: 0, right: 2, front: 2, back: 0 },
        boundsCm: { x: cursorX, y: baseY - 3.8, z: mod.heightCm, w: mod.widthCm, d: wtDepthCm, h: worktopThk },
        operations: wtOps,
        notes:
          isDiagCornerWt || isBiFoldCornerWt
            ? `Banak qoshe CNC ${wMm}×${wMm}mm (prerje ${wtCornerNotchMm}×${wtCornerNotchMm}mm)`
            : `Thellësia kanonike ${wtDepthCm} cm (56+1.8+2)`,
      });

      // Plinth (F4)
      const plinthSetbackMm = config.plinthVariant === 'flush' ? 0 : 50;
      const diagPlinthFrontMm = Math.round(Math.SQRT2 * Math.max(100, wMm - (dMm - plinthSetbackMm)));
      const biFoldPlinthLegMm = Math.max(200, wMm - dMm + plinthSetbackMm);
      parts.push({
        id: `p_${mod.id}_plinth`,
        moduleId: mod.id,
        moduleIndex: modIdx,
        moduleName: meta.label,
        partName: isDiagCornerWt
          ? `Plint 3-Pjesësh 45° (${config.plinthVariant ?? 'recessed'})`
          : isBiFoldCornerWt
            ? `Plint Formë L 90° (${config.plinthVariant ?? 'recessed'})`
            : `Plint (${config.plinthVariant ?? 'recessed'})`,
        role: 'plinth',
        materialId: config.plinthVariant === 'black' ? 'plinth_black' : 'plinth_pvc',
        grain: 'horizontal',
        thicknessMm: 18,
        lengthMm: isDiagCornerWt
          ? diagPlinthFrontMm
          : isBiFoldCornerWt
            ? biFoldPlinthLegMm
            : wMm,
        widthMm: Math.round(plinthH * 10),
        quantity: isDiagCornerWt ? 3 : isBiFoldCornerWt ? 2 : 1,
        edgeBandsMm: VISIBLE_2MM,
        boundsCm: { x: cursorX, y: baseY + (config.plinthVariant === 'flush' ? 0 : 5), z: 0, w: mod.widthCm, d: 1.8, h: plinthH },
        operations: isBiFoldCornerWt
          ? [{ kind: 'miter_45', label: 'Bashkim këndor 90° L-plinth' }]
          : [],
        notes: isDiagCornerWt
          ? `Plint 3-pjesësh (ballë 45° ${diagPlinthFrontMm}mm + 2× krahë anësorë)`
          : isBiFoldCornerWt
            ? `2× krahë plinti ${biFoldPlinthLegMm}mm në kënd 90°`
            : `Plint ${config.plinthVariant ?? 'recessed'}`,
      });

      // Backsplash X3
      const wallBotCm = mod.heightCm + worktopThk + RULES_CONFIG.wallClearanceCm;
      const backsplashH =
        config.backsplashMode === 'to_ceiling'
          ? Math.max(60, ceilingH - (mod.heightCm + worktopThk))
          : RULES_CONFIG.backsplash.defaultHeightCm;
      parts.push({
        id: `p_${mod.id}_backsplash`,
        moduleId: mod.id,
        moduleIndex: modIdx,
        moduleName: meta.label,
        partName: `Backsplash (${config.backsplashMaterial ?? 'stone'})`,
        role: 'backsplash',
        materialId: config.backsplashMaterial ?? 'stone',
        grain: 'none',
        thicknessMm: 16,
        lengthMm: wMm,
        widthMm: Math.round(backsplashH * 10),
        quantity: 1,
        edgeBandsMm: NO_EDGE,
        boundsCm: { x: cursorX, y: baseY + mod.depthCm - 1.6, z: mod.heightCm + worktopThk, w: mod.widthCm, d: 1.6, h: backsplashH },
        operations: [],
        notes: config.backsplashMode === 'to_ceiling' ? 'Deri në tavan' : '60 cm midis banakut dhe të sipërmeve',
      });

      // Wall Cabinets (W1..W8)
      if (mod.wallType !== 'None') {
        const wMeta = WALL_MODULE_METAS[mod.wallType];
        const whMm = Math.round(mod.wallHeightCm * 10);
        const wdMm = Math.round(mod.wallDepthCm * 10);
        const wallZ = wallBotCm;

        parts.push({
          id: `p_${mod.id}_wall_sides`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: `Mur: ${wMeta.label}`,
          partName: 'Faqe Anësore Kabinet Muri',
          role: 'side',
          materialId: mod.wallType === 'OpenShelfWall' ? frontMat : carcassMatId,
          grain: 'vertical',
          thicknessMm: 18,
          lengthMm: whMm,
          widthMm: wdMm,
          quantity: 2,
          edgeBandsMm: mod.wallType === 'OpenShelfWall' ? VISIBLE_2MM : FRONT_ONLY_2MM,
          boundsCm: { x: cursorX, y: baseY + 21, z: wallZ, w: carThk, d: mod.wallDepthCm, h: mod.wallHeightCm },
          operations: [],
          notes: 'Varëse Camar',
        });

        parts.push({
          id: `p_${mod.id}_wall_tb`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: `Mur: ${wMeta.label}`,
          partName: 'Bazë & Tavan Muri',
          role: 'bottom',
          materialId: carcassMatId,
          grain: 'horizontal',
          thicknessMm: 18,
          lengthMm: innerWMm,
          widthMm: wdMm,
          quantity: 2,
          edgeBandsMm: FRONT_ONLY_2MM,
          boundsCm: { x: cursorX + carThk, y: baseY + 21, z: wallZ, w: mod.widthCm - carThk * 2, d: mod.wallDepthCm, h: carThk },
          operations: mod.hasLedStrip ? [{ kind: 'groove_led', label: 'Kanal LED 15×8mm' }] : [],
          notes: mod.hasLedStrip ? 'Frezim LED' : 'Standard',
        });

        // Wall Back HDF 3mm
        parts.push({
          id: `p_${mod.id}_wall_back`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: `Mur: ${wMeta.label}`,
          partName: 'Shpindë Kabinet Muri HDF 3mm',
          role: 'back',
          materialId: 'hdf_3mm',
          grain: 'none',
          thicknessMm: 3,
          lengthMm: whMm - 10,
          widthMm: wMm - 6,
          quantity: 1,
          edgeBandsMm: NO_EDGE,
          boundsCm: {
            x: cursorX + carThk,
            y: baseY + 21 + mod.wallDepthCm - 1.5 - backThk,
            z: wallZ + carThk + 0.1,
            w: mod.widthCm - carThk * 2,
            d: backThk,
            h: mod.wallHeightCm - carThk * 2 - 0.2,
          },
          operations: [],
          notes: 'Kanal 3mm (15mm setback)',
        });

        // Wall vertical partition (>= 80cm StandardDoor, GlassCabinet, OpenShelfWall, PocketDoors)
        if (spec.wall?.hasVerticalPartition) {
          parts.push({
            id: `p_${mod.id}_wall_partition`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: `Mur: ${wMeta.label}`,
            partName: 'Ndarje Vertikale Kabinet Muri',
            role: 'partition',
            materialId: mod.wallType === 'OpenShelfWall' ? frontMat : carcassMatId,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: whMm - 36,
            widthMm: wdMm - 40,
            quantity: 1,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: {
              x: cursorX + mod.widthCm / 2 - carThk / 2,
              y: baseY + 21 + 0.5,
              z: wallZ + carThk + 0.1,
              w: carThk,
              d: Math.max(4, mod.wallDepthCm - 4),
              h: mod.wallHeightCm - carThk * 2 - 0.2,
            },
            operations: [],
            notes: 'Ndarje qendrore (gjerësi >= 80cm)',
          });
        }

        // Wall Shelves (melamine 18mm or glass 6mm, bay-split if partitioned)
        if (spec.wall && spec.wall.shelfCount > 0) {
          const isPart = spec.wall.hasVerticalPartition;
          const shelfW = isPart ? (mod.widthCm - carThk * 3) / 2 - 0.2 : mod.widthCm - carThk * 2 - 0.2;
          const shelfQty = isPart ? spec.wall.shelfCount * 2 : spec.wall.shelfCount;
          const shelfZ = wallZ + Math.max(carThk + 1, Math.round((mod.wallHeightCm / (spec.wall.shelfCount + 1)) * 10) / 10);
          parts.push({
            id: `p_${mod.id}_wall_shelves`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: `Mur: ${wMeta.label}`,
            partName: spec.wall.shelfMaterialKind === 'glass' ? 'Rafte Xhami Muri 6mm' : 'Rafte Kabinet Muri',
            role: spec.wall.shelfMaterialKind === 'glass' ? 'glass' : 'shelf',
            materialId: spec.wall.shelfMaterialKind === 'glass' ? 'glass_clear' : mod.wallType === 'OpenShelfWall' ? frontMat : carcassMatId,
            grain: 'horizontal',
            thicknessMm: Math.round(spec.wall.shelfThicknessCm * 10),
            lengthMm: Math.round(shelfW * 10),
            widthMm: wdMm - 40,
            quantity: shelfQty,
            edgeBandsMm: spec.wall.shelfMaterialKind === 'glass' ? NO_EDGE : FRONT_ONLY_2MM,
            boundsCm: {
              x: cursorX + carThk + 0.1,
              y: baseY + 21 + 0.5,
              z: shelfZ,
              w: shelfW,
              d: Math.max(4, mod.wallDepthCm - 4),
              h: spec.wall.shelfThicknessCm,
            },
            operations: [],
            notes: isPart ? 'Rafte të ndara majtas/djathtas' : 'Rafte muri të rregullueshme',
          });
        }

        if (mod.wallType === 'GlassCabinet') {
          parts.push({
            id: `p_${mod.id}_wall_glass`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: `Mur: ${wMeta.label}`,
            partName: `Xham (${mod.glassFinish ?? 'clear'})`,
            role: 'glass',
            materialId: `glass_${mod.glassFinish ?? 'clear'}`,
            grain: 'none',
            thicknessMm: 4,
            lengthMm: whMm - 60,
            widthMm: wMm - 60,
            quantity: spec.wall?.isDoubleDoor ? 2 : 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + 3, y: baseY + 20, z: wallZ + 3, w: mod.widthCm - 6, d: 0.4, h: mod.wallHeightCm - 6 },
            operations: [],
            notes: 'Skaje të lëmuara',
          });
          parts.push({
            id: `p_${mod.id}_wall_frame`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: `Mur: ${wMeta.label}`,
            partName: `Kornizë Alumini (${mod.glassFrame ?? 'alu_black'})`,
            role: 'frame_profile',
            materialId: mod.glassFrame ?? 'alu_black',
            grain: 'none',
            thicknessMm: 20,
            lengthMm: (whMm + wMm) * 2,
            widthMm: 20,
            quantity: spec.wall?.isDoubleDoor ? 2 : 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX, y: baseY + 19.0, z: wallZ, w: mod.widthCm, d: 2, h: mod.wallHeightCm },
            operations: [
              { kind: 'miter_45', label: 'Prerje 45° profili alumini' },
              { kind: 'hinge_cup', label: 'Shpim menteshe profil alumini' },
            ],
            notes: 'Profil alumini',
          });
        } else if (mod.wallType !== 'OpenShelfWall') {
          const isDouble = mod.widthCm >= 80 && mod.wallType !== 'LiftUp' && mod.wallType !== 'WallCorner';
          const isLift = mod.wallType === 'LiftUp';
          const wallDoorHasHinges = mod.wallType === 'StandardDoor' || mod.wallType === 'WallCorner';
          parts.push({
            id: `p_${mod.id}_wall_doors`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: `Mur: ${wMeta.label}`,
            partName: isLift ? 'Fronte Horizontale Lift-Up' : isDouble ? 'Dyer Muri (Palë)' : 'Derë Muri',
            role: 'panel',
            materialId: frontMat,
            grain: isLift ? 'horizontal' : 'vertical',
            thicknessMm: 18,
            lengthMm: isLift ? Math.floor((whMm - 6) / 2) : whMm - 4,
            widthMm: isDouble ? Math.floor(wMm / 2) - 3 : wMm - 4,
            quantity: isLift || isDouble ? 2 : 1,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY + 19.2, z: wallZ + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: mod.wallHeightCm - 0.4 },
            operations: wallDoorHasHinges ? [{ kind: 'hinge_cup', label: 'Shpim menteshe 35mm' }] : [],
            notes: isLift ? 'Mekanizëm Aventos' : mod.wallType === 'PocketDoors' ? 'Dyer pocket me shina' : 'Buzë 2mm',
          });
        }

        // W5: TOPBOX above wall cabinets up to ceilingHeight - 0.3 cm (hollow panel-by-panel)
        if (spec.topBox?.enabled) {
          const tb = spec.topBox;
          const tbHMm = Math.round(tb.heightCm * 10);
          const tbInnerW = mod.widthCm - carThk * 2;
          parts.push({
            id: `p_${mod.id}_topbox_sides`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'TOPBOX (Deri në Tavan)',
            partName: 'Faqe Anësore Topbox',
            role: 'side',
            materialId: carcassMatId,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: tbHMm,
            widthMm: wdMm,
            quantity: 2,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: { x: cursorX, y: baseY + 21, z: tb.bottomCm, w: carThk, d: mod.wallDepthCm, h: tb.heightCm },
            operations: [],
            notes: `Topbox ${tb.heightCm}cm deri në tavan ${ceilingH}cm`,
          });
          parts.push({
            id: `p_${mod.id}_topbox_tb`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'TOPBOX (Deri në Tavan)',
            partName: 'Bazë & Tavan Topbox',
            role: 'top',
            materialId: carcassMatId,
            grain: 'horizontal',
            thicknessMm: 18,
            lengthMm: innerWMm,
            widthMm: wdMm,
            quantity: 2,
            edgeBandsMm: FRONT_ONLY_2MM,
            boundsCm: { x: cursorX + carThk, y: baseY + 21, z: tb.bottomCm + tb.heightCm - carThk, w: tbInnerW, d: mod.wallDepthCm, h: carThk },
            operations: [],
            notes: 'Bazë & tavan Topbox',
          });
          parts.push({
            id: `p_${mod.id}_topbox_back`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'TOPBOX (Deri në Tavan)',
            partName: 'Shpindë Topbox HDF 3mm',
            role: 'back',
            materialId: 'hdf_3mm',
            grain: 'none',
            thicknessMm: 3,
            lengthMm: tbHMm - 10,
            widthMm: wMm - 6,
            quantity: 1,
            edgeBandsMm: NO_EDGE,
            boundsCm: { x: cursorX + carThk, y: baseY + 21 + mod.wallDepthCm - 1.5 - backThk, z: tb.bottomCm + carThk, w: tbInnerW, d: backThk, h: tb.heightCm - carThk * 2 },
            operations: [],
            notes: 'Kanal 3mm',
          });
          if (tb.hasVerticalPartition) {
            parts.push({
              id: `p_${mod.id}_topbox_partition`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: 'TOPBOX (Deri në Tavan)',
              partName: 'Ndarje Vertikale Topbox',
              role: 'partition',
              materialId: carcassMatId,
              grain: 'vertical',
              thicknessMm: 18,
              lengthMm: tbHMm - 36,
              widthMm: wdMm - 40,
              quantity: 1,
              edgeBandsMm: FRONT_ONLY_2MM,
              boundsCm: { x: cursorX + mod.widthCm / 2 - carThk / 2, y: baseY + 21 + 0.5, z: tb.bottomCm + carThk + 0.1, w: carThk, d: Math.max(4, mod.wallDepthCm - 4), h: tb.heightCm - carThk * 2 - 0.2 },
              operations: [],
              notes: 'Ndarje qendrore (gjerësi >= 80cm)',
            });
          }
          if (tb.hasShelf) {
            const shelfBayW = tb.hasVerticalPartition ? (mod.widthCm - carThk * 3) / 2 - 0.2 : tbInnerW - 0.2;
            parts.push({
              id: `p_${mod.id}_topbox_shelf`,
              moduleId: mod.id,
              moduleIndex: modIdx,
              moduleName: 'TOPBOX (Deri në Tavan)',
              partName: 'Raft Topbox',
              role: 'shelf',
              materialId: carcassMatId,
              grain: 'horizontal',
              thicknessMm: 18,
              lengthMm: Math.round(shelfBayW * 10),
              widthMm: wdMm - 40,
              quantity: tb.hasVerticalPartition ? 2 : 1,
              edgeBandsMm: FRONT_ONLY_2MM,
              boundsCm: { x: cursorX + carThk + 0.1, y: baseY + 21 + 0.5, z: tb.bottomCm + tb.heightCm / 2 - 0.9, w: shelfBayW, d: Math.max(4, mod.wallDepthCm - 4), h: 1.8 },
              operations: [],
              notes: 'Raft Topbox',
            });
          }
          parts.push({
            id: `p_${mod.id}_topbox_front`,
            moduleId: mod.id,
            moduleIndex: modIdx,
            moduleName: 'TOPBOX (Deri në Tavan)',
            partName: tb.doorCount === 2 ? 'Dyer Topbox (Palë)' : 'Derë Topbox',
            role: 'panel',
            materialId: frontMat,
            grain: 'vertical',
            thicknessMm: 18,
            lengthMm: tbHMm - 4,
            widthMm: tb.doorCount === 2 ? Math.floor(wMm / 2) - 3 : wMm - 4,
            quantity: tb.doorCount,
            edgeBandsMm: VISIBLE_2MM,
            boundsCm: { x: cursorX + 0.2, y: baseY + 19.2, z: tb.bottomCm + 0.2, w: mod.widthCm - 0.4, d: 1.8, h: tb.heightCm - 0.4 },
            operations: [{ kind: 'hinge_cup', label: 'Shpim menteshe 35mm' }],
            notes: `Topbox ${tb.heightCm}cm deri në tavan ${ceilingH}cm`,
          });
        }
      }

      // F3: Classical Cornice
      if (config.corniceEnabled) {
        const cZ = spec.topBox?.enabled ? ceilingH - 0.3 : wallBotCm + mod.wallHeightCm;
        parts.push({
          id: `p_${mod.id}_cornice`,
          moduleId: mod.id,
          moduleIndex: modIdx,
          moduleName: 'Kornishë Klasike (F3)',
          partName: 'Profil Kornishe 10cm',
          role: 'cornice',
          materialId: frontMat,
          grain: 'horizontal',
          thicknessMm: 22,
          lengthMm: wMm,
          widthMm: RULES_CONFIG.cornice.defaultHeightCm * 10,
          quantity: 1,
          edgeBandsMm: VISIBLE_2MM,
          boundsCm: { x: cursorX, y: baseY + 18, z: cZ, w: mod.widthCm, d: 4, h: RULES_CONFIG.cornice.defaultHeightCm },
          operations: [{ kind: 'miter_45', label: 'Prerje 45° në qoshe' }],
          notes: 'Kornishë dekorative',
        });
      }

      cursorX += mod.widthCm;
    }
  }

  // Family I: Islands & Waterfall (I1..I3, X2)
  (config.islands ?? []).forEach((isl, islIdx) => {
    const baseZ = plinthH;
    const bodyH = isl.heightCm - plinthH;
    const islY = -220 - islIdx * 180;
    const worktopThkMm = Math.round(worktopThk * 10);

    // Island carcass / finished back panel
    parts.push({
      id: `p_${isl.id}_body`,
      moduleId: isl.id,
      moduleIndex: runningModIndex + islIdx + 1,
      moduleName: `Ishull #${islIdx + 1}`,
      partName: 'Karkasë + Fronte Ishulli (2 anë të përfunduara)',
      role: 'panel',
      materialId: isl.material,
      grain: 'vertical',
      thicknessMm: 18,
      lengthMm: Math.round(bodyH * 10),
      widthMm: Math.round(isl.lengthCm * 10),
      quantity: 2,
      edgeBandsMm: VISIBLE_2MM,
      boundsCm: { x: 0, y: islY, z: baseZ, w: isl.lengthCm, d: isl.depthCm - (isl.seatingSide === 'back' ? isl.seatingOverhangCm : 0), h: bodyH },
      operations: [],
      notes: isl.frontStyle === 'Fluted' ? 'Panele me brinjë (Fluted)' : 'Anë e pasme e përfunduar',
    });

    // Island worktop (split automatically if > 360cm per X1)
    parts.push({
      id: `p_${isl.id}_worktop`,
      moduleId: isl.id,
      moduleIndex: runningModIndex + islIdx + 1,
      moduleName: `Ishull #${islIdx + 1}`,
      partName: `Banak Ishulli (${config.worktopMaterial ?? 'stone'})`,
      role: 'worktop',
      materialId: config.worktopMaterial ?? 'stone',
      grain: 'horizontal',
      thicknessMm: worktopThkMm,
      lengthMm: Math.round(isl.lengthCm * 10),
      widthMm: Math.round(isl.depthCm * 10),
      quantity: 1,
      edgeBandsMm: VISIBLE_2MM,
      boundsCm: { x: 0, y: islY, z: isl.heightCm, w: isl.lengthCm, d: isl.depthCm, h: worktopThk },
      operations:
        isl.fixture !== 'none'
          ? [
              {
                kind: 'cutout',
                label: isl.fixture === 'sink' ? 'Prerje Lavamani në Ishull' : 'Prerje Pjate në Ishull',
                lengthMm: 750,
                widthMm: 490,
                cornerRadiusMm: RULES_CONFIG.worktop.cutoutCornerRadiusMm,
              },
            ]
          : [],
      notes: isl.seatingSide === 'back' ? `Dalje ulëseje ${isl.seatingOverhangCm} cm` : 'Banak ishulli',
    });

    // X2: Waterfall legs
    const wfCount = isl.waterfall === 'both' ? 2 : isl.waterfall === 'none' ? 0 : 1;
    if (wfCount > 0) {
      parts.push({
        id: `p_${isl.id}_waterfall`,
        moduleId: isl.id,
        moduleIndex: runningModIndex + islIdx + 1,
        moduleName: `Ishull #${islIdx + 1}`,
        partName: 'Këmbë Banaku Waterfall (45°)',
        role: 'waterfall_leg',
        materialId: config.worktopMaterial ?? 'stone',
        grain: 'vertical',
        thicknessMm: worktopThkMm,
        lengthMm: Math.round((isl.heightCm + worktopThk) * 10),
        widthMm: Math.round(isl.depthCm * 10),
        quantity: wfCount,
        edgeBandsMm: VISIBLE_2MM,
        boundsCm: { x: -worktopThk, y: islY, z: 0, w: worktopThk, d: isl.depthCm, h: isl.heightCm + worktopThk },
        operations: [{ kind: 'miter_45', label: 'Lidhje Miter 45°' }],
        notes: `Waterfall (${isl.waterfall})`,
      });
    }

    if (isl.seatingSide === 'back' && isl.seatingOverhangCm >= 25) {
      parts.push({
        id: `p_${isl.id}_overhang_support`,
        moduleId: isl.id,
        moduleIndex: runningModIndex + islIdx + 1,
        moduleName: `Ishull #${islIdx + 1}`,
        partName: 'Mbështetje Daljeje Bar/Ulëse',
        role: 'overhang_support',
        materialId: 'alu_black',
        grain: 'none',
        thicknessMm: 20,
        lengthMm: Math.round(isl.seatingOverhangCm * 10),
        widthMm: 40,
        quantity: 2,
        edgeBandsMm: NO_EDGE,
        boundsCm: { x: 20, y: islY - isl.seatingOverhangCm, z: isl.heightCm - 4, w: 4, d: isl.seatingOverhangCm, h: 4 },
        operations: [],
        notes: 'Mbështetje metalike e fshehur',
      });
    }
  });

  // v3.0.0: Apply Fluted MDF 22mm thickness + 45mm hinge safe margin CNC note
  const moduleDoorStyle = new Map<string, DoorStyle>();
  activeRuns.forEach((run) => {
    run.modules.forEach((m) => {
      moduleDoorStyle.set(m.id, m.doorStyle ?? config.globalDoorStyle);
    });
  });

  for (const part of parts) {
    if (moduleDoorStyle.get(part.moduleId) !== 'Fluted') continue;
    const isFrontPart =
      part.role !== 'blind_filler' &&
      part.thicknessMm === 18 &&
      (part.id.includes('_doors') ||
        part.id.includes('_drawer') ||
        part.id.includes('_wall_door') ||
        part.id.includes('_front') ||
        part.id.includes('_dw_door'));
    if (!isFrontPart) continue;

    part.thicknessMm = FLUTED_STANDARDS.thicknessMm;
    if (part.operations.some((op) => op.kind === 'hinge_cup')) {
      const marginNote = `Zonë e lëmuar menteshash ${FLUTED_STANDARDS.hingeSafeMarginMm}mm (pa kanal 8mm)`;
      part.notes = part.notes ? `${part.notes} · ${marginNote}` : marginNote;
    }
  }

  return parts;
}

/**
 * TG Geometry Check: verifies no two distinct structural box volumes overlap within the same module/axis.
 */
export function checkNoPartOverlaps(parts: PartSpec[]): Array<{ a: string; b: string }> {
  const overlaps: Array<{ a: string; b: string }> = [];
  const eps = 0.01;
  const boxesOverlap = (a: PartSpec['boundsCm'], b: PartSpec['boundsCm']) =>
    a.x + eps < b.x + b.w &&
    a.x + a.w - eps > b.x &&
    a.y + eps < b.y + b.d &&
    a.y + a.d - eps > b.y &&
    a.z + eps < b.z + b.h &&
    a.z + a.h - eps > b.z;

  for (let i = 0; i < parts.length; i += 1) {
    for (let j = i + 1; j < parts.length; j += 1) {
      const pA = parts[i];
      const pB = parts[j];
      // Skip drawer internals inside the same drawer pack envelope or glass inside frame
      if (
        pA.moduleId === pB.moduleId &&
        (pA.role.startsWith('drawer_') ||
          pB.role.startsWith('drawer_') ||
          (pA.role === 'glass' && pB.role === 'frame_profile') ||
          (pB.role === 'glass' && pA.role === 'frame_profile'))
      ) {
        continue;
      }
      if (boxesOverlap(pA.boundsCm, pB.boundsCm)) {
        overlaps.push({ a: pA.id, b: pB.id });
      }
    }
  }
  return overlaps;
}

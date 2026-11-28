/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  CABINET_MATERIALS,
  type EdgeBandsMm,
  type FixtureSpec,
  type PartRole,
  type PartSpec,
} from '../types/kitchen';
import {
  WARDROBE_DOOR_STYLE_LABELS,
  WARDROBE_FINISH_LABELS,
  WARDROBE_HANDLE_METAS,
  WARDROBE_LED_ZONE_LABELS,
  WARDROBE_PRODUCTION_STANDARDS,
  WardrobeConfig,
  WardrobeFinishType,
  WardrobeModule,
  WardrobePartShape,
  getDrawerRunnerLengthCm,
  getEffectiveModuleBays,
  getHingeCountForDoorHeightCm,
  getHingedDoorWidthMm,
  getModuleTopBoxTotalCm,
  isWardrobeCompositeKind,
} from '../types/wardrobe';
import type { jsPDF } from 'jspdf';
import type { HardwareItem } from './bomCalculator';
import {
  applyBomPageFooters,
  createLandscapeBomPdfBase,
  drawSectionHeading,
  runVectorBomTable,
} from './bomVectorPdf';

export interface WardrobeCuttingPiece {
  id: string;
  moduleIndex: number;
  moduleName: string;
  partName: string;
  role:
    | 'side'
    | 'top'
    | 'bottom'
    | 'partition'
    | 'shelf'
    | 'back'
    | 'panel'
    | 'drawer_front'
    | 'drawer_side'
    | 'drawer_back'
    | 'drawer_bottom'
    | 'plinth'
    | 'filler'
    | 'cornice'
    | 'glass';
  material: string;
  finishType: WardrobeFinishType;
  shape: WardrobePartShape;
  contourCode?: string;
  thicknessMm: number;
  lengthMm: number;
  widthMm: number;
  quantity: number;
  edgeL1Mm: number;
  edgeL2Mm: number;
  edgeW1Mm: number;
  edgeW2Mm: number;
  edgeBanding2mm: string;
  edgeBanding04mm: string;
  edge2mmMeters: number;
  edge04mmMeters: number;
  notes: string;
}

export interface WardrobeBomReport {
  totalRunLengthCm: number;
  modulesCount: number;
  doorsCount: number;
  shelvesCount: number;
  drawersCount: number;
  rodMeters: number;
  ledMeters: number;
  totalBoardAreaM2: number;
  paintedMdfAreaM2: number;
  totalEdgeBanding2mmM: number;
  totalEdgeBanding04mmM: number;
  cuttingList: WardrobeCuttingPiece[];
  hardwareList: HardwareItem[];
  partSpecs: PartSpec[];
  fixtures: FixtureSpec[];
}

function getActiveRuns(config: WardrobeConfig): Array<{ arm: 'A' | 'B' | 'C'; modules: WardrobeModule[] }> {
  const runs: Array<{ arm: 'A' | 'B' | 'C'; modules: WardrobeModule[] }> = [
    { arm: 'A', modules: config.modulesA ?? [] },
  ];
  if (config.layoutShape === 'LShape' || config.layoutShape === 'UShape') {
    runs.push({ arm: 'B', modules: config.modulesB ?? [] });
  }
  if (config.layoutShape === 'UShape') {
    runs.push({ arm: 'C', modules: config.modulesC ?? [] });
  }
  return runs;
}

function mapRoleToCorePartRole(role: WardrobeCuttingPiece['role']): PartRole {
  if (role === 'partition') return 'partition';
  if (role === 'filler') return 'filler';
  if (role === 'cornice') return 'cornice';
  if (role === 'glass') return 'glass';
  return role;
}

export function generateWardrobeBom(config: WardrobeConfig): WardrobeBomReport {
  const S = WARDROBE_PRODUCTION_STANDARDS;
  const cuttingList: WardrobeCuttingPiece[] = [];
  const partSpecs: PartSpec[] = [];
  const fixtures: FixtureSpec[] = [];
  const hardwareMap: Record<string, HardwareItem> = {};

  const addHardware = (name: string, description: string, qty: number, unit = 'copë') => {
    if (qty <= 0) return;
    if (!hardwareMap[name]) {
      hardwareMap[name] = { name, description, quantity: 0, unit };
    }
    hardwareMap[name].quantity = Math.round((hardwareMap[name].quantity + qty) * 100) / 100;
  };

  const addPiece = (piece: {
    id: string;
    moduleId: string;
    moduleIndex: number;
    moduleName: string;
    partName: string;
    role: WardrobeCuttingPiece['role'];
    material: string;
    finishType?: WardrobeFinishType;
    shape?: WardrobePartShape;
    contourCode?: string;
    thicknessMm: number;
    lengthMm: number;
    widthMm: number;
    quantity: number;
    edgeL1Mm?: number;
    edgeL2Mm?: number;
    edgeW1Mm?: number;
    edgeW2Mm?: number;
    edgeBanding2mm: string;
    edgeBanding04mm: string;
    edge2mmPerPieceM: number;
    edge04mmPerPieceM: number;
    notes: string;
  }) => {
    const finishType = piece.finishType ?? 'melamine';
    const shape = piece.shape ?? 'rect';
    const isCurvedOrPainted = shape !== 'rect' || finishType === 'painted_mdf';

    const eL1 = isCurvedOrPainted ? 0 : (piece.edgeL1Mm ?? 0);
    const eL2 = isCurvedOrPainted ? 0 : (piece.edgeL2Mm ?? 0);
    const eW1 = isCurvedOrPainted ? 0 : (piece.edgeW1Mm ?? 0);
    const eW2 = isCurvedOrPainted ? 0 : (piece.edgeW2Mm ?? 0);

    const e2m = isCurvedOrPainted ? 0 : piece.edge2mmPerPieceM * piece.quantity;
    const e04m = isCurvedOrPainted ? 0 : piece.edge04mmPerPieceM * piece.quantity;

    const len = Math.round(piece.lengthMm);
    const wid = Math.round(piece.widthMm);

    const row: WardrobeCuttingPiece = {
      id: piece.id,
      moduleIndex: piece.moduleIndex,
      moduleName: piece.moduleName,
      partName: piece.partName,
      role: piece.role,
      material: piece.material,
      finishType,
      shape,
      contourCode: piece.contourCode,
      thicknessMm: piece.thicknessMm,
      lengthMm: len,
      widthMm: wid,
      quantity: piece.quantity,
      edgeL1Mm: eL1,
      edgeL2Mm: eL2,
      edgeW1Mm: eW1,
      edgeW2Mm: eW2,
      edgeBanding2mm: isCurvedOrPainted ? 'Pa kant (Lyer/Kontur)' : piece.edgeBanding2mm,
      edgeBanding04mm: isCurvedOrPainted ? '-' : piece.edgeBanding04mm,
      edge2mmMeters: e2m,
      edge04mmMeters: e04m,
      notes: piece.contourCode ? `${piece.notes} · CNC: ${piece.contourCode}` : piece.notes,
    };

    cuttingList.push(row);

    const edgeBandsMm: EdgeBandsMm = {
      top: eW1,
      bottom: eW2,
      left: eL1,
      right: eL2,
      front: eL1,
      back: eL2,
    };

    partSpecs.push({
      id: piece.id,
      moduleId: piece.moduleId,
      moduleIndex: piece.moduleIndex,
      moduleName: piece.moduleName,
      partName: piece.partName,
      role: mapRoleToCorePartRole(piece.role),
      materialId: piece.material,
      grain: 'vertical',
      thicknessMm: piece.thicknessMm,
      lengthMm: len,
      widthMm: wid,
      quantity: piece.quantity,
      edgeBandsMm,
      boundsCm: { x: 0, y: 0, z: 0, w: wid / 10, d: piece.thicknessMm / 10, h: len / 10 },
      operations: piece.contourCode
        ? [{ kind: 'cutout', label: piece.contourCode, lengthMm: len, widthMm: wid }]
        : [],
      notes: row.notes,
    });
  };

  let totalRunLengthCm = 0;
  let modulesCount = 0;
  let doorsCount = 0;
  let shelvesCount = 0;
  let drawersCount = 0;
  let rodMeters = 0;
  let ledMeters = 0;

  let globalModIndex = 0;
  const runs = getActiveRuns(config);

  for (const run of runs) {
    for (const mod of run.modules) {
      globalModIndex += 1;
      modulesCount += 1;
      totalRunLengthCm += mod.widthCm;

      const matKey = mod.material ?? config.globalMaterial ?? 'OakWood';
      const matLabel = CABINET_MATERIALS[matKey]?.name ?? 'Melaminë 18mm';
      const secMatKey = mod.secondaryMaterial ?? matKey;
      const secMatLabel = CABINET_MATERIALS[secMatKey]?.name ?? matLabel;
      const finishType: WardrobeFinishType = mod.finishType ?? 'melamine';
      const finishLabel = WARDROBE_FINISH_LABELS[finishType];
      const modName = `${run.arm}#${globalModIndex} Dollap ${mod.widthCm}×${mod.heightCm}`;

      const W = mod.widthCm * 10;
      const D = mod.depthCm * 10;
      const topBoxTotalCm = getModuleTopBoxTotalCm(mod);
      const topBoxMm = topBoxTotalCm * 10;
      const plinthMm = mod.plinthCm * 10;
      const Hc = Math.max(400, (mod.heightCm - mod.plinthCm - topBoxTotalCm) * 10);
      const bays = getEffectiveModuleBays(mod);
      const sideFullToFloor = mod.plinthSideMode === 'sidesToFloor';
      const sideH = sideFullToFloor ? Hc + plinthMm : Hc;

      // Scribe Filler special module (M5)
      if (mod.presetKind === 'ScribeFiller') {
        addPiece({
          id: `${mod.id}_scribe`,
          moduleId: mod.id,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Panel mbyllës nikë (Scribe Filler)',
          role: 'filler',
          material: matLabel,
          finishType,
          thicknessMm: 18,
          lengthMm: mod.heightCm * 10,
          widthMm: W,
          quantity: 1,
          edgeL1Mm: 2,
          edgeL2Mm: 2,
          edgeBanding2mm: '2L gjatësore',
          edgeBanding04mm: '-',
          edge2mmPerPieceM: (2 * mod.heightCm * 10) / 1000,
          edge04mmPerPieceM: 0,
          notes: 'Përshtatje me murin në nikë (W-M5)',
        });
        continue;
      }

      // 1. Anët e karkasës (N-07: sidesToFloor vs onPlinth)
      addPiece({
        id: `${mod.id}_sides`,
        moduleId: mod.id,
        moduleIndex: globalModIndex,
        moduleName: modName,
        partName: mod.hasCurvedEnd ? 'Anë karkase (1 e lakuar)' : 'Anë e karkasës',
        role: 'side',
        material: matLabel,
        finishType: mod.hasCurvedEnd ? 'painted_mdf' : 'melamine',
        shape: mod.hasCurvedEnd ? 'curved' : 'rect',
        contourCode: mod.hasCurvedEnd ? 'CNC_CURVED_END_R80' : undefined,
        thicknessMm: 18,
        lengthMm: sideH,
        widthMm: D,
        quantity: 2,
        edgeL1Mm: 2,
        edgeBanding2mm: '1L fronti',
        edgeBanding04mm: '-',
        edge2mmPerPieceM: sideH / 1000,
        edge04mmPerPieceM: 0,
        notes: `Sistem 32 Ø5mm; Kanal shpine 4×8mm (${S.backGrooveSetbackMm}mm nga pas)`,
      });

      // 2. Pllakë lart/poshtë (2× (W - 36) × D)
      addPiece({
        id: `${mod.id}_top_bottom`,
        moduleId: mod.id,
        moduleIndex: globalModIndex,
        moduleName: modName,
        partName: 'Pllakë lart/poshtë',
        role: 'top',
        material: matLabel,
        thicknessMm: 18,
        lengthMm: W - 36,
        widthMm: D,
        quantity: 2,
        edgeL1Mm: 2,
        edgeBanding2mm: '1L fronti',
        edgeBanding04mm: '-',
        edge2mmPerPieceM: (W - 36) / 1000,
        edge04mmPerPieceM: 0,
        notes: `Kanal shpine 4×8mm (${S.backGrooveSetbackMm}mm nga pas)`,
      });

      // 3. Ndarës vertikalë midis bay-ve (N-02)
      const vDivs = Math.max(0, bays.length - 1);
      if (vDivs > 0) {
        addPiece({
          id: `${mod.id}_vdiv`,
          moduleId: mod.id,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Ndarës vertikal (Bay Divider)',
          role: 'partition',
          material: matLabel,
          thicknessMm: 18,
          lengthMm: Hc - 36,
          widthMm: D - 20,
          quantity: vDivs,
          edgeL1Mm: 0.4,
          edgeBanding2mm: '-',
          edgeBanding04mm: '1L fronti',
          edge2mmPerPieceM: 0,
          edge04mmPerPieceM: (Hc - 36) / 1000,
          notes: 'Sistem 32 Ø5mm nga dy anët',
        });
      }

      // 4. Shpinë HDF 4mm (N-06)
      addPiece({
        id: `${mod.id}_back`,
        moduleId: mod.id,
        moduleIndex: globalModIndex,
        moduleName: modName,
        partName: 'Shpinë HDF 4mm',
        role: 'back',
        material: 'HDF 4mm',
        thicknessMm: 4,
        lengthMm: Hc - 36 + S.backOversizeMm,
        widthMm: W - 36 + S.backOversizeMm,
        quantity: 1,
        edgeBanding2mm: '-',
        edgeBanding04mm: '-',
        edge2mmPerPieceM: 0,
        edge04mmPerPieceM: 0,
        notes: `Futje në kanal 4×8mm (${S.backGrooveSetbackMm}mm nga pas)`,
      });

      // Track max external drawer height across bays for upper door trimming
      let maxExternalDrawersHeightMm = 0;

      // 5. Përbërësit për çdo Bay individual (N-02)
      bays.forEach((bay, bIdx) => {
        const bayOuterW = bay.widthCm * 10;
        const bayDeductionMm = bays.length === 1 ? 36 : bIdx === 0 || bIdx === bays.length - 1 ? 27 : 18;
        const bayFreeSpanMm = Math.max(120, Math.round(bayOuterW - bayDeductionMm));

        const hDivCount = Math.max(0, bay.zones.length - 1);
        if (hDivCount > 0) {
          addPiece({
            id: `${mod.id}_${bay.id}_hdiv`,
            moduleId: mod.id,
            moduleIndex: globalModIndex,
            moduleName: modName,
            partName: `Ndarës horizontal (Bay #${bIdx + 1})`,
            role: 'shelf',
            material: matLabel,
            thicknessMm: 18,
            lengthMm: bayFreeSpanMm,
            widthMm: D - 20,
            quantity: hDivCount,
            edgeL1Mm: 2,
            edgeBanding2mm: '1L fronti',
            edgeBanding04mm: '-',
            edge2mmPerPieceM: bayFreeSpanMm / 1000,
            edge04mmPerPieceM: 0,
            notes: 'Fiksim me kamera / konfirmat',
          });
        }

        let bayShelves = 0;
        let bayRods = 0;
        let bayDrawers = 0;

        bay.zones.forEach((zone, zIdx) => {
          if (zone.kind === 'Shelves' || zone.kind === 'ShoeRack') {
            const count = zone.shelfCount ?? (zone.kind === 'ShoeRack' ? 4 : 5);
            bayShelves += count;
            shelvesCount += count;
          } else if (zone.kind === 'HangLong' || zone.kind === 'HangShort') {
            bayRods += 1;
          } else if (zone.kind === 'HangDouble') {
            bayRods += 2;
          } else if (zone.kind === 'Drawers') {
            const count = zone.drawerCount ?? 4;
            bayDrawers += count;
            drawersCount += count;

            const isExternal = zone.frontType === 'external';
            const zoneH = zone.heightCm * 10;
            if (isExternal && zIdx === 0) {
              maxExternalDrawersHeightMm = Math.max(maxExternalDrawersHeightMm, zoneH);
            }

            const drawerFrontH = Math.max(120, Math.round(zoneH / count) - S.drawerGapMm);
            const runnerLenMm = getDrawerRunnerLengthCm(mod.depthCm) * 10;
            const boxH = Math.max(100, Math.min(180, drawerFrontH - 35));
            const drawerW = isExternal ? Math.round(bayOuterW - 3) : Math.round(bayFreeSpanMm - 3);
            const innerBoxW = Math.max(140, Math.round(bayFreeSpanMm - 84));
            const frontMat = mod.doorStyle === 'TwoTone' ? secMatLabel : matLabel;

            addPiece({
              id: `${mod.id}_${bay.id}_${zone.id}_df`,
              moduleId: mod.id,
              moduleIndex: globalModIndex,
              moduleName: modName,
              partName: isExternal
                ? `Front sirtari i jashtëm (Bay #${bIdx + 1})`
                : `Front sirtari i brendshëm (Bay #${bIdx + 1})`,
              role: 'drawer_front',
              material: frontMat,
              finishType: isExternal ? finishType : 'melamine',
              thicknessMm: 18,
              lengthMm: drawerW,
              widthMm: drawerFrontH,
              quantity: count,
              edgeL1Mm: 2,
              edgeL2Mm: 2,
              edgeW1Mm: 2,
              edgeW2Mm: 2,
              edgeBanding2mm: '4 anë',
              edgeBanding04mm: '-',
              edge2mmPerPieceM: (2 * drawerW + 2 * drawerFrontH) / 1000,
              edge04mmPerPieceM: 0,
              notes: `${isExternal ? 'Në rrafsh me dyert' : 'Pas dyerve'} · Udhëzues ${runnerLenMm / 10} cm`,
            });

            addPiece({
              id: `${mod.id}_${bay.id}_${zone.id}_ds`,
              moduleId: mod.id,
              moduleIndex: globalModIndex,
              moduleName: modName,
              partName: `Anë kutie sirtari (Bay #${bIdx + 1})`,
              role: 'drawer_side',
              material: 'Melaminë 18mm',
              thicknessMm: 18,
              lengthMm: runnerLenMm,
              widthMm: boxH,
              quantity: count * 2,
              edgeL1Mm: 0.4,
              edgeBanding2mm: '-',
              edgeBanding04mm: '1L sipër',
              edge2mmPerPieceM: 0,
              edge04mmPerPieceM: runnerLenMm / 1000,
              notes: 'Prerje drejtkëndëshe për udhëzues',
            });

            addPiece({
              id: `${mod.id}_${bay.id}_${zone.id}_db`,
              moduleId: mod.id,
              moduleIndex: globalModIndex,
              moduleName: modName,
              partName: `Kutie sirtari prapa/përpara (Bay #${bIdx + 1})`,
              role: 'drawer_back',
              material: 'Melaminë 18mm',
              thicknessMm: 18,
              lengthMm: innerBoxW,
              widthMm: boxH,
              quantity: count * 2,
              edgeL1Mm: 0.4,
              edgeBanding2mm: '-',
              edgeBanding04mm: '1L sipër',
              edge2mmPerPieceM: 0,
              edge04mmPerPieceM: innerBoxW / 1000,
              notes: 'Kuti sirtari',
            });

            addPiece({
              id: `${mod.id}_${bay.id}_${zone.id}_dfund`,
              moduleId: mod.id,
              moduleIndex: globalModIndex,
              moduleName: modName,
              partName: `Fund sirtari HDF 4mm (Bay #${bIdx + 1})`,
              role: 'drawer_bottom',
              material: 'HDF 4mm',
              thicknessMm: 4,
              lengthMm: runnerLenMm,
              widthMm: innerBoxW + 10,
              quantity: count,
              edgeBanding2mm: '-',
              edgeBanding04mm: '-',
              edge2mmPerPieceM: 0,
              edge04mmPerPieceM: 0,
              notes: 'Fund sirtari HDF',
            });
          }
        });

        if (bayShelves > 0) {
          addPiece({
            id: `${mod.id}_${bay.id}_shelves`,
            moduleId: mod.id,
            moduleIndex: globalModIndex,
            moduleName: modName,
            partName: `Raft i lëvizshëm (Bay #${bIdx + 1})`,
            role: 'shelf',
            material: matLabel,
            thicknessMm: 18,
            lengthMm: bayFreeSpanMm - 2,
            widthMm: D - 20,
            quantity: bayShelves,
            edgeL1Mm: 2,
            edgeBanding2mm: '1L fronti',
            edgeBanding04mm: '-',
            edge2mmPerPieceM: (bayFreeSpanMm - 2) / 1000,
            edge04mmPerPieceM: 0,
            notes: 'Sistem 32 · Kunja rafti',
          });
          addHardware('Kunja Rafti Sistem 32 Ø5mm', 'Mbajtëse metalike rafti', bayShelves * 4);
        }

        if (bayDrawers > 0) {
          const runnerCm = getDrawerRunnerLengthCm(mod.depthCm);
          addHardware(
            `Udhëzues Sirtari Soft-Close ${runnerCm}cm`,
            'Shina sirtari me mbyllje të ngadaltë',
            bayDrawers,
            'palë'
          );
        }

        if (bayRods > 0) {
          const rodLenM = (bayFreeSpanMm / 1000) * bayRods;
          rodMeters += rodLenM;
          addHardware(
            'Shufër Ovale Alumini',
            'Shufër varëse rrobash me profil oval',
            Math.round(rodLenM * 100) / 100,
            'metër'
          );
          const centerSupports = bay.widthCm > 100 ? 1 : 0;
          addHardware(
            'Mbajtëse Shufre Ovale',
            'Flanxha fundore + mbështetëse qendrore (>100 cm)',
            bayRods * (2 + centerSupports)
          );
        }
      });

      // 6. Pjesë specifike të Përbërjeve (Composites C1–C5)
      if (isWardrobeCompositeKind(mod.presetKind)) {
        if (mod.presetKind === 'BedBridge' && mod.composite?.hasUpholsteredPanel) {
          addPiece({
            id: `${mod.id}_upholstered`,
            moduleId: mod.id,
            moduleIndex: globalModIndex,
            moduleName: modName,
            partName: 'Panel i tapicuar kokë shtrati (C1)',
            role: 'panel',
            material: 'Stof / Tapiceri',
            finishType: 'fabric',
            thicknessMm: 45,
            lengthMm: Math.round((mod.composite.bridgeClearanceCm ?? 140) * 10),
            widthMm: W - 40,
            quantity: 1,
            edgeBanding2mm: '-',
            edgeBanding04mm: '-',
            edge2mmPerPieceM: 0,
            edge04mmPerPieceM: 0,
            notes: 'Panel akustik / tapiceri në nikë shtrati',
          });
        }
        if (mod.presetKind === 'IntegratedDesk' || mod.presetKind === 'VanityTable') {
          addPiece({
            id: `${mod.id}_desk_top`,
            moduleId: mod.id,
            moduleIndex: globalModIndex,
            moduleName: modName,
            partName: mod.presetKind === 'VanityTable' ? 'Tavolinë tualeti 25mm (C3)' : 'Tavolinë pune e integruar 25mm (C2)',
            role: 'top',
            material: secMatLabel,
            finishType,
            thicknessMm: 25,
            lengthMm: W - 36,
            widthMm: Math.max(480, D),
            quantity: 1,
            edgeL1Mm: 2,
            edgeBanding2mm: '1L fronti',
            edgeBanding04mm: '-',
            edge2mmPerPieceM: (W - 36) / 1000,
            edge04mmPerPieceM: 0,
            notes: 'Pllakë tavoline e integruar',
          });
          if (mod.presetKind === 'VanityTable' && mod.composite?.hasMirrorLed) {
            fixtures.push({
              id: `fix_vanity_mirror_${mod.id}`,
              typeId: 'LED',
              atModuleId: mod.id,
              label:
                mod.composite.mirrorShape === 'round'
                  ? 'Pasqyrë e Rrumbullakët me LED'
                  : 'Pasqyrë Drejtkëndëshe me LED',
              widthCm: Math.min(80, mod.widthCm - 15),
            });
          }
        }
        if (mod.composite?.hasCornice) {
          addPiece({
            id: `${mod.id}_cornice`,
            moduleId: mod.id,
            moduleIndex: globalModIndex,
            moduleName: modName,
            partName: 'Kornishë klasike e sipërme',
            role: 'cornice',
            material: secMatLabel,
            finishType: 'painted_mdf',
            shape: 'curved',
            contourCode: 'CNC_CROWN_CORNICE',
            thicknessMm: 22,
            lengthMm: W + 40,
            widthMm: 80,
            quantity: 1,
            edgeBanding2mm: '-',
            edgeBanding04mm: '-',
            edge2mmPerPieceM: 0,
            edge04mmPerPieceM: 0,
            notes: 'Profil klasik kornishe',
          });
        }
      }

      // 7. Dyert (Hinged / Sliding / Open) — N-15 & N-04/N-05
      const effectiveDoorH = Math.max(300, Hc - 3 - maxExternalDrawersHeightMm);
      const doorShape: WardrobePartShape = mod.doorStyle === 'Arched' ? 'arched' : 'rect';
      const doorFinish: WardrobeFinishType =
        mod.doorStyle === 'Arched' || mod.doorStyle === 'MilledInlay'
          ? 'painted_mdf'
          : mod.doorStyle === 'Glass' || mod.doorStyle === 'BlackFrameGlass'
            ? 'glass'
            : finishType;
      const contourCode =
        mod.doorStyle === 'Arched'
          ? 'CNC_ARCH_TOP'
          : mod.doorStyle === 'MilledInlay'
            ? 'CNC_INLAY_GOLD'
            : mod.doorStyle === 'PartialFluted'
              ? 'CNC_FLUTED_HALF'
              : undefined;

      if (mod.doorSystem === 'Hinged' && mod.doorCount > 0) {
        const doorW = getHingedDoorWidthMm(W, mod.doorCount);
        const doorHeightCm = effectiveDoorH / 10;
        const hingesPerDoor = getHingeCountForDoorHeightCm(doorHeightCm);
        const styleLabel = WARDROBE_DOOR_STYLE_LABELS[mod.doorStyle] ?? mod.doorStyle;
        const frontMat = mod.doorStyle === 'TwoTone' ? secMatLabel : matLabel;
        const doorMat =
          mod.doorStyle === 'Mirror'
            ? 'Pasqyrë + Bazë 18mm'
            : mod.doorStyle === 'Glass' || mod.doorStyle === 'BlackFrameGlass'
              ? 'Kornizë Alumini e Zezë + Xham'
              : `${frontMat} (${finishLabel})`;

        doorsCount += mod.doorCount;
        addPiece({
          id: `${mod.id}_doors`,
          moduleId: mod.id,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: `Kanatë me menteshë (${styleLabel})`,
          role: mod.doorStyle === 'Glass' || mod.doorStyle === 'BlackFrameGlass' ? 'glass' : 'panel',
          material: doorMat,
          finishType: doorFinish,
          shape: doorShape,
          contourCode,
          thicknessMm: 18,
          lengthMm: effectiveDoorH,
          widthMm: doorW,
          quantity: mod.doorCount,
          edgeL1Mm: 2,
          edgeL2Mm: 2,
          edgeW1Mm: 2,
          edgeW2Mm: 2,
          edgeBanding2mm: '4 anë',
          edgeBanding04mm: '-',
          edge2mmPerPieceM: (2 * effectiveDoorH + 2 * doorW) / 1000,
          edge04mmPerPieceM: 0,
          notes: `Kupa Ø35×12.5mm · ${hingesPerDoor} mentesha/kanatë (g=2mm, r=1mm)`,
        });

        addHardware(
          'Mentesha Soft-Close Ø35mm (kupa 12.5mm)',
          'Mentesha me mbyllje të ngadaltë për dollap',
          mod.doorCount * hingesPerDoor
        );
      } else if (mod.doorSystem === 'Sliding' && mod.doorCount > 0) {
        const n = mod.doorCount;
        const doorH = Hc;
        const doorW = Math.round((W + (n - 1) * S.slidingOverlapCm * 10) / n);
        const styleLabel = WARDROBE_DOOR_STYLE_LABELS[mod.doorStyle] ?? mod.doorStyle;
        const frontMat = mod.doorStyle === 'TwoTone' ? secMatLabel : matLabel;
        const doorMat =
          mod.doorStyle === 'Mirror'
            ? 'Pasqyrë + Kornizë Alumini'
            : mod.doorStyle === 'Glass' || mod.doorStyle === 'BlackFrameGlass'
              ? 'Kornizë Alumini + Xham'
              : `${frontMat} (${finishLabel})`;

        doorsCount += n;
        addPiece({
          id: `${mod.id}_sliding_doors`,
          moduleId: mod.id,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: `Kanatë rrëshqitëse (${styleLabel})`,
          role: 'panel',
          material: doorMat,
          finishType: doorFinish,
          shape: doorShape,
          contourCode,
          thicknessMm: 18,
          lengthMm: doorH,
          widthMm: doorW,
          quantity: n,
          edgeL1Mm: 2,
          edgeL2Mm: 2,
          edgeW1Mm: 2,
          edgeW2Mm: 2,
          edgeBanding2mm: '4 anë',
          edgeBanding04mm: '-',
          edge2mmPerPieceM: (2 * doorH + 2 * doorW) / 1000,
          edge04mmPerPieceM: 0,
          notes: `Mbivendosje 3 cm · ${n} shina (4.5 cm/shinë)`,
        });

        addHardware(
          'Sistem Shinash & Rrotulla Rrëshqitëse',
          `Shina alumini (${n} shina) + rrotulla soft-close`,
          1,
          'komplet'
        );
      }

      // 8. Plinth
      if (mod.plinthCm > 0) {
        addPiece({
          id: `${mod.id}_plinth`,
          moduleId: mod.id,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Plinth',
          role: 'plinth',
          material: matLabel,
          thicknessMm: 18,
          lengthMm: W - 4,
          widthMm: plinthMm,
          quantity: 1,
          edgeL1Mm: 2,
          edgeBanding2mm: '1L sipër',
          edgeBanding04mm: '-',
          edge2mmPerPieceM: (W - 4) / 1000,
          edge04mmPerPieceM: 0,
          notes: `Tërheqje ${S.plinthSetbackCm}cm nga fronti`,
        });
      }

      // 9. TopRows / TopBox (N-03: 1 or 2 independent tiers)
      const topRowsList =
        mod.topRows && mod.topRows.length > 0
          ? mod.topRows
          : topBoxMm > 0
            ? [{ id: `${mod.id}_tr0`, heightCm: topBoxTotalCm, doorCount: Math.max(1, mod.doorCount) }]
            : [];

      topRowsList.forEach((tr, tri) => {
        const tierMm = Math.round(tr.heightCm * 10);
        const tierDoors = tr.doorCount || Math.max(1, mod.doorCount);
        const tierLabel = topRowsList.length > 1 ? `TopBox Rreshti #${tri + 1}` : 'TopBox-i';
        const trMat = tr.material ? CABINET_MATERIALS[tr.material].name : matLabel;

        addPiece({
          id: `${mod.id}_tb_${tri}_sides`,
          moduleId: mod.id,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: `Anë ${tierLabel}`,
          role: 'side',
          material: trMat,
          thicknessMm: 18,
          lengthMm: tierMm,
          widthMm: D,
          quantity: 2,
          edgeL1Mm: 2,
          edgeBanding2mm: '1L fronti',
          edgeBanding04mm: '-',
          edge2mmPerPieceM: tierMm / 1000,
          edge04mmPerPieceM: 0,
          notes: 'Rresht i sipërm i pavarur TopRow',
        });
        addPiece({
          id: `${mod.id}_tb_${tri}_tb`,
          moduleId: mod.id,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: `Pllakë lart/poshtë ${tierLabel}`,
          role: 'top',
          material: trMat,
          thicknessMm: 18,
          lengthMm: W - 36,
          widthMm: D,
          quantity: 2,
          edgeL1Mm: 2,
          edgeBanding2mm: '1L fronti',
          edgeBanding04mm: '-',
          edge2mmPerPieceM: (W - 36) / 1000,
          edge04mmPerPieceM: 0,
          notes: 'Rresht i sipërm i pavarur TopRow',
        });
        addPiece({
          id: `${mod.id}_tb_${tri}_back`,
          moduleId: mod.id,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: `Shpinë HDF 4mm ${tierLabel}`,
          role: 'back',
          material: 'HDF 4mm',
          thicknessMm: 4,
          lengthMm: tierMm - 36 + S.backOversizeMm,
          widthMm: W - 36 + S.backOversizeMm,
          quantity: 1,
          edgeBanding2mm: '-',
          edgeBanding04mm: '-',
          edge2mmPerPieceM: 0,
          edge04mmPerPieceM: 0,
          notes: 'Kanal 4×8mm TopRow',
        });
        if (mod.doorSystem !== 'Open' && tierDoors > 0) {
          const tbDoorH = tierMm - 3;
          const tbDoorW = getHingedDoorWidthMm(W, tierDoors);
          doorsCount += tierDoors;
          addPiece({
            id: `${mod.id}_tb_${tri}_doors`,
            moduleId: mod.id,
            moduleIndex: globalModIndex,
            moduleName: modName,
            partName: `Kanatë ${tierLabel}`,
            role: 'panel',
            material: trMat,
            finishType,
            thicknessMm: 18,
            lengthMm: tbDoorH,
            widthMm: tbDoorW,
            quantity: tierDoors,
            edgeL1Mm: 2,
            edgeL2Mm: 2,
            edgeW1Mm: 2,
            edgeW2Mm: 2,
            edgeBanding2mm: '4 anë',
            edgeBanding04mm: '-',
            edge2mmPerPieceM: (2 * tbDoorH + 2 * tbDoorW) / 1000,
            edge04mmPerPieceM: 0,
            notes: `2 mentesha për kanatë ${tierLabel}`,
          });
          if (mod.doorSystem === 'Hinged') {
            addHardware(
              'Mentesha Soft-Close Ø35mm (kupa 12.5mm)',
              'Mentesha me mbyllje të ngadaltë për dollap',
              tierDoors * 2
            );
          }
        }
      });

      // 10. Hardware automatik për modulin
      addHardware(
        'Lidhëse Kamera / Konfirmat',
        'Lidhëse strukturale karkase',
        8 + vDivs * 4
      );
      addHardware(
        'Këmbëza Nivelimi Dollapi',
        '4 bazë + 1 shtesë për çdo 80 cm gjerësi',
        4 + Math.floor(mod.widthCm / 80)
      );

      if (mod.heightCm > S.antiTipHeightThresholdCm || mod.presetKind === 'OpenTower' || mod.presetKind === 'BedBridge') {
        addHardware(
          'Kllapa Anti-Përmbysje Muri',
          'Siguri mbi 180 cm / kullë e hapur / urë (W-V09)',
          S.antiTipBracketsPerModule
        );
      }

      if (mod.doorSystem !== 'Open' && mod.doorCount > 0 && mod.handle !== 'None') {
        const handleMeta = WARDROBE_HANDLE_METAS[mod.handle];
        if (mod.handle === 'ProfileIncaso' || mod.handle === 'GolaProfile') {
          addHardware(
            handleMeta.label,
            handleMeta.desc,
            Math.round(((effectiveDoorH / 1000) * mod.doorCount) * 100) / 100,
            'metër'
          );
        } else {
          addHardware(handleMeta.label, handleMeta.desc, mod.doorCount);
        }
      }

      // 11. Multi-Zone LED L1–L4 (N-17)
      const activeLedZones =
        mod.ledZones && mod.ledZones.length > 0
          ? mod.ledZones
          : mod.hasLedStrip
            ? (['inside_hanging'] as const)
            : [];
      if (mod.hasLedStrip && activeLedZones.length > 0) {
        activeLedZones.forEach((lz) => {
          const zLenM =
            lz === 'shelf_edge' || lz === 'under_bridge_niche'
              ? Math.round((W / 1000) * 100) / 100
              : Math.round((Hc / 1000) * 100) / 100;
          ledMeters += zLenM;
          const label = WARDROBE_LED_ZONE_LABELS[lz];
          addHardware(`Bandë LED 3000K (${label})`, 'Profil alumini + shirit LED', zLenM, 'metër');
          fixtures.push({
            id: `fix_led_${mod.id}_${lz}`,
            typeId: 'LED',
            atModuleId: mod.id,
            label,
            widthCm: mod.widthCm,
            linearMeters: zLenM,
            variant: lz,
          });
        });
        if (mod.ledSensor) {
          addHardware('Sensor Dere LED', 'Ndezje/fikje automatike me hapjen e derës', 1);
        }
      }
    }
  }

  let totalBoardAreaM2 = 0;
  let paintedMdfAreaM2 = 0;
  let totalEdgeBanding2mmM = 0;
  let totalEdgeBanding04mmM = 0;

  for (const piece of cuttingList) {
    if (piece.thicknessMm >= 18) {
      const area = (piece.lengthMm / 1000) * (piece.widthMm / 1000) * piece.quantity;
      if (piece.finishType === 'painted_mdf') {
        paintedMdfAreaM2 += area;
      } else {
        totalBoardAreaM2 += area;
      }
    }
    totalEdgeBanding2mmM += piece.edge2mmMeters;
    totalEdgeBanding04mmM += piece.edge04mmMeters;
  }

  return {
    totalRunLengthCm,
    modulesCount,
    doorsCount,
    shelvesCount,
    drawersCount,
    rodMeters: Math.round(rodMeters * 100) / 100,
    ledMeters: Math.round(ledMeters * 100) / 100,
    totalBoardAreaM2: Math.round(totalBoardAreaM2 * 100) / 100,
    paintedMdfAreaM2: Math.round(paintedMdfAreaM2 * 100) / 100,
    totalEdgeBanding2mmM: Math.round(totalEdgeBanding2mmM * 10) / 10,
    totalEdgeBanding04mmM: Math.round(totalEdgeBanding04mmM * 10) / 10,
    cuttingList,
    hardwareList: Object.values(hardwareMap),
    partSpecs,
    fixtures,
  };
}

export function exportWardrobeBomToCsv(bom: WardrobeBomReport): string {
  const cell = (value: string) =>
    '"' + (/^\s*[=+@-]/.test(value) ? "'" + value : value).replaceAll('"', '""') + '"';
  const lines: string[] = [];
  lines.push('3DPanel — Dollap Dhome Gjumi (Specifikim v2) - Lista e Prerjes & BOM');
  lines.push(
    `Gjatësia Totale: ${bom.totalRunLengthCm} cm, Module: ${bom.modulesCount}, Dyer: ${bom.doorsCount}, Rafte: ${bom.shelvesCount}, Sirtarë: ${bom.drawersCount}`
  );
  lines.push(
    `Melaminë 18mm: ${bom.totalBoardAreaM2} m2, MDF i Lyer: ${bom.paintedMdfAreaM2} m2, Kanto 2mm: ${bom.totalEdgeBanding2mmM} m, Kanto 0.4mm: ${bom.totalEdgeBanding04mmM} m, Shufër Varëse: ${bom.rodMeters} m`
  );
  lines.push('');
  lines.push('LISTA E PRERJES (NË MM)');
  lines.push(
    'Nr,Moduli,Pjesa,Materiali,Finiatura,Forma,Trashësia (mm),Gjatësia (mm),Gjerësia (mm),Sasia,L1,L2,W1,W2,Kanto 2mm,Kanto 0.4mm,Shënime CNC'
  );

  bom.cuttingList.forEach((p, idx) => {
    lines.push(
      [
        idx + 1,
        cell(p.moduleName),
        cell(p.partName),
        cell(p.material),
        cell(p.finishType),
        cell(p.shape),
        p.thicknessMm,
        p.lengthMm,
        p.widthMm,
        p.quantity,
        p.edgeL1Mm,
        p.edgeL2Mm,
        p.edgeW1Mm,
        p.edgeW2Mm,
        cell(p.edgeBanding2mm),
        cell(p.edgeBanding04mm),
        cell(p.notes),
      ].join(',')
    );
  });

  lines.push('');
  lines.push('HARDWARE & AKSESORË');
  lines.push('Emri,Përshkrimi,Sasia,Njësia');
  bom.hardwareList.forEach((h) => {
    lines.push([cell(h.name), cell(h.description), h.quantity, cell(h.unit)].join(','));
  });

  return lines.join('\n');
}

export async function buildWardrobeBomPdfDocument(
  bom: WardrobeBomReport
): Promise<jsPDF> {
  const today = new Date().toISOString().slice(0, 10);
  const footerLeft =
    'Njesite ne mm · Dollap Dhome Gjumi (Wardrobe v2) · L1/L2/W1/W2 · Sistem 32 Ø5mm';

  const { doc, startY } = await createLandscapeBomPdfBase({
    brandTitle: '3DPanel — Dollap Dhome Gjumi (Wardrobe v2)',
    subtitle: 'Lista e Prerjes, PartSpec & BOM',
    dateStr: today,
    metaRightLine: 'Standardi: Sistem 32 Ø5mm',
    footerLeft,
    kpis: [
      {
        label: 'Gjatesia Totale',
        value: `${bom.totalRunLengthCm} cm`,
        accentColor: [29, 78, 216],
      },
      {
        label: 'Dyer / Rafte',
        value: `${bom.doorsCount} / ${bom.shelvesCount}`,
      },
      {
        label: 'Sirtare',
        value: `${bom.drawersCount}`,
        accentColor: [180, 83, 9],
      },
      {
        label: 'Melamine / MDF',
        value: `${bom.totalBoardAreaM2} / ${bom.paintedMdfAreaM2} m2`,
        accentColor: [109, 40, 217],
      },
      {
        label: 'Shufer / LED',
        value: `${bom.rodMeters}m / ${bom.ledMeters}m`,
        accentColor: [3, 105, 161],
      },
      {
        label: 'Kanto 2mm / 0.4mm',
        value: `${bom.totalEdgeBanding2mmM} / ${bom.totalEdgeBanding04mmM} m`,
        accentColor: [4, 120, 87],
      },
    ],
  });

  let cursorY = drawSectionHeading(
    doc,
    `Lista e Prerjes & Paneleve (${bom.cuttingList.length} rreshta)`,
    startY
  );

  const cuttingBody =
    bom.cuttingList.length > 0
      ? bom.cuttingList.map((item, idx) => [
          idx + 1,
          item.moduleName,
          item.partName,
          item.material,
          `${item.finishType} (${item.shape})`,
          item.thicknessMm,
          item.lengthMm,
          item.widthMm,
          item.quantity,
          item.edgeBanding2mm,
          item.edgeBanding04mm,
          item.notes,
        ])
      : [['—', 'Nuk ka panele në listë.', '', '', '', '', '', '', '', '', '', '']];

  cursorY = runVectorBomTable(doc, {
    startY: cursorY,
    head: [
      [
        'Nr',
        'Moduli',
        'Pjesa',
        'Materiali',
        'Finiatura',
        'Trash.',
        'Gjat. (mm)',
        'Gjer. (mm)',
        'Sasia',
        'Kanto 2mm',
        'Kanto 0.4mm',
        'Shënime CNC',
      ],
    ],
    body: cuttingBody,
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      5: { cellWidth: 12, halign: 'right' },
      6: { cellWidth: 16, halign: 'right', textColor: [29, 78, 216], fontStyle: 'bold' },
      7: { cellWidth: 16, halign: 'right', textColor: [29, 78, 216], fontStyle: 'bold' },
      8: { cellWidth: 12, halign: 'center', fontStyle: 'bold' },
      9: { cellWidth: 22, textColor: [4, 120, 87] },
      10: { cellWidth: 22, textColor: [3, 105, 161] },
    },
  });

  cursorY = drawSectionHeading(
    doc,
    `Hardware & Aksesorë (${bom.hardwareList.length} zëra)`,
    cursorY
  );

  const hardwareBody =
    bom.hardwareList.length > 0
      ? bom.hardwareList.map((hw, idx) => [
          idx + 1,
          hw.name,
          hw.description,
          hw.quantity,
          hw.unit,
        ])
      : [['—', 'Nuk ka hardware në listë.', '', '', '']];

  runVectorBomTable(doc, {
    startY: cursorY,
    head: [['Nr', 'Emri', 'Përshkrimi', 'Sasia', 'Njësia']],
    body: hardwareBody,
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      3: { cellWidth: 22, halign: 'right', fontStyle: 'bold', textColor: [29, 78, 216] },
      4: { cellWidth: 24 },
    },
  });

  applyBomPageFooters(doc, footerLeft);
  return doc;
}

export async function exportWardrobeBomToPdf(bom: WardrobeBomReport): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const filename = `3DPanel_Dollap_BOM_${today}.pdf`;
  const doc = await buildWardrobeBomPdfDocument(bom);
  doc.save(filename);
}

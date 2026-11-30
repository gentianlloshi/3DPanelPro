/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CABINET_MATERIALS, HANDLE_METAS } from '../types/kitchen';
import {
  HALLWAY_CUSHION_COLORS,
  HALLWAY_DOOR_STYLE_LABELS,
  HALLWAY_MODULE_METAS,
  HALLWAY_PRODUCTION_STANDARDS,
  HallwayConfig,
  HallwayModule,
  getHallwayHingeCountForDoorHeightCm,
  getHallwayRunnerLengthCm,
} from '../types/hallway';
import type { jsPDF } from 'jspdf';
import type { HardwareItem } from './bomCalculator';
import {
  applyBomPageFooters,
  createLandscapeBomPdfBase,
  drawSectionHeading,
  runVectorBomTable,
} from './bomVectorPdf';

export interface HallwayCuttingPiece {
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
    | 'slat'
    | 'drawer_front'
    | 'drawer_side'
    | 'drawer_back'
    | 'drawer_bottom'
    | 'plinth';
  material: string;
  thicknessMm: number;
  lengthMm: number;
  widthMm: number;
  quantity: number;
  edgeBanding2mm: string;
  edgeBanding04mm: string;
  edge2mmMeters: number;
  edge04mmMeters: number;
  notes: string;
}

export interface HallwayBomReport {
  totalRunLengthCm: number;
  modulesCount: number;
  doorsCount: number;
  hooksCount: number;
  shoeShelvesCount: number;
  drawersCount: number;
  mirrorsCount: number;
  ledMeters: number;
  totalBoardAreaM2: number;
  totalEdgeBanding2mmM: number;
  totalEdgeBanding04mmM: number;
  cuttingList: HallwayCuttingPiece[];
  hardwareList: HardwareItem[];
}

function getActiveRuns(config: HallwayConfig): Array<{ arm: 'A' | 'B'; modules: HallwayModule[] }> {
  const runs: Array<{ arm: 'A' | 'B'; modules: HallwayModule[] }> = [
    { arm: 'A', modules: config.modulesA ?? [] },
  ];
  if (config.layoutShape === 'LShape') {
    runs.push({ arm: 'B', modules: config.modulesB ?? [] });
  }
  return runs;
}

export function generateHallwayBom(config: HallwayConfig): HallwayBomReport {
  const S = HALLWAY_PRODUCTION_STANDARDS;
  const cuttingList: HallwayCuttingPiece[] = [];
  const hardwareMap: Record<string, HardwareItem> = {};

  const addHardware = (name: string, description: string, qty: number, unit = 'copë') => {
    if (qty <= 0) return;
    if (!hardwareMap[name]) {
      hardwareMap[name] = { name, description, quantity: 0, unit };
    }
    hardwareMap[name].quantity = Math.round((hardwareMap[name].quantity + qty) * 100) / 100;
  };

  const addPiece = (
    piece: Omit<HallwayCuttingPiece, 'edge2mmMeters' | 'edge04mmMeters'> & {
      edge2mmPerPieceM: number;
      edge04mmPerPieceM: number;
    }
  ) => {
    cuttingList.push({
      id: piece.id,
      moduleIndex: piece.moduleIndex,
      moduleName: piece.moduleName,
      partName: piece.partName,
      role: piece.role,
      material: piece.material,
      thicknessMm: piece.thicknessMm,
      lengthMm: Math.round(piece.lengthMm),
      widthMm: Math.round(piece.widthMm),
      quantity: piece.quantity,
      edgeBanding2mm: piece.edgeBanding2mm,
      edgeBanding04mm: piece.edgeBanding04mm,
      edge2mmMeters: piece.edge2mmPerPieceM * piece.quantity,
      edge04mmMeters: piece.edge04mmPerPieceM * piece.quantity,
      notes: piece.notes,
    });
  };

  let totalRunLengthCm = 0;
  let modulesCount = 0;
  let doorsCount = 0;
  let hooksCount = 0;
  let shoeShelvesCount = 0;
  let drawersCount = 0;
  let mirrorsCount = 0;
  let ledMeters = 0;

  let globalModIndex = 0;

  for (const run of getActiveRuns(config)) {
    for (const mod of run.modules) {
      globalModIndex += 1;
      modulesCount += 1;
      totalRunLengthCm += mod.widthCm;

      const wMm = mod.widthCm * 10;
      const dMm = mod.depthCm * 10;
      const hMm = mod.heightCm * 10;
      const plinthMm = mod.plinthCm * 10;
      const topBoxMm = mod.topBoxCm * 10;
      const tMm = S.carcassThicknessMm;
      const matName =
        CABINET_MATERIALS[mod.material ?? config.globalMaterial]?.name ??
        CABINET_MATERIALS.OakWood.name;
      const meta = HALLWAY_MODULE_METAS[mod.presetKind];
      const modName = `G-${run.arm}${globalModIndex} ${meta.shortLabel} (${mod.widthCm}×${mod.depthCm}×${mod.heightCm})`;

      const isBench = mod.presetKind === 'BenchWithCoatRack';
      const isOpenPanel =
        mod.presetKind === 'SlattedCoatPanel' || mod.presetKind === 'MirrorPanel';

      // Carcass height calculation
      const mainBodyHeightMm = isBench
        ? mod.benchHeightCm * 10 - plinthMm
        : isOpenPanel
          ? Math.max(360, mod.benchHeightCm * 10 - plinthMm)
          : Math.max(400, hMm - plinthMm - topBoxMm);

      // Sides (2x)
      addPiece({
        id: `${mod.id}_sides`,
        moduleIndex: globalModIndex,
        moduleName: modName,
        partName: isBench || isOpenPanel ? 'Anësore e Poshtme (Majtas/Djathtas)' : 'Anësore Karkase (Majtas/Djathtas)',
        role: 'side',
        material: matName,
        thicknessMm: tMm,
        lengthMm: mainBodyHeightMm,
        widthMm: dMm,
        quantity: 2,
        edgeBanding2mm: '1L',
        edgeBanding04mm: '1L + 2G',
        edge2mmPerPieceM: mainBodyHeightMm / 1000,
        edge04mmPerPieceM: (mainBodyHeightMm + 2 * dMm) / 1000,
        notes: 'Kanal 4×8mm për shpinë HDF',
      });

      const innerWmm = wMm - 2 * tMm;
      // Top & Bottom carcass panels
      addPiece({
        id: `${mod.id}_top_bot`,
        moduleIndex: globalModIndex,
        moduleName: modName,
        partName: isBench ? 'Ulësja & Fundi i Stolit' : 'Dyshemeja & Tavani i Karkasës',
        role: 'bottom',
        material: matName,
        thicknessMm: tMm,
        lengthMm: innerWmm,
        widthMm: dMm,
        quantity: 2,
        edgeBanding2mm: '1L',
        edgeBanding04mm: '1L + 2G',
        edge2mmPerPieceM: innerWmm / 1000,
        edge04mmPerPieceM: (innerWmm + 2 * dMm) / 1000,
        notes: isBench ? 'Panel ulëseje i forcuar 18mm' : 'Montim me vida konfirmat + kavila',
      });

      // Vertical dividers
      if (mod.verticalDividers > 0 && !isOpenPanel) {
        addPiece({
          id: `${mod.id}_vdiv`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Ndarës Vertikal i Brendshëm',
          role: 'partition',
          material: matName,
          thicknessMm: tMm,
          lengthMm: mainBodyHeightMm - 2 * tMm,
          widthMm: dMm - 20,
          quantity: mod.verticalDividers,
          edgeBanding2mm: '1L',
          edgeBanding04mm: '2G',
          edge2mmPerPieceM: (mainBodyHeightMm - 2 * tMm) / 1000,
          edge04mmPerPieceM: (2 * (dMm - 20)) / 1000,
          notes: `Ndan modulin në ${mod.verticalDividers + 1} kolona`,
        });
      }

      // Top Hat Shelf (for BenchWithCoatRack, SlattedCoatPanel, OpenNiche)
      if (mod.presetKind === 'BenchWithCoatRack' || mod.presetKind === 'SlattedCoatPanel') {
        addPiece({
          id: `${mod.id}_hat_shelf`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Raft i Sipërm Kapelash',
          role: 'shelf',
          material: matName,
          thicknessMm: tMm,
          lengthMm: wMm,
          widthMm: Math.min(dMm, 300),
          quantity: 1,
          edgeBanding2mm: '1L + 2G',
          edgeBanding04mm: '1L',
          edge2mmPerPieceM: (wMm + 2 * Math.min(dMm, 300)) / 1000,
          edge04mmPerPieceM: wMm / 1000,
          notes: 'Montuar në lartësi 195–210 cm',
        });
      }

      // Back panel (4mm HDF)
      const backW = innerWmm + S.backOversizeMm;
      const backH = mainBodyHeightMm - 2 * tMm + S.backOversizeMm;
      addPiece({
        id: `${mod.id}_back_hdf`,
        moduleIndex: globalModIndex,
        moduleName: modName,
        partName: 'Shpina HDF 4mm',
        role: 'back',
        material: 'HDF e Bardhë 4mm',
        thicknessMm: S.backThicknessMm,
        lengthMm: backH,
        widthMm: backW,
        quantity: 1,
        edgeBanding2mm: '0',
        edgeBanding04mm: '0',
        edge2mmPerPieceM: 0,
        edge04mmPerPieceM: 0,
        notes: `Futur në kanal ${S.backGrooveWidthMm}×${S.backGrooveDepthMm}mm`,
      });

      // Plinth
      if (plinthMm > 0) {
        addPiece({
          id: `${mod.id}_plinth`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Baza / Plinthi i Korridorit',
          role: 'plinth',
          material: matName,
          thicknessMm: tMm,
          lengthMm: wMm - 4,
          widthMm: plinthMm,
          quantity: 1,
          edgeBanding2mm: '1L',
          edgeBanding04mm: '1L + 2G',
          edge2mmPerPieceM: (wMm - 4) / 1000,
          edge04mmPerPieceM: (wMm - 4 + 2 * plinthMm) / 1000,
          notes: 'Me profil PVC kundër lagështisë së këpucëve',
        });
      }

      // TopBox
      if (topBoxMm > 0) {
        addPiece({
          id: `${mod.id}_topbox_sides`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'TopBox — Anësore',
          role: 'side',
          material: matName,
          thicknessMm: tMm,
          lengthMm: topBoxMm,
          widthMm: dMm,
          quantity: 2,
          edgeBanding2mm: '1L',
          edgeBanding04mm: '1L + 2G',
          edge2mmPerPieceM: topBoxMm / 1000,
          edge04mmPerPieceM: (topBoxMm + 2 * dMm) / 1000,
          notes: `TopBox ${mod.topBoxCm} cm`,
        });
        addPiece({
          id: `${mod.id}_topbox_tb`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'TopBox — Bazë & Tavan',
          role: 'top',
          material: matName,
          thicknessMm: tMm,
          lengthMm: innerWmm,
          widthMm: dMm,
          quantity: 2,
          edgeBanding2mm: '1L',
          edgeBanding04mm: '1L + 2G',
          edge2mmPerPieceM: innerWmm / 1000,
          edge04mmPerPieceM: (innerWmm + 2 * dMm) / 1000,
          notes: 'Kuti e sipërme e veçantë',
        });
        const tbDoors = Math.max(1, Math.min(4, Math.ceil(mod.widthCm / 60)));
        const tbDoorW = wMm / tbDoors - S.doorRevealMm;
        const tbDoorH = topBoxMm - S.doorRevealMm;
        addPiece({
          id: `${mod.id}_topbox_doors`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'TopBox — Kanata',
          role: 'panel',
          material: matName,
          thicknessMm: tMm,
          lengthMm: tbDoorH,
          widthMm: tbDoorW,
          quantity: tbDoors,
          edgeBanding2mm: '2L + 2G',
          edgeBanding04mm: '0',
          edge2mmPerPieceM: (2 * tbDoorH + 2 * tbDoorW) / 1000,
          edge04mmPerPieceM: 0,
          notes: 'Mentesha Push-to-Open',
        });
        doorsCount += tbDoors;
        addHardware('Mentesha Push-to-Open (TopBox)', 'Hapje me shtypje për kutinë e sipërme', tbDoors * 2);
      }

      // Slatted Wall Backing Panel & Vertical Slats
      if (mod.hasSlattedBack) {
        const panelH = Math.max(600, hMm - mod.benchHeightCm * 10 - topBoxMm);
        addPiece({
          id: `${mod.id}_slat_back`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Panel Baze për Brinjët',
          role: 'back',
          material: 'MDF Antracit 12mm',
          thicknessMm: 12,
          lengthMm: panelH,
          widthMm: wMm,
          quantity: 1,
          edgeBanding2mm: '0',
          edgeBanding04mm: '0',
          edge2mmPerPieceM: 0,
          edge04mmPerPieceM: 0,
          notes: 'Mbështetëse muri pas brinjëve dekorative',
        });

        const slatPitchMm = (S.slatWidthCm + S.slatGapCm) * 10;
        const slatCount = Math.max(4, Math.floor(wMm / slatPitchMm));
        addPiece({
          id: `${mod.id}_slats`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Brinjë Dekorative (Slats)',
          role: 'slat',
          material: matName,
          thicknessMm: 22,
          lengthMm: panelH,
          widthMm: S.slatWidthCm * 10,
          quantity: slatCount,
          edgeBanding2mm: '0',
          edgeBanding04mm: '0',
          edge2mmPerPieceM: 0,
          edge04mmPerPieceM: 0,
          notes: `Hapi ${S.slatWidthCm + S.slatGapCm} cm (${slatCount} brinjë)`,
        });
      }

      // Standard Shelves
      if (mod.shelfCount > 0) {
        const bayCount = Math.max(1, mod.verticalDividers + 1);
        const shelfW = (innerWmm - mod.verticalDividers * tMm) / bayCount - 2;
        addPiece({
          id: `${mod.id}_shelves`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Raft i Brendshëm',
          role: 'shelf',
          material: matName,
          thicknessMm: tMm,
          lengthMm: shelfW,
          widthMm: Math.max(200, dMm - 35),
          quantity: mod.shelfCount,
          edgeBanding2mm: '1L',
          edgeBanding04mm: '1L + 2G',
          edge2mmPerPieceM: shelfW / 1000,
          edge04mmPerPieceM: (shelfW + 2 * Math.max(200, dMm - 35)) / 1000,
          notes: 'Mbështetëse rafti Ø5mm (4 copë/raft)',
        });
        addHardware('Mbajtëse Rafti Ø5mm', 'Kunja metalike me gomë kundër rrëshqitjes', mod.shelfCount * 4);
      }

      // Shoe shelves
      if (mod.shoeShelfCount > 0) {
        shoeShelvesCount += mod.shoeShelfCount;
        const bayCount = Math.max(1, mod.verticalDividers + 1);
        const shelfW = (innerWmm - mod.verticalDividers * tMm) / bayCount - 2;
        addPiece({
          id: `${mod.id}_shoe_shelves`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Raft Këpucësh i Pjerrët',
          role: 'shelf',
          material: matName,
          thicknessMm: tMm,
          lengthMm: shelfW,
          widthMm: Math.max(220, dMm - 40),
          quantity: mod.shoeShelfCount,
          edgeBanding2mm: '1L',
          edgeBanding04mm: '1L + 2G',
          edge2mmPerPieceM: shelfW / 1000,
          edge04mmPerPieceM: (shelfW + 2 * Math.max(220, dMm - 40)) / 1000,
          notes:
            mod.presetKind === 'ShoeCabinet'
              ? 'Mekanizëm tilt-out me profil alumini mbajtës'
              : 'Pjerrësi 15° me profil ndalues',
        });

        if (mod.presetKind === 'ShoeCabinet') {
          addHardware(
            'Mekanizëm Tilt-Out Këpucësh',
            'Mekanizëm rrotullues me ndarje plastike ABS për këpucë',
            Math.max(1, Math.ceil(mod.shoeShelfCount / 2)),
            'set'
          );
        } else {
          addHardware(
            'Profil Ndalues Këpucësh Alumini',
            'Shirit alumini në buzën e raftit të pjerrët',
            mod.shoeShelfCount
          );
        }
      }

      // Drawers
      if (mod.drawerCount > 0) {
        drawersCount += mod.drawerCount;
        const runnerLenCm = getHallwayRunnerLengthCm(mod.depthCm);
        const drawerFrontH = 180;
        const drawerFrontW = innerWmm - 6;
        addPiece({
          id: `${mod.id}_drw_front`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Ballinë Sirtari',
          role: 'drawer_front',
          material: matName,
          thicknessMm: tMm,
          lengthMm: drawerFrontW,
          widthMm: drawerFrontH,
          quantity: mod.drawerCount,
          edgeBanding2mm: '2L + 2G',
          edgeBanding04mm: '0',
          edge2mmPerPieceM: (2 * drawerFrontW + 2 * drawerFrontH) / 1000,
          edge04mmPerPieceM: 0,
          notes: 'Për çelësa, dorashka & aksesorë',
        });
        addPiece({
          id: `${mod.id}_drw_sides`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Anësore Sirtari',
          role: 'drawer_side',
          material: matName,
          thicknessMm: tMm,
          lengthMm: runnerLenCm * 10 - 10,
          widthMm: 120,
          quantity: mod.drawerCount * 2,
          edgeBanding2mm: '0',
          edgeBanding04mm: '2L + 2G',
          edge2mmPerPieceM: 0,
          edge04mmPerPieceM: (2 * (runnerLenCm * 10 - 10) + 240) / 1000,
          notes: `Shina ${runnerLenCm} cm`,
        });
        addPiece({
          id: `${mod.id}_drw_bottom`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Fund Sirtari HDF 4mm',
          role: 'drawer_bottom',
          material: 'HDF e Bardhë 4mm',
          thicknessMm: S.backThicknessMm,
          lengthMm: innerWmm - 80,
          widthMm: runnerLenCm * 10 - 20,
          quantity: mod.drawerCount,
          edgeBanding2mm: '0',
          edgeBanding04mm: '0',
          edge2mmPerPieceM: 0,
          edge04mmPerPieceM: 0,
          notes: 'Kanal i poshtëm 4mm',
        });
        addHardware(
          `Shina Sirtari Soft-Close ${runnerLenCm} cm`,
          `Shina të fshehta me mbyllje të ngadaltë (${runnerLenCm} cm)`,
          mod.drawerCount,
          'çift'
        );
      }

      // Doors
      if (mod.doorCount > 0) {
        const doorW = Math.round(wMm / mod.doorCount - S.doorRevealMm);
        const doorH = Math.round(mainBodyHeightMm - S.doorRevealMm);
        const styleLabel = HALLWAY_DOOR_STYLE_LABELS[mod.doorStyle];
        const doorMat =
          mod.doorStyle === 'Mirror'
            ? 'Pasqyrë Argjend 4mm mbi MDF 18mm'
            : mod.doorStyle === 'Glass'
              ? 'Kornizë Alumini + Xham i Temperuar'
              : matName;

        addPiece({
          id: `${mod.id}_doors`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: `Kanatë Dere (${styleLabel})`,
          role: 'panel',
          material: doorMat,
          thicknessMm: tMm,
          lengthMm: doorH,
          widthMm: doorW,
          quantity: mod.doorCount,
          edgeBanding2mm: '2L + 2G',
          edgeBanding04mm: '0',
          edge2mmPerPieceM: (2 * doorH + 2 * doorW) / 1000,
          edge04mmPerPieceM: 0,
          notes: `Stili ${styleLabel}, fuga ${S.doorRevealMm}mm`,
        });
        doorsCount += mod.doorCount;

        const hingesPerDoor = getHallwayHingeCountForDoorHeightCm(doorH / 10);
        addHardware(
          'Mentesha Soft-Close 110° Ø35mm',
          'Menteshë me amortizim (2–6 copë sipas lartësisë së kanatës)',
          mod.doorCount * hingesPerDoor
        );

        if (mod.handle !== 'None') {
          const handleLabel = HANDLE_METAS[mod.handle]?.label ?? mod.handle;
          addHardware(`Dorezë: ${handleLabel}`, 'Dorezë frontale për kanata korridori', mod.doorCount);
        }
      }

      // Coat hooks
      if (mod.hookCount > 0) {
        hooksCount += mod.hookCount;
        addHardware(
          'Grep Palltosh Metalik (Dopio)',
          'Grep alumini i zi mat / nikel me 2 pika varjeje',
          mod.hookCount
        );
      }

      // Hanging rod (longitudinal vs pull-out)
      if (mod.hasHangingRod) {
        if (mod.depthCm < S.pullOutHangerDepthThresholdCm) {
          addHardware(
            'Shufër Varëse Tërthore Pull-Out',
            `Varëse teleskopike e nxjerrshme për korridore me thellësi ${mod.depthCm} cm (<48 cm)`,
            Math.max(1, mod.verticalDividers + 1)
          );
        } else {
          addHardware(
            'Shufër Varëse Ovale + Rozeta',
            'Tub alumini oval për varëse palltosh',
            Math.round((mod.widthCm / 100) * 100) / 100,
            'm'
          );
        }
      }

      // Mirror Panel
      if (mod.hasMirror) {
        mirrorsCount += 1;
        const mH = Math.max(1200, hMm - mod.benchHeightCm * 10 - topBoxMm - 40);
        const mW = wMm - 20;
        addPiece({
          id: `${mod.id}_mirror_backing`,
          moduleIndex: globalModIndex,
          moduleName: modName,
          partName: 'Panel Baze Pasqyre (MDF 18mm)',
          role: 'panel',
          material: matName,
          thicknessMm: tMm,
          lengthMm: mH,
          widthMm: mW,
          quantity: 1,
          edgeBanding2mm: '2L + 2G',
          edgeBanding04mm: '0',
          edge2mmPerPieceM: (2 * mH + 2 * mW) / 1000,
          edge04mmPerPieceM: 0,
          notes: 'Baza për ngjitjen e pasqyrës 4mm',
        });
        addHardware(
          'Pasqyrë Sigurie 4mm (Film Anti-Thyerje)',
          `Pasqyrë e prerë ${Math.round(mW)}×${Math.round(mH)} mm me buzë të lëmuar`,
          1,
          'copë'
        );
      }

      // Bench Cushion
      if (mod.hasBenchCushion) {
        const cLabel = HALLWAY_CUSHION_COLORS[mod.cushionColor]?.label ?? 'Stof';
        addHardware(
          `Jastëk Tapicerie Stoli (${cLabel})`,
          `Sfungjer dendësi HR35 (${mod.widthCm}×${mod.depthCm}×${S.cushionThicknessCm} cm) me zinxhir`,
          1
        );
      }

      // Leveling feet & Anti-tip brackets
      addHardware('Këmbëza Niveluese M8', 'Këmbëza rregulluese për dysheme korridori', mod.widthCm > 80 ? 6 : 4);
      if (mod.heightCm > S.antiTipHeightThresholdCm) {
        addHardware(
          'Kllapa Anti-Përmbysje në Mur',
          'Kllapë sigurie L + upa murale 8×50mm',
          S.antiTipBracketsPerModule
        );
      }

      // LED strip
      if (mod.hasLedStrip) {
        const lm = Math.round((mod.widthCm / 100) * 100) / 100;
        ledMeters = Math.round((ledMeters + lm) * 100) / 100;
        addHardware('Profil LED Alumini + Shirit 24V (3000K)', 'Ndriçim linear për korridor', lm, 'm');
        if (mod.ledSensor) {
          addHardware('Sensor Lëvizjeje PIR / Dere', 'Ndizet automatikisht në hyrje', 1);
        }
      }
    }
  }

  let totalAreaMm2 = 0;
  let totalEdge2mm = 0;
  let totalEdge04mm = 0;

  for (const piece of cuttingList) {
    totalAreaMm2 += piece.lengthMm * piece.widthMm * piece.quantity;
    totalEdge2mm += piece.edge2mmMeters;
    totalEdge04mm += piece.edge04mmMeters;
  }

  return {
    totalRunLengthCm: Math.round(totalRunLengthCm * 10) / 10,
    modulesCount,
    doorsCount,
    hooksCount,
    shoeShelvesCount,
    drawersCount,
    mirrorsCount,
    ledMeters,
    totalBoardAreaM2: Math.round((totalAreaMm2 / 1_000_000) * 100) / 100,
    totalEdgeBanding2mmM: Math.round(totalEdge2mm * 100) / 100,
    totalEdgeBanding04mmM: Math.round(totalEdge04mm * 100) / 100,
    cuttingList,
    hardwareList: Object.values(hardwareMap),
  };
}

export function exportHallwayBomToCsv(bom: HallwayBomReport): string {
  const lines: string[] = [];
  lines.push('LISTA E PRERJES - GARDEROBË KORRIDORI (3DPanel v1)');
  lines.push(
    'Nr,Moduli,Pjesa,Materiali,Trashësia (mm),Gjatësia (mm),Gjerësia (mm),Sasia,Kanto 2mm,Kanto 0.4mm,Kanto 2mm (m),Kanto 0.4mm (m),Shënime'
  );

  const esc = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;

  bom.cuttingList.forEach((p, idx) => {
    lines.push(
      [
        idx + 1,
        esc(p.moduleName),
        esc(p.partName),
        esc(p.material),
        p.thicknessMm,
        p.lengthMm,
        p.widthMm,
        p.quantity,
        esc(p.edgeBanding2mm),
        esc(p.edgeBanding04mm),
        p.edge2mmMeters.toFixed(2),
        p.edge04mmMeters.toFixed(2),
        esc(p.notes),
      ].join(',')
    );
  });

  lines.push('');
  lines.push('AKSESORËT & HARDWARE');
  lines.push('Emri,Përshkrimi,Sasia,Njësia');
  bom.hardwareList.forEach((h) => {
    lines.push([esc(h.name), esc(h.description), h.quantity, esc(h.unit)].join(','));
  });

  return lines.join('\n');
}

export async function buildHallwayBomPdfDocument(
  bom: HallwayBomReport
): Promise<jsPDF> {
  const today = new Date().toISOString().slice(0, 10);
  const footerLeft =
    'Njesite ne mm · Garderobe Korridori (v1) · Kanto 2mm & 0.4mm · Sistem 32';

  const { doc, startY } = await createLandscapeBomPdfBase({
    brandTitle: '3DPanel — Garderobë Korridori (v1)',
    subtitle: 'Lista e Prerjes & BOM (Dimensionet në mm)',
    dateStr: today,
    metaRightLine: 'Standardi: Kanto 2mm & 0.4mm · Sistem 32',
    footerLeft,
    kpis: [
      {
        label: 'Siperfaqe Plake',
        value: `${bom.totalBoardAreaM2} m2`,
      },
      {
        label: 'Kanto 2mm / 0.4mm',
        value: `${bom.totalEdgeBanding2mmM} / ${bom.totalEdgeBanding04mmM} m`,
        accentColor: [29, 78, 216],
      },
      {
        label: 'Grepa & Rafte Kepucesh',
        value: `${bom.hooksCount} / ${bom.shoeShelvesCount} cope`,
        accentColor: [4, 120, 87],
      },
      {
        label: 'Pasqyra & Dyer',
        value: `${bom.mirrorsCount} / ${bom.doorsCount} cope`,
        accentColor: [180, 83, 9],
      },
    ],
  });

  let cursorY = drawSectionHeading(
    doc,
    `Lista e Prerjes (${bom.cuttingList.length} rreshta)`,
    startY
  );

  const cuttingBody =
    bom.cuttingList.length > 0
      ? bom.cuttingList.map((p, idx) => [
          idx + 1,
          p.moduleName,
          p.partName,
          p.material,
          `${p.lengthMm} × ${p.widthMm} × ${p.thicknessMm}`,
          p.quantity,
          p.edgeBanding2mm,
          p.edgeBanding04mm,
          p.notes,
        ])
      : [['—', 'Nuk ka panele në listë.', '', '', '', '', '', '', '']];

  cursorY = runVectorBomTable(doc, {
    startY: cursorY,
    head: [
      [
        '#',
        'Moduli',
        'Pjesa',
        'Materiali',
        'Përmasat (mm)',
        'Sasia',
        'Kanto 2mm',
        'Kanto 0.4mm',
        'Shënime',
      ],
    ],
    body: cuttingBody,
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      4: { cellWidth: 34, halign: 'right', textColor: [29, 78, 216], fontStyle: 'bold' },
      5: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      6: { cellWidth: 24, textColor: [4, 120, 87] },
      7: { cellWidth: 24, textColor: [3, 105, 161] },
    },
  });

  cursorY = drawSectionHeading(
    doc,
    `Aksesorët & Hardware (${bom.hardwareList.length} zëra)`,
    cursorY
  );

  const hardwareBody =
    bom.hardwareList.length > 0
      ? bom.hardwareList.map((h, idx) => [
          idx + 1,
          h.name,
          h.description,
          h.quantity,
          h.unit,
        ])
      : [['—', 'Nuk ka aksesorë në listë.', '', '', '']];

  runVectorBomTable(doc, {
    startY: cursorY,
    head: [['Nr', 'Aksesori', 'Përshkrimi', 'Sasia', 'Njësia']],
    body: hardwareBody,
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      3: { cellWidth: 22, halign: 'right', fontStyle: 'bold', textColor: [4, 120, 87] },
      4: { cellWidth: 24 },
    },
  });

  applyBomPageFooters(doc, footerLeft);
  return doc;
}

export async function exportHallwayBomToPdf(bom: HallwayBomReport): Promise<void> {
  const filename = `3DPanel_Garderobe_BOM_${new Date().toISOString().slice(0, 10)}.pdf`;
  const doc = await buildHallwayBomPdfDocument(bom);
  doc.save(filename);
}

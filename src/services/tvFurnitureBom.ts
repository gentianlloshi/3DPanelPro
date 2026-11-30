/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { jsPDF } from 'jspdf';
import { CABINET_MATERIALS, HANDLE_METAS } from '../types/kitchen';
import {
  TV_FURNITURE_PRODUCTION_STANDARDS,
  TV_LOWBOARD_BAY_LABELS,
  TV_UPPER_BAY_LABELS,
  TvFurnitureConfig,
} from '../types/tvFurniture';
import type { HardwareItem } from './bomCalculator';
import {
  applyBomPageFooters,
  createLandscapeBomPdfBase,
  drawSectionHeading,
  runVectorBomTable,
} from './bomVectorPdf';

export interface TvFurnitureCuttingPiece {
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
    | 'plinth'
    | 'glass';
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

export interface TvFurnitureBomReport {
  totalWidthCm: number;
  lowboardBaysCount: number;
  upperBaysCount: number;
  tvScreenSizeInch: number;
  slatCount: number;
  ledMeters: number;
  totalBoardAreaM2: number;
  totalEdgeBanding2mmM: number;
  totalEdgeBanding04mmM: number;
  cuttingList: TvFurnitureCuttingPiece[];
  hardwareList: HardwareItem[];
}

export function generateTvFurnitureBom(config: TvFurnitureConfig): TvFurnitureBomReport {
  const S = TV_FURNITURE_PRODUCTION_STANDARDS;
  const cuttingList: TvFurnitureCuttingPiece[] = [];
  const hardwareMap: Record<string, HardwareItem> = {};

  const addHardware = (name: string, description: string, qty: number, unit = 'copë') => {
    if (qty <= 0) return;
    if (!hardwareMap[name]) {
      hardwareMap[name] = { name, description, quantity: 0, unit };
    }
    hardwareMap[name].quantity = Math.round((hardwareMap[name].quantity + qty) * 100) / 100;
  };

  const addPiece = (
    piece: Omit<TvFurnitureCuttingPiece, 'edge2mmMeters' | 'edge04mmMeters'> & {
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
      edge2mmMeters: Math.round(piece.edge2mmPerPieceM * piece.quantity * 100) / 100,
      edge04mmMeters: Math.round(piece.edge04mmPerPieceM * piece.quantity * 100) / 100,
      notes: piece.notes,
    });
  };

  const carcassMatName =
    CABINET_MATERIALS[config.carcassMaterial]?.name ?? CABINET_MATERIALS.MatteAnthracite.name;
  const frontMatName =
    CABINET_MATERIALS[config.frontMaterial]?.name ?? CABINET_MATERIALS.OakWood.name;
  const slatsMatName =
    CABINET_MATERIALS[config.slatsMaterial]?.name ?? CABINET_MATERIALS.WalnutWood.name;

  const tMm = S.carcassThicknessMm;
  const wMm = Math.round(config.widthCm * 10);
  const dMm = Math.round(config.depthCm * 10);
  const plinthMm = Math.round(config.plinthHeightCm * 10);
  const lowboardBodyHMm = Math.max(200, Math.round(config.lowboardHeightCm * 10) - plinthMm);
  const innerWMm = Math.max(100, wMm - 2 * tMm);
  const lowboardName = `Lowboard Kryesor (${config.widthCm}×${config.depthCm}×${config.lowboardHeightCm} cm)`;

  // 1. Lowboard Carcass (Anësore, Baza, Tavani, Ndarësit, HDF, Plinth)
  addPiece({
    id: 'tv_lb_sides',
    moduleIndex: 1,
    moduleName: lowboardName,
    partName: 'Anësore Lowboard (Majtas/Djathtas)',
    role: 'side',
    material: carcassMatName,
    thicknessMm: tMm,
    lengthMm: lowboardBodyHMm,
    widthMm: dMm,
    quantity: 2,
    edgeBanding2mm: '1L',
    edgeBanding04mm: '1L + 2G',
    edge2mmPerPieceM: lowboardBodyHMm / 1000,
    edge04mmPerPieceM: (lowboardBodyHMm + 2 * dMm) / 1000,
    notes: 'Kanal 4×8mm për shpinë HDF',
  });

  addPiece({
    id: 'tv_lb_top_bot',
    moduleIndex: 1,
    moduleName: lowboardName,
    partName: 'Dyshemeja & Tavani i Lowboard-it',
    role: 'top',
    material: carcassMatName,
    thicknessMm: tMm,
    lengthMm: innerWMm,
    widthMm: dMm,
    quantity: 2,
    edgeBanding2mm: '1L',
    edgeBanding04mm: '1L + 2G',
    edge2mmPerPieceM: innerWMm / 1000,
    edge04mmPerPieceM: (innerWMm + 2 * dMm) / 1000,
    notes: 'Tavani me kalim kabllosh (sipas ndarjeve)',
  });

  const dividerCount = Math.max(0, config.lowboardBays.length - 1);
  if (dividerCount > 0) {
    const divH = Math.max(120, lowboardBodyHMm - 2 * tMm);
    const divD = Math.max(200, dMm - 20);
    addPiece({
      id: 'tv_lb_dividers',
      moduleIndex: 1,
      moduleName: lowboardName,
      partName: 'Ndarës Vertikal i Lowboard-it',
      role: 'partition',
      material: carcassMatName,
      thicknessMm: tMm,
      lengthMm: divH,
      widthMm: divD,
      quantity: dividerCount,
      edgeBanding2mm: '1L',
      edgeBanding04mm: '2G',
      edge2mmPerPieceM: divH / 1000,
      edge04mmPerPieceM: (2 * divD) / 1000,
      notes: `Ndan lowboard-in në ${config.lowboardBays.length} seksione`,
    });
  }

  addPiece({
    id: 'tv_lb_back_hdf',
    moduleIndex: 1,
    moduleName: lowboardName,
    partName: 'Shpina HDF 4mm (Lowboard)',
    role: 'back',
    material: 'HDF e Bardhë 4mm',
    thicknessMm: S.backThicknessMm,
    lengthMm: innerWMm + S.backOversizeMm,
    widthMm: lowboardBodyHMm - 2 * tMm + S.backOversizeMm,
    quantity: 1,
    edgeBanding2mm: '-',
    edgeBanding04mm: '-',
    edge2mmPerPieceM: 0,
    edge04mmPerPieceM: 0,
    notes: 'Prerje me hapje ajrimi/kabllosh prapa pajisjeve AV',
  });

  if (plinthMm > 0) {
    addPiece({
      id: 'tv_lb_plinth',
      moduleIndex: 1,
      moduleName: lowboardName,
      partName: 'Plinthi i Lowboard-it (Tërhequr 3.5 cm)',
      role: 'plinth',
      material: carcassMatName,
      thicknessMm: tMm,
      lengthMm: wMm - 4,
      widthMm: plinthMm,
      quantity: 1,
      edgeBanding2mm: '1L',
      edgeBanding04mm: '1L + 2G',
      edge2mmPerPieceM: (wMm - 4) / 1000,
      edge04mmPerPieceM: (wMm - 4 + 2 * plinthMm) / 1000,
      notes: 'Bazë e tërhequr me këmbëza niveluese',
    });
    addHardware('Këmbëza Niveluese M8', 'Këmbëza niveluese të fshehura pas plinthit', config.widthCm > 220 ? 8 : 6);
  } else {
    addHardware('Kllapa Varëse Murale Heavy-Duty', 'Montim i pezulluar i lowboard-it në mur', Math.max(4, config.lowboardBays.length * 2));
  }

  // 2. Lowboard Bays (Fronts, Drawers, Shelves, Grommets, Hardware)
  const bayFrontHMm = Math.max(160, lowboardBodyHMm - 4);
  const runnerLenCm = config.depthCm >= 45 ? 40 : 30;
  let grommetCount = 0;

  config.lowboardBays.forEach((bay, idx) => {
    const bayWMm = Math.round(bay.widthCm * 10);
    const bayInnerWMm = Math.max(140, bayWMm - tMm);
    const modLabel = `Ndarja #${idx + 1} — ${bay.label || TV_LOWBOARD_BAY_LABELS[bay.kind]}`;

    if (bay.hasCableGrommet) {
      grommetCount += 1;
    }

    if (bay.kind === 'Drawers') {
      const drwCount = Math.max(1, bay.drawerCount || 1);
      const frontH = Math.round((bayFrontHMm - (drwCount - 1) * 3) / drwCount);
      const frontW = Math.max(150, bayWMm - 4);
      addPiece({
        id: `${bay.id}_drw_front`,
        moduleIndex: idx + 2,
        moduleName: modLabel,
        partName: 'Ballinë Sirtari Media',
        role: 'drawer_front',
        material: frontMatName,
        thicknessMm: tMm,
        lengthMm: frontW,
        widthMm: frontH,
        quantity: drwCount,
        edgeBanding2mm: '2L + 2G',
        edgeBanding04mm: '-',
        edge2mmPerPieceM: (2 * frontW + 2 * frontH) / 1000,
        edge04mmPerPieceM: 0,
        notes: 'Front i dukshëm sirtari',
      });

      const boxSideH = Math.min(140, Math.max(90, frontH - 40));
      const boxSideLen = runnerLenCm * 10 - 10;
      addPiece({
        id: `${bay.id}_drw_sides`,
        moduleIndex: idx + 2,
        moduleName: modLabel,
        partName: 'Anësore Sirtari',
        role: 'drawer_side',
        material: carcassMatName,
        thicknessMm: tMm,
        lengthMm: boxSideLen,
        widthMm: boxSideH,
        quantity: drwCount * 2,
        edgeBanding2mm: '-',
        edgeBanding04mm: '2L + 2G',
        edge2mmPerPieceM: 0,
        edge04mmPerPieceM: (2 * boxSideLen + 2 * boxSideH) / 1000,
        notes: `Shina Soft-Close ${runnerLenCm} cm`,
      });

      addPiece({
        id: `${bay.id}_drw_back`,
        moduleIndex: idx + 2,
        moduleName: modLabel,
        partName: 'Pjesa e Prapme e Sirtarit',
        role: 'drawer_back',
        material: carcassMatName,
        thicknessMm: tMm,
        lengthMm: Math.max(120, bayInnerWMm - 84),
        widthMm: boxSideH,
        quantity: drwCount,
        edgeBanding2mm: '-',
        edgeBanding04mm: '1L',
        edge2mmPerPieceM: 0,
        edge04mmPerPieceM: Math.max(120, bayInnerWMm - 84) / 1000,
        notes: 'Kuti e brendshme sirtari',
      });

      addPiece({
        id: `${bay.id}_drw_bottom`,
        moduleIndex: idx + 2,
        moduleName: modLabel,
        partName: 'Fund Sirtari HDF 4mm',
        role: 'drawer_bottom',
        material: 'HDF e Bardhë 4mm',
        thicknessMm: S.backThicknessMm,
        lengthMm: Math.max(120, bayInnerWMm - 76),
        widthMm: boxSideLen - 16,
        quantity: drwCount,
        edgeBanding2mm: '-',
        edgeBanding04mm: '-',
        edge2mmPerPieceM: 0,
        edge04mmPerPieceM: 0,
        notes: 'Kanal 4mm në kutinë e sirtarit',
      });

      addHardware(
        `Shina Sirtari Soft-Close ${runnerLenCm} cm`,
        'Shina të fshehta me mbyllje të ngadaltë',
        drwCount,
        'çift'
      );
      if (config.handleType !== 'None') {
        const hLabel = HANDLE_METAS[config.handleType]?.label ?? config.handleType;
        addHardware(`Dorezë: ${hLabel}`, 'Dorezë frontale për lowboard & sirtarë', drwCount);
      }
    } else if (bay.kind === 'DropDownDoor') {
      const frontW = Math.max(180, bayWMm - 4);
      addPiece({
        id: `${bay.id}_flip_door`,
        moduleIndex: idx + 2,
        moduleName: modLabel,
        partName: 'Kanatë Flip-Down (Hapje Poshtë)',
        role: 'panel',
        material: frontMatName,
        thicknessMm: tMm,
        lengthMm: frontW,
        widthMm: bayFrontHMm,
        quantity: 1,
        edgeBanding2mm: '2L + 2G',
        edgeBanding04mm: '-',
        edge2mmPerPieceM: (2 * frontW + 2 * bayFrontHMm) / 1000,
        edge04mmPerPieceM: 0,
        notes: 'Mentesha poshtë + Piston Gaz Flip-Down',
      });
      addHardware('Piston Gaz Flip-Down (60N)', 'Mbajtës hidraulik hapjeje poshtë për ndarje AV', 2);
      addHardware('Mentesha Drop-Down 90°', 'Mentesha poshtë me amortizim', bay.widthCm > 75 ? 3 : 2);
      if (config.handleType !== 'None') {
        const hLabel = HANDLE_METAS[config.handleType]?.label ?? config.handleType;
        addHardware(`Dorezë: ${hLabel}`, 'Dorezë frontale për lowboard & sirtarë', 1);
      }
    } else if (bay.kind === 'HingedDoors') {
      const leafCount = bay.widthCm >= 70 ? 2 : 1;
      const leafW = Math.round(bayWMm / leafCount - 4);
      addPiece({
        id: `${bay.id}_hinged_door`,
        moduleIndex: idx + 2,
        moduleName: modLabel,
        partName: 'Kanatë me Mentesha',
        role: 'panel',
        material: frontMatName,
        thicknessMm: tMm,
        lengthMm: bayFrontHMm,
        widthMm: leafW,
        quantity: leafCount,
        edgeBanding2mm: '2L + 2G',
        edgeBanding04mm: '-',
        edge2mmPerPieceM: (2 * bayFrontHMm + 2 * leafW) / 1000,
        edge04mmPerPieceM: 0,
        notes: 'Mentesha Soft-Close 110°',
      });
      addHardware('Mentesha Soft-Close 110° Ø35mm', 'Menteshë me amortizim për kanata lowboard', leafCount * 2);
      if (config.handleType !== 'None') {
        const hLabel = HANDLE_METAS[config.handleType]?.label ?? config.handleType;
        addHardware(`Dorezë: ${hLabel}`, 'Dorezë frontale për lowboard & sirtarë', leafCount);
      }
    }

    if (bay.shelfCount > 0) {
      const shelfD = Math.max(180, dMm - 40);
      addPiece({
        id: `${bay.id}_shelves`,
        moduleIndex: idx + 2,
        moduleName: modLabel,
        partName: 'Raft i Brendshëm Pajisjesh AV',
        role: 'shelf',
        material: carcassMatName,
        thicknessMm: tMm,
        lengthMm: bayInnerWMm,
        widthMm: shelfD,
        quantity: bay.shelfCount,
        edgeBanding2mm: '1L',
        edgeBanding04mm: '1L + 2G',
        edge2mmPerPieceM: bayInnerWMm / 1000,
        edge04mmPerPieceM: (bayInnerWMm + 2 * shelfD) / 1000,
        notes: 'Me pina Ø5mm dhe hapësirë ajrimi prapa',
      });
      addHardware('Mbajtëse Rafti Ø5mm', 'Kunja metalike me gomë', bay.shelfCount * 4);
    }
  });

  if (grommetCount > 0) {
    addHardware(
      'Prizë Kalim Kabllosh (Grommet Ø60mm)',
      'Rozetë alumini/e zezë mat në tavanin e lowboard-it',
      grommetCount
    );
  }

  // 3. Acoustic Slatted Wall Panel behind TV
  let slatCount = 0;
  let ledMeters = 0;
  const upperZoneHMm = config.hasUpperCabinets ? Math.round(config.upperCabinetHeightCm * 10) : 0;
  const acousticHMm = Math.max(
    800,
    Math.round(config.heightCm * 10) - Math.round(config.lowboardHeightCm * 10) - upperZoneHMm
  );

  if (config.hasAcousticSlats) {
    const acousticWMm = Math.round(config.acousticZoneWidthCm * 10);
    const baseSegmentCount = Math.max(1, Math.ceil(acousticWMm / 600));
    const baseSegmentWMm = Math.round(acousticWMm / baseSegmentCount);
    addPiece({
      id: 'tv_acoustic_base',
      moduleIndex: 10,
      moduleName: 'Paneli Akustik prapa TV',
      partName: `Panel Bazë Akustik Modular (MDF/Felt 12mm · ${baseSegmentCount} seg.)`,
      role: 'back',
      material: 'MDF Antracit / Felt Akustik 12mm',
      thicknessMm: S.slatPanelBaseMm,
      lengthMm: acousticHMm,
      widthMm: baseSegmentWMm,
      quantity: baseSegmentCount,
      edgeBanding2mm: '0',
      edgeBanding04mm: '0',
      edge2mmPerPieceM: 0,
      edge04mmPerPieceM: 0,
      notes: `Ndarë në ${baseSegmentCount} panele modulare ≤600mm për nesting në fletë standarde`,
    });

    const pitchMm = S.slatWidthMm + S.slatGapMm;
    slatCount = Math.max(6, Math.floor(acousticWMm / pitchMm));
    addPiece({
      id: 'tv_acoustic_slats',
      moduleIndex: 10,
      moduleName: 'Paneli Akustik prapa TV',
      partName: 'Listelë Vertikale Druri (25×22mm)',
      role: 'slat',
      material: slatsMatName,
      thicknessMm: S.slatRibDepthMm,
      lengthMm: acousticHMm,
      widthMm: S.slatWidthMm,
      quantity: slatCount,
      edgeBanding2mm: '0',
      edgeBanding04mm: '0',
      edge2mmPerPieceM: 0,
      edge04mmPerPieceM: 0,
      notes: `Hapi ${pitchMm} mm (${slatCount} listela)`,
    });
  }

  // TV VESA bracket & LED backlight
  addHardware(
    `Kllapë VESA Murale për TV ${config.tvScreenSizeInch}"`,
    `Kllapë çeliku e sheshtë/teleskopike për ekran ${config.tvScreenSizeInch}"`,
    1
  );

  if (config.hasLedBacklight) {
    const tvLedM = config.hasAcousticSlats
      ? (acousticHMm * 2 + Math.round(config.acousticZoneWidthCm * 10)) / 1000
      : 3.2;
    ledMeters = Math.round(tvLedM * 100) / 100;
  }

  // 4. Upper Cabinets (Dollapët e Sipërm / Vitrinë / Rafte)
  if (config.hasUpperCabinets && config.upperBays.length > 0) {
    const upDMm = Math.round(config.upperCabinetDepthCm * 10);
    const upHMm = Math.round(config.upperCabinetHeightCm * 10);

    config.upperBays.forEach((ub, idx) => {
      const ubWMm = Math.round(ub.widthCm * 10);
      const ubInnerWMm = Math.max(120, ubWMm - 2 * tMm);
      const modIdx = 20 + idx;
      const modName = `Sipër #${idx + 1} — ${ub.label || TV_UPPER_BAY_LABELS[ub.kind]}`;

      addPiece({
        id: `${ub.id}_sides`,
        moduleIndex: modIdx,
        moduleName: modName,
        partName: 'Anësore Dollapi Sipërm',
        role: 'side',
        material: carcassMatName,
        thicknessMm: tMm,
        lengthMm: upHMm,
        widthMm: upDMm,
        quantity: 2,
        edgeBanding2mm: '1L',
        edgeBanding04mm: '1L + 2G',
        edge2mmPerPieceM: upHMm / 1000,
        edge04mmPerPieceM: (upHMm + 2 * upDMm) / 1000,
        notes: 'Kanal 4mm për shpinë HDF',
      });

      addPiece({
        id: `${ub.id}_top_bot`,
        moduleIndex: modIdx,
        moduleName: modName,
        partName: 'Dysheme & Tavan Dollapi Sipërm',
        role: 'top',
        material: carcassMatName,
        thicknessMm: tMm,
        lengthMm: ubInnerWMm,
        widthMm: upDMm,
        quantity: 2,
        edgeBanding2mm: '1L',
        edgeBanding04mm: '1L + 2G',
        edge2mmPerPieceM: ubInnerWMm / 1000,
        edge04mmPerPieceM: (ubInnerWMm + 2 * upDMm) / 1000,
        notes: 'Montim me kllapa varëse murale',
      });

      addPiece({
        id: `${ub.id}_back_hdf`,
        moduleIndex: modIdx,
        moduleName: modName,
        partName: 'Shpina HDF 4mm (Sipër)',
        role: 'back',
        material: 'HDF e Bardhë 4mm',
        thicknessMm: S.backThicknessMm,
        lengthMm: ubInnerWMm + S.backOversizeMm,
        widthMm: upHMm - 2 * tMm + S.backOversizeMm,
        quantity: 1,
        edgeBanding2mm: '-',
        edgeBanding04mm: '-',
        edge2mmPerPieceM: 0,
        edge04mmPerPieceM: 0,
        notes: 'Prerje e gatshme 4mm',
      });

      if (ub.shelfCount > 0) {
        addPiece({
          id: `${ub.id}_shelves`,
          moduleIndex: modIdx,
          moduleName: modName,
          partName: ub.kind === 'GlassVitrine' ? 'Raft Xhami i Temperuar 6mm' : 'Raft i Brendshëm',
          role: ub.kind === 'GlassVitrine' ? 'glass' : 'shelf',
          material: ub.kind === 'GlassVitrine' ? 'Xham i Temperuar 6mm' : carcassMatName,
          thicknessMm: ub.kind === 'GlassVitrine' ? 6 : tMm,
          lengthMm: ubInnerWMm - 4,
          widthMm: Math.max(180, upDMm - 35),
          quantity: ub.shelfCount,
          edgeBanding2mm: ub.kind === 'GlassVitrine' ? '-' : '1L',
          edgeBanding04mm: ub.kind === 'GlassVitrine' ? '-' : '1L + 2G',
          edge2mmPerPieceM: ub.kind === 'GlassVitrine' ? 0 : (ubInnerWMm - 4) / 1000,
          edge04mmPerPieceM:
            ub.kind === 'GlassVitrine'
              ? 0
              : (ubInnerWMm - 4 + 2 * Math.max(180, upDMm - 35)) / 1000,
          notes: ub.kind === 'GlassVitrine' ? 'Buzë e lëmuar me pina xhami' : 'Mbajtëse Ø5mm',
        });
        addHardware('Mbajtëse Rafti Ø5mm', 'Kunja metalike me gomë', ub.shelfCount * 4);
      }

      if (ub.kind === 'ClosedCabinet' || ub.kind === 'GlassVitrine') {
        const doorCount = ub.widthCm >= 75 ? 2 : 1;
        const doorWMm = Math.round(ubWMm / doorCount - 4);
        const doorHMm = Math.max(150, upHMm - 4);
        addPiece({
          id: `${ub.id}_doors`,
          moduleIndex: modIdx,
          moduleName: modName,
          partName: ub.kind === 'GlassVitrine' ? 'Kanatë Vitrine (Kornizë Alumini + Xham)' : 'Kanatë Dollapi Sipërm',
          role: ub.kind === 'GlassVitrine' ? 'glass' : 'panel',
          material: ub.kind === 'GlassVitrine' ? 'Kornizë Alumini + Xham Bronz' : frontMatName,
          thicknessMm: tMm,
          lengthMm: doorHMm,
          widthMm: doorWMm,
          quantity: doorCount,
          edgeBanding2mm: ub.kind === 'GlassVitrine' ? '-' : '2L + 2G',
          edgeBanding04mm: '-',
          edge2mmPerPieceM: ub.kind === 'GlassVitrine' ? 0 : (2 * doorHMm + 2 * doorWMm) / 1000,
          edge04mmPerPieceM: 0,
          notes: 'Mentesha Push-to-Open / Soft-Close',
        });
        addHardware('Mentesha Push-to-Open (Dollapë Sipër)', 'Hapje e lehtë me shtypje', doorCount * 2);
      }

      addHardware('Kllapa Fiksimi në Mur (L)', 'Montim murale me vida & upa Ø8mm', 2);

      if (ub.hasLedStrip) {
        const m = Math.round((ub.widthCm / 100) * 100) / 100;
        ledMeters = Math.round((ledMeters + m) * 100) / 100;
      }
    });
  }

  if (ledMeters > 0) {
    addHardware(
      'Shirit LED 24V (3000K) + Transformator',
      'Profil alumini me difuzor opal prapa TV & rafteve',
      ledMeters,
      'm'
    );
  }

  let totalAreaMm2 = 0;
  let totalEdge2mm = 0;
  let totalEdge04mm = 0;
  for (const piece of cuttingList) {
    if (piece.role !== 'glass') {
      totalAreaMm2 += piece.lengthMm * piece.widthMm * piece.quantity;
    }
    totalEdge2mm += piece.edge2mmMeters;
    totalEdge04mm += piece.edge04mmMeters;
  }

  return {
    totalWidthCm: config.widthCm,
    lowboardBaysCount: config.lowboardBays.length,
    upperBaysCount: config.hasUpperCabinets ? config.upperBays.length : 0,
    tvScreenSizeInch: config.tvScreenSizeInch,
    slatCount,
    ledMeters,
    totalBoardAreaM2: Math.round((totalAreaMm2 / 1_000_000) * 100) / 100,
    totalEdgeBanding2mmM: Math.round(totalEdge2mm * 100) / 100,
    totalEdgeBanding04mmM: Math.round(totalEdge04mm * 100) / 100,
    cuttingList,
    hardwareList: Object.values(hardwareMap),
  };
}

export function exportTvFurnitureBomToCsv(bom: TvFurnitureBomReport): string {
  const lines: string[] = [];
  lines.push('LISTA E PRERJES - MOBILJE TV MURALE (3DPanel v1)');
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

export async function buildTvFurnitureBomPdfDocument(
  bom: TvFurnitureBomReport
): Promise<jsPDF> {
  const today = new Date().toISOString().slice(0, 10);
  const footerLeft =
    'Njesite ne mm · Mobilje TV Murale (v1) · Kanto 2mm & 0.4mm · Sistem 32';

  const { doc, startY } = await createLandscapeBomPdfBase({
    brandTitle: '3DPanel — Mobilje TV Murale (v1)',
    subtitle: 'Lista e Prerjes & BOM (Dimensionet në mm)',
    dateStr: today,
    metaRightLine: `TV ${bom.tvScreenSizeInch}" · Gjerësia ${bom.totalWidthCm} cm`,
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
        label: 'Ndarje Lowboard / Siper',
        value: `${bom.lowboardBaysCount} / ${bom.upperBaysCount}`,
        accentColor: [4, 120, 87],
      },
      {
        label: 'Listela / Shirit LED',
        value: `${bom.slatCount} cope / ${bom.ledMeters} m`,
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

export async function exportTvFurnitureBomToPdf(bom: TvFurnitureBomReport): Promise<void> {
  const filename = `3DPanel_MobiljeTV_BOM_${new Date().toISOString().slice(0, 10)}.pdf`;
  const doc = await buildTvFurnitureBomPdfDocument(bom);
  doc.save(filename);
}

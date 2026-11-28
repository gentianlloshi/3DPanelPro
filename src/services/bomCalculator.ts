/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ModularItem,
  EdgeBandsMm,
  PartSpec,
  FixtureSpec,
  BASE_MODULE_METAS,
  KITCHEN_PRODUCTION_STANDARDS,
  DEFAULT_GOLA_CONFIG,
  GOLA_VARIANT_METAS,
  GOLA_FINISH_METAS,
  isTallModuleType,
  supportsInnerDrawers,
} from '../types/kitchen';
import { extractFixturesFromConfig, type KitchenBuildConfig } from './kitchenBuildRequest';
import { formatEdgeBands, generatePartSpecs } from './partSpecGenerator';
import { getKitchenModuleStructureSpec } from './kitchenInteriorSpec';
import {
  GENERIC_HARDWARE_REGISTRY,
  resolveHardwareDisplayName,
  type GenericHardwareId,
} from '../config/hardwareRegistry';
import { getActiveFactoryProfile } from './factoryStorage';

export interface CuttingPiece {
  id: string;
  moduleIndex: number;
  moduleName: string;
  partName: string;
  role?: string;
  material: string;
  thicknessMm: number;
  lengthMm: number;
  widthMm: number;
  quantity: number;
  edgeBanding2mm: string;
  edgeBandsMm?: EdgeBandsMm;
  operations?: string[];
  notes: string;
}

export interface HardwareItem {
  name: string;
  description: string;
  quantity: number;
  unit: string;
}

export interface BomReport {
  sceneParts?: import('./canonicalScene').CanonicalScenePart[];
  partSpecs?: PartSpec[];
  fixtures?: FixtureSpec[];
  source?: string;
  generatorRevision?: string;
  status?: string;
  totalRunLengthCm: number;
  baseModulesCount: number;
  wallModulesCount: number;
  totalBoardAreaM2: number;
  totalWorktopAreaM2: number;
  backsplashAreaM2?: number;
  glassAreaM2?: number;
  corniceMeters?: number;
  ledMeters?: number;
  golaMeters?: number;
  totalEdgeBandingM: number;
  totalEdgeBanding04M?: number;
  cuttingList: CuttingPiece[];
  hardwareList: HardwareItem[];
  appliancesList: { name: string; type: string; widthCm: number; variant?: string }[];
}

export function generateBomFromConfig(config: KitchenBuildConfig): BomReport {
  const partSpecs = generatePartSpecs(config);
  const fixtures = extractFixturesFromConfig(config);
  const hardwareMap: Record<string, HardwareItem> = {};

  const addHardware = (name: string, description: string, qty: number, unit = 'copë') => {
    if (!hardwareMap[name]) {
      hardwareMap[name] = { name, description, quantity: 0, unit };
    }
    hardwareMap[name].quantity += qty;
  };

  const activeModules =
    config.layoutShape === 'Straight'
      ? config.modulesA
      : config.layoutShape === 'LShape'
        ? [...config.modulesA, ...config.modulesB]
        : [...config.modulesA, ...config.modulesB, ...config.modulesC];

  let totalRunLengthCm = 0;
  let baseModulesCount = 0;
  let wallModulesCount = 0;
  let golaMeters = 0;

  for (const mod of activeModules) {
    const spec = getKitchenModuleStructureSpec(
      { ...mod, handle: mod.handle ?? config.globalHandle },
      {
        plinthHeightCm: config.plinthHeightCm,
        worktopThicknessCm: config.worktopThicknessCm,
        ceilingHeightCm: config.ceilingHeightCm,
        topBoxEnabled: config.topBoxEnabled,
      }
    );

    totalRunLengthCm += mod.widthCm;
    if (mod.baseType !== 'WallFiller' && mod.baseType !== 'EndPanel') {
      baseModulesCount += 1;
    }
    if (spec.wall) {
      wallModulesCount += 1;
      addHardware('Varëse Muri të Fshehura Camar 807', 'Varëse të rregullueshme 120kg', 2);
      addHardware('Shufër Çeliku Montimi në Mur', 'Profil hekuri për varëset Camar', 1, 'metër');

      if (spec.wall.hingeCount > 0) {
        if (spec.wall.hingeKind === 'alu_profile') {
          addHardware('Mentesha Blum për Profil Alumini', 'Mentesha me vidhosje në profil alumini', spec.wall.hingeCount);
        } else if (spec.wall.hingeKind === 'clip_top_110') {
          addHardware('Mentesha Blum Clip-Top 110°', 'Mentesha me amortizim të integruar', spec.wall.hingeCount);
        }
      }

      if (mod.wallType === 'LiftUp') {
        addHardware('Mekanizëm Blum Aventos HF', 'Mekanizëm ngritës për dy fronte horizontale', 1, 'komplet');
      } else if (mod.wallType === 'HoodIntegrated') {
        addHardware('Mekanizëm Blum Aventos HK-S', 'Për derë aspiratori me hapje lart', 1, 'komplet');
      } else if (mod.wallType === 'PocketDoors') {
        addHardware('Shina Pocket Doors', 'Sistem rrëshqitës me futje në nikë', 1, 'komplet');
      }
    }

    if (spec.topBox?.enabled) {
      addHardware('Mentesha Blum Clip-Top 110°', 'Mentesha me amortizim të integruar', spec.topBox.hingeCount);
    }

    if (mod.baseType === 'DrawerPack') {
      const count = spec.baseDrawerCount;
      addHardware(`Shina Sirtari (${mod.drawerSystem ?? 'metal'})`, 'Shina me nxjerrje totale dhe mbyllje të butë', count, 'palë');
      if (mod.hasCutleryOrganizer) {
        addHardware('Organizer Takëmesh', 'Ndarës modular takëmesh për sirtar të sipërm', 1);
      }
    } else if (mod.baseType === 'CooktopUnit') {
      addHardware('Shina Sirtari me Ventilim', 'Shina sirtari nën vatrën e gatimit', spec.baseDrawerCount, 'palë');
    } else if (mod.baseType === 'CornerBase' && mod.cornerVariant === 'leMans') {
      addHardware('Mekanizëm Këndor LeMans II', 'Tabaka nxjerrëse këndore me amortizim', 1, 'komplet');
    } else if (mod.baseType === 'BaseSpiceCabinet') {
      addHardware('Shportë Metalike Erëzuesi (3 Kate)', 'Kosh telash krom/inox 3-katësh për shishe dhe erëza', 1, 'komplet');
      addHardware('Shina Teleskopike me Amortizim (Erëzues)', 'Shina anësore me mbyllje të butë për pull-out erëzues', 1, 'palë');
    } else if (mod.baseType === 'DustbinCabinet') {
      const binCap = mod.widthCm >= 50 ? '20L' : '16L';
      addHardware('Mekanizëm Teleskopik Koshash (40kg Soft-Close)', 'Kornizë metalike tërheqëse me shina amortizimi 40kg', 1, 'komplet');
      addHardware(`Kosh Plastik Riciklimi (${binCap})`, 'Kosh i brendshëm me kapak për ndarje mbeturinash', 2, 'copë');
    }

    if (spec.baseHingeCount > 0) {
      if (spec.baseHingeKind === 'alu_profile') {
        addHardware('Mentesha Blum për Profil Alumini', 'Mentesha me vidhosje në profil alumini', spec.baseHingeCount);
      } else if (spec.baseHingeKind === 'corner_45') {
        addHardware('Mentesha Këndore Blum 45°', 'Mentesha për derë këndore diagonale 45°', spec.baseHingeCount);
      } else if (spec.baseHingeKind === 'blind_corner') {
        addHardware('Mentesha Këndore Blind 90°–95°', 'Mentesha speciale për dollap qoshe të verbër (Blind Corner)', spec.baseHingeCount);
      } else if (spec.baseHingeKind === 'bifold_165') {
        addHardware('Mentesha Blum Clip-Top 165°–170°', 'Mentesha me kënd të gjerë hapjeje në karkasë për derë Bi-Fold', spec.baseHingeCount);
      } else if (spec.baseHingeKind === 'clip_top_110') {
        addHardware('Mentesha Blum Clip-Top 110°', 'Mentesha me amortizim të integruar', spec.baseHingeCount);
      }
    }
    if (spec.extraBaseHinges) {
      for (const extra of spec.extraBaseHinges) {
        if (extra.kind === 'bifold_135') {
          addHardware('Mentesha Bi-Fold 135°', 'Mentesha lidhëse mes dy kanateve të palosshme', extra.count);
        }
      }
    }

    if (mod.baseType === 'SinkUnit') {
      addHardware('Pllakë Alumini Për Fund Lavamani', 'Pllakë mbrojtëse kundër ujit', 1);
    }
    if (mod.baseType !== 'WallFiller' && mod.baseType !== 'EndPanel' && mod.baseType !== 'DishwasherPanel') {
      addHardware('Këmbëza Plinthi 100mm', 'Këmbëza të rregullueshme me klips', 4);
    }
    if (mod.handle === 'LinearBar' || mod.handle === 'Knob') {
      const baseFrontHandleCount =
        spec.baseDrawerCount > 0
          ? spec.baseDrawerCount
          : mod.baseType === 'BaseCornerBiFold'
            ? 1
            : spec.baseDoors.length > 0
              ? spec.baseDoors.length
              : 0;
      const wallFrontHandleCount =
        spec.wall && spec.wall.wallType !== 'OpenShelfWall'
          ? spec.wall.isDoubleDoor
            ? 2
            : 1
          : 0;
      const totalHandleUnits = baseFrontHandleCount + wallFrontHandleCount;
      if (totalHandleUnits > 0) {
        addHardware(
          mod.handle === 'Knob' ? 'Dorezë Topth (Knob)' : 'Dorezë Shufër Lineare',
          'Dorezë metalike e montuar me vida',
          totalHandleUnits
        );
      }
    }
    const getExposedFrontWidthCm = (): number => {
      if (mod.baseType === 'BaseBlindCorner') {
        const blindW = mod.blindWidthCm ?? 60;
        const fillerW = mod.fillerWidthCm ?? 4;
        return Math.max(25, Math.round((mod.widthCm - blindW - fillerW - 0.4) * 10) / 10);
      }
      if (mod.baseType === 'BaseDiagonalCorner') {
        return Math.round(Math.SQRT2 * Math.max(10, mod.widthCm - mod.depthCm) * 10) / 10;
      }
      if (mod.baseType === 'BaseCornerBiFold') {
        return Math.max(40, Math.round(2 * (mod.widthCm - mod.depthCm - 2.0) * 10) / 10);
      }
      return mod.widthCm;
    };

    if (mod.handle === 'ProfileIncaso') {
      const exposedW = getExposedFrontWidthCm();
      addHardware(
        'Profil Alumini J-Pull',
        'Profil alumini i integruar',
        Math.round((exposedW / 100) * 100) / 100,
        'metër'
      );
    } else if (mod.handle === 'GolaProfile' && mod.baseType !== 'WallFiller' && mod.baseType !== 'EndPanel') {
      const gola = mod.golaConfig ?? config.globalGolaConfig ?? DEFAULT_GOLA_CONFIG;
      const vMeta = GOLA_VARIANT_METAS[gola.variant];
      const fMeta = GOLA_FINISH_METAS[gola.finish];
      const isStopInside = gola.runMode === 'stop_inside';
      const exposedW = getExposedFrontWidthCm();
      const barWidthCm = isStopInside ? Math.max(10, exposedW - 3.6) : exposedW;
      const trackCount = spec.baseDrawerCount >= 2 ? 2 : 1;
      const modMeters = Math.round(((barWidthCm * trackCount) / 100) * 100) / 100;
      golaMeters += modMeters;
      addHardware(
        `Profil Alumini Gola (${vMeta.label} · ${fMeta.label})`,
        isStopInside ? 'Stop Inside (-36mm mes faqeve)' : 'Through (me frezim anësor CNC)',
        modMeters,
        'metër'
      );
      if (gola.hasLeftEndCap) {
        addHardware(
          `Tapë Fundore Gola Majtas (${fMeta.label})`,
          'Kapak mbyllës alumini për fundin e majtë të kanalit Gola',
          trackCount
        );
      }
      if (gola.hasRightEndCap) {
        addHardware(
          `Tapë Fundore Gola Djathtas (${fMeta.label})`,
          'Kapak mbyllës alumini për fundin e djathtë të kanalit Gola',
          trackCount
        );
      }
    }

    // Inner Drawers hardware
    const innerDrawerCount = mod.innerDrawerCount ?? 0;
    if (innerDrawerCount > 0 && supportsInnerDrawers(mod.baseType, mod.cornerVariant)) {
      addHardware(
        `Shina Sirtari të Brendshëm (${mod.drawerSystem ?? 'metal'})`,
        'Shina me nxjerrje totale dhe mbyllje të butë për sirtarë të brendshëm',
        innerDrawerCount,
        'palë'
      );
      addHardware(
        'Profil Alumini Front Sirtari i Brendshëm',
        'Profil alumini kapjeje me adaptues anësor',
        Math.round((mod.widthCm / 100) * innerDrawerCount * 100) / 100,
        'metër'
      );
      if (mod.baseType === 'StandardDoors' || mod.baseType === 'TallPantry') {
        addHardware(
          'Distantier Menteshash 25mm',
          'Bllok distancues 25mm për kalimin e sirtarit të brendshëm pranë menteshave',
          innerDrawerCount * 2
        );
      }
    }
  }

  // Add hardware for islands
  (config.islands ?? []).forEach((isl) => {
    addHardware('Këmbëza Plinthi Ishulli', 'Këmbëza të rregullueshme për ishull', 8);
    if (isl.hasWineRack) {
      addHardware('Ndarës Wine Rack', 'Kube druri për shishe vere 10–12cm', 6);
    }
  });

  // Add fixtures linear/meter items where applicable (Principle A5: NOT in cuttingList!)
  let ledMeters = 0;
  for (const fx of fixtures) {
    if (fx.typeId === 'LED') {
      ledMeters += fx.linearMeters ?? 0;
    }
  }
  if (ledMeters > 0) {
    addHardware('Profil Alumini LED + Difuzor 3000K', 'Shirit LED nën kabinete / nika / kolona', Math.round(ledMeters * 10) / 10, 'metër');
  }

  // Derive cutting pieces & totals directly from PartSpec[] (Principle A4)
  let totalBoardAreaM2 = 0;
  let totalWorktopAreaM2 = 0;
  let backsplashAreaM2 = 0;
  let glassAreaM2 = 0;
  let corniceMeters = 0;
  let totalEdgeBandingM = 0;
  let totalEdgeBanding04M = 0;

  const cuttingList: CuttingPiece[] = partSpecs.map((part) => {
    const areaM2 = (part.lengthMm / 1000) * (part.widthMm / 1000) * part.quantity;

    if (part.role === 'worktop' || part.role === 'waterfall_leg') {
      totalWorktopAreaM2 += areaM2;
    } else if (part.role === 'backsplash') {
      backsplashAreaM2 += areaM2;
    } else if (part.role === 'glass') {
      glassAreaM2 += areaM2;
    } else if (part.role === 'cornice') {
      corniceMeters += (part.lengthMm / 1000) * part.quantity;
    } else if (part.role !== 'frame_profile' && part.role !== 'overhang_support') {
      totalBoardAreaM2 += areaM2;
    }

    const edges = [
      { mm: part.edgeBandsMm.top, len: part.lengthMm },
      { mm: part.edgeBandsMm.bottom, len: part.lengthMm },
      { mm: part.edgeBandsMm.left, len: part.widthMm },
      { mm: part.edgeBandsMm.right, len: part.widthMm },
    ];
    for (const e of edges) {
      if (e.mm >= 2) {
        totalEdgeBandingM += (e.len / 1000) * part.quantity;
      } else if (e.mm > 0) {
        totalEdgeBanding04M += (e.len / 1000) * part.quantity;
      }
    }

    return {
      id: part.id,
      moduleIndex: part.moduleIndex,
      moduleName: part.moduleName,
      partName: part.partName,
      role: part.role,
      material: part.materialId,
      thicknessMm: part.thicknessMm,
      lengthMm: part.lengthMm,
      widthMm: part.widthMm,
      quantity: part.quantity,
      edgeBanding2mm: formatEdgeBands(part.edgeBandsMm),
      edgeBandsMm: part.edgeBandsMm,
      operations: part.operations.map((o) => o.label),
      notes: part.notes,
    };
  });

  // v3.0.0 Generic Hardware Registry integration for mechanisms & hidden backsplash niche
  const factoryProfile = getActiveFactoryProfile();
  const MECHANISM_TO_HW: Record<string, GenericHardwareId | undefined> = {
    magic_corner: 'HW_CORNER_MAGIC',
    lazy_susan: 'HW_CORNER_LAZY_SUSAN',
    larder_trays_7: 'HW_LARDER_TRAYS_7',
    larder_carousel_360: 'HW_LARDER_CAROUSEL_360',
    tandem_door_baskets: 'HW_TANDEM_DOOR_BASKETS',
    pull_out_coffee: 'HW_SLIDE_HEAVY_COFFEE',
    drawer_in_drawer: 'HW_DRAWER_IN_DRAWER',
    stay_lift: 'HW_STAY_LIFT_COMPACT',
    bifold_lift: 'HW_LIFT_BIFOLD_UPPER',
    elevator_pulldown: 'HW_ELEVATOR_PULLDOWN',
    electric_drop: 'HW_ELECTRIC_DROP_RACK',
    spice_dropdown: 'HW_SPICE_DROPDOWN',
  };

  activeModules.forEach((mod) => {
    const hwId = mod.interiorMechanism ? MECHANISM_TO_HW[mod.interiorMechanism] : undefined;
    if (hwId) {
      addHardware(
        resolveHardwareDisplayName(hwId, factoryProfile.vendorSkuMap),
        GENERIC_HARDWARE_REGISTRY[hwId].spec,
        1,
        'copë'
      );
    }
    if (mod.hasHiddenBacksplashNiche && hwId !== 'HW_STAY_LIFT_COMPACT') {
      addHardware(
        resolveHardwareDisplayName('HW_STAY_LIFT_COMPACT', factoryProfile.vendorSkuMap),
        GENERIC_HARDWARE_REGISTRY.HW_STAY_LIFT_COMPACT.spec,
        1,
        'copë'
      );
    }
  });

  // Plinth continuous meters (using actual exposed front lengths for diagonal & L bi-fold corners)
  const plinthSetbackCm = config.plinthVariant === 'flush' ? 0 : 5;
  const plinthTotalCm = activeModules.reduce((sum, mod) => {
    if (mod.baseType === 'BaseDiagonalCorner') {
      return sum + Math.SQRT2 * Math.max(10, mod.widthCm - (mod.depthCm - plinthSetbackCm));
    }
    if (mod.baseType === 'BaseCornerBiFold') {
      return sum + 2 * Math.max(20, mod.widthCm - mod.depthCm + plinthSetbackCm);
    }
    return sum + mod.widthCm;
  }, 0);
  addHardware(
    `Plinth ${config.plinthVariant ?? 'recessed'} ${config.plinthHeightCm}cm`,
    'Plinth i vazhdueshëm me guarnicion silikoni poshtë',
    Math.round((plinthTotalCm / 100) * 100) / 100,
    'metër'
  );

  // Appliances & Fixtures list (Principle A5)
  const appliancesList = fixtures
    .filter((f) => f.typeId !== 'LED')
    .map((f) => ({
      name: f.label,
      type: f.typeId,
      widthCm: f.widthCm,
      variant: f.variant,
    }));

  // Fallback for legacy callers checking empty modules
  if (activeModules.length === 0 && totalWorktopAreaM2 === 0) {
    totalWorktopAreaM2 = 0;
  }

  return {
    source: 'browser-estimate',
    status: 'preliminary',
    partSpecs,
    fixtures,
    totalRunLengthCm,
    baseModulesCount,
    wallModulesCount,
    totalBoardAreaM2: Math.round(totalBoardAreaM2 * 100) / 100,
    totalWorktopAreaM2: Math.round(totalWorktopAreaM2 * 100) / 100,
    backsplashAreaM2: Math.round(backsplashAreaM2 * 100) / 100,
    glassAreaM2: Math.round(glassAreaM2 * 100) / 100,
    corniceMeters: Math.round(corniceMeters * 100) / 100,
    ledMeters: Math.round(ledMeters * 100) / 100,
    golaMeters: Math.round(golaMeters * 100) / 100,
    totalEdgeBandingM: Math.round(totalEdgeBandingM * 10) / 10,
    totalEdgeBanding04M: Math.round(totalEdgeBanding04M * 10) / 10,
    cuttingList,
    hardwareList: Object.values(hardwareMap),
    appliancesList,
  };
}

/**
 * Backward-compatible helper used by tests and legacy callers.
 */
export function generateBom(
  modules: ModularItem[],
  plinthHeightCm = 10,
  worktopThicknessCm = 3.8
): BomReport {
  if (!modules.length) {
    return {
      source: 'browser-estimate',
      status: 'preliminary',
      partSpecs: [],
      fixtures: [],
      totalRunLengthCm: 0,
      baseModulesCount: 0,
      wallModulesCount: 0,
      totalBoardAreaM2: 0,
      totalWorktopAreaM2: 0,
      totalEdgeBandingM: 0,
      totalEdgeBanding04M: 0,
      cuttingList: [],
      hardwareList: [],
      appliancesList: [],
    };
  }
  return generateBomFromConfig({
    modulesA: modules,
    modulesB: [],
    modulesC: [],
    layoutShape: 'Straight',
    globalHandle: modules[0]?.handle ?? 'ProfileIncaso',
    globalDoorStyle: 'Flat',
    plinthHeightCm,
    worktopThicknessCm,
    wallLengthCm: modules.reduce((s, m) => s + m.widthCm, 0),
  });
}

export function exportBomToCsv(bom: BomReport): string {
  const cell = (value: string) =>
    '"' + (/^\s*[=+@-]/.test(value) ? "'" + value : value).replaceAll('"', '""') + '"';
  const lines: string[] = [];
  lines.push(
    `BOM paraprak (Browser); autoriteti prodhues eshte Core/Host; burimi: ${bom.source ?? 'browser-estimate'}`
  );
  lines.push('3DPanel — Kuzhina Modulare v4.2 (Kontrata v2) - Lista e Prerjes & BOM');
  lines.push(
    `Gjatësia Totale: ${bom.totalRunLengthCm} cm, Modulë Baze: ${bom.baseModulesCount}, Modulë Muri: ${bom.wallModulesCount}`
  );
  lines.push(
    `Sipërfaqe Melaminë: ${bom.totalBoardAreaM2} m2, Kanto 2mm: ${bom.totalEdgeBandingM} m, Kanto 0.4mm: ${bom.totalEdgeBanding04M ?? 0} m, Banak (${KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm}cm): ${bom.totalWorktopAreaM2} m2`
  );
  lines.push('');
  lines.push('LISTA E PRERJES PËR FORMATIM / CNC (PartSpec)');
  lines.push(
    'Nr,Moduli,Pjesa,Roli,Materiali,Trashësia (mm),Gjatësia (mm),Gjerësia (mm),Sasia,Buza,Operacione CNC,Shënime'
  );

  bom.cuttingList.forEach((p, i) => {
    lines.push(
      [
        i + 1,
        cell(p.moduleName),
        cell(p.partName),
        cell(p.role ?? 'panel'),
        cell(p.material),
        p.thicknessMm,
        p.lengthMm,
        p.widthMm,
        p.quantity,
        cell(p.edgeBanding2mm),
        cell((p.operations ?? []).join('; ')),
        cell(p.notes),
      ].join(',')
    );
  });

  lines.push('');
  lines.push('LISTA E MEKANIZMAVE & HARDWARE (FERRAMENTA)');
  lines.push('Emri,Përshkrimi,Sasia,Njësia');
  bom.hardwareList.forEach((h) => {
    lines.push([cell(h.name), cell(h.description), h.quantity, cell(h.unit)].join(','));
  });

  if (bom.appliancesList.length > 0) {
    lines.push('');
    lines.push('PAJISJET ELEKTRO & FIXTURES (JO NË PRERJE)');
    lines.push('Emri,Tipi,Gjerësia (cm),Varianti');
    bom.appliancesList.forEach((a) => {
      lines.push([cell(a.name), cell(a.type), a.widthCm, cell(a.variant ?? '-')].join(','));
    });
  }

  return lines.join('\n');
}

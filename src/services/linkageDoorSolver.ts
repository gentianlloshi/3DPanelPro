/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  LinkageDoorInput,
  SYSTEM_CONSTANTS,
  LinkageDoorSolution,
  PanelKinematics,
  LinkageBomItem,
  LINKAGE_SPEC_SCHEMA,
  SolvedLinkageSpec,
} from '../types/linkageDoor';

function dPocketHint(wp: number, buf: number): number {
  return Math.ceil(wp + buf);
}

/**
 * Zgjedhës matematiko-inxhinierik për sistemin Linkage Pocket Door
 * me mbivendosje teleskopike (2, 3 ose 4 kanate).
 */
export function solveLinkageSystem(input: LinkageDoorInput): LinkageDoorSolution {
  const C = SYSTEM_CONSTANTS;
  const L_req = input.isPocketMode
    ? input.L_clear + C.pocketTuckClosed - C.closingJambGap
    : input.L_clear - 20;

  const maxPocketFit = input.D_pocket - C.pocketBackBuffer;
  const candidates: (2 | 3 | 4)[] =
    input.panelCountMode === 'AUTO' ? [2, 3, 4] : [input.panelCountMode];

  let chosenN: 2 | 3 | 4 = candidates[candidates.length - 1];
  let W_p = 0;

  for (const n of candidates) {
    const w = (L_req + (n - 1) * C.overlap) / n;
    const fitsStructural = w >= C.minPanelWidth && w <= C.maxPanelWidth;
    const fitsPocket = !input.isPocketMode || !input.hideFullyInPocket || w <= maxPocketFit;

    chosenN = n;
    W_p = w;
    if (fitsStructural && fitsPocket) break;
  }

  // Llogaritja e gjeometrisë dhe dimensioneve të xhepit
  const trackPitch = C.frameDepth + C.interPanelGap; // 46mm
  const glassCavityWidth =
    chosenN * C.frameDepth + (chosenN - 1) * C.interPanelGap + 2 * C.sidePocketClearance;
  const protrusion = input.isPocketMode ? Math.max(0, W_p - maxPocketFit) : W_p;

  const H_p = input.H_opening - C.bottomWheelGap - 5; // 5mm tolerancë lart brenda shinës
  const glassW = W_p - 2 * C.frameFaceWidth + 16;     // +8mm futje brenda kanalit në çdo anë
  const glassH = H_p - 2 * C.frameFaceWidth + 16;
  const panelWeightKg = (glassW / 1000) * (glassH / 1000) * 20 + 8; // 8mm xham (~20kg/m2) + ~8kg alumin

  // Logjika e bllokut të xhepit (me ose pa kanat mbulues Pivot & Slide)
  const totalPocketBlockWidth = input.hasCoverDoor
    ? Math.max(C.coverDoorMinWidth, glassCavityWidth + C.dividerThickness + C.coverPocketWidth + 36)
    : glassCavityWidth + 36; // +36mm për 2 faqet e jashtme 18mm

  const warning =
    protrusion > 0 && input.isPocketMode
      ? `Kanatet dalin ${Math.round(protrusion)}mm jashtë xhepit (${dPocketHint(W_p, C.pocketBackBuffer)}mm thellësi e nevojshme)`
      : null;

  // Rregulli i sigurisë anti-collision për kanatin e drurit (Pivot & Slide)
  const canCloseCoverDoor = input.openRatio >= 0.99 && protrusion === 0;

  // Llogaritja e kinematikës për secilin kanat i = 1..N
  const t = Math.max(0, Math.min(1, input.openRatio));
  const xNClosed = input.isPocketMode ? input.D_pocket - C.pocketTuckClosed : 10;
  const xOpenBase = input.isPocketMode ? C.pocketBackBuffer : 10;

  const kinematics: PanelKinematics[] = [];
  for (let i = 1; i <= chosenN; i += 1) {
    const xClosed = xNClosed + (chosenN - i) * (W_p - C.overlap);
    const xOpen = xOpenBase;
    const xCurrent = xClosed + t * (xOpen - xClosed);
    const zOffset = (i - 1) * trackPitch;
    kinematics.push({
      panelIndex: i,
      xClosed: Math.round(xClosed * 10) / 10,
      xOpen: Math.round(xOpen * 10) / 10,
      xCurrent: Math.round(xCurrent * 10) / 10,
      zOffset: Math.round(zOffset * 10) / 10,
    });
  }

  const totalTrackLength = input.isPocketMode ? input.D_pocket + input.L_clear : input.L_clear;

  return {
    N: chosenN,
    panelWidth: Math.round(W_p * 10) / 10,
    panelHeight: Math.round(H_p * 10) / 10,
    trackPitch,
    glassCavityWidth: Math.round(glassCavityWidth * 10) / 10,
    totalPocketBlockWidth: Math.round(totalPocketBlockWidth * 10) / 10,
    protrusion: Math.round(protrusion * 10) / 10,
    panelWeightKg: Math.round(panelWeightKg * 10) / 10,
    glassW: Math.round(glassW * 10) / 10,
    glassH: Math.round(glassH * 10) / 10,
    totalTrackLength: Math.round(totalTrackLength * 10) / 10,
    damperCount: chosenN * 2,
    warning,
    canCloseCoverDoor,
    kinematics,
  };
}

/**
 * Gjeneron Listën e Plotë të Prerjeve (BOM) për profilin 6063-T5, xhamin, shinat dhe pajisjet
 */
export function generateLinkageBom(
  input: LinkageDoorInput,
  solution: LinkageDoorSolution
): LinkageBomItem[] {
  const items: LinkageBomItem[] = [];

  // 1. Profilet e aluminit 20x40mm (6063-T5) me prerje 45°
  items.push({
    id: 'prof_vert',
    category: 'Profile',
    name: 'Profil Vertikal Alumini (Stiles)',
    description: 'Profil i hollë 20×40mm, alumin i eloksuar 6063-T5 me prerje qosheje 45°',
    quantity: solution.N * 2,
    unit: 'copë',
    dimensionsMm: `${solution.panelHeight} mm`,
    material: 'Alumin 6063-T5 (E zeze mat / Anthracite)',
  });

  items.push({
    id: 'prof_horiz',
    category: 'Profile',
    name: 'Profil Horizontal Alumini (Rails)',
    description: 'Profil horizontal i sipërm dhe i poshtëm 20×40mm me prerje qosheje 45°',
    quantity: solution.N * 2,
    unit: 'copë',
    dimensionsMm: `${solution.panelWidth} mm`,
    material: 'Alumin 6063-T5 (E zeze mat / Anthracite)',
  });

  // 2. Fletët e xhamit të temperuar 8mm
  items.push({
    id: 'glass_panels',
    category: 'Glass',
    name: 'Xham i Temperuar 8mm',
    description: 'Xham i sigurt transparent/fume me buzë të lëmuara (C-polishing) dhe përmasa ekzakte për kanal',
    quantity: solution.N,
    unit: 'fletë',
    dimensionsMm: `${solution.glassW} × ${solution.glassH} × 8 mm`,
    material: 'Xham i temperuar 8mm (Fume / Bronz / Qartë)',
  });

  // 3. Shina e tavanit me shumë kanale (Multi-track Top Rail)
  items.push({
    id: 'top_track',
    category: 'Track',
    name: `Shinë e Fshehur Tavani (${solution.N} kanale paralele)`,
    description: `Ekstrudim alumini për montim të fshehur në tavan me hapësirë pitch ${solution.trackPitch}mm`,
    quantity: 1,
    unit: 'profil',
    dimensionsMm: `${solution.totalTrackLength} mm gjatësi × ${solution.glassCavityWidth} mm gjerësi`,
    material: 'Alumin i Eloksuar E6/C0',
  });

  // 4. Mekanizmat dhe pajisjet mekanike
  items.push({
    id: 'dampers',
    category: 'Hardware',
    name: 'Amortizatorë Soft-Close & Soft-Open',
    description: 'Amortizatorë hidraulikë në skajet e shinës për ndalim të butë në hapje dhe mbyllje',
    quantity: solution.damperCount,
    unit: 'copë',
    dimensionsMm: 'Për peshë paneli deri 60 kg',
    material: 'Inox / Polimer teknik',
  });

  items.push({
    id: 'linkage_cables',
    category: 'Hardware',
    name: 'Mekanizëm Lidhës Teleskopik (Hidden Linkage Rig)',
    description: 'Sistem kabllor / shiritash të fshehur në shinë që tërheqin kanatet njëkohësisht me raport proporcional',
    quantity: solution.N - 1,
    unit: 'komplet',
    dimensionsMm: 'Standard për N-1 ndërveprime',
    material: 'Kabëll çeliku inox + kushineta bronzi',
  });

  items.push({
    id: 'anti_sway_wheels',
    category: 'Hardware',
    name: 'Rrota Udhëzuese të Poshtme (Anti-Sway Guides)',
    description: 'Rrota të fshehura me sustë poshtë çdo paneli për lëvizje pa lëkundje pa shinë në dysheme',
    quantity: solution.N * 2,
    unit: 'copë',
    dimensionsMm: 'Lartësi e rregullueshme 10–14 mm',
    material: 'Nailon / Kushinetë çeliku',
  });

  items.push({
    id: 'flush_handle',
    category: 'Hardware',
    name: 'Dorezë e Inkasuar Minimaliste',
    description: 'Dorezë e integruar rrafsh me profilin e përparmë të Panelit 1',
    quantity: 1,
    unit: 'copë',
    dimensionsMm: '300 mm gjatësi',
    material: 'Alumin me ngjyrë të njëjtë me kornizën',
  });

  // 5. Shiriti mbrojtës i dyshemesë
  if (input.hasFloorStrip) {
    items.push({
      id: 'floor_strip',
      category: 'Track',
      name: 'Shirit Mbrojtës Dyshemeje Rrafsh me Parketin',
      description: 'Shirit i hollë 0–0 me dyshemenë për mbrojtjen e parketit nën rrotat anti-sway',
      quantity: 1,
      unit: 'shirit',
      dimensionsMm: `${solution.totalTrackLength} mm gjatësi × ${solution.glassCavityWidth} mm gjerësi`,
      material: 'Inox i satinuar ose tunxh i veshur',
    });
  }

  // 6. Xhepi dhe ndarjet e drurit
  if (input.isPocketMode) {
    items.push({
      id: 'pocket_box',
      category: 'Pocket',
      name: 'Strukturë Karkase Xhepi (Wood/Drywall Pocket)',
      description: `Kuti akomoduese me thellësi ${input.D_pocket}mm dhe gjerësi blloku ${solution.totalPocketBlockWidth}mm`,
      quantity: 1,
      unit: 'komplet',
      dimensionsMm: `${input.D_pocket} thellësi × ${solution.totalPocketBlockWidth} gjerësi × ${input.H_opening} lartësi`,
      material: 'MDF 18mm / Panele të veshura druri',
    });

    if (input.hasCoverDoor) {
      items.push({
        id: 'cover_door_hardware',
        category: 'Hardware',
        name: 'Mekanizëm Pivot & Slide për Kanatin Mbulues',
        description: 'Mekanizëm xhepi me mentesha rrotulluese dhe tërheqëse (Salice Exedra Gravity / Hawa Concepta III)',
        quantity: 1,
        unit: 'komplet',
        dimensionsMm: 'Për derë druri deri 2700mm',
        material: 'Çelik dhe alumin inxhinierik',
      });
    }
  }

  return items;
}

/**
 * Eksporton Listën e Prerjes & Hardware (BOM) të Linkage Pocket Door në format CSV me mbrojtje ndaj formula-injection.
 */
export function exportLinkageBomToCsv(
  input: LinkageDoorInput,
  solution: LinkageDoorSolution,
  bomItems: LinkageBomItem[]
): string {
  const cell = (value: string | number | undefined) => {
    const str = String(value ?? '');
    return '"' + (/^\s*[=+@-]/.test(str) ? "'" + str : str).replaceAll('"', '""') + '"';
  };

  const lines: string[] = [];
  lines.push('3DPanel — Linkage Pocket Door (6063-T5) - Lista e Prerjes & Hardware (BOM)');
  lines.push(
    `L_clear: ${input.L_clear} mm, H_opening: ${input.H_opening} mm, N: ${solution.N} kanate, W_p: ${solution.panelWidth} mm, H_p: ${solution.panelHeight} mm, Gjatësia e Shinës: ${solution.totalTrackLength} mm`
  );
  lines.push('');
  lines.push('Nr,Kategoria,Artikulli,Përshkrimi,Përmasat (mm),Sasia,Njësia,Materiali');

  bomItems.forEach((item, idx) => {
    lines.push(
      [
        idx + 1,
        cell(item.category),
        cell(item.name),
        cell(item.description),
        cell(item.dimensionsMm ?? '-'),
        item.quantity,
        cell(item.unit),
        cell(item.material ?? '-'),
      ].join(',')
    );
  });

  return lines.join('\n');
}

/**
 * Gjeneron kodin MaxScript për 3ds Max me Parametric Controller (Dummy + Custom Attribute + Float_Script)
 */
export function generateMaxScriptEmitter(
  input: LinkageDoorInput,
  solution: LinkageDoorSolution
): string {
  const xClosedStr = `[${solution.kinematics.map((k) => k.xClosed).join(', ')}]`;
  const xOpenStr = `[${solution.kinematics.map((k) => k.xOpen).join(', ')}]`;
  const zOffsetsStr = `[${solution.kinematics.map((k) => k.zOffset).join(', ')}]`;

  return `--------------------------------------------------------------------------------
-- 3DPanel Linkage Pocket Door System - Parametric 3ds Max Rig
-- Gjeneruar automatikisht nga 3DPanel Solver
-- Parametrat: L_clear=${input.L_clear}mm, H_opening=${input.H_opening}mm, N=${solution.N} kanate, W_p=${solution.panelWidth}mm
--------------------------------------------------------------------------------

(
    -- 1. Pastrimi i objekteve të mëparshme nëse ekzistojnë
    delete ($LinkageSystem_* as array)
    
    -- 2. Krijimi i Dummy Kryesor me Custom Attribute
    local ctrlDummy = Dummy pos:[0, 0, ${input.H_opening}] name:"LinkageSystem_Ctrl" boxsize:[120, 120, 120]
    
    local ca = attributes LinkageControls (
        parameters main rollout:params (
            openRatio type:#float ui:spnOpen default:${Math.round(input.openRatio * 100)}
            coverDoorRatio type:#float ui:spnCover default:${Math.round(input.coverDoorRatio * 100)}
        )
        rollout params "Linkage Pocket Door" (
            group "Simulimi i Hapjes" (
                spinner spnOpen "Hapja e Xhamave (%)" range:[0, 100, ${Math.round(input.openRatio * 100)}] type:#float
                spinner spnCover "Derë Mbuluese Druri (%)" range:[0, 100, ${Math.round(input.coverDoorRatio * 100)}] type:#float
            )
            on params open do (
                format "Linkage Rig aktivizuar me N=% kanate.\\n" ${solution.N}
            )
        )
    )
    custAttributes.add ctrlDummy ca

    -- 3. Të dhënat kinematike të llogaritura nga Solver-i
    local N = ${solution.N}
    local panelW = ${solution.panelWidth}
    local panelH = ${solution.panelHeight}
    local xClosedArr = ${xClosedStr}
    local xOpenArr = ${xOpenStr}
    local zOffsets = ${zOffsetsStr}
    local panelsArray = #()

    -- 4. Krijimi i Kanateve parametrike (Profile alumini + Xham)
    for i = 1 to N do (
        local zPos = zOffsets[i]
        local xInit = xClosedArr[i]
        
        -- Paneli kryesor (Korniza e hollë)
        local p = Box name:("LinkageSystem_Panel_" + (i as string)) \\
            length:40 width:panelW height:panelH \\
            pos:[xInit, zPos, 12] \\
            wirecolor:(color 45 50 60)
            
        -- Xhami i brendshëm 8mm
        local g = Box name:("LinkageSystem_Glass_" + (i as string)) \\
            length:8 width:${solution.glassW} height:${solution.glassH} \\
            pos:[xInit + 12, zPos + 16, 28] \\
            wirecolor:(color 120 180 230)
        g.parent = p

        -- Lidhja parametrike me Float_Script në boshtin X
        local fc = float_script()
        fc.addTarget "t" ctrlDummy.LinkageControls[#openRatio]
        local xC = xClosedArr[i] as string
        local xO = xOpenArr[i] as string
        fc.setExpression (xC + " + (t / 100.0) * (" + xO + " - " + xC + ")")
        p.pos.controller.X_Position.controller = fc

        append panelsArray p
    )

    -- 5. Krijimi i Shinës së Fshehur në Tavan
    local topTrack = Box name:"LinkageSystem_TopTrack" \\
        length:${solution.glassCavityWidth} width:${solution.totalTrackLength} height:50 \\
        pos:[${solution.totalTrackLength / 2}, 0, ${input.H_opening - 25}] \\
        wirecolor:(color 70 75 85)

    -- 6. Xhepi i Mobiljes (Karkasa prej druri) + Derë Mbuluese Pivot & Slide
    ${
      input.isPocketMode
        ? `local pocketBox = Box name:"LinkageSystem_PocketCabinet" \\
        length:${solution.totalPocketBlockWidth} width:${input.D_pocket} height:${input.H_opening} \\
        pos:[${input.D_pocket / 2}, 0, ${input.H_opening / 2}] \\
        wirecolor:(color 140 115 85)`
        : `-- Modalitet pa xhep (folding interior)`
    }
    ${
      input.isPocketMode && input.hasCoverDoor
        ? `local coverW = ${solution.totalPocketBlockWidth}
    local coverDoor = Box name:"LinkageSystem_CoverDoor" \\
        length:20 width:coverW height:${input.H_opening - 10} \\
        pos:[${input.D_pocket + 10}, 0, ${(input.H_opening - 10) / 2}] \\
        wirecolor:(color 190 155 110)
    local fcCoverX = float_script()
    fcCoverX.addTarget "c" ctrlDummy.LinkageControls[#coverDoorRatio]
    fcCoverX.setExpression ("${input.D_pocket + 10} - (c / 100.0) * (${Math.round(input.D_pocket * 0.72)})")
    coverDoor.pos.controller.X_Position.controller = fcCoverX`
        : `-- Pa derë mbuluese Pivot & Slide`
    }

    format "Rig-u i Linkage Pocket Door u krijua me sukses! Zgjidh 'LinkageSystem_Ctrl' dhe lëviz spinner-in 'openRatio'.\\n"
)
`;
}

/**
 * Ndërton specifikimin kanonik të zgjidhur (`SolvedLinkageSpec`) nga TypeScript SSOT,
 * i gatshëm për konsumim të drejtpërdrejtë nga C# (.NET), 3ds Max ose sisteme të jashtme.
 */
export function buildSolvedLinkageSpec(
  input: LinkageDoorInput,
  solution: LinkageDoorSolution = solveLinkageSystem(input),
  bom: LinkageBomItem[] = generateLinkageBom(input, solution),
  generatedAt: string = new Date().toISOString(),
  viewportState?: { doorsOpen?: boolean; doorsHidden?: boolean }
): SolvedLinkageSpec {
  const doorsHidden = Boolean(viewportState?.doorsHidden);
  const doorsOpen = !doorsHidden && (viewportState?.doorsOpen ?? input.openRatio > 0.1);
  return {
    schema: LINKAGE_SPEC_SCHEMA,
    units: 'mm',
    generatedAt,
    constants: SYSTEM_CONSTANTS,
    input,
    solution,
    bom,
    viewportState: {
      doorsOpen,
      doorsHidden,
    },
  };
}

export function exportSolvedLinkageSpecJson(
  input: LinkageDoorInput,
  solution: LinkageDoorSolution = solveLinkageSystem(input),
  bom: LinkageBomItem[] = generateLinkageBom(input, solution),
  generatedAt: string = new Date().toISOString(),
  viewportState?: { doorsOpen?: boolean; doorsHidden?: boolean }
): string {
  return JSON.stringify(
    buildSolvedLinkageSpec(input, solution, bom, generatedAt, viewportState),
    null,
    2
  );
}

/**
 * Gjeneron kontratën dhe ngarkuesin JSON në gjuhën C# (.NET) që konsumon direkt
 * `SolvedLinkageSpec` nga TypeScript SSOT — pa dubluar formulat matematikore në C#.
 */
export function generateCSharpModelCode(
  input: LinkageDoorInput,
  solution: LinkageDoorSolution = solveLinkageSystem(input),
  bom: LinkageBomItem[] = generateLinkageBom(input, solution),
  viewportState?: { doorsOpen?: boolean; doorsHidden?: boolean }
): string {
  const solvedJson = exportSolvedLinkageSpecJson(
    input,
    solution,
    bom,
    new Date().toISOString(),
    viewportState
  );
  const escapedJson = solvedJson.replace(/"""+/g, '""');

  return `//------------------------------------------------------------------------------
// <auto-generated>
//     Ky kod është gjeneruar nga 3DPanel Linkage Pocket Door Engine (SSOT Consumer).
//     Logjika matematikore jeton vetëm në TypeScript (linkageDoorSolver.ts).
//     C# deserializon direkt JSON-in e zgjidhur: "${LINKAGE_SPEC_SCHEMA}".
// </auto-generated>
//------------------------------------------------------------------------------

using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Panel3D.Core.Doors
{
    public sealed class SystemConstantsData
    {
        public double FrameFaceWidth { get; set; }
        public double FrameDepth { get; set; }
        public double InterPanelGap { get; set; }
        public double SidePocketClearance { get; set; }
        public double Overlap { get; set; }
        public double PocketTuckClosed { get; set; }
        public double ClosingJambGap { get; set; }
        public double PocketBackBuffer { get; set; }
        public double TopTrackRecess { get; set; }
        public double BottomWheelGap { get; set; }
        public double GlassThickness { get; set; }
        public double MinPanelWidth { get; set; }
        public double MaxPanelWidth { get; set; }
        public double CoverDoorMinWidth { get; set; }
        public double CoverPocketWidth { get; set; }
        public double DividerThickness { get; set; }
    }

    public sealed class LinkageDoorInput
    {
        [JsonPropertyName("L_clear")]
        public double LClear { get; set; }

        [JsonPropertyName("H_opening")]
        public double HOpening { get; set; }

        [JsonPropertyName("isPocketMode")]
        public bool IsPocketMode { get; set; }

        [JsonPropertyName("D_pocket")]
        public double DPocket { get; set; }

        [JsonPropertyName("hideFullyInPocket")]
        public bool HideFullyInPocket { get; set; }

        [JsonPropertyName("panelCountMode")]
        public JsonElement PanelCountMode { get; set; }

        [JsonPropertyName("hasCoverDoor")]
        public bool HasCoverDoor { get; set; }

        [JsonPropertyName("hasFloorStrip")]
        public bool HasFloorStrip { get; set; }

        [JsonPropertyName("openRatio")]
        public double OpenRatio { get; set; }

        [JsonPropertyName("coverDoorRatio")]
        public double CoverDoorRatio { get; set; }
    }

    public sealed class PanelKinematics
    {
        public int PanelIndex { get; set; }
        public double XClosed { get; set; }
        public double XOpen { get; set; }
        public double XCurrent { get; set; }
        public double ZOffset { get; set; }
    }

    public sealed class LinkageDoorSolution
    {
        public int N { get; set; }
        public double PanelWidth { get; set; }
        public double PanelHeight { get; set; }
        public double TrackPitch { get; set; }
        public double GlassCavityWidth { get; set; }
        public double TotalPocketBlockWidth { get; set; }
        public double Protrusion { get; set; }
        public double PanelWeightKg { get; set; }
        public double GlassW { get; set; }
        public double GlassH { get; set; }
        public double TotalTrackLength { get; set; }
        public int DamperCount { get; set; }
        public string? Warning { get; set; }
        public bool CanCloseCoverDoor { get; set; }
        public List<PanelKinematics> Kinematics { get; set; } = new List<PanelKinematics>();
    }

    public sealed class LinkageBomItem
    {
        public string Id { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public int Quantity { get; set; }
        public string Unit { get; set; } = string.Empty;
        public string? DimensionsMm { get; set; }
        public string? Material { get; set; }
    }

    public sealed class SolvedLinkageSpec
    {
        public string Schema { get; set; } = string.Empty;
        public string Units { get; set; } = "mm";
        public string GeneratedAt { get; set; } = string.Empty;
        public SystemConstantsData Constants { get; set; } = new SystemConstantsData();
        public LinkageDoorInput Input { get; set; } = new LinkageDoorInput();
        public LinkageDoorSolution Solution { get; set; } = new LinkageDoorSolution();
        public List<LinkageBomItem> Bom { get; set; } = new List<LinkageBomItem>();
    }

    public static class LinkageDoorSpecLoader
    {
        public const string ExpectedSchema = "${LINKAGE_SPEC_SCHEMA}";

        private static readonly JsonSerializerOptions JsonOptions = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true
        };

        /// <summary>
        /// Snapshot JSON i zgjidhur nga TypeScript SSOT (${input.L_clear}x${input.H_opening}mm, N=${solution.N}, W_p=${solution.panelWidth}mm).
        /// </summary>
        public const string CurrentSolvedSpecJson = """
${escapedJson}
""";

        public static SolvedLinkageSpec FromJson(string json)
        {
            var spec = JsonSerializer.Deserialize<SolvedLinkageSpec>(json, JsonOptions)
                ?? throw new InvalidOperationException("Specifikimi JSON i Linkage Pocket Door është i zbrazët ose i pavlefshëm.");
            Validate(spec);
            return spec;
        }

        public static SolvedLinkageSpec LoadEmbeddedSpec() => FromJson(CurrentSolvedSpecJson);

        public static void Validate(SolvedLinkageSpec spec)
        {
            if (!string.Equals(spec.Schema, ExpectedSchema, StringComparison.Ordinal))
                throw new InvalidOperationException($"Skema e pritur ishte '{ExpectedSchema}', por u mor '{spec.Schema}'.");
            if (!string.Equals(spec.Units, "mm", StringComparison.Ordinal))
                throw new InvalidOperationException($"Njësia e pritur është 'mm', por u mor '{spec.Units}'.");
            if (spec.Solution.Kinematics.Count != spec.Solution.N)
                throw new InvalidOperationException("Numri i paneleve në kinematikë nuk përputhet me N.");
        }
    }
}
`;
}


/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LinkageDoorInput {
  L_clear: number;           // Distanca e lirë që mbyllet (mm) - p.sh. 2500
  H_opening: number;         // Lartësia dysheme-tavan (mm) - p.sh. 2700
  isPocketMode: boolean;     // true = futet në xhep druri/muri; false = paloset brenda hapësirës
  D_pocket: number;          // Thellësia e xhepit (mm) - p.sh. 700 (nëse isPocketMode = true)
  hideFullyInPocket: boolean;// Detyron zgjedhjen e N që kanatet të fshihen 100%
  panelCountMode: 'AUTO' | 2 | 3 | 4;
  hasCoverDoor: boolean;     // Kanati "Pivot & Slide" i Fazës 1/2 (Salice/Hawa)
  hasFloorStrip: boolean;    // Shiriti mbrojtës rrafsh me parketin
  openRatio: number;         // 0.0 (mbyllur) -> 1.0 (hapur plotësisht)
  coverDoorRatio: number;    // 0.0 (mbyllur para xhepit) -> 1.0 (futur brenda kanalit)
}

export const SYSTEM_CONSTANTS = {
  frameFaceWidth: 20,        // Gjerësia ballore e profilit alumin (mm)
  frameDepth: 40,            // Trashësia e kanatit (mm)
  interPanelGap: 6,          // Hapësira mes kanateve paralele (mm) -> trackPitch = 46mm
  sidePocketClearance: 10,   // Toleranca majtas/djathtas brenda xhepit (mm)
  overlap: 20,               // Mbivendosja mes kanateve kur janë mbyllur (mm)
  pocketTuckClosed: 30,      // Sa mm rri brenda grykës së xhepit kanati i fundit kur mbyllet
  closingJambGap: 10,        // Toleranca te kolona/muri pritës (mm)
  pocketBackBuffer: 25,      // Hapësira në fund të xhepit për amortizator/gomë (mm)
  topTrackRecess: 50,        // Lartësia e shinës së fshehur në tavan (mm)
  bottomWheelGap: 12,        // Hapësira poshtë kanatit për rrotën anti-sway (mm)
  glassThickness: 8,         // Xham i temperuar 8mm
  minPanelWidth: 550,        // Minimumi ergonomik/mekanik (mm)
  maxPanelWidth: 1050,       // Maksimumi për profilin e hollë & amortizatorin (mm)
  coverDoorMinWidth: 300,    // Salice Exedra Gravity min 300mm (Hawa Concepta III = 350mm)
  coverPocketWidth: 60,      // Kanali i veçantë për mekanizmin pivot & slide (mm)
  dividerThickness: 18,      // Faqja ndarëse MDF/dru mes dy zgavrave (mm)
} as const;

export interface PanelKinematics {
  panelIndex: number;        // 1 = front with handle, N = deepest near pocket
  xClosed: number;           // mm from back of pocket
  xOpen: number;             // mm from back of pocket
  xCurrent: number;          // mm at current openRatio
  zOffset: number;           // mm along parallel track pitch
}

export interface LinkageDoorSolution {
  N: 2 | 3 | 4;
  panelWidth: number;        // W_p (mm)
  panelHeight: number;       // H_p (mm)
  trackPitch: number;        // mm (46mm)
  glassCavityWidth: number;  // mm
  totalPocketBlockWidth: number; // mm
  protrusion: number;        // mm (sa del jashtë xhepit nëse nuk nxë plotësisht)
  panelWeightKg: number;     // kg
  glassW: number;            // mm
  glassH: number;            // mm
  totalTrackLength: number;  // mm
  damperCount: number;       // 2 * N
  warning: string | null;
  canCloseCoverDoor: boolean;// true vetëm nëse openRatio >= 0.99 && protrusion == 0
  kinematics: PanelKinematics[];
}

export interface LinkageBomItem {
  id: string;
  category: 'Profile' | 'Glass' | 'Hardware' | 'Track' | 'Pocket';
  name: string;
  description: string;
  quantity: number;
  unit: string;
  dimensionsMm?: string;
  material?: string;
}

export const LINKAGE_SPEC_SCHEMA = '3dpanel.linkage.spec.v1' as const;

export interface SolvedLinkageSpec {
  schema: typeof LINKAGE_SPEC_SCHEMA;
  units: 'mm';
  generatedAt: string;
  constants: typeof SYSTEM_CONSTANTS;
  input: LinkageDoorInput;
  solution: LinkageDoorSolution;
  bom: LinkageBomItem[];
  viewportState?: {
    doorsOpen: boolean;
    doorsHidden: boolean;
  };
}

/**
 * Konverton milimetra në centimetra për modulet/fushat që kërkojnë cm.
 */
export function toCentimeters(mm: number): number {
  return Math.round((mm / 10) * 10) / 10;
}

/**
 * Konverton centimetra në milimetra për saktësinë inxhinierike të dyerve teleskopike.
 */
export function toMillimeters(cm: number): number {
  return Math.round(cm * 10);
}



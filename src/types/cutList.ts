/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface EdgeBandingSidesMm {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * Pjesë kanonike paneli e gatshme për prerje dhe nesting në fletë të mëdha.
 * Operon strikt në milimetra (mm).
 */
export interface CuttablePanelPart {
  id: string;
  moduleId: string;
  moduleLabel: string;
  partName: string;
  lengthMm: number;
  widthMm: number;
  /** Dimensionet finale pas kantimit; plotësohen kur FactoryProfile kërkon zbritje. */
  finishedLengthMm?: number;
  finishedWidthMm?: number;
  thicknessMm: number;
  materialKey: string;
  grainLocked: boolean;
  edgeBandingMm: EdgeBandingSidesMm;
  cncOperation?: string;
  notes?: string;
  quantity: number;
}

/**
 * Mbishkrim manual (override) nga përdoruesi për një panel specifik.
 */
export interface PanelOverride {
  grainLocked?: boolean;
  materialKey?: string;
  edgeBandingMm?: EdgeBandingSidesMm;
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-1 — Detyra 1.3: Validimi LRGX (`LRGX_OpeningValidation` & `LRGX_Validate` në 0.6).
 * Ruan rregullat identike me MaxScript: >= 5 cm nga qoshet (ose wallThickness), kufijtë miter,
 * >= 5 cm midis hapjeve, prag 0 për dyert/harqet, hapësira >= 220 cm për shkallët
 * dhe verifikimi i shkallëve + sheshpushimit brenda konturit të brendshëm.
 */

import type { LrgxOpening, LrgxPoint2D, LrgxSettings } from '../../types/lrgx';
import {
  LRGX_TOL_CM,
  lrgxInsideContour,
  lrgxOffset,
  lrgxStairData,
  lrgxValidatePolygon,
} from './lrgxMath';

const MIN_GAP_CM = 5.0;
const MIN_STAIR_HEADROOM_CM = 220.0;

export interface LrgxValidationResult {
  valid: boolean;
  errors: string[];
}

export interface LrgxMiterLimits {
  startLimit: number;
  endLimit: number;
}

/** Validon një hapje të vetme kundrejt murit, kufijve miter dhe hapjeve të tjera në të njëjtin mur. */
export function lrgxOpeningValidation(
  opening: LrgxOpening,
  wallLength: number,
  wallHeight: number,
  otherOpeningsOnSameWall: LrgxOpening[],
  wallThickness = 20,
  miterLimits?: LrgxMiterLimits
): string | null {
  if (wallLength <= 0) {
    return 'Muri i zgjedhur nuk ka gjatësi të vlefshme.';
  }
  if (opening.width <= MIN_GAP_CM || opening.height <= MIN_GAP_CM || opening.sillHeight < 0) {
    return 'Dimensionet e hapjes duhet të jenë pozitive (> 5 cm) dhe pragu jo-negativ.';
  }
  if (opening.type !== 'Window' && Math.abs(opening.sillHeight) > LRGX_TOL_CM) {
    return 'Dyert, dyert rrëshqitëse dhe harqet duhet të kenë lartësi pragu (sillHeight) të barabartë me 0 cm.';
  }
  if (opening.sillHeight + opening.height > wallHeight - MIN_GAP_CM) {
    return 'Pragu plus lartësia e hapjes tejkalojnë lartësinë e murit.';
  }
  if (opening.doorOpenPercent < 0 || opening.doorOpenPercent > 100) {
    return 'Përqindja e hapjes së kanatës (doorOpenPercent) duhet të jetë midis 0 dhe 100.';
  }
  if (opening.hinge !== undefined && opening.hinge !== 1 && opening.hinge !== 2) {
    return 'Mentesha (hinge) duhet të jetë 1 (majtas) ose 2 (djathtas).';
  }
  if (opening.type === 'SlidingDoor') {
    const panels = opening.panels ?? 2;
    if (panels < 2 || panels > 4) {
      return 'Dyert rrëshqitëse mbështesin 2, 3 ose 4 panele.';
    }
  }
  if (opening.type === 'Arch') {
    const rise = opening.archRise ?? 30;
    const segs = opening.archSegments ?? 16;
    if (rise <= 0 || rise > opening.width * 0.5 || rise >= opening.height || segs < 4 || segs > 64) {
      return 'Parametrat e harkut janë të pavlefshëm (archRise <= width/2 dhe < height, archSegments 4..64).';
    }
  }
  if (opening.entrance && opening.type === 'Window') {
    return 'Shkallët e hyrjes nuk mund të lidhen me një dritare.';
  }

  const center = (opening.centerPercent / 100) * wallLength;
  const left = center - opening.width * 0.5;
  const right = center + opening.width * 0.5;
  const margin = Math.max(MIN_GAP_CM, wallThickness);

  if (left < margin || right > wallLength - margin) {
    return `Hapja është shumë pranë qoshes së murit (duhet të paktën ${margin} cm).`;
  }

  if (miterLimits) {
    if (left < miterLimits.startLimit + MIN_GAP_CM || right > miterLimits.endLimit - MIN_GAP_CM) {
      return 'Hapja pritet me qoshen miter. Largojeni nga qoshja.';
    }
  }

  const opLevel = opening.level ?? 0;
  for (const other of otherOpeningsOnSameWall) {
    if (other.id === opening.id) continue;
    const otherLevel = other.level ?? 0;
    if (opLevel === 0 || otherLevel === 0 || opLevel === otherLevel) {
      const dist = Math.abs(((opening.centerPercent - other.centerPercent) * wallLength) / 100);
      if (dist < (opening.width + other.width) * 0.5 + MIN_GAP_CM) {
        return `Hapjet në të njëjtin mur mbivendosen ose lënë më pak se ${MIN_GAP_CM} cm distancë.`;
      }
    }
  }

  return null;
}

/** Validon të gjithë konfigurimin LRGX (`LRGX_Validate` në 0.6). */
export function lrgxValidate(settings: LrgxSettings): LrgxValidationResult {
  const errors: string[] = [];

  if (settings.wallHeight <= 0 || settings.wallThickness <= 0 || settings.wallThickness >= settings.wallHeight) {
    errors.push('Lartësia e murit duhet të tejkalojë trashësinë pozitive të murit.');
  }
  if (settings.stories < 1 || settings.stories > 20 || !Number.isInteger(settings.stories)) {
    errors.push('Numri i kateve duhet të jetë numër i plotë midis 1 dhe 20.');
  }
  if (settings.floorThickness <= 0 || settings.ceilingThickness <= 0 || settings.roofThickness <= 0) {
    errors.push('Trashësitë e soletave (floor, ceiling, roof) duhet të jenë pozitive.');
  }
  if (settings.addCeilings && settings.ceilingThickness >= settings.wallHeight) {
    errors.push('Trashësia e tavanit të varur tejkalon lartësinë e murit.');
  }
  if (settings.roof < 1 || settings.roof > 5 || settings.overhang < 0 || settings.pitch < 1 || settings.pitch > 70) {
    errors.push('Parametra të pavlefshëm të çatisë (roof 1..5, overhang >= 0, pitch 1..70).');
  }
  if (settings.addChimney && (settings.roof === 1 || settings.chimneySize <= 0 || settings.chimneyHeight <= 0)) {
    errors.push('Oxhaku kërkon çati dhe dimensione pozitive.');
  }
  if (settings.chimneyX < 0 || settings.chimneyX > 100 || settings.chimneyY < 0 || settings.chimneyY > 100) {
    errors.push('Pozicioni i oxhakut (chimneyX, chimneyY) duhet të jetë midis 0 dhe 100%.');
  }
  if (
    (settings.skirting && (settings.skirtingHeight <= 0 || settings.skirtingHeight >= settings.wallHeight)) ||
    (settings.crown && (settings.crownHeight <= 0 || settings.crownHeight >= settings.wallHeight)) ||
    settings.trimDepth <= 0
  ) {
    errors.push('Dimensione të pavlefshme të plintave/kornizave.');
  }

  const polyCheck = lrgxValidatePolygon(settings.outline);
  if (!polyCheck.ok && polyCheck.error) {
    errors.push(polyCheck.error);
  }

  let offsetResult: { inner: LrgxPoint2D[]; outer: LrgxPoint2D[] } | null = null;
  if (polyCheck.ok && settings.wallThickness > 0) {
    try {
      offsetResult = lrgxOffset(settings.outline, settings.wallThickness);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : 'Gabim gjatë llogaritjes së offset-it të mureve.');
    }
  }

  const n = settings.outline.length;
  if (n >= 3) {
    for (const op of settings.openings) {
      if (op.wallIndex < 0 || op.wallIndex >= n) {
        errors.push(`Hapja '${op.id}' ka wallIndex të pavlefshëm (${op.wallIndex}).`);
        continue;
      }
      const opLevel = op.level ?? 0;
      if (opLevel < 0 || opLevel > settings.stories) {
        errors.push(`Hapja '${op.id}' i referohet një kati të pavlefshëm (${opLevel}).`);
        continue;
      }
      const p1 = settings.outline[op.wallIndex];
      const p2 = settings.outline[(op.wallIndex + 1) % n];
      const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      let miterLimits: LrgxMiterLimits | undefined;
      if (offsetResult && segLen > 0) {
        const j = (op.wallIndex + 1) % n;
        const ux = (p2.x - p1.x) / segLen;
        const uy = (p2.y - p1.y) / segLen;
        const inI = offsetResult.inner[op.wallIndex];
        const outI = offsetResult.outer[op.wallIndex];
        const inJ = offsetResult.inner[j];
        const outJ = offsetResult.outer[j];
        miterLimits = {
          startLimit: Math.max((inI.x - p1.x) * ux + (inI.y - p1.y) * uy, (outI.x - p1.x) * ux + (outI.y - p1.y) * uy),
          endLimit: Math.min((inJ.x - p1.x) * ux + (inJ.y - p1.y) * uy, (outJ.x - p1.x) * ux + (outJ.y - p1.y) * uy),
        };
      }
      const peers = settings.openings.filter((o) => o.wallIndex === op.wallIndex);
      const opErr = lrgxOpeningValidation(
        op,
        segLen,
        settings.wallHeight,
        peers,
        settings.wallThickness,
        miterLimits
      );
      if (opErr) errors.push(`${op.id}: ${opErr}`);
    }
  }

  if (settings.stairs) {
    if (
      settings.stories < 2 ||
      !settings.floors ||
      settings.stairSteps < 2 ||
      settings.stairSteps > 80 ||
      settings.stairRun <= 0 ||
      settings.stairWidth <= 0 ||
      settings.railHeight <= 0
    ) {
      errors.push('Shkallët kërkojnë 2+ kate, soleta aktive dhe dimensione pozitive (stairSteps 2..80).');
    } else if (settings.wallHeight + settings.floorThickness < MIN_STAIR_HEADROOM_CM) {
      errors.push('Hapësira vertikale kat-më-kat është nën 220 cm për shkallët.');
    } else if (settings.stairOffset < settings.stairWidth) {
      errors.push('stairOffset duhet të jetë të paktën sa gjerësia e shkallëve (stairWidth) për sheshpushimin e poshtëm.');
    } else if (polyCheck.ok && offsetResult) {
      const stair = lrgxStairData(settings, 0);
      if (!stair) {
        errors.push('Nuk mund të llogaritet gjeometria e shkallëve.');
      } else {
        if (
          !lrgxInsideContour(offsetResult.inner, stair.hole) ||
          !lrgxInsideContour(offsetResult.inner, stair.landing)
        ) {
          errors.push('Shkallët ose sheshpushimi i sipërm dalin jashtë konturit të brendshëm të ndërtesës.');
        }
        const p1 = settings.outline[stair.wallIndex];
        const p2 = settings.outline[(stair.wallIndex + 1) % n];
        const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const colliding = settings.openings.some((op) => {
          if (op.wallIndex !== stair.wallIndex) return false;
          return Math.abs(((op.centerPercent - 50) * segLen) / 100) < op.width * 0.5 + settings.stairWidth * 0.5;
        });
        if (colliding) {
          errors.push('Një hapje në murin e shkallëve përplaset me sheshpushimin e shkallëve.');
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Sprint LRGX-1 — Detyra 1.4: Teste unitare për motorin matematikor dhe validimin LRGX 0.6.
 */

import { describe, expect, it } from 'vitest';
import {
  createDefaultLrgxSettings,
  createLShapeOutline,
  createRectangleOutline,
  createUShapeOutline,
  type LrgxOpening,
} from '../src/types/lrgx';
import {
  lrgxArea,
  lrgxGetBounds,
  lrgxInside,
  lrgxInsideContour,
  lrgxOffset,
  lrgxRoofBasis,
  lrgxRoofZ,
  lrgxStairData,
  lrgxValidatePolygon,
  lrgxWallSubdivide,
} from '../src/engine/lrgx/lrgxMath';
import { lrgxOpeningValidation, lrgxValidate } from '../src/engine/lrgx/lrgxValidation';

describe('LRGX 0.6 Presets & Area', () => {
  it('krijon konturet bazë Rectangle (4), L-Shape (6) dhe U-Shape (8)', () => {
    expect(createRectangleOutline(500, 400)).toHaveLength(4);
    expect(createLShapeOutline()).toHaveLength(6);
    expect(createUShapeOutline()).toHaveLength(8);
  });

  it('llogarit sipërfaqen pozitive për CCW dhe negative për CW', () => {
    const rectCCW = createRectangleOutline(500, 400);
    expect(lrgxArea(rectCCW)).toBeCloseTo(200_000, 3);

    const rectCW = [...rectCCW].reverse();
    expect(lrgxArea(rectCW)).toBeCloseTo(-200_000, 3);
    expect(lrgxArea([{ x: 0, y: 0 }, { x: 100, y: 0 }])).toBe(0);
  });

  it('llogarit sipërfaqen e saktë për L-Shape', () => {
    // 600x500 minus (300 x 250) = 300,000 - 75,000 = 225,000 cm^2
    const lShape = createLShapeOutline(600, 500, 300, 250);
    expect(lrgxArea(lShape)).toBeCloseTo(225_000, 3);
  });
});

describe('LRGX 0.6 Polygon Validation', () => {
  it('pranon Rectangle, L-Shape dhe U-Shape të vlefshme', () => {
    expect(lrgxValidatePolygon(createRectangleOutline(500, 400)).ok).toBe(true);
    expect(lrgxValidatePolygon(createLShapeOutline()).ok).toBe(true);
    expect(lrgxValidatePolygon(createUShapeOutline()).ok).toBe(true);
  });

  it('refuzon më pak se 3 pika dhe mbi 256 segmente', () => {
    expect(lrgxValidatePolygon([{ x: 0, y: 0 }, { x: 100, y: 0 }]).ok).toBe(false);
    const many = Array.from({ length: 257 }, (_, i) => {
      const a = (i / 257) * Math.PI * 2;
      return { x: Math.cos(a) * 500, y: Math.sin(a) * 500, z: 0 };
    });
    expect(lrgxValidatePolygon(many).ok).toBe(false);
  });

  it('refuzon kontur jo-horizontal në Z', () => {
    const pts = createRectangleOutline(500, 400);
    pts[2].z = 10;
    expect(lrgxValidatePolygon(pts).ok).toBe(false);
  });

  it('refuzon brinjë me gjatësi zero dhe kulme kolineare', () => {
    expect(
      lrgxValidatePolygon([
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 200, y: 0 },
        { x: 200, y: 200 },
      ]).ok
    ).toBe(false);

    expect(
      lrgxValidatePolygon([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 200, y: 0 },
        { x: 200, y: 200 },
        { x: 0, y: 200 },
      ]).ok
    ).toBe(false);
  });

  it('refuzon poligonin vetë-prerës (bowtie)', () => {
    const bowtie = [
      { x: 0, y: 0 },
      { x: 200, y: 200 },
      { x: 200, y: 0 },
      { x: 0, y: 200 },
    ];
    expect(lrgxValidatePolygon(bowtie).ok).toBe(false);
  });
});

describe('LRGX 0.6 Miter Offset', () => {
  it('llogarit saktë inner (+t/2) dhe outer (-t/2) për drejtkëndëshin CCW', () => {
    const rect = createRectangleOutline(500, 400);
    const res = lrgxOffset(rect, 20);
    expect(res.areaSign).toBe(1);

    const inBounds = lrgxGetBounds(res.inner)!;
    const outBounds = lrgxGetBounds(res.outer)!;
    expect(inBounds.maxX - inBounds.minX).toBeCloseTo(480, 3);
    expect(inBounds.maxY - inBounds.minY).toBeCloseTo(380, 3);
    expect(outBounds.maxX - outBounds.minX).toBeCloseTo(520, 3);
    expect(outBounds.maxY - outBounds.minY).toBeCloseTo(420, 3);
  });

  it('ruan orientimin dhe dimensionet e sakta edhe për kontur CW', () => {
    const rectCW = [...createRectangleOutline(500, 400)].reverse();
    const res = lrgxOffset(rectCW, 20);
    expect(res.areaSign).toBe(-1);
    expect(Math.abs(lrgxArea(res.inner))).toBeCloseTo(480 * 380, 1);
    expect(Math.abs(lrgxArea(res.outer))).toBeCloseTo(520 * 420, 1);
  });

  it('hedh gabim kur këndi i mprehtë tejkalon kufirin miter', () => {
    // Trekëndësh shumë i ngushtë me kënd të mprehtë (< 5 gradë)
    const sharp = [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 20 },
    ];
    expect(() => lrgxOffset(sharp, 20)).toThrow();
  });

  it('hedh gabim kur trashësia e murit e shemb konturin', () => {
    const small = createRectangleOutline(100, 100);
    expect(() => lrgxOffset(small, 120)).toThrow();
  });
});

describe('LRGX 0.6 Point-in-Polygon & InsideContour', () => {
  const room = createRectangleOutline(500, 400);

  it('kontrollon saktë lrgxInside për pika brenda dhe jashtë', () => {
    expect(lrgxInside({ x: 0, y: 0 }, room)).toBe(true);
    expect(lrgxInside({ x: 240, y: 190 }, room)).toBe(true);
    expect(lrgxInside({ x: 260, y: 0 }, room)).toBe(false);
    expect(lrgxInside({ x: 0, y: -250 }, room)).toBe(false);
  });

  it('kontrollon lrgxInsideContour duke përfshirë prerjen e brinjëve në L-Shape', () => {
    const lRoom = createLShapeOutline(600, 500, 300, 250);
    // Kjo zonë ndodhet në krahun e poshtëm (brenda)
    const insideRect = [
      { x: 50, y: 50 },
      { x: 200, y: 50 },
      { x: 200, y: 200 },
      { x: 50, y: 200 },
    ];
    expect(lrgxInsideContour(lRoom, insideRect)).toBe(true);

    // Kjo zonë ka kulme jashtë/ose pret qoshen e brendshme
    const crossingRect = [
      { x: 250, y: 100 },
      { x: 450, y: 100 },
      { x: 450, y: 350 },
      { x: 250, y: 350 },
    ];
    expect(lrgxInsideContour(lRoom, crossingRect)).toBe(false);
  });
});

describe('LRGX 0.6 Wall Grid Subdivision (xs/zs)', () => {
  it('krijon 1 qelizë të plotë kur muri nuk ka hapje', () => {
    const grid = lrgxWallSubdivide(0, { x: 0, y: 0 }, { x: 500, y: 0 }, 270, []);
    expect(grid.xs).toEqual([0, 500]);
    expect(grid.zs).toEqual([0, 270]);
    expect(grid.cells).toHaveLength(1);
    expect(grid.cells[0].solid).toBe(true);
  });

  it('ndan murin në 3x3 qeliza me 1 boshllëk për dritare', () => {
    const win: LrgxOpening = {
      id: 'w1',
      wallIndex: 0,
      type: 'Window',
      centerPercent: 50,
      width: 120,
      height: 110,
      sillHeight: 90,
      doorOpenPercent: 0,
    };
    const grid = lrgxWallSubdivide(0, { x: 0, y: 0 }, { x: 500, y: 0 }, 270, [win]);
    expect(grid.xs).toEqual([0, 190, 310, 500]);
    expect(grid.zs).toEqual([0, 90, 200, 270]);
    expect(grid.cells).toHaveLength(9);
    expect(grid.cells.filter((c) => !c.solid)).toHaveLength(1);
    expect(grid.cells.filter((c) => c.solid)).toHaveLength(8);
  });

  it('ndan murin në 3x2 qeliza me 1 boshllëk për derë (sill = 0)', () => {
    const door: LrgxOpening = {
      id: 'd1',
      wallIndex: 0,
      type: 'Door',
      centerPercent: 50,
      width: 100,
      height: 210,
      sillHeight: 0,
      doorOpenPercent: 30,
    };
    const grid = lrgxWallSubdivide(0, { x: 0, y: 0 }, { x: 400, y: 0 }, 270, [door]);
    expect(grid.xs).toEqual([0, 150, 250, 400]);
    expect(grid.zs).toEqual([0, 210, 270]);
    expect(grid.cells).toHaveLength(6);
    expect(grid.cells.filter((c) => !c.solid)).toHaveLength(1);
  });
});

describe('LRGX 0.6 StairData & RoofZ', () => {
  it('kthen null kur shkallët janë të çaktivizuara ose ka vetëm 1 kat', () => {
    const s1 = createDefaultLrgxSettings({ stairs: false, stories: 2 });
    expect(lrgxStairData(s1)).toBeNull();

    const s2 = createDefaultLrgxSettings({ stairs: true, stories: 1 });
    expect(lrgxStairData(s2)).toBeNull();
  });

  it('llogarit shkallët, vrimën e soletës dhe sheshpushimin me stairOffset', () => {
    const s = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 700),
      stories: 2,
      stairs: true,
      stairWall: 0,
      stairWidth: 100,
      stairRun: 300,
      stairSteps: 15,
      stairOffset: 100,
      wallHeight: 285,
      floorThickness: 15,
    });
    const data = lrgxStairData(s, 0);
    expect(data).not.toBeNull();
    expect(data!.steps).toHaveLength(15);
    expect(data!.treadDepth).toBeCloseTo(20, 3);
    expect(data!.riserHeight).toBeCloseTo(20, 3);
    expect(data!.hole).toHaveLength(4);
    expect(data!.landing).toHaveLength(4);

    // Muri 0 është y = -350 (nga -400 te +400), inward = +Y.
    // wallThickness/2 + stairOffset = 10 + 100 = 110 => start.y = -350 + 110 = -240
    expect(data!.start.x).toBeCloseTo(0, 3);
    expect(data!.start.y).toBeCloseTo(-240, 3);
  });

  it('llogarit LRGX_RoofZ për Flat, Shed dhe Gable + ridge90', () => {
    const rect = createRectangleOutline(600, 400);
    const { outer } = lrgxOffset(rect, 20);
    // wallTop = 270
    const sFlat = createDefaultLrgxSettings({ outline: rect, roof: 2, stories: 1, wallHeight: 270 });
    const bFlat = lrgxRoofBasis(rect, sFlat, outer);
    expect(lrgxRoofZ(0, 0, bFlat, sFlat)).toBeCloseTo(270, 3);

    const sShed = createDefaultLrgxSettings({ outline: rect, roof: 3, pitch: 45, overhang: 0, wallThickness: 20 });
    const bShed = lrgxRoofBasis(rect, sShed, outer);
    // outer minY = -210, maxY = +210 -> span = 420 cm. Me pitch=45° (tan=1), në y=-210 është 270, në y=+210 është 270+420=690
    expect(lrgxRoofZ(0, -210, bShed, sShed)).toBeCloseTo(270, 3);
    expect(lrgxRoofZ(0, 210, bShed, sShed)).toBeCloseTo(690, 3);

    const sGable = createDefaultLrgxSettings({ outline: rect, roof: 4, pitch: 45, overhang: 0, wallThickness: 20 });
    const bGable = lrgxRoofBasis(rect, sGable, outer);
    // Kulmi në qendër y=0 është 270 + 210 = 480, në skaje +-210 është 270
    expect(lrgxRoofZ(0, 0, bGable, sGable)).toBeCloseTo(480, 3);
    expect(lrgxRoofZ(0, -210, bGable, sGable)).toBeCloseTo(270, 3);
    expect(lrgxRoofZ(0, 210, bGable, sGable)).toBeCloseTo(270, 3);

    const sRidge90 = createDefaultLrgxSettings({
      outline: rect,
      roof: 4,
      pitch: 45,
      overhang: 0,
      wallThickness: 20,
      ridge90: true,
    });
    const bRidge90 = lrgxRoofBasis(rect, sRidge90, outer);
    // Kur ridge90 = true, kulmi është përgjatë X=0 (halfSpan = 310 cm)
    expect(lrgxRoofZ(0, 0, bRidge90, sRidge90)).toBeCloseTo(270 + 310, 3);
  });
});

describe('LRGX 0.6 Full Validation', () => {
  it('kalon për konfigurimin default', () => {
    const res = lrgxValidate(createDefaultLrgxSettings());
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('refuzon derë me prag jo-zero', () => {
    const err = lrgxOpeningValidation(
      {
        id: 'd1',
        wallIndex: 0,
        type: 'Door',
        centerPercent: 50,
        width: 90,
        height: 210,
        sillHeight: 15,
        doorOpenPercent: 0,
      },
      500,
      270,
      []
    );
    expect(err).not.toBeNull();
  });

  it('refuzon hapje shumë pranë qoshes (< wallThickness) dhe hapje që mbivendosen (< 5 cm)', () => {
    const opEdge: LrgxOpening = {
      id: 'w1',
      wallIndex: 0,
      type: 'Window',
      centerPercent: 10,
      width: 100,
      height: 100,
      sillHeight: 90,
      doorOpenPercent: 0,
    };
    // Muri 500 cm, qendra në 50 cm, gjysmë-gjerësia 50 cm => left = 0 < 20 cm
    expect(lrgxOpeningValidation(opEdge, 500, 270, [], 20)).not.toBeNull();

    const opA: LrgxOpening = {
      id: 'wA',
      wallIndex: 0,
      type: 'Window',
      centerPercent: 40,
      width: 100,
      height: 100,
      sillHeight: 90,
      doorOpenPercent: 0,
    };
    const opB: LrgxOpening = {
      id: 'wB',
      wallIndex: 0,
      type: 'Window',
      centerPercent: 60,
      width: 100,
      height: 100,
      sillHeight: 90,
      doorOpenPercent: 0,
    };
    // 500 cm * (60-40)% = 100 cm distancë midis qendrave; (100+100)/2 + 5 = 105 cm -> gabim
    expect(lrgxOpeningValidation(opA, 500, 270, [opB], 20)).not.toBeNull();
  });

  it('refuzon shkallë me headroom < 220 cm ose stairOffset < stairWidth', () => {
    const lowHeadroom = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 800),
      stories: 2,
      stairs: true,
      wallHeight: 200,
      floorThickness: 15,
      stairOffset: 100,
      stairWidth: 100,
      stairRun: 300,
    });
    expect(lrgxValidate(lowHeadroom).valid).toBe(false);

    const lowOffset = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 800),
      stories: 2,
      stairs: true,
      wallHeight: 270,
      floorThickness: 15,
      stairOffset: 60,
      stairWidth: 100,
      stairRun: 300,
    });
    expect(lrgxValidate(lowOffset).valid).toBe(false);
  });

  it('refuzon shkallët që dalin jashtë konturit ose përplasen me një hapje', () => {
    const outOfBounds = createDefaultLrgxSettings({
      outline: createRectangleOutline(500, 400),
      stories: 2,
      stairs: true,
      stairWall: 0,
      stairWidth: 100,
      stairOffset: 100,
      stairRun: 420,
    });
    expect(lrgxValidate(outOfBounds).valid).toBe(false);

    const conflictWithDoor = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 800),
      stories: 2,
      stairs: true,
      stairWall: 0,
      stairWidth: 100,
      stairOffset: 100,
      stairRun: 300,
      openings: [
        {
          id: 'd1',
          wallIndex: 0,
          type: 'Door',
          centerPercent: 50,
          width: 90,
          height: 210,
          sillHeight: 0,
          doorOpenPercent: 0,
        },
      ],
    });
    expect(lrgxValidate(conflictWithDoor).valid).toBe(false);
  });

  it('refuzon oxhakun pa çati dhe kalon për godinë të plotë 2-katëshe', () => {
    const badChimney = createDefaultLrgxSettings({ roof: 1, addChimney: true });
    expect(lrgxValidate(badChimney).valid).toBe(false);

    const fullBuilding = createDefaultLrgxSettings({
      outline: createRectangleOutline(800, 800),
      stories: 2,
      roof: 4,
      pitch: 30,
      addChimney: true,
      chimneyX: 70,
      chimneyY: 60,
      stairs: true,
      stairWall: 0,
      stairWidth: 100,
      stairOffset: 100,
      stairRun: 300,
      stairSteps: 16,
      openings: [
        {
          id: 'door-front',
          wallIndex: 1,
          level: 1,
          type: 'Door',
          centerPercent: 50,
          width: 100,
          height: 210,
          sillHeight: 0,
          doorOpenPercent: 25,
          hinge: 1,
        },
        {
          id: 'win-left',
          wallIndex: 2,
          level: 0,
          type: 'Window',
          centerPercent: 50,
          width: 140,
          height: 120,
          sillHeight: 90,
          doorOpenPercent: 0,
        },
      ],
    });
    const res = lrgxValidate(fullBuilding);
    expect(res.errors).toEqual([]);
    expect(res.valid).toBe(true);
  });
});

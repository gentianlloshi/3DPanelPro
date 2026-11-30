/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { KITCHEN_PRODUCTION_STANDARDS } from '../types/kitchen';
import type { StudioProfile } from '../types/studio';
import { drawStudioHeader, getStudioName } from './pdfBranding';

export type TwoDViewKind = 'front' | 'top' | 'side';

export interface Export2dViewPdfOptions {
  viewKind: TwoDViewKind;
  viewTitle: string;
  subtitle?: string;
  filename?: string;
  standardLabel?: string;
  footerLabel?: string;
  widthPx: number;
  heightPx: number;
  studioProfile?: StudioProfile;
}

type Matrix2D = [number, number, number, number, number, number];

interface InheritedSvgStyle {
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  strokeOpacity: number;
  strokeDasharray: string;
  strokeLinecap: 'butt' | 'round' | 'square';
  strokeLinejoin: 'miter' | 'round' | 'bevel';
  opacity: number;
  fontSize: number;
  fontWeight: string;
  textAnchor: 'start' | 'middle' | 'end';
  dominantBaseline: string;
}

const IDENTITY_MATRIX: Matrix2D = [1, 0, 0, 1, 0, 0];
const MM_PER_PT = 25.4 / 72;
const PT_PER_MM = 72 / 25.4;

const PRINT_TEXT_COLOR_MAP: Record<string, string> = {
  '#ffffff': '#0f172a',
  '#f8fafc': '#0f172a',
  '#f4f4f5': '#0f172a',
  '#f1f5f9': '#0f172a',
  '#e4e4e7': '#0f172a',
  '#e2e8f0': '#0f172a',
  '#d4d4d8': '#1e293b',
  '#cbd5e1': '#334155',
  '#a1a1aa': '#475569',
  '#94a3b8': '#475569',
  '#71717a': '#475569',
  '#52525b': '#334155',
  '#bae6fd': '#1d4ed8',
  '#a5f3fc': '#0369a1',
  '#93c5fd': '#1d4ed8',
  '#7dd3fc': '#0369a1',
  '#67e8f9': '#0369a1',
  '#60a5fa': '#1d4ed8',
  '#38bdf8': '#0369a1',
  '#22d3ee': '#0e7490',
  '#06b6d4': '#0e7490',
  '#a7f3d0': '#047857',
  '#34d399': '#047857',
  '#10b981': '#047857',
  '#fef3c7': '#b45309',
  '#fdba74': '#c2410c',
  '#fbbf24': '#b45309',
  '#fb923c': '#c2410c',
  '#f59e0b': '#b45309',
  '#eab308': '#a16207',
  '#d8b4fe': '#6d28d9',
  '#a855f7': '#6d28d9',
  '#fdf2f8': '#9d174d',
  '#f9a8d4': '#9d174d',
  '#f87171': '#dc2626',
  '#ef4444': '#dc2626',
};

const PRINT_SHAPE_FILL_MAP: Record<string, string> = {
  '#09090b': '#ffffff',
  '#020617': '#ffffff',
  '#090d16': '#ffffff',
  '#000000': '#ffffff',
  '#0f172a': '#f8fafc',
  '#111827': '#f1f5f9',
  '#18181b': '#f1f5f9',
  '#1f2937': '#f1f5f9',
  '#27272a': '#f1f5f9',
  '#1e293b': '#f1f5f9',
  '#334155': '#e2e8f0',
  '#3f3f46': '#e2e8f0',
  '#475569': '#e2e8f0',
  '#1e3a8a': '#eff6ff',
  '#1e40af': '#eff6ff',
  '#172554': '#eff6ff',
  '#0c4a6e': '#eff6ff',
  '#082f49': '#eff6ff',
  '#083344': '#eff6ff',
  '#2b2d35': '#cbd5e1',
  '#333640': '#cbd5e1',
  '#1e382b': '#bcd6c5',
  '#5c4033': '#c9aa95',
  '#785032': '#e7cba4',
};

const PRINT_STROKE_COLOR_MAP: Record<string, string> = {
  '#ffffff': '#0f172a',
  '#f8fafc': '#1e293b',
  '#f4f4f5': '#1e293b',
  '#f1f5f9': '#1e293b',
  '#e4e4e7': '#1e293b',
  '#e2e8f0': '#1e293b',
  '#d4d4d8': '#334155',
  '#cbd5e1': '#334155',
  '#a1a1aa': '#334155',
  '#94a3b8': '#334155',
  '#71717a': '#1e293b',
  '#64748b': '#1e293b',
  '#52525b': '#0f172a',
  '#475569': '#0f172a',
  '#3f3f46': '#0f172a',
  '#374151': '#0f172a',
  '#334155': '#0f172a',
  '#27272a': '#0f172a',
  '#1e293b': '#0f172a',
  '#18181b': '#0f172a',
  '#111827': '#0f172a',
  '#0f172a': '#0f172a',
  '#bae6fd': '#0284c7',
  '#a5f3fc': '#0284c7',
  '#93c5fd': '#1d4ed8',
  '#7dd3fc': '#0284c7',
  '#67e8f9': '#0284c7',
  '#60a5fa': '#1d4ed8',
  '#38bdf8': '#0284c7',
  '#22d3ee': '#0284c7',
  '#06b6d4': '#0284c7',
  '#34d399': '#059669',
  '#10b981': '#059669',
  '#fef3c7': '#b45309',
  '#fdba74': '#c2410c',
  '#fbbf24': '#c2410c',
  '#fb923c': '#c2410c',
  '#f59e0b': '#b45309',
  '#eab308': '#b45309',
  '#d8b4fe': '#7c3aed',
  '#f9a8d4': '#be185d',
  '#fdf2f8': '#be185d',
};

export function parseHexColor(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(trimmed);
  if (rgbMatch) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `#${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`;
  }
  if (trimmed === 'white') return '#ffffff';
  if (trimmed === 'black') return '#000000';
  return null;
}

function getHexLuminance(hex: string): number {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function isTinyHardwareShape(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === 'circle') {
    const r = Number(el.getAttribute('r') ?? 0);
    return r > 0 && r <= 5;
  }
  if (tag === 'rect') {
    const w = Number(el.getAttribute('width') ?? 0);
    const h = Number(el.getAttribute('height') ?? 0);
    return (w > 0 && w <= 6) || (h > 0 && h <= 6);
  }
  return false;
}

function mapFillForWhitePrint(
  el: Element,
  rawFill: string,
  tag: string
): string | null {
  if (!rawFill || rawFill === 'none' || rawFill === 'transparent') return null;

  const explicitPrintFill = parseHexColor(el.getAttribute('data-print-fill'));
  if (explicitPrintFill) return explicitPrintFill;

  if (rawFill.startsWith('url(#')) {
    if (rawFill.includes('ovenNicheInterior')) return '#e2e8f0';
    if (rawFill.includes('brushedMetal')) return '#e2e8f0';
    if (rawFill.includes('ledGradient') || rawFill.includes('ledSideLight')) return '#fef9c3';
    if (rawFill.includes('glassHatch')) return '#f0f9ff';
    if (rawFill.includes('quartzHatch')) return '#e2e8f0';
    if (rawFill.includes('cadHatch') || rawFill.includes('panelHatch') || rawFill.includes('wallBrickHatch')) {
      return '#f8fafc';
    }
    return '#f1f5f9';
  }

  const fillHex = parseHexColor(rawFill);
  if (!fillHex) return null;

  if (tag === 'text' || tag === 'tspan') {
    const mapped = PRINT_TEXT_COLOR_MAP[fillHex];
    if (mapped) return mapped;
    return getHexLuminance(fillHex) > 0.52 ? '#0f172a' : fillHex;
  }

  const mappedShape = PRINT_SHAPE_FILL_MAP[fillHex];
  if (mappedShape) {
    return isTinyHardwareShape(el) ? '#334155' : mappedShape;
  }

  if (getHexLuminance(fillHex) < 0.25 && !isTinyHardwareShape(el)) {
    const [r, g, b] = hexToRgb(fillHex);
    if (b > r * 1.25 && b > g * 1.1) return '#eff6ff';
    if (r > b * 1.35) return '#efe7df';
    if (g > r * 1.2 && g > b * 1.1) return '#ecfdf5';
    return '#e2e8f0';
  }

  if (fillHex === '#38bdf8' || fillHex === '#22d3ee' || fillHex === '#60a5fa') {
    return isTinyHardwareShape(el) || tag === 'polygon' ? '#0284c7' : '#e0f2fe';
  }

  return fillHex;
}

function mapStrokeForWhitePrint(
  el: Element,
  rawStroke: string,
  rawFill: string,
  tag: string
): string | null {
  const fillHex = parseHexColor(rawFill);
  const strokeHex = parseHexColor(rawStroke);

  if (tag === 'text' || tag === 'tspan') {
    if (strokeHex && getHexLuminance(strokeHex) < 0.25) return '#ffffff';
    return rawStroke && rawStroke !== 'none' && rawStroke !== 'transparent' ? strokeHex : null;
  }

  if (!rawStroke || rawStroke === 'none' || rawStroke === 'transparent') {
    if (
      (fillHex === '#1e3a8a' || fillHex === '#1e40af' || fillHex === '#172554') &&
      !isTinyHardwareShape(el)
    ) {
      return '#1d4ed8';
    }
    if (
      (fillHex === '#1e293b' || fillHex === '#0f172a' || fillHex === '#111827') &&
      !isTinyHardwareShape(el)
    ) {
      return '#0f172a';
    }
    return null;
  }

  if (!strokeHex) return null;

  if (
    (fillHex === '#1e3a8a' || fillHex === '#1e40af' || fillHex === '#172554') &&
    (strokeHex === '#93c5fd' || strokeHex === '#60a5fa')
  ) {
    return '#1d4ed8';
  }

  const mapped = PRINT_STROKE_COLOR_MAP[strokeHex];
  if (mapped) return mapped;

  if (getHexLuminance(strokeHex) > 0.72) return '#1e293b';
  return strokeHex;
}

export function sanitizePdfText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replaceAll('▼', '>')
    .replaceAll('▲', '^')
    .replaceAll('→', '->')
    .replaceAll('←', '<-')
    .replaceAll('↔', '<->')
    .replaceAll('≥', '>=')
    .replaceAll('≤', '<=');
}

function multiplyMatrices(m1: Matrix2D, m2: Matrix2D): Matrix2D {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function transformPoint(m: Matrix2D, x: number, y: number): { x: number; y: number } {
  return {
    x: m[0] * x + m[2] * y + m[4],
    y: m[1] * x + m[3] * y + m[5],
  };
}

function parseTransformAttr(transformStr: string | null): Matrix2D {
  if (!transformStr) return IDENTITY_MATRIX;
  let result: Matrix2D = [...IDENTITY_MATRIX];
  const fnRegex = /([a-zA-Z]+)\s*\(([^)]*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = fnRegex.exec(transformStr)) !== null) {
    const fn = match[1];
    const args = match[2]
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number)
      .filter((n) => !Number.isNaN(n));
    let m: Matrix2D = IDENTITY_MATRIX;
    if (fn === 'translate' && args.length >= 1) {
      m = [1, 0, 0, 1, args[0], args[1] ?? 0];
    } else if (fn === 'scale' && args.length >= 1) {
      m = [args[0], 0, 0, args[1] ?? args[0], 0, 0];
    } else if (fn === 'rotate' && args.length >= 1) {
      const rad = (args[0] * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      if (args.length >= 3) {
        const cx = args[1];
        const cy = args[2];
        const t1: Matrix2D = [1, 0, 0, 1, cx, cy];
        const rot: Matrix2D = [cos, sin, -sin, cos, 0, 0];
        const t2: Matrix2D = [1, 0, 0, 1, -cx, -cy];
        m = multiplyMatrices(multiplyMatrices(t1, rot), t2);
      } else {
        m = [cos, sin, -sin, cos, 0, 0];
      }
    } else if (fn === 'matrix' && args.length >= 6) {
      m = [args[0], args[1], args[2], args[3], args[4], args[5]];
    } else if (fn === 'skewX' && args.length >= 1) {
      m = [1, 0, Math.tan((args[0] * Math.PI) / 180), 1, 0, 0];
    } else if (fn === 'skewY' && args.length >= 1) {
      m = [1, Math.tan((args[0] * Math.PI) / 180), 0, 1, 0, 0];
    }
    result = multiplyMatrices(result, m);
  }
  return result;
}

function getAttrOrStyle(el: Element, attr: string, styleProp?: keyof CSSStyleDeclaration): string | null {
  const svgEl = el as SVGElement;
  if (styleProp && svgEl.style && svgEl.style[styleProp]) {
    const val = String(svgEl.style[styleProp]).trim();
    if (val) return val;
  }
  const attrVal = el.getAttribute(attr);
  return attrVal !== null ? attrVal.trim() : null;
}

function resolveStyle(el: Element, parent: InheritedSvgStyle): InheritedSvgStyle {
  const fill = getAttrOrStyle(el, 'fill', 'fill') ?? parent.fill;
  const fillOpRaw = getAttrOrStyle(el, 'fill-opacity', 'fillOpacity');
  const fillOpacity = fillOpRaw !== null && !Number.isNaN(Number(fillOpRaw)) ? Number(fillOpRaw) : parent.fillOpacity;
  const stroke = getAttrOrStyle(el, 'stroke', 'stroke') ?? parent.stroke;
  const strokeWRaw = getAttrOrStyle(el, 'stroke-width', 'strokeWidth');
  const strokeWidth = strokeWRaw !== null && !Number.isNaN(parseFloat(strokeWRaw)) ? parseFloat(strokeWRaw) : parent.strokeWidth;
  const strokeOpRaw = getAttrOrStyle(el, 'stroke-opacity', 'strokeOpacity');
  const strokeOpacity = strokeOpRaw !== null && !Number.isNaN(Number(strokeOpRaw)) ? Number(strokeOpRaw) : parent.strokeOpacity;
  const strokeDasharray = getAttrOrStyle(el, 'stroke-dasharray', 'strokeDasharray') ?? parent.strokeDasharray;
  const linecapRaw = getAttrOrStyle(el, 'stroke-linecap', 'strokeLinecap');
  const strokeLinecap =
    linecapRaw === 'round' || linecapRaw === 'square' || linecapRaw === 'butt'
      ? linecapRaw
      : parent.strokeLinecap;
  const linejoinRaw = getAttrOrStyle(el, 'stroke-linejoin', 'strokeLinejoin');
  const strokeLinejoin =
    linejoinRaw === 'round' || linejoinRaw === 'bevel' || linejoinRaw === 'miter'
      ? linejoinRaw
      : parent.strokeLinejoin;
  const opRaw = getAttrOrStyle(el, 'opacity', 'opacity');
  const ownOpacity = opRaw !== null && !Number.isNaN(Number(opRaw)) ? Number(opRaw) : 1;
  const fontSizeRaw = getAttrOrStyle(el, 'font-size', 'fontSize');
  const fontSize = fontSizeRaw !== null && !Number.isNaN(parseFloat(fontSizeRaw)) ? parseFloat(fontSizeRaw) : parent.fontSize;
  const fontWeight = getAttrOrStyle(el, 'font-weight', 'fontWeight') ?? parent.fontWeight;
  const textAnchorRaw = getAttrOrStyle(el, 'text-anchor', 'textAnchor');
  const textAnchor =
    textAnchorRaw === 'middle' || textAnchorRaw === 'end' || textAnchorRaw === 'start'
      ? textAnchorRaw
      : parent.textAnchor;
  const dominantBaseline = getAttrOrStyle(el, 'dominant-baseline', 'dominantBaseline') ?? parent.dominantBaseline;

  return {
    fill,
    fillOpacity,
    stroke,
    strokeWidth,
    strokeOpacity,
    strokeDasharray,
    strokeLinecap,
    strokeLinejoin,
    opacity: parent.opacity * ownOpacity,
    fontSize,
    fontWeight,
    textAnchor,
    dominantBaseline,
  };
}

function parseLength(raw: string | null, referenceSpan: number, fallback = 0): number {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseFloat(trimmed);
    return Number.isNaN(pct) ? fallback : (pct / 100) * referenceSpan;
  }
  const val = parseFloat(trimmed);
  return Number.isNaN(val) ? fallback : val;
}

function parseViewBox(svg: SVGSVGElement, widthPx: number, heightPx: number): [number, number, number, number] {
  const vb = svg.getAttribute('viewBox');
  if (vb) {
    const parts = vb
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every((n) => !Number.isNaN(n)) && parts[2] > 0 && parts[3] > 0) {
      return [parts[0], parts[1], parts[2], parts[3]];
    }
  }
  return [0, 0, Math.max(1, widthPx), Math.max(1, heightPx)];
}

// Convert SVG elliptical arc to cubic Bezier segments
function arcToCubicCurves(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  angleDeg: number,
  largeArcFlag: number,
  sweepFlag: number,
  x2: number,
  y2: number
): Array<[number, number, number, number, number, number]> {
  if (x1 === x2 && y1 === y2) return [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) {
    return [[x1, y1, x2, y2, x2, y2]];
  }
  const phi = (angleDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx2 = (x1 - x2) / 2;
  const dy2 = (y1 - y2) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;

  const rxSq = rx * rx;
  const rySq = ry * ry;
  const x1pSq = x1p * x1p;
  const y1pSq = y1p * y1p;

  const lambda = x1pSq / rxSq + y1pSq / rySq;
  if (lambda > 1) {
    const scale = Math.sqrt(lambda);
    rx *= scale;
    ry *= scale;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  let factor = (rx2 * ry2 - rx2 * y1pSq - ry2 * x1pSq) / (rx2 * y1pSq + ry2 * x1pSq);
  if (factor < 0) factor = 0;
  const sq = Math.sqrt(factor) * (largeArcFlag === sweepFlag ? -1 : 1);
  const cxp = (sq * rx * y1p) / ry;
  const cyp = (-sq * ry * x1p) / rx;

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  const vecAngle = (ux: number, uy: number, vx: number, vy: number) => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const ratio = len === 0 ? 0 : Math.max(-1, Math.min(1, dot / len));
    const sign = ux * vy - uy * vx < 0 ? -1 : 1;
    return sign * Math.acos(ratio);
  };

  const theta1 = vecAngle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dTheta = vecAngle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (sweepFlag === 0 && dTheta > 0) dTheta -= Math.PI * 2;
  if (sweepFlag === 1 && dTheta < 0) dTheta += Math.PI * 2;

  const segments = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
  const delta = dTheta / segments;
  const alpha = (4 / 3) * Math.tan(delta / 4);

  const mapPoint = (px: number, py: number): [number, number] => [
    cosPhi * rx * px - sinPhi * ry * py + cx,
    sinPhi * rx * px + cosPhi * ry * py + cy,
  ];

  const curves: Array<[number, number, number, number, number, number]> = [];
  for (let i = 0; i < segments; i++) {
    const t1 = theta1 + i * delta;
    const t2 = t1 + delta;
    const cos1 = Math.cos(t1);
    const sin1 = Math.sin(t1);
    const cos2 = Math.cos(t2);
    const sin2 = Math.sin(t2);
    const [c1x, c1y] = mapPoint(cos1 - alpha * sin1, sin1 + alpha * cos1);
    const [c2x, c2y] = mapPoint(cos2 + alpha * sin2, sin2 - alpha * cos2);
    const [ex, ey] = mapPoint(cos2, sin2);
    curves.push([c1x, c1y, c2x, c2y, ex, ey]);
  }
  return curves;
}

type PathToken = { type: 'cmd'; value: string } | { type: 'num'; value: number };

function tokenizePath(d: string): PathToken[] {
  const tokens: PathToken[] = [];
  const regex = /([a-zA-Z])|([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(d)) !== null) {
    if (m[1]) tokens.push({ type: 'cmd', value: m[1] });
    else if (m[2]) tokens.push({ type: 'num', value: Number(m[2]) });
  }
  return tokens;
}

function traceSvgPath(doc: any, d: string, ctm: Matrix2D): boolean {
  const tokens = tokenizePath(d);
  if (tokens.length === 0) return false;

  let idx = 0;
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;
  let lastCmd = '';
  let lastCtrlX = 0;
  let lastCtrlY = 0;
  let hasDrawn = false;

  const nextNum = (): number | null => {
    if (idx < tokens.length && tokens[idx].type === 'num') {
      return (tokens[idx++] as { type: 'num'; value: number }).value;
    }
    return null;
  };
  const hasMoreNums = () => idx < tokens.length && tokens[idx].type === 'num';

  while (idx < tokens.length) {
    let cmd = lastCmd;
    if (tokens[idx].type === 'cmd') {
      cmd = (tokens[idx++] as { type: 'cmd'; value: string }).value;
    } else if (!cmd) {
      break;
    }

    if (cmd === 'Z' || cmd === 'z') {
      doc.close();
      curX = startX;
      curY = startY;
      lastCtrlX = curX;
      lastCtrlY = curY;
      lastCmd = cmd;
      continue;
    }

    let firstIteration = true;
    while (hasMoreNums()) {
      const activeCmd = !firstIteration && cmd === 'M' ? 'L' : !firstIteration && cmd === 'm' ? 'l' : cmd;
      firstIteration = false;

      if (activeCmd === 'M' || activeCmd === 'm') {
        const x = nextNum();
        const y = nextNum();
        if (x === null || y === null) break;
        curX = activeCmd === 'm' ? curX + x : x;
        curY = activeCmd === 'm' ? curY + y : y;
        startX = curX;
        startY = curY;
        const p = transformPoint(ctm, curX, curY);
        doc.moveTo(p.x, p.y);
        hasDrawn = true;
        lastCtrlX = curX;
        lastCtrlY = curY;
      } else if (activeCmd === 'L' || activeCmd === 'l') {
        const x = nextNum();
        const y = nextNum();
        if (x === null || y === null) break;
        curX = activeCmd === 'l' ? curX + x : x;
        curY = activeCmd === 'l' ? curY + y : y;
        const p = transformPoint(ctm, curX, curY);
        doc.lineTo(p.x, p.y);
        hasDrawn = true;
        lastCtrlX = curX;
        lastCtrlY = curY;
      } else if (activeCmd === 'H' || activeCmd === 'h') {
        const x = nextNum();
        if (x === null) break;
        curX = activeCmd === 'h' ? curX + x : x;
        const p = transformPoint(ctm, curX, curY);
        doc.lineTo(p.x, p.y);
        hasDrawn = true;
        lastCtrlX = curX;
        lastCtrlY = curY;
      } else if (activeCmd === 'V' || activeCmd === 'v') {
        const y = nextNum();
        if (y === null) break;
        curY = activeCmd === 'v' ? curY + y : y;
        const p = transformPoint(ctm, curX, curY);
        doc.lineTo(p.x, p.y);
        hasDrawn = true;
        lastCtrlX = curX;
        lastCtrlY = curY;
      } else if (activeCmd === 'C' || activeCmd === 'c') {
        const x1 = nextNum();
        const y1 = nextNum();
        const x2 = nextNum();
        const y2 = nextNum();
        const x = nextNum();
        const y = nextNum();
        if (x1 === null || y1 === null || x2 === null || y2 === null || x === null || y === null) break;
        const absX1 = activeCmd === 'c' ? curX + x1 : x1;
        const absY1 = activeCmd === 'c' ? curY + y1 : y1;
        const absX2 = activeCmd === 'c' ? curX + x2 : x2;
        const absY2 = activeCmd === 'c' ? curY + y2 : y2;
        curX = activeCmd === 'c' ? curX + x : x;
        curY = activeCmd === 'c' ? curY + y : y;
        const p1 = transformPoint(ctm, absX1, absY1);
        const p2 = transformPoint(ctm, absX2, absY2);
        const p3 = transformPoint(ctm, curX, curY);
        doc.curveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        hasDrawn = true;
        lastCtrlX = absX2;
        lastCtrlY = absY2;
      } else if (activeCmd === 'S' || activeCmd === 's') {
        const x2 = nextNum();
        const y2 = nextNum();
        const x = nextNum();
        const y = nextNum();
        if (x2 === null || y2 === null || x === null || y === null) break;
        const refl = 'CcSs'.includes(lastCmd);
        const absX1 = refl ? 2 * curX - lastCtrlX : curX;
        const absY1 = refl ? 2 * curY - lastCtrlY : curY;
        const absX2 = activeCmd === 's' ? curX + x2 : x2;
        const absY2 = activeCmd === 's' ? curY + y2 : y2;
        curX = activeCmd === 's' ? curX + x : x;
        curY = activeCmd === 's' ? curY + y : y;
        const p1 = transformPoint(ctm, absX1, absY1);
        const p2 = transformPoint(ctm, absX2, absY2);
        const p3 = transformPoint(ctm, curX, curY);
        doc.curveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        hasDrawn = true;
        lastCtrlX = absX2;
        lastCtrlY = absY2;
      } else if (activeCmd === 'Q' || activeCmd === 'q') {
        const qx = nextNum();
        const qy = nextNum();
        const x = nextNum();
        const y = nextNum();
        if (qx === null || qy === null || x === null || y === null) break;
        const absQx = activeCmd === 'q' ? curX + qx : qx;
        const absQy = activeCmd === 'q' ? curY + qy : qy;
        const endX = activeCmd === 'q' ? curX + x : x;
        const endY = activeCmd === 'q' ? curY + y : y;
        const c1x = curX + (2 / 3) * (absQx - curX);
        const c1y = curY + (2 / 3) * (absQy - curY);
        const c2x = endX + (2 / 3) * (absQx - endX);
        const c2y = endY + (2 / 3) * (absQy - endY);
        curX = endX;
        curY = endY;
        const p1 = transformPoint(ctm, c1x, c1y);
        const p2 = transformPoint(ctm, c2x, c2y);
        const p3 = transformPoint(ctm, curX, curY);
        doc.curveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        hasDrawn = true;
        lastCtrlX = absQx;
        lastCtrlY = absQy;
      } else if (activeCmd === 'T' || activeCmd === 't') {
        const x = nextNum();
        const y = nextNum();
        if (x === null || y === null) break;
        const refl = 'QqTt'.includes(lastCmd);
        const absQx = refl ? 2 * curX - lastCtrlX : curX;
        const absQy = refl ? 2 * curY - lastCtrlY : curY;
        const endX = activeCmd === 't' ? curX + x : x;
        const endY = activeCmd === 't' ? curY + y : y;
        const c1x = curX + (2 / 3) * (absQx - curX);
        const c1y = curY + (2 / 3) * (absQy - curY);
        const c2x = endX + (2 / 3) * (absQx - endX);
        const c2y = endY + (2 / 3) * (absQy - endY);
        curX = endX;
        curY = endY;
        const p1 = transformPoint(ctm, c1x, c1y);
        const p2 = transformPoint(ctm, c2x, c2y);
        const p3 = transformPoint(ctm, curX, curY);
        doc.curveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        hasDrawn = true;
        lastCtrlX = absQx;
        lastCtrlY = absQy;
      } else if (activeCmd === 'A' || activeCmd === 'a') {
        const rx = nextNum();
        const ry = nextNum();
        const rot = nextNum();
        const largeArc = nextNum();
        const sweep = nextNum();
        const x = nextNum();
        const y = nextNum();
        if (
          rx === null ||
          ry === null ||
          rot === null ||
          largeArc === null ||
          sweep === null ||
          x === null ||
          y === null
        ) {
          break;
        }
        const endX = activeCmd === 'a' ? curX + x : x;
        const endY = activeCmd === 'a' ? curY + y : y;
        const curves = arcToCubicCurves(curX, curY, rx, ry, rot, largeArc ? 1 : 0, sweep ? 1 : 0, endX, endY);
        for (const [c1x, c1y, c2x, c2y, ex, ey] of curves) {
          const p1 = transformPoint(ctm, c1x, c1y);
          const p2 = transformPoint(ctm, c2x, c2y);
          const p3 = transformPoint(ctm, ex, ey);
          doc.curveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
        }
        curX = endX;
        curY = endY;
        hasDrawn = true;
        lastCtrlX = curX;
        lastCtrlY = curY;
      } else {
        break;
      }
      lastCmd = activeCmd;
    }
    lastCmd = cmd;
  }

  return hasDrawn;
}

function drawVectorHatchOverlay(
  doc: any,
  ctm: Matrix2D,
  x: number,
  y: number,
  w: number,
  h: number,
  patternRef: string,
  uniformScale: number
): void {
  if (w <= 1 || h <= 1) return;
  const isGlass = patternRef.includes('glassHatch');
  const isBrick = patternRef.includes('wallBrickHatch');
  const step = isBrick ? 12 : isGlass ? 11 : 8;
  const strokeColor = isGlass ? '#0284c7' : '#94a3b8';
  const [r, g, b] = hexToRgb(strokeColor);

  doc.setDrawColor(r, g, b);
  doc.setLineWidth(Math.max(0.12, 0.7 * uniformScale));
  doc.setLineDashPattern([], 0);

  if (isBrick) {
    for (let yy = y + 6; yy < y + h; yy += 6) {
      const p1 = transformPoint(ctm, x, yy);
      const p2 = transformPoint(ctm, x + w, yy);
      doc.line(p1.x, p1.y, p2.x, p2.y);
    }
    return;
  }

  // Diagonal hatch lines clipped cleanly to rect bounds [x, x+w] x [y, y+h]
  for (let d = -h; d < w; d += step) {
    const xStart = Math.max(x, x + d);
    const xEnd = Math.min(x + w, x + d + h);
    if (xEnd <= xStart) continue;
    const yStart = y + Math.max(0, xStart - (x + d));
    const yEnd = y + Math.min(h, xEnd - (x + d));
    const p1 = transformPoint(ctm, xStart, yStart);
    const p2 = transformPoint(ctm, xEnd, yEnd);
    doc.line(p1.x, p1.y, p2.x, p2.y);
  }
}

function applyPaintState(
  doc: any,
  fillHex: string | null,
  strokeHex: string | null,
  style: InheritedSvgStyle,
  uniformScale: number
): { drawStyle: 'F' | 'D' | 'FD' | null; hasFill: boolean; hasStroke: boolean } {
  const hasFill = Boolean(fillHex) && style.fillOpacity > 0.01;
  const hasStroke = Boolean(strokeHex) && style.strokeWidth > 0 && style.strokeOpacity > 0.01;
  if (!hasFill && !hasStroke) {
    return { drawStyle: null, hasFill: false, hasStroke: false };
  }

  if (hasFill && fillHex) {
    const [r, g, b] = hexToRgb(fillHex);
    doc.setFillColor(r, g, b);
  }
  if (hasStroke && strokeHex) {
    const [r, g, b] = hexToRgb(strokeHex);
    doc.setDrawColor(r, g, b);
    doc.setLineWidth(Math.max(0.14, style.strokeWidth * uniformScale));
    doc.setLineCap(style.strokeLinecap);
    doc.setLineJoin(style.strokeLinejoin);
    if (style.strokeDasharray && style.strokeDasharray !== 'none') {
      const dashes = style.strokeDasharray
        .trim()
        .split(/[\s,]+/)
        .map(Number)
        .filter((n) => !Number.isNaN(n) && n > 0)
        .map((n) => Math.max(0.25, n * uniformScale));
      doc.setLineDashPattern(dashes, 0);
    } else {
      doc.setLineDashPattern([], 0);
    }
  }

  const drawStyle = hasFill && hasStroke ? 'FD' : hasFill ? 'F' : 'D';
  return { drawStyle, hasFill, hasStroke };
}

function finalizePath(doc: any, drawStyle: 'F' | 'D' | 'FD') {
  if (drawStyle === 'FD') doc.fillStroke();
  else if (drawStyle === 'F') doc.fill();
  else doc.stroke();
}

function extractTextWithSpans(
  textEl: Element,
  baseStyle: InheritedSvgStyle
): Array<{ text: string; dx?: number; dy?: number; x?: number; y?: number; style: InheritedSvgStyle }> {
  const segments: Array<{ text: string; dx?: number; dy?: number; x?: number; y?: number; style: InheritedSvgStyle }> = [];
  let plainBuffer = '';

  const flushPlain = () => {
    const cleaned = sanitizePdfText(plainBuffer);
    plainBuffer = '';
    if (cleaned) {
      segments.push({ text: cleaned, style: baseStyle });
    }
  };

  textEl.childNodes.forEach((child) => {
    if (child.nodeType === 3) {
      plainBuffer += child.textContent ?? '';
    } else if (child.nodeType === 1) {
      const childEl = child as Element;
      if (childEl.tagName.toLowerCase() === 'tspan') {
        flushPlain();
        const spanStyle = resolveStyle(childEl, baseStyle);
        const spanText = sanitizePdfText(childEl.textContent ?? '');
        if (spanText) {
          const xAttr = childEl.getAttribute('x');
          const yAttr = childEl.getAttribute('y');
          const dxAttr = childEl.getAttribute('dx');
          const dyAttr = childEl.getAttribute('dy');
          segments.push({
            text: spanText,
            x: xAttr !== null ? parseFloat(xAttr) : undefined,
            y: yAttr !== null ? parseFloat(yAttr) : undefined,
            dx: dxAttr !== null ? parseFloat(dxAttr) : undefined,
            dy: dyAttr !== null ? parseFloat(dyAttr) : undefined,
            style: spanStyle,
          });
        }
      }
    }
  });
  flushPlain();

  if (segments.length > 1 && segments.every((s) => s.x === undefined && s.y === undefined && s.dx === undefined && s.dy === undefined)) {
    return [{ text: segments.map((s) => s.text).join(' '), style: baseStyle }];
  }
  return segments;
}

export async function renderSvgToVectorPdf(
  svgElement: SVGSVGElement,
  options: Export2dViewPdfOptions
): Promise<void> {
  const { jsPDF, GState } = await import('jspdf');
  const today = new Date().toISOString().slice(0, 10);
  const filename = options.filename ?? `3DPanel_2D_${options.viewKind}_${today}.pdf`;
  const safeW = Math.max(1, Math.round(options.widthPx));
  const safeH = Math.max(1, Math.round(options.heightPx));

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = 297;
  const pageH = 210;
  const marginX = 10;

  // Solid crisp white page background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Vector Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  drawStudioHeader(doc, options.studioProfile, marginX, 9, pageW / 2);
  doc.text(sanitizePdfText(`${getStudioName(options.studioProfile)} — Vizatim Teknik 2D`), marginX, 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(29, 78, 216);
  doc.text(sanitizePdfText(options.viewTitle), marginX, 24);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  if (options.subtitle) {
    doc.text(sanitizePdfText(options.subtitle), pageW - marginX, 15, { align: 'right' });
  }
  const standardLabel =
    options.standardLabel ?? `Standardi D-03 (${KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm} cm)`;
  doc.text(
    sanitizePdfText(`Data: ${today} · ${standardLabel}`),
    pageW - marginX,
    24,
    { align: 'right' }
  );

  // Header divider
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.setLineDashPattern([], 0);
  doc.line(marginX, 27, pageW - marginX, 27);

  // Drawing frame box
  const frameX = marginX;
  const frameY = 25.5;
  const frameW = pageW - marginX * 2;
  const frameH = 171.5;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.roundedRect(frameX, frameY, frameW, frameH, 2, 2, 'FD');

  // Vector Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    sanitizePdfText(options.footerLabel ?? 'CAD Blueprint 2D · Skema 3dpanel.kitchen.v2 · Vektor SVG'),
    marginX,
    202.5
  );
  doc.text(sanitizePdfText(`Përmasat origjinale: ${safeW} × ${safeH} px`), pageW - marginX, 202.5, {
    align: 'right',
  });

  // Calculate SVG viewBox to drawing box transform
  const [vbX, vbY, vbW, vbH] = parseViewBox(svgElement, safeW, safeH);
  const innerPad = 3;
  const innerW = frameW - innerPad * 2;
  const innerH = frameH - innerPad * 2;
  const fitScale = Math.min(innerW / vbW, innerH / vbH);
  const offsetX = frameX + innerPad + (innerW - vbW * fitScale) / 2 - vbX * fitScale;
  const offsetY = frameY + innerPad + (innerH - vbH * fitScale) / 2 - vbY * fitScale;
  const rootMatrix: Matrix2D = [fitScale, 0, 0, fitScale, offsetX, offsetY];

  const defaultStyle: InheritedSvgStyle = {
    fill: '#000000',
    fillOpacity: 1,
    stroke: 'none',
    strokeWidth: 1,
    strokeOpacity: 1,
    strokeDasharray: 'none',
    strokeLinecap: 'butt',
    strokeLinejoin: 'miter',
    opacity: 1,
    fontSize: 12,
    fontWeight: 'normal',
    textAnchor: 'start',
    dominantBaseline: 'auto',
  };

  const ignoredTags = new Set([
    'defs',
    'clippath',
    'mask',
    'filter',
    'pattern',
    'lineargradient',
    'radialgradient',
    'title',
    'desc',
    'style',
  ]);

  const withOpacity = (opacity: number, fn: () => void) => {
    const needsGState = opacity < 0.99 && typeof GState === 'function';
    if (needsGState) {
      try {
        doc.saveGraphicsState();
        doc.setGState(new GState({ opacity, 'stroke-opacity': opacity }));
        fn();
      } finally {
        doc.restoreGraphicsState();
      }
    } else {
      fn();
    }
  };

  const renderNode = (el: Element, parentMatrix: Matrix2D, parentStyle: InheritedSvgStyle) => {
    const tag = el.tagName.toLowerCase();
    if (ignoredTags.has(tag)) return;

    const displayAttr = getAttrOrStyle(el, 'display', 'display');
    const visAttr = getAttrOrStyle(el, 'visibility', 'visibility');
    if (displayAttr === 'none' || visAttr === 'hidden') return;

    const localMatrix = parseTransformAttr(el.getAttribute('transform'));
    const ctm = multiplyMatrices(parentMatrix, localMatrix);
    const style = resolveStyle(el, parentStyle);
    const uniformScale = (Math.hypot(ctm[0], ctm[1]) + Math.hypot(ctm[2], ctm[3])) / 2 || fitScale;

    if (tag === 'svg' || tag === 'g' || tag === 'a') {
      Array.from(el.children).forEach((child) => renderNode(child, ctm, style));
      return;
    }

    const mappedFill = mapFillForWhitePrint(el, style.fill, tag);
    const mappedStroke = mapStrokeForWhitePrint(el, style.stroke, style.fill, tag);

    if (tag === 'rect') {
      const x = parseLength(el.getAttribute('x'), vbW, 0);
      const y = parseLength(el.getAttribute('y'), vbH, 0);
      const w = parseLength(el.getAttribute('width'), vbW, 0);
      const h = parseLength(el.getAttribute('height'), vbH, 0);
      if (w <= 0 || h <= 0) return;

      const rx = parseLength(el.getAttribute('rx'), w, 0);
      const ry = parseLength(el.getAttribute('ry'), h, rx);
      const isLedGlowRect = style.fill.includes('ledGradient') || style.fill.includes('ledSideLight');
      const effOpacity = Math.min(
        1,
        style.opacity * (isLedGlowRect ? 0.25 : 1) * (mappedFill && !mappedStroke ? style.fillOpacity : 1)
      );

      withOpacity(effOpacity, () => {
        const paint = applyPaintState(doc, mappedFill, mappedStroke, style, uniformScale);
        if (!paint.drawStyle) return;
        const axisAligned = Math.abs(ctm[1]) < 1e-6 && Math.abs(ctm[2]) < 1e-6;
        if (axisAligned) {
          const p0 = transformPoint(ctm, x, y);
          const p1 = transformPoint(ctm, x + w, y + h);
          const rw = Math.abs(p1.x - p0.x);
          const rh = Math.abs(p1.y - p0.y);
          const px = Math.min(p0.x, p1.x);
          const py = Math.min(p0.y, p1.y);
          const rrx = rx * Math.abs(ctm[0]);
          const rry = ry * Math.abs(ctm[3]);
          if (rrx > 0.05 || rry > 0.05) {
            doc.roundedRect(px, py, rw, rh, rrx, rry, paint.drawStyle);
          } else {
            doc.rect(px, py, rw, rh, paint.drawStyle);
          }
        } else {
          const corners = [
            transformPoint(ctm, x, y),
            transformPoint(ctm, x + w, y),
            transformPoint(ctm, x + w, y + h),
            transformPoint(ctm, x, y + h),
          ];
          doc.moveTo(corners[0].x, corners[0].y);
          doc.lineTo(corners[1].x, corners[1].y);
          doc.lineTo(corners[2].x, corners[2].y);
          doc.lineTo(corners[3].x, corners[3].y);
          doc.close();
          finalizePath(doc, paint.drawStyle);
        }

        if (
          style.fill.startsWith('url(#') &&
          (style.fill.includes('cadHatch') ||
            style.fill.includes('panelHatch') ||
            style.fill.includes('glassHatch') ||
            style.fill.includes('wallBrickHatch'))
        ) {
          drawVectorHatchOverlay(doc, ctm, x, y, w, h, style.fill, uniformScale);
        }
      });
      return;
    }

    if (tag === 'line') {
      const x1 = parseFloat(el.getAttribute('x1') ?? '0');
      const y1 = parseFloat(el.getAttribute('y1') ?? '0');
      const x2 = parseFloat(el.getAttribute('x2') ?? '0');
      const y2 = parseFloat(el.getAttribute('y2') ?? '0');
      if ([x1, y1, x2, y2].some(Number.isNaN)) return;
      const paint = applyPaintState(doc, null, mappedStroke ?? '#0f172a', style, uniformScale);
      if (!paint.hasStroke) return;
      const p1 = transformPoint(ctm, x1, y1);
      const p2 = transformPoint(ctm, x2, y2);
      withOpacity(style.opacity * style.strokeOpacity, () => {
        doc.line(p1.x, p1.y, p2.x, p2.y);
      });
      return;
    }

    if (tag === 'circle') {
      const cx = parseFloat(el.getAttribute('cx') ?? '0');
      const cy = parseFloat(el.getAttribute('cy') ?? '0');
      const r = parseFloat(el.getAttribute('r') ?? '0');
      if (Number.isNaN(cx) || Number.isNaN(cy) || Number.isNaN(r) || r <= 0) return;
      const paint = applyPaintState(doc, mappedFill, mappedStroke, style, uniformScale);
      if (!paint.drawStyle) return;
      const pc = transformPoint(ctm, cx, cy);
      const rxMm = r * Math.hypot(ctm[0], ctm[1]);
      const ryMm = r * Math.hypot(ctm[2], ctm[3]);
      withOpacity(style.opacity, () => {
        if (Math.abs(rxMm - ryMm) < 1e-3) {
          doc.circle(pc.x, pc.y, rxMm, paint.drawStyle);
        } else {
          doc.ellipse(pc.x, pc.y, rxMm, ryMm, paint.drawStyle);
        }
      });
      return;
    }

    if (tag === 'ellipse') {
      const cx = parseFloat(el.getAttribute('cx') ?? '0');
      const cy = parseFloat(el.getAttribute('cy') ?? '0');
      const rx = parseFloat(el.getAttribute('rx') ?? '0');
      const ry = parseFloat(el.getAttribute('ry') ?? '0');
      if (Number.isNaN(cx) || Number.isNaN(cy) || rx <= 0 || ry <= 0) return;
      const paint = applyPaintState(doc, mappedFill, mappedStroke, style, uniformScale);
      if (!paint.drawStyle) return;
      const pc = transformPoint(ctm, cx, cy);
      const rxMm = rx * Math.hypot(ctm[0], ctm[1]);
      const ryMm = ry * Math.hypot(ctm[2], ctm[3]);
      withOpacity(style.opacity, () => {
        doc.ellipse(pc.x, pc.y, rxMm, ryMm, paint.drawStyle);
      });
      return;
    }

    if (tag === 'polyline' || tag === 'polygon') {
      const ptsRaw = el.getAttribute('points') ?? '';
      const nums = ptsRaw
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .map(Number)
        .filter((n) => !Number.isNaN(n));
      if (nums.length < 4) return;
      const effectiveFill = tag === 'polyline' && style.fill === '#000000' && !el.getAttribute('fill') ? null : mappedFill;
      const isLedPoly = style.fill.includes('ledGradient') || style.fill.includes('ledSideLight');
      const paint = applyPaintState(doc, effectiveFill, mappedStroke, style, uniformScale);
      if (!paint.drawStyle) return;

      withOpacity(style.opacity * (isLedPoly ? 0.28 : 1), () => {
        const p0 = transformPoint(ctm, nums[0], nums[1]);
        doc.moveTo(p0.x, p0.y);
        for (let i = 2; i + 1 < nums.length; i += 2) {
          const pi = transformPoint(ctm, nums[i], nums[i + 1]);
          doc.lineTo(pi.x, pi.y);
        }
        if (tag === 'polygon') doc.close();
        finalizePath(doc, paint.drawStyle!);
      });
      return;
    }

    if (tag === 'path') {
      const d = el.getAttribute('d') ?? '';
      if (!d.trim()) return;
      const paint = applyPaintState(doc, mappedFill, mappedStroke, style, uniformScale);
      if (!paint.drawStyle) return;
      withOpacity(style.opacity, () => {
        if (traceSvgPath(doc, d, ctm)) {
          finalizePath(doc, paint.drawStyle!);
        }
      });
      return;
    }

    if (tag === 'text') {
      const baseX = parseFloat(el.getAttribute('x') ?? '0') || 0;
      const baseY = parseFloat(el.getAttribute('y') ?? '0') || 0;
      const segments = extractTextWithSpans(el, style);
      if (segments.length === 0) return;

      const angleDegRaw = -Math.atan2(ctm[1], ctm[0]) * (180 / Math.PI);
      const angleDeg = Math.abs(angleDegRaw) > 0.5 ? angleDegRaw : 0;

      segments.forEach((seg) => {
        const segTextColor = mapFillForWhitePrint(el, seg.style.fill, 'text') ?? '#0f172a';
        const [tr, tg, tb] = hexToRgb(segTextColor);
        const fontPt = Math.max(3.5, Math.min(48, seg.style.fontSize * uniformScale * PT_PER_MM));
        const isBold =
          seg.style.fontWeight === 'bold' ||
          seg.style.fontWeight === '700' ||
          seg.style.fontWeight === '600';
        const sx = (seg.x ?? baseX) + (seg.dx ?? 0);
        const sy = (seg.y ?? baseY) + (seg.dy ?? 0);
        const baselineShift =
          seg.style.dominantBaseline === 'middle' || seg.style.dominantBaseline === 'central'
            ? (fontPt * MM_PER_PT) * 0.35
            : 0;
        const p = transformPoint(ctm, sx, sy);

        doc.setFont('helvetica', isBold ? 'bold' : 'normal');
        doc.setFontSize(fontPt);
        doc.setTextColor(tr, tg, tb);
        const align =
          seg.style.textAnchor === 'middle'
            ? 'center'
            : seg.style.textAnchor === 'end'
              ? 'right'
              : 'left';

        withOpacity(seg.style.opacity, () => {
          const textOpts: Record<string, unknown> = { align };
          if (angleDeg !== 0) textOpts.angle = angleDeg;
          doc.text(seg.text, p.x, p.y + baselineShift, textOpts);
        });
      });
    }
  };

  renderNode(svgElement, rootMatrix, defaultStyle);

  await Promise.resolve(doc.save(filename, { returnPromise: true }));
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import QRCode from 'qrcode';
import type { jsPDF } from 'jspdf';
import type { CuttablePanelPart, EdgeBandingSidesMm, PanelOverride } from '../types/cutList';
import type { NestingResult } from '../types/nesting';
import type { StudioProfile } from '../types/studio';
import { drawStudioHeader, getStudioName } from './pdfBranding';

export interface PanelLabelPdfMeta {
  projectName?: string;
  modelRevisionHash?: string;
  isNestingStale?: boolean;
  filename?: string;
  overrides?: Record<string, PanelOverride>;
  polygonalPartIds?: string[];
  studioProfile?: StudioProfile;
}

export interface PanelNestingPlacementRef {
  sheetIndex: number;
  pieceIndex: number;
  rotated90: boolean;
}

export interface PanelQrPayload {
  id: string;
  mod: string;
  p: string;
  dim: string;
  edge: string;
  mat: string;
  sh: string;
}

interface LabelUnitItem {
  instanceId: string;
  unitNumber: number;
  totalUnits: number;
  part: CuttablePanelPart;
  placement: PanelNestingPlacementRef | null;
  isPolygonal: boolean;
}

const ZERO_EDGES: EdgeBandingSidesMm = { top: 0, bottom: 0, left: 0, right: 0 };

function truncateText(text: string, maxLen: number): string {
  const clean = (text || '').trim();
  if (clean.length <= maxLen) return clean;
  if (maxLen <= 1) return clean.slice(0, maxLen);
  return `${clean.slice(0, maxLen - 1)}…`;
}

function formatEdgeNum(n: number | undefined): string {
  if (!n || n <= 0) return '0';
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(1)));
}

/**
 * Ndërton payload JSON kompakt (< 180 karaktere) dhe deterministik për kodin QR të panelit.
 */
export function buildPanelQrPayload(
  part: CuttablePanelPart,
  placement?: PanelNestingPlacementRef | null,
  unitSuffix?: string
): string {
  const eb = part.edgeBandingMm ?? ZERO_EDGES;
  const dim = `${part.lengthMm}x${part.widthMm}x${part.thicknessMm}`;
  const edge = `${formatEdgeNum(eb.top)}/${formatEdgeNum(eb.bottom)}/${formatEdgeNum(eb.left)}/${formatEdgeNum(eb.right)}`;
  const sh = placement ? `F${placement.sheetIndex}-P${placement.pieceIndex}` : '-';

  let idMax = 24;
  let modMax = 20;
  let partMax = 26;
  let matMax = 20;

  const rawId = unitSuffix ? `${part.id}#${unitSuffix}` : part.id;

  const makePayload = (): PanelQrPayload => ({
    id: truncateText(rawId, idMax),
    mod: truncateText(part.moduleLabel || part.moduleId, modMax),
    p: truncateText(part.partName, partMax),
    dim,
    edge,
    mat: truncateText(part.materialKey, matMax),
    sh,
  });

  let serialized = JSON.stringify(makePayload());
  while (serialized.length >= 180 && (modMax > 6 || partMax > 8 || matMax > 6 || idMax > 8)) {
    modMax = Math.max(6, modMax - 4);
    partMax = Math.max(8, partMax - 4);
    matMax = Math.max(6, matMax - 4);
    idMax = Math.max(8, idMax - 4);
    serialized = JSON.stringify(makePayload());
  }

  return serialized;
}

/**
 * Vizaton kodin QR 100% vektorial me jsPDF doc.rect(...) pa përdorur <canvas>.
 */
function drawVectorQrCode(
  doc: jsPDF,
  payload: string,
  x: number,
  y: number,
  sizeMm: number
): void {
  const qr = QRCode.create(payload, { errorCorrectionLevel: 'M' });
  const count = qr.modules.size;
  const moduleSize = sizeMm / count;

  // Sfond i bardhë i pastër me kornizë të hollë
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.2);
  doc.rect(x - 0.8, y - 0.8, sizeMm + 1.6, sizeMm + 1.6, 'FD');

  doc.setFillColor(15, 23, 42);
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.modules.get(row, col)) {
        doc.rect(
          x + col * moduleSize,
          y + row * moduleSize,
          moduleSize + 0.02,
          moduleSize + 0.02,
          'F'
        );
      }
    }
  }
}

/**
 * Vizaton skicën 4-anësore të kantimit (Edge Banding):
 * - >= 2mm: vijë e trashë e zezë e plotë
 * - > 0 && < 2mm (p.sh. 0.4mm): vijë e hollë e ndërprerë
 * - 0mm: pa vijë brinje
 */
function drawEdgeBandingDiagram(
  doc: jsPDF,
  eb: EdgeBandingSidesMm,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Baza e panelit (kornizë gri shumë e lehtë referuese)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.15);
  doc.rect(x, y, w, h, 'FD');

  const drawSide = (
    thickness: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ) => {
    if (!thickness || thickness <= 0) return;

    if (thickness >= 2) {
      if (typeof (doc as unknown as { setLineDashPattern?: Function }).setLineDashPattern === 'function') {
        (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([], 0);
      }
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(1.0);
      doc.line(x1, y1, x2, y2);
    } else {
      if (typeof (doc as unknown as { setLineDashPattern?: Function }).setLineDashPattern === 'function') {
        (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([1.0, 0.8], 0);
      }
      doc.setDrawColor(37, 99, 235);
      doc.setLineWidth(0.35);
      doc.line(x1, y1, x2, y2);
    }
  };

  drawSide(eb.top ?? 0, x, y, x + w, y);
  drawSide(eb.bottom ?? 0, x, y + h, x + w, y + h);
  drawSide(eb.left ?? 0, x, y, x, y + h);
  drawSide(eb.right ?? 0, x + w, y, x + w, y + h);

  if (typeof (doc as unknown as { setLineDashPattern?: Function }).setLineDashPattern === 'function') {
    (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([], 0);
  }
}

/**
 * Krijon dokumentin PDF vektorial (A4 Portrait, 2 kolona × 5 rreshta = 10 etiketa/faqe)
 * për etiketat e prodhimit me kod QR.
 */
export async function buildPanelLabelsPdfDocument(
  parts: CuttablePanelPart[],
  nestingResult?: NestingResult,
  meta?: PanelLabelPdfMeta
): Promise<jsPDF> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const projectName = meta?.projectName || '3DPanel';
  const isStale = Boolean(
    meta?.isNestingStale ||
      (nestingResult &&
        meta?.modelRevisionHash &&
        nestingResult.modelRevisionHash !== meta.modelRevisionHash)
  );

  // Harta e vendosjes nga rezultati valid i Nesting-ut
  const placementMap = new Map<string, PanelNestingPlacementRef>();
  if (nestingResult && !isStale) {
    for (const sheet of nestingResult.sheets) {
      sheet.placedParts.forEach((placed, idx) => {
        placementMap.set(placed.instanceId, {
          sheetIndex: sheet.sheetIndex,
          pieceIndex: idx + 1,
          rotated90: placed.rotated90,
        });
      });
    }
  }

  const polygonalSet = new Set(meta?.polygonalPartIds ?? []);

  // Zgjero çdo CuttablePanelPart sipas sasisë (quantity) -> 1 etiketë për çdo copë fizike
  const labelUnits: LabelUnitItem[] = [];
  for (const rawPart of parts) {
    const ov = meta?.overrides?.[rawPart.id];
    const part: CuttablePanelPart = ov
      ? {
          ...rawPart,
          grainLocked: ov.grainLocked ?? rawPart.grainLocked,
          materialKey: ov.materialKey ?? rawPart.materialKey,
          edgeBandingMm: ov.edgeBandingMm ?? rawPart.edgeBandingMm,
        }
      : rawPart;

    const qty = Math.max(1, part.quantity || 1);
    const isPolygonal =
      polygonalSet.has(part.id) ||
      /cnc|poligon|qoshe|l-shape|notch/i.test(part.partName);

    for (let q = 1; q <= qty; q++) {
      const instanceId = `${part.id}_inst_${q}`;
      const placement = placementMap.get(instanceId) ?? null;
      labelUnits.push({
        instanceId,
        unitNumber: q,
        totalUnits: qty,
        part,
        placement,
        isPolygonal,
      });
    }
  }

  const pageWidth = 210;
  const pageHeight = 297;
  const labelsPerPage = 10; // 2 kolona × 5 rreshta
  const cols = 2;
  const marginX = 8;
  const startY = 16;
  const cellW = 95;
  const cellH = 52;
  const gapX = 4;
  const gapY = 3;

  const totalPages = Math.max(1, Math.ceil(labelUnits.length / labelsPerPage));
  const today = new Date().toISOString().slice(0, 10);

  const drawPageChrome = (pageNum: number) => {
    drawStudioHeader(doc, meta?.studioProfile, marginX, 7, pageWidth / 2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${getStudioName(meta?.studioProfile)} — Etiketa Prodhimi (QR) · ${truncateText(projectName, 36)}`,
      marginX,
      13
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    if (isStale) {
      doc.setTextColor(180, 83, 9);
      doc.text('Kujdes: Plani i prerjes është i skaduar (pa referencë flete)', pageWidth - marginX, 8.5, {
        align: 'right',
      });
    } else {
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Gjithsej: ${labelUnits.length} etiketa · Data: ${today}`,
        pageWidth - marginX,
        8.5,
        { align: 'right' }
      );
    }

    // Fundi i faqes
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Prerje sipas vijave të ndërprera · Kantim: vijë e trashë = 2mm, e ndërprerë = 0.4mm',
      marginX,
      pageHeight - 4.5
    );
    doc.text(`Faqja ${pageNum} / ${totalPages}`, pageWidth - marginX, pageHeight - 4.5, {
      align: 'right',
    });
  };

  if (labelUnits.length === 0) {
    drawPageChrome(1);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text('Nuk ka panele për gjenerimin e etiketave.', marginX, 26);
    return doc;
  }

  for (let idx = 0; idx < labelUnits.length; idx++) {
    const pageIndex = Math.floor(idx / labelsPerPage);
    const indexOnPage = idx % labelsPerPage;

    if (indexOnPage === 0) {
      if (pageIndex > 0) {
        doc.addPage('a4', 'portrait');
      }
      drawPageChrome(pageIndex + 1);
    }

    const col = indexOnPage % cols;
    const row = Math.floor(indexOnPage / cols);
    const x = marginX + col * (cellW + gapX);
    const y = startY + row * (cellH + gapY);

    const item = labelUnits[idx];
    const { part, placement, isPolygonal } = item;
    const eb = part.edgeBandingMm ?? ZERO_EDGES;

    // 1. Korniza e prerjes me vija të holla të ndërprera
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    if (typeof (doc as unknown as { setLineDashPattern?: Function }).setLineDashPattern === 'function') {
      (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([1.5, 1.5], 0);
    }
    doc.rect(x, y, cellW, cellH, 'FD');
    if (typeof (doc as unknown as { setLineDashPattern?: Function }).setLineDashPattern === 'function') {
      (doc as unknown as { setLineDashPattern: (p: number[], ph: number) => void }).setLineDashPattern([], 0);
    }

    // 2. Shiriti i sipërm i etiketës (Projekti + Referenca në Fletë)
    doc.setFillColor(241, 245, 249);
    doc.rect(x + 0.3, y + 0.3, cellW - 0.6, 7.2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    const qtyTag = item.totalUnits > 1 ? ` [${item.unitNumber}/${item.totalUnits}]` : '';
    doc.text(`${truncateText(projectName, 22)}${qtyTag}`, x + 2.5, y + 5.1);

    // Referenca e fletës
    if (placement) {
      doc.setFillColor(219, 234, 254);
      doc.setDrawColor(147, 197, 253);
      doc.setLineWidth(0.2);
      doc.roundedRect(x + cellW - 31, y + 1.2, 29, 5.2, 1, 1, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(29, 78, 216);
      doc.text(
        `Fleta #${placement.sheetIndex} · Pjesa #${placement.pieceIndex}`,
        x + cellW - 16.5,
        y + 4.8,
        { align: 'center' }
      );
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(isStale ? 180 : 100, isStale ? 83 : 116, isStale ? 9 : 139);
      doc.text(
        isStale ? 'Plan i skaduar' : 'Pa fletë nesting',
        x + cellW - 2.5,
        y + 4.9,
        { align: 'right' }
      );
    }

    // 3. Kolona e majtë e të dhënave
    const textX = x + 2.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(truncateText(`Moduli: ${part.moduleLabel}`, 34), textX, y + 12.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(truncateText(part.partName, 28), textX, y + 17.4);

    // Përmasat në mm
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(29, 78, 216);
    doc.text(
      `${part.lengthMm} × ${part.widthMm} × ${part.thicknessMm} mm`,
      textX,
      y + 23.2
    );

    // Materiali
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(51, 65, 85);
    doc.text(truncateText(`Mat: ${part.materialKey}`, 36), textX, y + 28.0);

    // Fija e drurit + CNC
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(part.grainLocked ? 146 : 4, part.grainLocked ? 64 : 120, part.grainLocked ? 14 : 87);
    const grainText = part.grainLocked ? 'Fija e bllokuar (Grain)' : 'Rrotullim i lire';
    const cncText = part.cncOperation
      ? ` · ${part.cncOperation}`
      : isPolygonal
        ? ' · CNC Poligonale'
        : '';
    doc.text(`${grainText}${cncText}`, textX, y + 32.5);

    // Skema e kantimit (4 anët + teksti përmbledhës)
    const edgeSummary = `Kant: T${formatEdgeNum(eb.top)} / B${formatEdgeNum(eb.bottom)} / L${formatEdgeNum(eb.left)} / R${formatEdgeNum(eb.right)}`;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(30, 41, 59);
    doc.text(edgeSummary, textX, y + 38.2);

    // Mini-drejtkëndëshi 4-anësor i kantimit
    drawEdgeBandingDiagram(doc, eb, textX + 0.5, y + 40.0, 22, 9.5);

    // Legjenda e shkurtër pranë skicës së kantit
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(100, 116, 139);
    doc.text('2mm = e trashe', textX + 25, y + 43.5);
    doc.text('0.4mm = e nderprere', textX + 25, y + 47.5);

    // 4. Kodi QR 100% vektorial djathtas
    const unitTag = item.totalUnits > 1 ? `${item.unitNumber}` : undefined;
    const qrPayload = buildPanelQrPayload(part, placement, unitTag);
    const qrSize = 25;
    const qrX = x + cellW - qrSize - 3.5;
    const qrY = y + 11.5;

    drawVectorQrCode(doc, qrPayload, qrX, qrY, qrSize);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      truncateText(placement ? `F${placement.sheetIndex}-P${placement.pieceIndex} · ${part.id}` : part.id, 20),
      qrX + qrSize / 2,
      qrY + qrSize + 4.2,
      { align: 'center' }
    );
  }

  return doc;
}

/**
 * Gjeneron dhe shkarkon PDF-në vektoriale me etiketat e prodhimit QR.
 */
export async function exportPanelLabelsToPdf(
  parts: CuttablePanelPart[],
  nestingResult?: NestingResult,
  meta?: PanelLabelPdfMeta
): Promise<void> {
  const doc = await buildPanelLabelsPdfDocument(parts, nestingResult, meta);
  const today = new Date().toISOString().slice(0, 10);
  const filename = meta?.filename || `3DPanel_Etiketa_QR_${today}.pdf`;
  doc.save(filename);
}

export const generatePanelLabelsPdf = exportPanelLabelsToPdf;

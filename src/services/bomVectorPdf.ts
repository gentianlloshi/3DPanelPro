/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { jsPDF } from 'jspdf';
import autoTable, { type UserOptions } from 'jspdf-autotable';
import type { StudioProfile } from '../types/studio';
import { drawStudioHeader, getStudioName } from './pdfBranding';

export interface BomPdfKpiCard {
  label: string;
  value: string;
  accentColor?: [number, number, number];
}

export interface BomPdfDocumentOptions {
  brandTitle: string;
  subtitle: string;
  dateStr: string;
  metaRightLine?: string;
  kpis: BomPdfKpiCard[];
  warningBanner?: string | null;
  footerLeft: string;
  studioProfile?: StudioProfile;
}

const PAGE_W = 297;
const PAGE_H = 210;
const MARGIN_X = 12;

export async function createLandscapeBomPdfBase(
  opts: BomPdfDocumentOptions
): Promise<{ doc: jsPDF; startY: number }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // 1. Koka e Dokumentit
  drawStudioHeader(doc, opts.studioProfile, MARGIN_X, 9, PAGE_W / 2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(opts.brandTitle || getStudioName(opts.studioProfile), MARGIN_X, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(opts.subtitle, MARGIN_X, 25.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Data: ${opts.dateStr}`, PAGE_W - MARGIN_X, 14, { align: 'right' });
  if (opts.metaRightLine) {
    doc.text(opts.metaRightLine, PAGE_W - MARGIN_X, 19.5, { align: 'right' });
  }

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(MARGIN_X, 29, PAGE_W - MARGIN_X, 29);

  // 2. Kartat KPI
  let cursorY = 33;
  if (opts.kpis.length > 0) {
    const count = opts.kpis.length;
    const gap = 3;
    const totalW = PAGE_W - MARGIN_X * 2;
    const cardW = (totalW - gap * (count - 1)) / count;
    const cardH = 13.5;

    opts.kpis.forEach((kpi, idx) => {
      const x = MARGIN_X + idx * (cardW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, cursorY, cardW, cardH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(kpi.label, x + 2.5, cursorY + 4.8);

      const accent = kpi.accentColor ?? [15, 23, 42];
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(accent[0], accent[1], accent[2]);
      doc.text(kpi.value, x + 2.5, cursorY + 10.6);
    });

    cursorY += cardH + 5;
  }

  // 3. Banner Paralajmërimi (nëse ekziston)
  if (opts.warningBanner) {
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(245, 158, 11);
    doc.setLineWidth(0.35);
    doc.roundedRect(MARGIN_X, cursorY, PAGE_W - MARGIN_X * 2, 9, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(146, 64, 14);
    doc.text(opts.warningBanner, MARGIN_X + 3, cursorY + 5.8);
    cursorY += 12.5;
  }

  return { doc, startY: cursorY };
}

export function drawSectionHeading(
  doc: jsPDF,
  title: string,
  y: number
): number {
  let targetY = y;
  if (targetY > PAGE_H - 34) {
    doc.addPage('a4', 'landscape');
    targetY = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(title, MARGIN_X, targetY);

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(MARGIN_X, targetY + 1.8, PAGE_W - MARGIN_X, targetY + 1.8);

  return targetY + 4;
}

export function runVectorBomTable(
  doc: jsPDF,
  options: Omit<UserOptions, 'margin'>
): number {
  autoTable(doc, {
    margin: { top: 14, right: MARGIN_X, bottom: 16, left: MARGIN_X },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 2,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
      lineColor: [15, 23, 42],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    ...options,
  });

  const lastAutoTable = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  const fallbackStartY = typeof options.startY === 'number' ? options.startY : 30;
  return (lastAutoTable?.finalY ?? fallbackStartY + 12) + 7;
}

export function applyBomPageFooters(doc: jsPDF, footerLeft: string): void {
  const internalDoc = doc as unknown as {
    getNumberOfPages?: () => number;
    setPage?: (n: number) => void;
  };
  const totalPages =
    typeof internalDoc.getNumberOfPages === 'function'
      ? Math.max(1, internalDoc.getNumberOfPages())
      : 1;

  for (let p = 1; p <= totalPages; p++) {
    if (typeof internalDoc.setPage === 'function') {
      internalDoc.setPage(p);
    }

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(MARGIN_X, PAGE_H - 12, PAGE_W - MARGIN_X, PAGE_H - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(footerLeft, MARGIN_X, PAGE_H - 7.5);
    doc.text(`Faqja ${p} / ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 7.5, {
      align: 'right',
    });
  }
}

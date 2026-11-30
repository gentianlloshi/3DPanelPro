/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { NestingResult, SheetStockConfig } from '../types/nesting';
import type { StudioProfile } from '../types/studio';
import { drawStudioHeader, getStudioName } from './pdfBranding';

/**
 * Eksporton planin e nesting-ut të fletëve drejtpërdrejt në PDF vektoriale A4 Landscape me jsPDF.
 * Nuk përdor html2pdf.js apo rasterizim canvas, duke garantuar rezolucion të mprehtë printimi.
 */
export async function exportNestingToPdf(
  result: NestingResult,
  config: SheetStockConfig,
  filename?: string,
  studioProfile?: StudioProfile,
): Promise<void> {
  const { jsPDF } = await import('jspdf');

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 297;
  const pageHeight = 210;
  const marginX = 14;
  const marginTop = 12;

  const totalSheets = result.sheets.length;

  if (totalSheets === 0) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    drawStudioHeader(pdf, studioProfile, marginX, 12, pageWidth / 2);
    pdf.text(`${getStudioName(studioProfile)} — Plani i Prerjes`, marginX, 24);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.text('Nuk ka fletë të gjeneruara për këtë konfigurim.', marginX, 34);
    pdf.save(filename || `3DPanel_Plani_Prerjes_${new Date().toISOString().slice(0, 10)}.pdf`);
    return;
  }

  result.sheets.forEach((sheet, sheetIdx) => {
    if (sheetIdx > 0) {
      pdf.addPage('a4', 'landscape');
    }

    // 1. Koka e Dokumentit
    pdf.setFillColor(248, 250, 252); // #f8fafc
    pdf.rect(0, 0, pageWidth, pageHeight, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.setTextColor(15, 23, 42); // #0f172a
    drawStudioHeader(pdf, studioProfile, marginX, marginTop, pageWidth / 2);
    pdf.text(`${getStudioName(studioProfile)} — Plani i Prerjes (Sheet Nesting)`, marginX, marginTop + 10);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(71, 85, 105); // #475569
    const dateStr = new Date().toLocaleDateString('sq-AL', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    pdf.text(
      `Fleta ${sheet.sheetIndex} nga ${totalSheets}  |  Materiali: ${sheet.materialKey} (${sheet.thicknessMm} mm)  |  Data: ${dateStr}`,
      marginX,
      marginTop + 16
    );

    // Karta e Statistikave djathtas
    const statBoxW = 90;
    const statBoxH = 10;
    const statBoxX = pageWidth - marginX - statBoxW;
    const statBoxY = marginTop + 2;

    pdf.setFillColor(241, 245, 249);
    pdf.setDrawColor(203, 213, 225);
    pdf.setLineWidth(0.3);
    pdf.roundedRect(statBoxX, statBoxY, statBoxW, statBoxH, 1.5, 1.5, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(15, 23, 42);
    pdf.text(
      `Efikasiteti: ${sheet.efficiencyPct}%  ·  Mbetje: ${sheet.wastePct}%  ·  Pjesë: ${sheet.placedParts.length}`,
      statBoxX + 4,
      statBoxY + 6.5
    );

    // 2. Zona e Vizatimit të Fletës (Diagrami CAD)
    const availW = pageWidth - 2 * marginX; // ~269 mm
    const sheetTopY = marginTop + 22; // Hapësirë e sigurt poshtë titullit dhe kartës së statistikave
    const availH = pageHeight - sheetTopY - 14; // ~162 mm

    const scale = Math.min(availW / sheet.sheetLengthMm, availH / sheet.sheetWidthMm);
    const drawW = sheet.sheetLengthMm * scale;
    const drawH = sheet.sheetWidthMm * scale;
    const drawX = marginX + (availW - drawW) / 2;
    const drawY = sheetTopY + (availH - drawH) / 2;

    // Fleta Bazë (Konturi i jashtëm)
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(100, 116, 139); // #64748b
    pdf.setLineWidth(0.5);
    pdf.rect(drawX, drawY, drawW, drawH, 'FD');

    // Trim Margin (Kufiri i brendshëm i krasitjes)
    if (config.trimMarginMm > 0) {
      const trimPx = config.trimMarginMm * scale;
      pdf.setDrawColor(203, 213, 225); // #cbd5e1
      pdf.setLineWidth(0.2);
      if (typeof (pdf as any).setLineDashPattern === 'function') {
        (pdf as any).setLineDashPattern([1.5, 1.5], 0);
      }
      pdf.rect(drawX + trimPx, drawY + trimPx, drawW - 2 * trimPx, drawH - 2 * trimPx, 'D');
      if (typeof (pdf as any).setLineDashPattern === 'function') {
        (pdf as any).setLineDashPattern([], 0); // Rivendos vijën e plotë
      }
    }

    // 3. Vizatimi i Paneleve të Vendosura
    sheet.placedParts.forEach((p, pIdx) => {
      const px = drawX + p.xMm * scale;
      const py = drawY + p.yMm * scale;
      const pw = p.placedLengthMm * scale;
      const ph = p.placedWidthMm * scale;

      // Zgjedhje ngjyre e butë me nuancë të lehtë për kontrast
      const colorAlt = pIdx % 2 === 0 ? [224, 242, 254] : [241, 245, 249]; // #e0f2fe vs #f1f5f9
      pdf.setFillColor(colorAlt[0], colorAlt[1], colorAlt[2]);
      pdf.setDrawColor(51, 65, 85); // #334155
      pdf.setLineWidth(0.35);
      pdf.rect(px, py, pw, ph, 'FD');

      // Shfaq tekstin nëse madhësia e panelit në PDF e lejon
      if (pw >= 14 && ph >= 6) {
        pdf.setTextColor(15, 23, 42);
        pdf.setFont('helvetica', 'bold');

        const titleSize = Math.max(5.5, Math.min(8, ph * 0.28, pw * 0.12));
        pdf.setFontSize(titleSize);

        // Emri i pjesës
        const maxChars = Math.max(4, Math.floor(pw / (titleSize * 0.45)));
        const truncatedName =
          p.part.partName.length > maxChars
            ? `${p.part.partName.slice(0, maxChars - 1)}…`
            : p.part.partName;

        pdf.text(truncatedName, px + 1.5, py + titleSize + 1);

        // Përmasat L × W dhe treguesit
        if (ph >= 11) {
          pdf.setFont('helvetica', 'normal');
          const dimSize = Math.max(5, titleSize - 1);
          pdf.setFontSize(dimSize);
          pdf.setTextColor(71, 85, 105);

          const rotIndicator = p.rotated90 ? ' [Rrot 90]' : '';
          const grainIndicator = p.part.grainLocked ? ' [Fije]' : '';
          const dimText = `${p.part.lengthMm}×${p.part.widthMm}${rotIndicator}${grainIndicator}`;
          pdf.text(dimText, px + 1.5, py + titleSize + dimSize + 2.5);
        }
      }
    });

    // 4. Fundi i Faqes (Legendë & Parametra)
    const footerY = pageHeight - 6;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      `Fleta: ${sheet.sheetLengthMm}×${sheet.sheetWidthMm} mm · Kerf: ${config.sawKerfMm} mm · Trim: ${config.trimMarginMm} mm · Fije Druri: ${config.respectGrain ? 'Respektuar' : 'Injoruar'}`,
      marginX,
      footerY
    );

    pdf.text(
      `3DPanel CAD Engine v2.10.2 · Faqe ${sheetIdx + 1} nga ${totalSheets}`,
      pageWidth - marginX,
      footerY,
      { align: 'right' }
    );
  });

  const finalName =
    filename || `3DPanel_Plani_Prerjes_${new Date().toISOString().slice(0, 10)}.pdf`;
  pdf.save(finalName);
}

export const exportNestingPlanToPdf = (
  result: NestingResult,
  config?: SheetStockConfig,
  filename?: string
) =>
  exportNestingToPdf(
    result,
    config || {
      sheetLengthMm: 2800,
      sheetWidthMm: 2070,
      trimMarginMm: 10,
      sawKerfMm: 4,
      respectGrain: true,
    },
    filename
  );

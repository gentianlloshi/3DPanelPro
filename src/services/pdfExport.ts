/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { jsPDF } from 'jspdf';
import type { BomReport } from './bomCalculator';
import { KITCHEN_PRODUCTION_STANDARDS } from '../types/kitchen';
import type {
  LinkageBomItem,
  LinkageDoorInput,
  LinkageDoorSolution,
} from '../types/linkageDoor';
import {
  applyBomPageFooters,
  createLandscapeBomPdfBase,
  drawSectionHeading,
  runVectorBomTable,
} from './bomVectorPdf';
import {
  renderSvgToVectorPdf,
  type Export2dViewPdfOptions,
  type TwoDViewKind,
} from './svgVectorPdf';

export type { TwoDViewKind, Export2dViewPdfOptions };

export async function buildKitchenBomPdfDocument(
  bom: BomReport,
  options?: { filename?: string; title?: string }
): Promise<jsPDF> {
  const today = new Date().toISOString().slice(0, 10);
  const title = options?.title ?? 'Lista e Prerjes & BOM (PartSpec v2)';
  const sourceBadge =
    bom.source === 'host-configuration' ? 'Core/Host Autoritet' : 'BOM Paraprak (Browser)';
  const footerLeft =
    'Njesite ne mm · Kontrata v2 (3dpanel.kitchen.v2) · Perputhshmeri me makinerite CNC Biesse & Homag';

  const { doc, startY } = await createLandscapeBomPdfBase({
    brandTitle: '3DPanel — Kuzhina Modulare',
    subtitle: title,
    dateStr: today,
    metaRightLine: `Burimi: ${sourceBadge}`,
    footerLeft,
    kpis: [
      {
        label: 'Gjatesia e Plote',
        value: `${Number(bom.totalRunLengthCm.toFixed(1))} cm`,
        accentColor: [29, 78, 216],
      },
      {
        label: 'Melamine / MDF',
        value: `${Number(bom.totalBoardAreaM2.toFixed(2))} m2`,
      },
      {
        label: 'Buza 2mm / 0.4mm',
        value: `${Number(bom.totalEdgeBandingM.toFixed(2))}m / ${Number((bom.totalEdgeBanding04M ?? 0).toFixed(2))}m`,
        accentColor: [4, 120, 87],
      },
      {
        label: `Banak (${KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm}cm)`,
        value: `${Number(bom.totalWorktopAreaM2.toFixed(2))} m2`,
        accentColor: [180, 83, 9],
      },
      {
        label: 'Backsplash / Xham',
        value: `${Number((bom.backsplashAreaM2 ?? 0).toFixed(2))} / ${Number((bom.glassAreaM2 ?? 0).toFixed(2))} m2`,
        accentColor: [3, 105, 161],
      },
      {
        label: 'LED / Kornishe',
        value: `${Number((bom.ledMeters ?? 0).toFixed(2))}m / ${Number((bom.corniceMeters ?? 0).toFixed(2))}m`,
        accentColor: [109, 40, 217],
      },
    ],
  });

  let cursorY = drawSectionHeading(
    doc,
    `Lista e Prerjes & Paneleve (${bom.cuttingList.length} rreshta)`,
    startY
  );

  const cuttingBody =
    bom.cuttingList.length > 0
      ? bom.cuttingList.map((item, idx) => [
          idx + 1,
          item.moduleName,
          item.role ? `${item.partName} [${item.role}]` : item.partName,
          item.material,
          item.thicknessMm,
          item.lengthMm,
          item.widthMm,
          item.quantity,
          item.edgeBanding2mm,
          item.operations?.length
            ? `${item.operations.join(', ')} · ${item.notes}`
            : item.notes,
        ])
      : [['—', 'Nuk ka panele në listë.', '', '', '', '', '', '', '', '']];

  cursorY = runVectorBomTable(doc, {
    startY: cursorY,
    head: [
      [
        '#',
        'Moduli',
        'Pjesa',
        'Materiali',
        'Trash.',
        'L (mm)',
        'W (mm)',
        'Sasia',
        'Buza',
        'Operacione / Shënime',
      ],
    ],
    body: cuttingBody,
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      4: { cellWidth: 14, halign: 'right' },
      5: { cellWidth: 18, halign: 'right', textColor: [29, 78, 216], fontStyle: 'bold' },
      6: { cellWidth: 18, halign: 'right', textColor: [29, 78, 216], fontStyle: 'bold' },
      7: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      8: { cellWidth: 26, textColor: [4, 120, 87] },
    },
  });

  cursorY = drawSectionHeading(
    doc,
    `Mekanizmat & Hardware (${bom.hardwareList.length} zëra)`,
    cursorY
  );

  const hardwareBody =
    bom.hardwareList.length > 0
      ? bom.hardwareList.map((hw, idx) => [
          idx + 1,
          hw.name,
          hw.description,
          hw.quantity,
          hw.unit,
        ])
      : [['—', 'Nuk ka hardware në listë.', '', '', '']];

  cursorY = runVectorBomTable(doc, {
    startY: cursorY,
    head: [['Nr', 'Emri i Mekanizmit', 'Specifikimi Teknik', 'Sasia', 'Njësia']],
    body: hardwareBody,
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      3: { cellWidth: 22, halign: 'right', fontStyle: 'bold', textColor: [29, 78, 216] },
      4: { cellWidth: 24 },
    },
  });

  if (bom.appliancesList.length > 0) {
    cursorY = drawSectionHeading(
      doc,
      'Fixtures & Pajisje Elektro (Jo në listën e prerjes — Parimi A5)',
      cursorY
    );

    runVectorBomTable(doc, {
      startY: cursorY,
      head: [['Emri', 'Tipi', 'Varianti', 'Gjerësia (cm)']],
      body: bom.appliancesList.map((app) => [
        app.name,
        app.type,
        app.variant ?? '-',
        `${app.widthCm} cm`,
      ]),
      columnStyles: {
        3: { cellWidth: 32, halign: 'right', fontStyle: 'bold', textColor: [180, 83, 9] },
      },
    });
  }

  applyBomPageFooters(doc, footerLeft);
  return doc;
}

export async function exportBomToPdf(
  bom: BomReport,
  options?: { filename?: string; title?: string }
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const filename = options?.filename ?? `3DPanel_Kuzhina_BOM_${today}.pdf`;
  const doc = await buildKitchenBomPdfDocument(bom, options);
  doc.save(filename);
}

export async function buildLinkageBomPdfDocument(
  input: LinkageDoorInput,
  solution: LinkageDoorSolution,
  bomItems: LinkageBomItem[],
  options?: { filename?: string; title?: string }
): Promise<jsPDF> {
  const today = new Date().toISOString().slice(0, 10);
  const title = options?.title ?? 'Lista e Prerjes, Profilet 6063-T5 & Pajisjet (BOM)';
  const systemBadge = input.isPocketMode
    ? `Me Xhep Druri (D=${input.D_pocket} mm)`
    : 'Palosje brenda hapësirës (Pa Xhep)';
  const footerLeft = `Njesite ne mm · Profil Alumin 6063-T5 (20x40 mm, Pitch ${solution.trackPitch} mm) · Xham i Temperuar 8 mm`;

  const { doc, startY } = await createLandscapeBomPdfBase({
    brandTitle: '3DPanel — Linkage Pocket Door',
    subtitle: title,
    dateStr: today,
    metaRightLine: `Konfigurimi: ${systemBadge}`,
    footerLeft,
    warningBanner: solution.warning ? `Kujdes Inxhinierik: ${solution.warning}` : null,
    kpis: [
      {
        label: 'Hapesira e Lire (L_clear)',
        value: `${input.L_clear} mm`,
        accentColor: [29, 78, 216],
      },
      {
        label: 'Lartesia (H_opening)',
        value: `${input.H_opening} mm`,
        accentColor: [4, 120, 87],
      },
      {
        label: 'Kanatet (W_p x H_p)',
        value: `${solution.N} x (${solution.panelWidth} x ${solution.panelHeight})`,
      },
      {
        label: 'Xhami 8mm (glassW x H)',
        value: `${solution.glassW} x ${solution.glassH} mm`,
        accentColor: [3, 105, 161],
      },
      {
        label: 'Gjatesia Totale e Shines',
        value: `${solution.totalTrackLength} mm`,
        accentColor: [180, 83, 9],
      },
      {
        label: 'Peshe / Amortizatore',
        value: `${solution.panelWeightKg} kg · ${solution.damperCount} cope`,
        accentColor: [109, 40, 217],
      },
    ],
  });

  const cursorY = drawSectionHeading(
    doc,
    `Specifikimi i Prerjes & Mekanizmat (${bomItems.length} artikuj)`,
    startY
  );

  const body =
    bomItems.length > 0
      ? bomItems.map((item, idx) => [
          idx + 1,
          item.category,
          item.description ? `${item.name}\n${item.description}` : item.name,
          item.dimensionsMm ?? '—',
          item.quantity,
          item.unit,
          item.material ?? '—',
        ])
      : [['—', 'Nuk ka artikuj në listë.', '', '', '', '', '']];

  runVectorBomTable(doc, {
    startY: cursorY,
    head: [
      [
        '#',
        'Kategoria',
        'Artikulli & Specifikimi',
        'Përmasat (mm)',
        'Sasia',
        'Njësia',
        'Materiali',
      ],
    ],
    body,
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      3: { cellWidth: 36, textColor: [29, 78, 216], fontStyle: 'bold' },
      4: { cellWidth: 18, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 20 },
    },
  });

  applyBomPageFooters(doc, footerLeft);
  return doc;
}

export async function exportLinkageBomToPdf(
  input: LinkageDoorInput,
  solution: LinkageDoorSolution,
  bomItems: LinkageBomItem[],
  options?: { filename?: string; title?: string }
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const filename = options?.filename ?? `3DPanel_LinkageDoor_BOM_${today}.pdf`;
  const doc = await buildLinkageBomPdfDocument(input, solution, bomItems, options);
  doc.save(filename);
}

export async function export2dSvgToPdf(
  svgElement: SVGSVGElement,
  options: Export2dViewPdfOptions
): Promise<void> {
  await renderSvgToVectorPdf(svgElement, options);
}

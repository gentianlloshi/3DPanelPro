/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ProjectCosting } from '../types/costing';
import type { StudioProfile } from '../types/studio';

export interface CommercialQuoteInput {
  costing: ProjectCosting;
  clientName: string;
  projectName: string;
  validityDays?: number;
  filename?: string;
  studioProfile?: StudioProfile;
  items?: Array<{ description: string; quantity: number; unitPrice: number }>;
}

export async function exportCommercialQuoteToPdf(input: CommercialQuoteInput): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const profile = input.studioProfile;
  const name = profile?.companyName.trim() || '3DPanel Studio';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(name, 16, 18);
  doc.setFontSize(14);
  doc.text('PREVENTIV / OFERTË KOMERCIALE', 16, 29);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Klienti: ${input.clientName || '—'}`, 16, 38);
  doc.text(`Projekti: ${input.projectName || '—'}`, 16, 44);
  if (profile?.phone || profile?.email || profile?.address) doc.text([profile.phone, profile.email, profile.address].filter(Boolean).join(' · '), 16, 50);
  const currency = input.costing.currency;
  const rows = (input.items?.length ? input.items : [{ description: 'Punim mobilieri sipas projektit', quantity: 1, unitPrice: input.costing.sellingPrice }]).map((item) => [item.description, String(item.quantity), `${item.unitPrice.toFixed(2)} ${currency}`, `${(item.quantity * item.unitPrice).toFixed(2)} ${currency}`]);
  autoTable(doc, { startY: 58, head: [['Përshkrimi', 'Sasia', 'Çmimi njësi', 'Nëntotali']], body: rows, theme: 'grid', styles: { font: 'helvetica', fontSize: 9 } });
  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90;
  const money = (value: number): string => `${value.toFixed(2)} ${currency}`;
  doc.setFont('helvetica', 'normal');
  doc.text(`Nëntotali: ${money(input.costing.sellingPrice)}`, 124, finalY + 12);
  doc.text(`TVSH: ${money(input.costing.vatAmount)}`, 124, finalY + 19);
  doc.setFont('helvetica', 'bold');
  doc.text(`TOTALI: ${money(input.costing.grandTotal)}`, 124, finalY + 28);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Oferta është e vlefshme për ${input.validityDays ?? 30} ditë.`, 16, 275);
  if (profile?.quoteFooterNote) doc.text(profile.quoteFooterNote, 16, 280);
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('3DPanel Studio v2.10.2 · Preventiv Komercial i Gjeneruar Automatikisht', 16, 286);
  doc.save(input.filename ?? `3DPanel_Preventiv_${new Date().toISOString().slice(0, 10)}.pdf`);
}

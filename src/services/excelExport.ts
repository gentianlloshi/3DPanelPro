/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CuttablePanelPart } from '../types/cutList';
import type { ProjectCosting } from '../types/costing';
import { getDefaultHardwareUnitPrice } from './costingEngine';

export interface ExcelExportInput {
  costing: ProjectCosting;
  parts: CuttablePanelPart[];
  hardware?: Array<{ name: string; quantity: number; unitPrice?: number }>;
  filename?: string;
}

export async function exportBomAndCostingToXlsx(input: ExcelExportInput): Promise<void> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  const currency = input.costing.currency;
  const summary = [
    ['Përmbledhje & Kosto', ''],
    ['Monedha', currency],
    ['Kosto e fletëve', input.costing.sheetsCost],
    ['Kosto e kantit', input.costing.edgeBandingCost],
    ['Kosto hardware', input.costing.hardwareCost],
    ['Punë', input.costing.laborCost],
    ['Montim', input.costing.assemblyCost],
    ['Transport', input.costing.transportCost],
    ['Kosto e parashikuar', input.costing.estimatedCost],
    ['Çmimi i shitjes', input.costing.sellingPrice],
    ['TVSH', input.costing.vatAmount],
    ['Totali', input.costing.grandTotal],
  ];
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(summary), '1. Përmbledhje & Kosto');
  const cuts: Array<Array<string | number>> = [['ID', 'Moduli', 'Pjesa', 'Gjatësi prerjeje (mm)', 'Gjerësi prerjeje (mm)', 'Trashësi (mm)', 'Materiali', 'Sasia', 'Kant T/B/L/R (mm)']];
  for (const part of input.parts) {
    cuts.push([part.id, part.moduleLabel, part.partName, part.lengthMm, part.widthMm, part.thicknessMm, part.materialKey, part.quantity, `${part.edgeBandingMm.top}/${part.edgeBandingMm.bottom}/${part.edgeBandingMm.left}/${part.edgeBandingMm.right}`]);
  }
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(cuts), '2. Lista e Prerjeve (mm)');
  const hardware: Array<Array<string | number>> = [['Aksesori', 'Sasia', `Çmimi njësi (${currency})`, `Totali (${currency})`]];
  for (const item of input.hardware ?? []) {
    const unitPrice = item.unitPrice ?? getDefaultHardwareUnitPrice(item.name);
    hardware.push([item.name, item.quantity, unitPrice, unitPrice * item.quantity]);
  }
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(hardware), '3. Hardware & Aksesorë');
  XLSX.writeFile(workbook, input.filename ?? `3DPanel_Përmbledhje_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

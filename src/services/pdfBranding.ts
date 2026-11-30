/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { jsPDF } from 'jspdf';
import { DEFAULT_STUDIO_PROFILE, type StudioProfile } from '../types/studio';

export function getStudioName(profile?: StudioProfile): string {
  return profile?.companyName.trim() || DEFAULT_STUDIO_PROFILE.companyName;
}

export function getStudioContactLine(profile?: StudioProfile): string {
  if (!profile) return '';
  return [profile.phone, profile.email, profile.address].filter((value) => value.trim()).join(' · ');
}

export function drawStudioHeader(
  doc: jsPDF,
  profile: StudioProfile | undefined,
  x: number,
  y: number,
  maxWidth: number,
): number {
  const name = getStudioName(profile);
  const contact = getStudioContactLine(profile);
  if (profile?.logoDataUrl) {
    try {
      doc.addImage(profile.logoDataUrl, 'PNG', x, y - 5, 18, 10);
    } catch {
      // Një logo e pavlefshme nuk duhet të bllokojë eksportin e dokumentit.
    }
  }
  const textX = profile?.logoDataUrl ? x + 21 : x;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(name, textX, y);
  if (contact) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(contact.slice(0, 150), textX, y + 4.5, { maxWidth: Math.max(50, maxWidth - (textX - x)) });
  }
  return contact ? y + 8 : y + 3;
}

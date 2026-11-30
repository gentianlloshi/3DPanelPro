/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type StudioCurrency = 'EUR' | 'ALL';

export interface StudioProfile {
  companyName: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  currency: StudioCurrency;
  logoDataUrl?: string;
  quoteFooterNote: string;
}

export const DEFAULT_STUDIO_PROFILE: StudioProfile = {
  companyName: '3DPanel Studio',
  phone: '',
  email: '',
  address: '',
  taxId: '',
  currency: 'EUR',
  quoteFooterNote: '',
};

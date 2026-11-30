/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ActiveEntitlements {
  canExportCleanPdf: boolean;
  canRunNesting: boolean;
  canUseQrLabels: boolean;
  canExportXlsx: boolean;
  canUse3dsMaxBridge: boolean;
  canCustomizeBranding: boolean;
}

export function getActiveEntitlements(): ActiveEntitlements {
  return {
    canExportCleanPdf: true,
    canRunNesting: true,
    canUseQrLabels: true,
    canExportXlsx: true,
    canUse3dsMaxBridge: true,
    canCustomizeBranding: true,
  };
}

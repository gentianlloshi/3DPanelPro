/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { HandleType } from './kitchen';
import type { WardrobeHandleType } from './wardrobe';

export type UnifiedHandleType =
  | HandleType
  | WardrobeHandleType
  | 'flush_handle'
  | 'custom';

export interface UnifiedPanelBoundsCm {
  widthCm: number;
  heightCm: number;
  depthCm?: number;
}

export interface UnifiedHandleBoundsCm {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ?: number;
  maxZ?: number;
}

export type UnifiedPanelKind =
  | 'door'
  | 'drawer'
  | 'lift-up'
  | 'pocket-door'
  | 'drop_down'
  | 'gola_channel'
  | 'filler';

export interface UnifiedHandleSpec {
  moduleId: string;
  panelId: string;
  panelKind: UnifiedPanelKind;
  handleType: UnifiedHandleType;
  orientation?: 'horizontal' | 'vertical';
  pivotGroupKey?: string;
  drawerGroupKey?: string;
  pullOutZ?: number;
  localInPivot?: boolean;
  worldX?: number;
  worldY?: number;
  worldZ?: number;
  localX?: number;
  localY?: number;
  localZ?: number;
  panelBoundsCm: UnifiedPanelBoundsCm;
  handleBoundsCm: UnifiedHandleBoundsCm;
  isOutOfBounds: boolean;
  notes?: string;
}

export interface UnifiedPanelSpec {
  id: string;
  moduleId: string;
  kind: UnifiedPanelKind;
  cx: number;
  cy: number;
  cz: number;
  w: number;
  h: number;
  d: number;
  pivotX?: number;
  pivotY?: number;
  pivotZ?: number;
  baseRotY?: number;
  openRotY?: number;
  openRotX?: number;
  pullOutZ?: number;
  pivotGroupKey?: string;
  drawerGroupKey?: string;
  isDoorAttached?: boolean;
  isLeftLeaf?: boolean;
}

export interface UnifiedHandleBoundsSummary {
  totalHandles: number;
  outOfBoundsCount: number;
  validHandlesCount: number;
  byType: Record<string, number>;
}

/**
 * Validon nëse doreza ndodhet plotësisht brenda kufijve të panelit në koordinata lokale [0, widthCm] dhe [0, heightCm].
 */
export function validateHandleWithinPanelBounds(
  panel: UnifiedPanelBoundsCm,
  handle: UnifiedHandleBoundsCm,
  epsilon = 0.05
): boolean {
  return (
    handle.minX >= -epsilon &&
    handle.maxX <= panel.widthCm + epsilon &&
    handle.minY >= -epsilon &&
    handle.maxY <= panel.heightCm + epsilon
  );
}

/**
 * Validon nëse kutia e dorezës (me qendër cx, cy dhe gjerësi w, h) ndodhet brenda panelit me qendër (panelCenterX, panelCenterY).
 */
export function isHandleBoxWithinPanel(
  box: { cx: number; cy: number; w: number; h: number },
  panelW: number,
  panelH: number,
  panelCenterX: number,
  panelCenterY: number,
  epsilon = 0.05
): boolean {
  const left = box.cx - box.w / 2;
  const right = box.cx + box.w / 2;
  const bottom = box.cy - box.h / 2;
  const top = box.cy + box.h / 2;

  const panelLeft = panelCenterX - panelW / 2;
  const panelRight = panelCenterX + panelW / 2;
  const panelBottom = panelCenterY - panelH / 2;
  const panelTop = panelCenterY + panelH / 2;

  return (
    left >= panelLeft - epsilon &&
    right <= panelRight + epsilon &&
    bottom >= panelBottom - epsilon &&
    top <= panelTop + epsilon
  );
}

/**
 * Përmbledh statistikat e kufijve për një listë dorezash të unifikuara.
 */
export function computeHandleBoundsSummary(
  handles: UnifiedHandleSpec[]
): UnifiedHandleBoundsSummary {
  let totalHandles = 0;
  let outOfBoundsCount = 0;
  let validHandlesCount = 0;
  const byType: Record<string, number> = {};

  for (const h of handles) {
    if (h.handleType === 'None') continue;
    totalHandles += 1;
    byType[h.handleType] = (byType[h.handleType] ?? 0) + 1;
    if (h.isOutOfBounds) {
      outOfBoundsCount += 1;
    } else {
      validHandlesCount += 1;
    }
  }

  return {
    totalHandles,
    outOfBoundsCount,
    validHandlesCount,
    byType,
  };
}

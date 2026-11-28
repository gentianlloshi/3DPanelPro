/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';

export interface ViewportKeyboardShortcutsOptions {
  onToggleHideDoors: () => void;
  onToggleOpenDoors: () => void;
  enabled?: boolean;
}

/**
 * Binds H (hide/show doors) and Space (open/close doors) for 3D viewports,
 * safely ignoring events when typing in inputs/textareas/selects or when a modal is open.
 */
export function useViewportKeyboardShortcuts({
  onToggleHideDoors,
  onToggleOpenDoors,
  enabled = true,
}: ViewportKeyboardShortcutsOptions): void {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (document.querySelector('[aria-modal="true"]')) return;

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        onToggleHideDoors();
      } else if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        onToggleOpenDoors();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, onToggleHideDoors, onToggleOpenDoors]);
}

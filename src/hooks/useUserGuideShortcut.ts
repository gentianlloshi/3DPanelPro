/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';

/**
 * Opens/toggles the UserGuideModal when F1 or ? is pressed (ignoring inputs/textareas/selects).
 */
export function useUserGuideShortcut(onToggle: () => void): void {
  useEffect(() => {
    const onHelpKey = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        onToggle();
        return;
      }
      if (e.key === '?') {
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
        e.preventDefault();
        onToggle();
      }
    };
    window.addEventListener('keydown', onHelpKey);
    return () => window.removeEventListener('keydown', onHelpKey);
  }, [onToggle]);
}

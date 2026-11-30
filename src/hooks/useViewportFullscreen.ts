/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export const DEFAULT_VIEWPORT_FOV_DEG = 45;
export const MIN_VIEWPORT_FOV_DEG = 20;
export const MAX_VIEWPORT_FOV_DEG = 85;

/**
 * Llogarit gjatësinë fokale ekuivalente (35mm full-frame vertical gate ~24mm, half=12mm or horizontal ~36mm -> half=18mm)
 * Sipas formulës standarde optike: Math.round(18 / Math.tan((fov * Math.PI) / 360))
 */
export function computeLensMmFromFov(fovDeg: number): number {
  const clamped = Math.max(MIN_VIEWPORT_FOV_DEG, Math.min(MAX_VIEWPORT_FOV_DEG, fovDeg));
  const halfRad = (clamped * Math.PI) / 360;
  return Math.round(18 / Math.max(0.05, Math.tan(halfRad)));
}

export interface UseViewportFullscreenResult {
  wrapperRef: React.RefObject<HTMLDivElement | null>;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  exitFullscreen: () => void;
}

/**
 * Hook për modalitetin Ekran i Plotë (Fullscreen) të çdo viewport-i 3D.
 * Vendos kontejnerin e jashtëm (`wrapperRef`) në ekran të plotë në mënyrë që HUD-i,
 * kontrolli FOV, butoni "Eksporto për AI ✨" dhe modali `<AiPromptExportModal />`
 * të mbeten të dukshëm dhe funksionalë brenda Top Layer ose CSS fallback (`z-[70]`).
 */
export function useViewportFullscreen(): UseViewportFullscreenResult {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const handleFsChange = () => {
      const fsEl = typeof document !== 'undefined' ? document.fullscreenElement : null;
      if (wrapperRef.current) {
        if (fsEl === wrapperRef.current) {
          setIsFullscreen(true);
        } else if (fsEl === null) {
          setIsFullscreen(false);
        }
      }
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Mos e mbyll fullscreen-in nëse një modal i brendshëm (p.sh. AI Prompt Modal) është i hapur
      if (document.querySelector('[aria-modal="true"]')) return;
      if (document.fullscreenElement && document.fullscreenElement === wrapperRef.current) {
        document.exitFullscreen?.().catch(() => {});
      }
      setIsFullscreen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen]);

  const exitFullscreen = useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement === wrapperRef.current) {
      document.exitFullscreen?.().catch(() => {});
    }
    setIsFullscreen(false);
  }, []);

  const toggleFullscreen = useCallback(() => {
    const el = wrapperRef.current;
    if (!isFullscreen) {
      setIsFullscreen(true);
      if (el && typeof el.requestFullscreen === 'function') {
        try {
          const maybePromise = el.requestFullscreen();
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {
              // CSS fallback `fixed inset-0 z-[70]` mbetet aktiv edhe nëse iframe bllokon Fullscreen API
            });
          }
        } catch {
          // Fallback CSS mbetet aktiv
        }
      }
    } else {
      exitFullscreen();
    }
  }, [isFullscreen, exitFullscreen]);

  return {
    wrapperRef,
    isFullscreen,
    toggleFullscreen,
    exitFullscreen,
  };
}

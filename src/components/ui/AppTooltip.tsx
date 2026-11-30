/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';

export interface AppTooltipProps {
  content: string;
  hotkey?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  delayDuration?: number;
  children: React.ReactNode;
}

const POSITION_CLASSES: Record<NonNullable<AppTooltipProps['side']>, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

export const AppTooltip: React.FC<AppTooltipProps> = ({
  content,
  hotkey,
  side = 'top',
  delayDuration = 300,
  children,
}) => {
  const [open, setOpen] = useState(false);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  const handleOpen = () => {
    clearTimer();
    if (delayDuration <= 0) {
      setOpen(true);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      setOpen(true);
    }, delayDuration);
  };

  const handleClose = () => {
    clearTimer();
    setOpen(false);
  };

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={handleOpen}
      onMouseLeave={handleClose}
      onFocus={handleOpen}
      onBlur={handleClose}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          data-state="visible"
          className={`pointer-events-none absolute z-50 w-max max-w-[260px] px-2.5 py-1.5 rounded-lg bg-zinc-900/95 border border-zinc-700 shadow-xl text-xs font-medium text-white flex items-center gap-2 transition-all duration-150 ease-out opacity-100 scale-100 ${POSITION_CLASSES[side]}`}
        >
          <span className="leading-snug">{content}</span>
          {hotkey && (
            <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] text-zinc-400 font-mono border border-zinc-700/80 shrink-0">
              {hotkey}
            </kbd>
          )}
        </span>
      )}
    </span>
  );
};

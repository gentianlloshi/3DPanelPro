/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Home, Redo2, Undo2 } from 'lucide-react';

export interface UnifiedTopHeaderBarProps {
  onBackToHome?: () => void;
  moduleBadge: string;
  moduleBadgeClassName?: string;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onSaveProject?: () => void;
  onOpenProject?: () => void;
  presetsSlot?: React.ReactNode;
  centerSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const UnifiedTopHeaderBar: React.FC<UnifiedTopHeaderBarProps> = ({
  onBackToHome,
  moduleBadge,
  moduleBadgeClassName = 'bg-zinc-800 text-zinc-300 border-zinc-700',
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  onSaveProject,
  onOpenProject,
  presetsSlot,
  centerSlot,
  rightSlot,
}) => {
  return (
    <header className="bg-zinc-950 border-b border-zinc-800 px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-1.5 sm:gap-2 select-none shrink-0 z-30 flex-wrap xl:flex-nowrap">
      {/* Majtas: Home, Logo, Emri i Modulit, Undo/Redo, Ruaj/Hap JSON, Presetet */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
        {onBackToHome && (
          <button
            type="button"
            onClick={onBackToHome}
            aria-label="Kthehu në Home"
            title="Kthehu te zgjedhja e moduleve (Home)"
            className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1 text-xs font-medium text-zinc-200 bg-zinc-900 border border-zinc-700 rounded hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Home className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
            <span className="hidden sm:inline">Home</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center font-black text-white text-xs shadow-md shadow-blue-500/20 tracking-tighter shrink-0">
            3D
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-bold tracking-tight text-zinc-100 whitespace-nowrap">
              3DPanel
            </span>
            <span
              className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border whitespace-nowrap ${moduleBadgeClassName}`}
            >
              {moduleBadge}
            </span>
          </div>
        </div>

        {(onUndo || onRedo || onSaveProject || onOpenProject) && (
          <div className="flex items-center gap-1" role="group" aria-label="Projekti">
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Anulo (Ctrl+Z)"
                title="Anulo (Ctrl+Z)"
                className="p-1.5 text-zinc-300 border border-zinc-700 rounded hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent shrink-0"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="Ribëj (Ctrl+Y)"
                title="Ribëj (Ctrl+Y)"
                className="p-1.5 text-zinc-300 border border-zinc-700 rounded hover:bg-zinc-800 disabled:opacity-40 disabled:hover:bg-transparent shrink-0"
              >
                <Redo2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            {onSaveProject && (
              <button
                type="button"
                onClick={onSaveProject}
                title="Ruaj projektin si skedar JSON"
                className="text-xs text-zinc-300 border border-zinc-700 rounded px-2 py-1 hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="hidden md:inline">Ruaj JSON</span>
                <span className="md:hidden">Ruaj</span>
              </button>
            )}
            {onOpenProject && (
              <button
                type="button"
                onClick={onOpenProject}
                title="Hap një projekt nga skedari JSON"
                className="text-xs text-zinc-300 border border-zinc-700 rounded px-2 py-1 hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="hidden md:inline">Hap JSON</span>
                <span className="md:hidden">Hap</span>
              </button>
            )}
          </div>
        )}

        {presetsSlot}
      </div>

      {/* Qendër: Përmasat e dhomës, Puthit me Murin (Stretch), Selektorët */}
      {centerSlot && (
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center">
          {centerSlot}
        </div>
      )}

      {/* Djathtas: Ambient / Edged Faces / Parametrat / Inspektori */}
      {rightSlot && (
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
          {rightSlot}
        </div>
      )}
    </header>
  );
};

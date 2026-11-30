/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Sparkles,
  Download,
  Copy,
  Check,
  X,
  Palette,
  Layers,
  RotateCcw,
  Sliders,
  CheckCircle2,
} from 'lucide-react';
import {
  buildAiRenderPrompt,
  calculateCameraPerspective,
  type AiRenderStylePreset,
  type AiPromptInput,
} from '../../services/aiRenderPromptGenerator';

export interface AiPromptExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  vertical: 'kitchen' | 'wardrobe' | 'hallway' | 'tvFurniture' | 'linkageDoor';
  config: unknown;
  camera?: THREE.Camera;
  controls?: OrbitControls;
  doorsOpen?: boolean;
  onCaptureAndDownloadPng: () => Promise<boolean>;
}

interface StyleCardOption {
  id: AiRenderStylePreset;
  title: string;
  badge: string;
  description: string;
  colors: string[];
}

export const AI_MATERIAL_STYLE_OPTIONS: StyleCardOption[] = [
  {
    id: 'project_materials',
    title: 'Materialet e Projektit',
    badge: 'Realist',
    description: 'Përdor ekzaktësisht materialet, ngjyrat dhe teksturat e zgjedhura në konfigurim.',
    colors: ['#4b5563', '#9ca3af', '#d1d5db'],
  },
  {
    id: 'italian_luxury',
    title: 'Luks Italian (Kashmir & Bronz)',
    badge: 'Popular',
    description: 'Kashmir greige ultra-mat, thekse bronz shampanjë, arrë e brendshme dhe dritë LED 3000K.',
    colors: ['#c5b9ab', '#b58d5b', '#4a3728'],
  },
  {
    id: 'warm_walnut_contrast',
    title: 'Kontrast Druri (Arrë & Antracit)',
    badge: 'Modern',
    description: 'Drurë arre canaletto me fije organike, kombinuar me panele Fenix antracit mat.',
    colors: ['#6b4423', '#27272a', '#e4d5b7'],
  },
  {
    id: 'japandi_minimalist',
    title: 'Japandi / Skandinav',
    badge: 'Zen',
    description: 'Lis natyral i çelët evropian, mure suva gëlqereje dhe qetësi minimale me tunxh të butë.',
    colors: ['#dfc9a5', '#ebe4db', '#d4af37'],
  },
  {
    id: 'smoked_oak_brass',
    title: 'Lis i Tymosur & Tunxh (Smoked Oak)',
    badge: 'Boutique',
    description: 'Lis i tymosur i thellë me tone espresso, profile tunxhi satin dhe mermer Pietra Grey.',
    colors: ['#3d2e24', '#c59b49', '#52525b'],
  },
  {
    id: 'sage_terrazzo',
    title: 'E Gjelbër Sage & Terrazzo',
    badge: 'Organik',
    description: 'Llak mat gjelbërim sage botanik, banak terrazzo venecian krem dhe dru frashëri të ngrohtë.',
    colors: ['#7c8c77', '#e5dfd5', '#d6c3a5'],
  },
  {
    id: 'obsidian_fluted_walnut',
    title: 'Obsidian Mat & Arrë me Kanale',
    badge: 'Dramatik',
    description: 'Mat i zi obsidian, listela CNC arre të thella, xham i tymosur dhe dritë LED 3000K.',
    colors: ['#18181b', '#5b3a24', '#f59e0b'],
  },
  {
    id: 'mediterranean_travertine',
    title: 'Travertin Mesdhetar & Rërë',
    badge: 'Arkitekturor',
    description: 'Gur travertin natyral romak me pore organike, llak mat rëre dhe dru gështenje.',
    colors: ['#d8cbb8', '#b8a993', '#8c6b4f'],
  },
  {
    id: 'industrial_microcement',
    title: 'Mikroçimento & Çelik i Zi',
    badge: 'Loft',
    description: 'Mikroçimento gri e punuar me dorë, korniza çeliku të zi mat dhe lis rustik natyral.',
    colors: ['#6b7280', '#1f2937', '#a67b5b'],
  },
  {
    id: 'calacatta_gloss_white',
    title: 'E Bardhë Shkëlqim & Calacatta Gold',
    badge: 'Klasik',
    description: 'Llak i bardhë satin/shkëlqim, mermer Calacatta Gold me vena ari dhe detaje kromi.',
    colors: ['#f8fafc', '#e5e7eb', '#d4af37'],
  },
  {
    id: 'nordic_ash_blue',
    title: 'Blu Nordike & Dru Frashëri',
    badge: 'Skandinav',
    description: 'Blu e thellë mat (Midnight Fjord), brendësi frashëri të çelët dhe doreza të zeza mat.',
    colors: ['#243b53', '#e2d4b7', '#111827'],
  },
  {
    id: 'terracotta_clay_oak',
    title: 'Argjilë Terrakota & Lis Evropian',
    badge: 'Artistike',
    description: 'Tone dheu terrakota mat me lis të bardhë evropian, gur gëlqeror dhe bakër i krehur.',
    colors: ['#b45f46', '#d8be98', '#b87333'],
  },
];

export function AiPromptExportModal({
  isOpen,
  onClose,
  vertical,
  config,
  camera,
  controls,
  doorsOpen = false,
  onCaptureAndDownloadPng,
}: AiPromptExportModalProps): React.JSX.Element | null {
  const [selectedStyle, setSelectedStyle] = useState<AiRenderStylePreset>('project_materials');
  const [isStaged, setIsStaged] = useState<boolean>(true);
  const [promptText, setPromptText] = useState<string>('');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const cameraPerspective = calculateCameraPerspective(camera, controls);

  // Gjeneron ose rigjeneron prompt-in sa herë ndryshojnë parametrat bazë
  useEffect(() => {
    if (!isOpen) return;
    const generated = buildAiRenderPrompt({
      vertical,
      config,
      camera,
      controls,
      doorsOpen,
      customStyle: selectedStyle,
      staged: isStaged,
    });
    setPromptText(generated);
  }, [isOpen, vertical, config, camera, controls, doorsOpen, selectedStyle, isStaged]);

  if (!isOpen) return null;

  const handleCopyPromptOnly = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(promptText);
        setCopiedPrompt(true);
        setToastMessage('Prompt-i fotorealist u kopjua në clipboard!');
        setTimeout(() => setCopiedPrompt(false), 2500);
        setTimeout(() => setToastMessage(null), 4000);
      }
    } catch {
      setToastMessage('Kopjimi dështoi. Ju lutemi selektoni tekstin manualisht.');
    }
  };

  const handleExportPngAndCopyPrompt = async () => {
    setIsExporting(true);
    setToastMessage(null);
    try {
      // 1. Shkarko imazhin PNG transparent
      const downloaded = await onCaptureAndDownloadPng();

      // 2. Kopjo prompt-in në clipboard
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(promptText);
      }

      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 3000);

      setToastMessage(
        downloaded
          ? 'Imazhi PNG me rezolucion të lartë u shkarkua dhe Prompt-i u kopjua në clipboard!'
          : 'Prompt-i u kopjua në clipboard (Shkarkimi i imazhit u përfundua).'
      );
      setTimeout(() => setToastMessage(null), 5000);
    } catch (err) {
      setToastMessage(err instanceof Error ? err.message : 'Ndodhi një gabim gjatë eksportit.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetPrompt = () => {
    const generated = buildAiRenderPrompt({
      vertical,
      config,
      camera,
      controls,
      doorsOpen,
      customStyle: selectedStyle,
      staged: isStaged,
    });
    setPromptText(generated);
    setToastMessage('Prompt-i u rivendos sipas stilit të zgjedhur.');
    setTimeout(() => setToastMessage(null), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-prompt-modal-title"
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] flex flex-col bg-zinc-900 border border-zinc-700/80 rounded-2xl shadow-2xl text-zinc-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-900/90">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-500 p-0.5 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <div className="w-full h-full bg-zinc-950 rounded-[10px] flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-amber-400" />
              </div>
            </div>
            <div>
              <h3 id="ai-prompt-modal-title" className="text-base font-bold text-zinc-100 flex items-center gap-2">
                Eksporto për AI (Gemini · Midjourney · SD)
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  Perspective Lock
                </span>
              </h3>
              <p className="text-xs text-zinc-400">
                Gjeneron automatikisht prompt-in arkitekturor deterministik dhe sinkronizon këndin + FOV e kamerës 3D me PNG-në HD/4K.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
            aria-label="Mbyll"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Toast Notification */}
          {toastMessage && (
            <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-medium animate-in fade-in slide-in-from-top-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          )}

          {/* Style Selector Section */}
          <div>
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <label className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-amber-400" />
                Zgjidh Stilin e Materialeve ({AI_MATERIAL_STYLE_OPTIONS.length} Presete)
              </label>
              <div className="flex items-center gap-2">
                <label className="text-xs text-zinc-300 flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isStaged}
                    onChange={(e) => setIsStaged(e.target.checked)}
                    className="w-4 h-4 rounded border-zinc-700 bg-zinc-800 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <span>Përfshij Rroba/Dekor të Brendshëm (Staging)</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {AI_MATERIAL_STYLE_OPTIONS.map((opt) => {
                const isSelected = selectedStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedStyle(opt.id)}
                    className={`text-left p-3 rounded-xl border transition-all cursor-pointer relative ${
                      isSelected
                        ? 'bg-zinc-800/90 border-indigo-500 shadow-md shadow-indigo-500/10 ring-1 ring-indigo-500'
                        : 'bg-zinc-800/40 border-zinc-700/60 hover:bg-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1 gap-1.5">
                      <span className="font-semibold text-xs text-zinc-200">{opt.title}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <div className="flex -space-x-1">
                          {opt.colors.map((c, i) => (
                            <span
                              key={i}
                              className="w-2.5 h-2.5 rounded-full border border-zinc-900"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                            isSelected ? 'bg-indigo-500/20 text-indigo-300' : 'bg-zinc-700 text-zinc-400'
                          }`}
                        >
                          {opt.badge}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">{opt.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Perspective & State Badges */}
          <div className="flex flex-wrap items-center gap-2 p-3 bg-zinc-950/60 rounded-xl border border-zinc-800 text-xs">
            <div className="flex items-center gap-1.5 text-zinc-400">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              <span>Gjendja 3D:</span>
            </div>
            <span className="px-2 py-0.5 bg-zinc-800 text-zinc-200 rounded-md font-mono text-[11px]">
              {vertical.toUpperCase()}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md font-mono text-[11px] ${
                doorsOpen ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {doorsOpen ? 'Dyert: HAPUR (90° Swing / Interior Reveal)' : 'Dyert: MBYLLUR (Monolith Face)'}
            </span>
            <span className="px-2 py-0.5 bg-sky-500/15 text-sky-300 rounded-md font-mono text-[11px] border border-sky-500/25">
              FOV: {cameraPerspective.fovDeg}° (~{cameraPerspective.focalLengthMm}mm)
            </span>
            <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-md font-mono text-[11px] border border-emerald-500/20">
              2mm Fuga Shadow Gaps
            </span>
            <span className="px-2 py-0.5 bg-indigo-500/10 text-indigo-300 rounded-md font-mono text-[11px] border border-indigo-500/20">
              Zero Wireframe Lines
            </span>
          </div>

          {/* Editable Prompt Area */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="ai-prompt-textarea" className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                <Sliders className="w-4 h-4 text-indigo-400" />
                Prompt-i Arkitekturor i Gjeneruar (Anglisht)
              </label>
              <button
                type="button"
                onClick={handleResetPrompt}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                title="Rivendos tekstin sipas stilit të zgjedhur"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Rivendos</span>
              </button>
            </div>
            <textarea
              id="ai-prompt-textarea"
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              rows={8}
              className="w-full font-mono text-xs p-3.5 bg-zinc-950/80 border border-zinc-700/80 rounded-xl text-zinc-200 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors resize-y leading-relaxed"
              placeholder="Prompt-i po gjenerohet..."
            />
            <p className="mt-1.5 text-[11px] text-zinc-500">
              💡 Mund ta modifikoni tekstin e mësipërm lirisht përpara se ta kopjoni.
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800 bg-zinc-900/90 gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 rounded-xl transition-colors cursor-pointer"
          >
            Anulo
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPromptOnly}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 transition-colors cursor-pointer"
            >
              {copiedPrompt ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copiedPrompt ? 'U Kopjua!' : 'Kopjo vetëm Prompt-in'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportPngAndCopyPrompt}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-rose-600 hover:from-indigo-500 hover:to-rose-500 text-white shadow-lg shadow-indigo-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'Duke Shkarkuar...' : 'Shkarko PNG & Kopjo Prompt-in'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

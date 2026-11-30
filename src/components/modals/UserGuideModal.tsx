/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  BookOpen,
  ChefHat,
  Compass,
  DoorClosed,
  FileSpreadsheet,
  Keyboard,
  Play,
  Shirt,
  X,
} from 'lucide-react';

export interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTour?: () => void;
}

type GuideTabId = 'kitchen' | 'wardrobe' | 'linkage' | 'hotkeys' | 'nesting';

const TABS: Array<{ id: GuideTabId; label: string; icon: React.ReactNode }> = [
  { id: 'kitchen', label: 'Kuzhina Modulare', icon: <ChefHat className="w-3.5 h-3.5" /> },
  { id: 'wardrobe', label: 'Dollapë & Garderobë', icon: <Shirt className="w-3.5 h-3.5" /> },
  { id: 'linkage', label: 'Dyer Teleskopike Pocket', icon: <DoorClosed className="w-3.5 h-3.5" /> },
  { id: 'hotkeys', label: 'Shkurtesat (Hotkeys)', icon: <Keyboard className="w-3.5 h-3.5" /> },
  { id: 'nesting', label: 'Nesting & Kostoja', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
];

export const UserGuideModal: React.FC<UserGuideModalProps> = ({
  isOpen,
  onClose,
  onStartTour,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTabId>('kitchen');

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manuali Interaktiv i Përdoruesit — 3DPanel Studio"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 bg-zinc-950/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                Qendra e Ndihmës & Manuali Teknik (3DPanel Studio)
              </h2>
              <p className="text-[11px] text-zinc-400">
                Udhëzues inxhinierik për projektim, ergonomi, nesting dhe eksport në 3ds Max
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Mbyll manualin"
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-zinc-800 bg-zinc-950/40 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-zinc-300 leading-relaxed">
          {activeTab === 'kitchen' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-blue-400" />
                <span>Standardet Inxhinierike të Kuzhinës Modulare</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-blue-300">Rregullat e Qosheve (L 90° & Blind)</div>
                  <p className="text-zinc-400">
                    Qoshet e verbëra (`BaseBlindCorner`) përdorin distanciere minimale <strong className="text-zinc-200">50 mm</strong> kur konfigurohen me doreza të dala (`LinearBar`, `Knob`) për të shmangur përplasjen me sirtarët fqinjë. Paneli i verbër dhe fasha ndërmjetëse janë statike (`canOpen: false`) pa shpime menteshash.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-emerald-300">Kuotat Kanonike & Kolonat (+217.8 cm)</div>
                  <p className="text-zinc-400">
                    Lartësia fikse e kolonave është <strong className="text-zinc-200">+217.8 cm</strong> (10 cm plinth + 207.8 cm karkasë). Baza standarde është 82 cm + banak 3.8 cm = <strong className="text-zinc-200">85.8 cm</strong>, me hapësirë backsplash 60 cm deri te kabinetet e sipërme (+145.8 cm).
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-amber-300">Ura e Qoshes 21 cm & Backsplash Hermetik</div>
                  <p className="text-zinc-400">
                    Diferenca mes thellësisë së bazës (56 cm) dhe kabineteve të sipërme (35 cm) mbulohet nga ura fikse 21 cm. Backsplash-i gjenerohet si polilinë e pandërprerë muri me bashkim hermetik 90°.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-cyan-300">Puthit me Murin (Stretch)</div>
                  <p className="text-zinc-400">
                    Përdorni <strong className="text-zinc-200">Puthit me Murin (Stretch)</strong> në shiritin e sipërm për të zgjeruar automatikisht modulet fleksibël (`Auto`) në mënyrë që rreshti të mbushë murin saktësisht në milimetër.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'wardrobe' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Dollapë Dhome Gjumi & Garderobë Korridori</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-blue-300">Ergonomia e Shufrës (≤ 190 cm)</div>
                  <p className="text-zinc-400">
                    Shufra e rrobave nuk duhet të vendoset mbi lartësinë ergonomike <strong className="text-zinc-200">190 cm</strong> (përveç rasteve me ashensor gardërobe). Për hapësira mbi 100 cm pa ndarëse, rekomandohet mbështetëse qendrore.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-emerald-300">Rafte Këpucësh 14° & Integrime TV/Tavolina</div>
                  <p className="text-zinc-400">
                    Në Garderobën e Korridorit, raftet e pjerrëta të këpucëve modelohen me kënd <strong className="text-zinc-200">14°</strong> dhe kufizues alumini. Modulet kompozite mbështesin nikë TV, tavolinë make-up dhe ndriçim LED vertikal.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'linkage' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Dyer Teleskopike me Xhep (Linkage Pocket Door)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-sky-300">Profilet 6063-T5 & Mbivendosja</div>
                  <p className="text-zinc-400">
                    Sistemi llogarit automatikisht numrin optimal të kanatave (`N`), gjerësinë e fletës `W_p` dhe mbivendosjen e shinave tavanore prej alumini <strong className="text-zinc-200">6063-T5</strong> duke garantuar fshehje 100% brenda xhepit `D_pocket`.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-amber-300">Kinematika & Dera Mbuluese</div>
                  <p className="text-zinc-400">
                    Klikoni <strong className="text-zinc-200">Hap Dyert (Brendësia)</strong> në HUD-in 3D lart-djathtas ose përdorni slider-in kinematik për të testuar lëvizjen teleskopike nga 0% në 100%.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'hotkeys' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Shkurtesat e Tastierës (Hotkeys)</h3>
              <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900 text-zinc-400 border-b border-zinc-800">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Shkurtesa</th>
                      <th className="px-4 py-2 font-semibold">Veprimi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    <tr>
                      <td className="px-4 py-2 font-mono text-blue-300">H</td>
                      <td className="px-4 py-2">Fshih / Shfaq Dyert në pamjen 3D</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 font-mono text-blue-300">Space</td>
                      <td className="px-4 py-2">Hap / Mbyll Dyert (Brendësia)</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 font-mono text-blue-300">Ctrl + Enter</td>
                      <td className="px-4 py-2">Ndërto modelin në 3ds Max</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 font-mono text-blue-300">Ctrl + Z / Ctrl + Y</td>
                      <td className="px-4 py-2">Anulo (Undo) / Ribëj (Redo)</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 font-mono text-blue-300">Esc</td>
                      <td className="px-4 py-2">Çzgjidh modulin aktiv ose mbyll modalin</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 font-mono text-blue-300">F1 ose ?</td>
                      <td className="px-4 py-2">Hap Qendrën e Ndihmës (User Guide)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'nesting' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Nesting i Fletëve & Preventivi (BOM)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-emerald-300">Optimizimi i Fletëve (2800 × 2070 mm)</div>
                  <p className="text-zinc-400">
                    Algoritmi i Nesting-ut llogarit vendosjen e paneleve duke respektuar drejtimin e fibrës (grain lock), trashësinë e sharrës (`sawKerfMm`) dhe marzhin e pastrimit (`trimMarginMm`), duke raportuar fletët e plota dhe mbetjet e ripërdorshme.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="font-semibold text-amber-300">Kantimi 2mm / 0.4mm & Kostoja</div>
                  <p className="text-zinc-400">
                    Çdo pjesë eksportohet me metrat e saktë të kantimit (2 mm për frontet e dukshme, 0.4 mm për karkasat), etiketat QR për CNC dhe preventivin e plotë në Excel (.xlsx) ose PDF.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-zinc-800 bg-zinc-950/70">
          {onStartTour ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartTour();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Fillo Turin Udhëzues</span>
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
          >
            Mbyll
          </button>
        </div>
      </div>
    </div>
  );
};

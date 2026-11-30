/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowRight, Database, Layers, Settings } from 'lucide-react';

export type AppModuleKind = 'building' | 'kitchen' | 'wardrobe' | 'hallway' | 'tvFurniture' | 'linkageDoor';

interface ModuleLauncherHomeProps {
  onSelectModule: (moduleKind: AppModuleKind) => void;
  onOpenProjectManager?: () => void;
  onOpenSettings?: () => void;
}

interface ModuleOption {
  id: AppModuleKind;
  title: string;
  subtitle: string;
  description: string;
  ctaLabel: string;
  availabilityText: string;
  badges: string[];
  isActiveReady: boolean;
}

const MODULE_OPTIONS: ModuleOption[] = [
  {
    id: 'building',
    title: 'Ndërtesa & Ambientet (LRGX)',
    subtitle: 'Gjenerator Arkitekturor Shumëkatësh',
    description:
      'Kontur poligonal i lirë, mure ndarëse të brendshme, dhoma të emërtuara, dyer/dritare, shkallë 3D, çati (Flat/Shed/Gable/Hip) dhe eksport në 3ds Max.',
    ctaLabel: 'Hap Ndërtesën',
    availabilityText: 'Gati · Schema v3/v4',
    badges: ['2D Plan', '3D LRGX', 'Dhoma', '3ds Max'],
    isActiveReady: true,
  },
  {
    id: 'kitchen',
    title: 'Kuzhina',
    subtitle: 'Konfigurator aktiv 2D / 3D',
    description:
      'Projektim modular në formë I, L ose U me ishull, pamje ballore dhe anësore 2D, skenë 3D, kontroll ergonomik, BOM dhe eksport PDF / 3ds Max.',
    ctaLabel: 'Hap Kuzhinën',
    availabilityText: 'Gati · 18 Module',
    badges: ['2D CAD', '3D', 'Nesting', '3ds Max'],
    isActiveReady: true,
  },
  {
    id: 'wardrobe',
    title: 'Dollap',
    subtitle: 'Dollapë rrobash modularë 2D / 3D',
    description:
      'Konfigurim për dollapë dhome gjumi (I, L, U) me dyer me mentesha, rrëshqitëse ose të hapur, redaktor të brendësisë, BOM me Kanto 2mm/0.4mm dhe 3ds Max.',
    ctaLabel: 'Hap Dollapin',
    availabilityText: 'Gati · Kanto 2/0.4mm',
    badges: ['I / L / U', '3D', 'Nesting', '3ds Max'],
    isActiveReady: true,
  },
  {
    id: 'hallway',
    title: 'Garderobë Korridori',
    subtitle: 'Mobilje hyrjeje & korridori 2D / 3D',
    description:
      'Kompozime për korridor me varëse rrobash, stol uljeje me jastëk, raft këpucësh, pasqyrë të plotë, panele me brinjë, BOM dhe eksport 3ds Max.',
    ctaLabel: 'Hap Garderobën',
    availabilityText: 'Gati · Hyrje & Pasqyrë',
    badges: ['2D CAD', '3D', 'BOM', '3ds Max'],
    isActiveReady: true,
  },
  {
    id: 'tvFurniture',
    title: 'Mobilje TV',
    subtitle: 'Mur TV & Lowboard 2D / 3D',
    description:
      'Lowboard modular me sirtarë & Flip-Down, panel me listela akustike, shirit LED, ekran TV (55"/65"/75"), dollapë sipër me vitrinë, Nesting dhe QR.',
    ctaLabel: 'Hap Mobilje TV',
    availabilityText: 'Gati · TV 55"-75"',
    badges: ['2D CAD', 'LED & TV', 'Nesting', 'QR'],
    isActiveReady: true,
  },
  {
    id: 'linkageDoor',
    title: 'Dyer me Xhep',
    subtitle: 'Linkage Pocket Door 2D / 3D',
    description:
      'Sistem teleskopik me kanate xhami dhe profil të hollë 20×40mm (6063-T5), shina të fshehura në tavan me amortizatorë, xhep druri, BOM, MaxScript dhe C#.',
    ctaLabel: 'Hap Dyer me Xhep',
    availabilityText: 'Gati · 6063-T5 8mm',
    badges: ['6063-T5', '3D', 'MaxScript', 'C#'],
    isActiveReady: true,
  },
];

const UNIFIED_PROJECT_BADGES = ['IndexedDB', 'Nesting 1:N', 'QR', 'BUILD_PROJECT'];

function renderModuleSchematic(id: AppModuleKind) {
  const svgClass = 'w-full h-28 transition-transform duration-150 group-hover:scale-[1.03]';

  if (id === 'building') {
    return (
      <svg viewBox="0 0 220 110" className={`${svgClass} text-sky-400`} aria-hidden="true">
        <line x1="12" y1="98" x2="208" y2="98" stroke="#3f3f46" strokeWidth="1.5" />
        <polygon points="35,44 110,16 185,44" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.6" />
        <rect x="44" y="44" width="132" height="54" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.4" />
        <line x1="44" y1="71" x2="176" y2="71" stroke="#475569" strokeWidth="1.2" />
        <rect x="60" y="51" width="22" height="14" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
        <rect x="138" y="51" width="22" height="14" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
        <rect x="98" y="75" width="22" height="23" fill="#1e293b" stroke="#f59e0b" strokeWidth="1.2" />
        <rect x="148" y="20" width="12" height="16" fill="#334155" stroke="#94a3b8" strokeWidth="1" />
      </svg>
    );
  }

  if (id === 'kitchen') {
    return (
      <svg viewBox="0 0 220 110" className={`${svgClass} text-blue-400`} aria-hidden="true">
        {/* Floor */}
        <line x1="12" y1="98" x2="208" y2="98" stroke="#3f3f46" strokeWidth="1.5" />
        {/* Base cabinets */}
        <rect x="22" y="64" width="44" height="30" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.4" rx="1" />
        <rect x="66" y="64" width="44" height="30" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.4" rx="1" />
        <rect x="110" y="64" width="44" height="30" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.4" rx="1" />
        {/* Tall oven tower */}
        <rect x="154" y="20" width="38" height="74" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.4" rx="1" />
        <rect x="160" y="42" width="26" height="20" fill="#18181b" stroke="#f59e0b" strokeWidth="1" rx="1" />
        {/* Worktop */}
        <rect x="21" y="60" width="134" height="4" fill="#334155" stroke="#94a3b8" strokeWidth="1" />
        {/* Wall cabinets */}
        <rect x="22" y="20" width="44" height="26" fill="#111827" stroke="#38bdf8" strokeWidth="1.2" rx="1" />
        <rect x="66" y="20" width="44" height="26" fill="#111827" stroke="#38bdf8" strokeWidth="1.2" rx="1" />
        <rect x="110" y="20" width="44" height="26" fill="#111827" stroke="#38bdf8" strokeWidth="1.2" rx="1" />
        {/* Drawers lines */}
        <line x1="66" y1="74" x2="110" y2="74" stroke="#475569" strokeWidth="1" />
        <line x1="66" y1="84" x2="110" y2="84" stroke="#475569" strokeWidth="1" />
        {/* Plinth */}
        <rect x="22" y="94" width="170" height="4" fill="#18181b" stroke="#3f3f46" strokeWidth="0.8" />
      </svg>
    );
  }

  if (id === 'wardrobe') {
    return (
      <svg viewBox="0 0 220 110" className={`${svgClass} text-zinc-300`} aria-hidden="true">
        <line x1="12" y1="98" x2="208" y2="98" stroke="#3f3f46" strokeWidth="1.5" />
        {/* Wardrobe body */}
        <rect x="34" y="14" width="152" height="80" fill="#0f172a" stroke="#71717a" strokeWidth="1.5" rx="1.5" />
        {/* Plinth */}
        <rect x="34" y="94" width="152" height="4" fill="#18181b" stroke="#3f3f46" strokeWidth="0.8" />
        {/* 3 vertical bays */}
        <line x1="84" y1="14" x2="84" y2="94" stroke="#52525b" strokeWidth="1.2" />
        <line x1="136" y1="14" x2="136" y2="94" stroke="#52525b" strokeWidth="1.2" />
        {/* Left bay: top shelf + hanging rod */}
        <line x1="36" y1="30" x2="82" y2="30" stroke="#64748b" strokeWidth="1" />
        <line x1="38" y1="36" x2="80" y2="36" stroke="#38bdf8" strokeWidth="1.5" />
        {/* Middle bay: shelves + drawers */}
        <line x1="86" y1="30" x2="134" y2="30" stroke="#64748b" strokeWidth="1" />
        <line x1="86" y1="48" x2="134" y2="48" stroke="#64748b" strokeWidth="1" />
        <line x1="86" y1="64" x2="134" y2="64" stroke="#64748b" strokeWidth="1" />
        <line x1="86" y1="78" x2="134" y2="78" stroke="#64748b" strokeWidth="1" />
        {/* Right bay: double hanging */}
        <line x1="138" y1="30" x2="184" y2="30" stroke="#64748b" strokeWidth="1" />
        <line x1="140" y1="36" x2="182" y2="36" stroke="#38bdf8" strokeWidth="1.5" />
        <line x1="138" y1="62" x2="184" y2="62" stroke="#64748b" strokeWidth="1" />
      </svg>
    );
  }

  if (id === 'tvFurniture') {
    return (
      <svg viewBox="0 0 220 110" className={`${svgClass} text-sky-400`} aria-hidden="true">
        <line x1="12" y1="98" x2="208" y2="98" stroke="#3f3f46" strokeWidth="1.5" />
        {/* Acoustic slatted backdrop */}
        <rect x="30" y="16" width="160" height="58" fill="#111827" stroke="#3f3f46" strokeWidth="1" />
        {[38, 48, 58, 68, 78, 88, 98, 108, 118, 128, 138, 148, 158, 168, 178].map((x) => (
          <line key={x} x1={x} y1="18" x2={x} y2="72" stroke="#78350f" strokeWidth="2.2" opacity="0.7" />
        ))}
        {/* Upper cabinet strip */}
        <rect x="30" y="14" width="160" height="14" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.1" rx="1" />
        {/* TV Screen */}
        <rect x="64" y="34" width="92" height="36" fill="#020617" stroke="#38bdf8" strokeWidth="1.6" rx="1.5" />
        {/* Lowboard */}
        <rect x="26" y="76" width="168" height="18" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.4" rx="1" />
        <line x1="82" y1="76" x2="82" y2="94" stroke="#52525b" strokeWidth="1" />
        <line x1="138" y1="76" x2="138" y2="94" stroke="#52525b" strokeWidth="1" />
        {/* Plinth */}
        <rect x="30" y="94" width="160" height="4" fill="#18181b" stroke="#3f3f46" strokeWidth="0.8" />
      </svg>
    );
  }

  if (id === 'linkageDoor') {
    return (
      <svg viewBox="0 0 220 110" className={`${svgClass} text-emerald-400`} aria-hidden="true">
        {/* Floor */}
        <line x1="12" y1="98" x2="208" y2="98" stroke="#3f3f46" strokeWidth="1.5" />
        {/* Top recessed track */}
        <rect x="24" y="16" width="172" height="6" fill="#18181b" stroke="#71717a" strokeWidth="1" rx="1" />
        {/* Pocket cabinet on left */}
        <rect x="24" y="16" width="54" height="82" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="3 2" rx="1" />
        <text x="51" y="60" fill="#f59e0b" fontSize="8" textAnchor="middle" opacity="0.8">Xhep Druri</text>
        {/* Telescopic sliding glass panels with 20x40 frame */}
        <rect x="44" y="22" width="44" height="74" fill="#1e293b" fillOpacity="0.4" stroke="#64748b" strokeWidth="1" rx="0.5" />
        <rect x="76" y="22" width="44" height="74" fill="#0284c7" fillOpacity="0.25" stroke="#38bdf8" strokeWidth="1.1" rx="0.5" />
        <rect x="108" y="22" width="44" height="74" fill="#0284c7" fillOpacity="0.3" stroke="#38bdf8" strokeWidth="1.2" rx="0.5" />
        <rect x="140" y="22" width="44" height="74" fill="#0284c7" fillOpacity="0.35" stroke="#38bdf8" strokeWidth="1.4" rx="0.5" />
        {/* Recessed handle on Panel 1 */}
        <rect x="178" y="52" width="3" height="14" fill="#f1f5f9" rx="0.5" />
        {/* Floor protection strip */}
        <line x1="24" y1="96" x2="196" y2="96" stroke="#94a3b8" strokeWidth="1.2" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 220 110" className={`${svgClass} text-zinc-300`} aria-hidden="true">
      <line x1="12" y1="98" x2="208" y2="98" stroke="#3f3f46" strokeWidth="1.5" />
      {/* Tall narrow hallway closet */}
      <rect x="28" y="16" width="46" height="78" fill="#0f172a" stroke="#71717a" strokeWidth="1.5" rx="1.5" />
      <line x1="51" y1="16" x2="51" y2="94" stroke="#3f3f46" strokeWidth="0.9" />
      {/* Slatted coat rack panel */}
      <rect x="74" y="16" width="66" height="58" fill="#111827" stroke="#52525b" strokeWidth="1.2" />
      {[84, 94, 104, 114, 124, 134].map((x) => (
        <line key={x} x1={x} y1="18" x2={x} y2="72" stroke="#334155" strokeWidth="1.4" />
      ))}
      {/* Coat hooks */}
      <circle cx="92" cy="40" r="2" fill="#38bdf8" />
      <circle cx="108" cy="40" r="2" fill="#38bdf8" />
      <circle cx="124" cy="40" r="2" fill="#38bdf8" />
      {/* Bench + shoe cabinet */}
      <rect x="74" y="74" width="66" height="20" fill="#0f172a" stroke="#71717a" strokeWidth="1.4" />
      <rect x="74" y="70" width="66" height="4" fill="#334155" stroke="#94a3b8" strokeWidth="0.8" />
      {/* Mirror panel */}
      <rect x="140" y="16" width="48" height="78" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" rx="1.5" />
      <line x1="150" y1="30" x2="162" y2="22" stroke="#38bdf8" strokeWidth="1" opacity="0.5" />
      <line x1="150" y1="38" x2="168" y2="26" stroke="#38bdf8" strokeWidth="1" opacity="0.35" />
      {/* Plinth */}
      <rect x="28" y="94" width="160" height="4" fill="#18181b" stroke="#3f3f46" strokeWidth="0.8" />
    </svg>
  );
}

function renderUnifiedProjectSchematic() {
  return (
    <svg
      viewBox="0 0 220 110"
      className="w-full h-28 transition-transform duration-150 group-hover:scale-[1.03]"
      aria-hidden="true"
    >
      {/* Subtle architectural coordinate grid */}
      <line x1="18" y1="96" x2="202" y2="96" stroke="#334155" strokeWidth="1" strokeDasharray="3 2" />
      <line x1="22" y1="14" x2="22" y2="98" stroke="#334155" strokeWidth="1" strokeDasharray="3 2" />

      {/* Outer apartment / multi-room floorplan frame */}
      <rect x="28" y="16" width="164" height="74" fill="#0b1220" stroke="#34d399" strokeWidth="1.3" rx="2" />

      {/* Room 1: Kuzhina (Top-Left) */}
      <rect x="33" y="21" width="76" height="32" fill="#0f172a" stroke="#60a5fa" strokeWidth="1.1" rx="1" />
      <rect x="37" y="25" width="48" height="6" fill="#1d4ed8" fillOpacity="0.45" stroke="#93c5fd" strokeWidth="0.8" />
      <text x="71" y="45" fill="#93c5fd" fontSize="6.5" fontWeight="600" textAnchor="middle">
        Kuzhina #1
      </text>

      {/* Room 2: Mobilje TV (Top-Right) */}
      <rect x="113" y="21" width="74" height="32" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.1" rx="1" />
      <rect x="128" y="24" width="44" height="5" fill="#0284c7" fillOpacity="0.45" stroke="#7dd3fc" strokeWidth="0.8" />
      <text x="150" y="45" fill="#7dd3fc" fontSize="6.5" fontWeight="600" textAnchor="middle">
        Soggiorno TV
      </text>

      {/* Pocket Door Divider */}
      <line x1="109" y1="24" x2="109" y2="50" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="2 1.5" />

      {/* Room 3: Dollap (Bottom-Left) */}
      <rect x="33" y="57" width="76" height="28" fill="#0f172a" stroke="#818cf8" strokeWidth="1.1" rx="1" />
      <text x="71" y="74" fill="#a5b4fc" fontSize="6.5" fontWeight="600" textAnchor="middle">
        Dollap Dhome
      </text>

      {/* Room 4: Korridor + Xhep (Bottom-Right) */}
      <rect x="113" y="57" width="74" height="28" fill="#0f172a" stroke="#34d399" strokeWidth="1.1" rx="1" />
      <text x="150" y="74" fill="#6ee7b7" fontSize="6.5" fontWeight="600" textAnchor="middle">
        Korridor + Xhep
      </text>

      {/* Z-up / mm badge inside floorplan */}
      <text x="110" y="106" fill="#6ee7b7" fontSize="7" fontFamily="monospace" textAnchor="middle">
        X / Y / Z-up · mm · 1:N
      </text>
    </svg>
  );
}

export const ModuleLauncherHome: React.FC<ModuleLauncherHomeProps> = ({
  onSelectModule,
  onOpenProjectManager,
  onOpenSettings,
}) => {
  React.useEffect(() => {
    console.log('[ModuleLauncherHome] MOUNTED successfully', {
      hasSelectModule: typeof onSelectModule === 'function',
      hasOpenProjectManager: typeof onOpenProjectManager === 'function',
    });
    return () => {
      console.log('[ModuleLauncherHome] UNMOUNTED');
    };
  }, [onSelectModule, onOpenProjectManager]);

  console.log('[ModuleLauncherHome] RENDERING DOM elements');

  return (
    <div
      style={{ minHeight: '100vh', height: '100vh', width: '100vw', display: 'flex', flexDirection: 'column', backgroundColor: '#09090b', color: '#f4f4f5' }}
      className="flex flex-col min-h-[100vh] h-[100vh] w-screen bg-zinc-950 bg-[radial-gradient(ellipse_at_top,rgba(30,41,59,0.55),#09090b_70%)] text-zinc-100 overflow-y-auto font-sans antialiased"
    >
      {/* Top Bar */}
      <header className="bg-zinc-950/80 backdrop-blur-sm border-b border-zinc-800/80 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded bg-blue-600 flex items-center justify-center font-black text-white text-xs tracking-tighter shrink-0">
            3D
          </div>
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-base font-bold tracking-tight text-zinc-100 whitespace-nowrap">3DPanel</span>
            <span className="hidden sm:inline text-xs text-zinc-400 truncate">Studio Konfigurimi Modular 2D / 3D</span>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-zinc-600 hover:bg-zinc-800 text-xs font-medium text-zinc-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              data-testid="home-settings-btn"
            >
              <Settings className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
              <span>Cilësimet</span>
            </button>
          )}
          {onOpenProjectManager && (
            <button
              type="button"
              onClick={onOpenProjectManager}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-blue-500/40 hover:border-blue-400 hover:bg-zinc-800 text-xs font-medium text-blue-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Projekti i Unifikuar (1:N)</span>
            </button>
          )}
          <div className="hidden md:block text-xs text-zinc-400 whitespace-nowrap">Home · Zgjedhja e Modulit</div>
        </div>
      </header>

      {/* Main Launcher Area */}
      <main className="max-w-7xl w-full mx-auto px-6 py-8 flex-1">
        {/* Compact Hero Header */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/25 text-xs font-medium text-blue-300">
            <span>3DPanel v2.12.0 · Studio &amp; Prodhim</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-zinc-50 text-balance">
            Zgjidhni modulin me të cilin dëshironi të punoni
          </h1>
          <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
            Hapni konfiguratorin për kuzhinë, dollap, garderobë korridori, mobilje TV ose dyer me xhep (Linkage Pocket Door). Mund të ktheheni në çdo moment në këtë faqe nga butoni Home.
          </p>
        </div>

        {/* Balanced 3x2 Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-7">
          {MODULE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelectModule(option.id)}
              className="group text-left rounded-xl border border-zinc-800 bg-zinc-900/90 hover:border-blue-500/50 hover:bg-zinc-900 hover:-translate-y-0.5 p-5 flex flex-col h-full transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              <div className="min-h-[60px] flex flex-col justify-start">
                <div className="text-xs font-medium text-zinc-400 whitespace-nowrap truncate">{option.subtitle}</div>
                <h2 className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-zinc-100 group-hover:text-white whitespace-nowrap truncate">
                  {option.title}
                </h2>
              </div>

              <div className="mt-3 h-36 px-3 py-2.5 rounded-lg bg-zinc-950/90 border border-zinc-800/80 flex items-center justify-center overflow-hidden">
                {renderModuleSchematic(option.id)}
              </div>

              <p className="mt-4 text-xs text-zinc-300 leading-relaxed flex-1">{option.description}</p>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {option.badges.map((badge) => (
                  <span
                    key={badge}
                    className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-zinc-800/80 text-zinc-300 border border-zinc-700/50 whitespace-nowrap"
                  >
                    {badge}
                  </span>
                ))}
              </div>

              <div className="mt-4 pt-4 border-t border-zinc-800/80 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400 whitespace-nowrap min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{option.availabilityText}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold shrink-0 whitespace-nowrap bg-blue-600 text-white group-hover:bg-blue-500 transition-colors">
                  <span>{option.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}

          {/* 6th Card: Projekti i Unifikuar (1:N) */}
          <article
            onClick={onOpenProjectManager ? () => onOpenProjectManager() : undefined}
            className={`group text-left rounded-xl border border-emerald-500/40 bg-gradient-to-b from-indigo-950/35 via-zinc-900/95 to-zinc-900/95 hover:border-emerald-400/70 hover:-translate-y-0.5 p-5 flex flex-col h-full transition-all duration-150 ${
              onOpenProjectManager ? 'cursor-pointer' : ''
            }`}
          >
            <div className="min-h-[60px] flex flex-col justify-start">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 whitespace-nowrap truncate">
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>1:N · IndexedDB · BUILD_PROJECT</span>
                </span>
              </div>
              <h2 className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-zinc-100 group-hover:text-white whitespace-nowrap truncate">
                Projekti i Unifikuar (1:N)
              </h2>
            </div>

            <div className="mt-3 h-36 px-3 py-2.5 rounded-lg bg-zinc-950/90 border border-indigo-500/25 flex items-center justify-center overflow-hidden">
              {renderUnifiedProjectSchematic()}
            </div>

            <p className="mt-4 text-xs text-zinc-300 leading-relaxed flex-1">
              Menaxhoni një apartament ose vilë të plotë me shumë dhoma (Kuzhinë, Dollap, Korridor, Mobilje TV, Dyer me Xhep), gjeneroni Nesting &amp; QR të bashkuar dhe ndërtoni skenën unike në 3ds Max.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {UNIFIED_PROJECT_BADGES.map((badge) => (
                <span
                  key={badge}
                  className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-emerald-950/50 text-emerald-200 border border-emerald-500/30 whitespace-nowrap"
                >
                  {badge}
                </span>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-zinc-800/80 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400 whitespace-nowrap min-w-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
                <span className="truncate">Gati · Multi-Dhomë</span>
              </span>
              <button
                type="button"
                disabled={!onOpenProjectManager}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenProjectManager?.();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold shrink-0 whitespace-nowrap bg-emerald-600 text-white hover:bg-emerald-500 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                <span>Hap Projektin</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        </div>
      </main>
    </div>
  );
};

# 09. Sistemi UI/UX

Data: 2026-11-24 | Versioni: `v2.13.0` | Burimi: `src/components/shared/`, `src/components/ui/`, `src/features/onboarding/`, `src/components/modals/`

## Dizajni dhe Ndërfaqja
- **Tema:** Tema e errët (Dark mode) me sfond `zinc-900 / 950`, theksime blu/amber dhe skaje të rrumbullakosura (`rounded-xl`).
- **Gjuha:** E gjithë ndërfaqja e përdoruesit është 100% në gjuhën shqipe.
- **Aksesueshmëria:** Përdorim i atributeve `aria-*`, skajeve të fokusuara dhe etiketave të qarta.

## Arkitektura e Unifikuar e Ndërfaqes (Standardi 4-Zonal)
Të 5 vertikalet (`Kuzhinë`, `Dollap`, `Garderobë`, `Mobilje TV`, `Dyer Pocket`) ndjekin të njëjtin standard 4-zonal:
1. **Zona 1 (Top Header — `<UnifiedTopHeaderBar />`):** Menaxhimi i projektit (Home, Undo/Redo, JSON, Presetet), përmasat e murit dhe butoni global `Puthit me Murin (Stretch)` pranë kuotës së murit, si dhe butoni `Ndihmë` (`F1 / ?`).
2. **Zona 2 (Viewport HUD — `<UnifiedViewportHUD />`):** Pozicion fiks **LART-DJATHTAS** (`top-3 right-3 z-20`) mbi Three.js Canvas me veprimet e unifikuara: `Fshih Dyert` (`H`), `Hap Dyert (Brendësia)` (`Space`), `Rrjeta`, `Sfond Transparent`, `Çzgjidh`, 4 Pamjet e Kamerës (`Izometrike`, `Ballore (Front)`, `nga Lart (Top)`, `Anësore (Side)` + `Rivendos Kamerën`), `Eksporto për AI ✨`, `Eksporto PNG`, `Kopjo`.
3. **Zona 3 (Sequence Rail):** Kartat e moduleve me renditje dhe butonat e shtimit sipas kategorive.
4. **Zona 4 (Global Footer — `<UnifiedFooterBar />`):** Statistikat teknike majtas (`Gjerësia Totale`, `Modulet`, `Melaminë`, `Kantim`) dhe 3 butonat e fabrikës djathtas (`Pamja 2D PDF`, `Eksporto BOM`, `Ndërto në 3ds Max` me `Ctrl + Enter`).

## Sistemi i Asistencës & Onboarding
- **`<AppTooltip />` (`src/components/ui/AppTooltip.tsx`):** Tooltip i unifikuar me vonesë `300ms`, animacion GPU-accelerated (`duration-150 ease-out`) dhe badge për shkurtesat e tastierës (`H`, `Space`, `Ctrl + Enter`, `F1 / ?`).
- **Onboarding Tour (`src/features/onboarding/OnboardingTour.tsx`):** Tur interaktiv me 6 hapa (`#tour-module-selector`, `#tour-wall-dimensions`, `#tour-viewport-hud`, `#tour-sequence-rail`, `#tour-inspector-panel`, `#tour-footer-actions`). Gjendja ruhet në `localStorage` te çelësi `3dpanel_onboarding_completed`.
- **User Guide (`<UserGuideModal />`):** Modal ndihme me 5 skeda teknike (`Kuzhina Modulare`, `Dollapë & Garderobë`, `Dyer Teleskopike Pocket`, `Shkurtesat (Hotkeys)`, `Nesting & Kostoja`), i arritshëm me butonin `?` ose tastet `F1` / `?`.

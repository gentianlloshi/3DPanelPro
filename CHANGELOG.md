# Regjistri i Ndryshimeve (CHANGELOG.md)

Të gjitha ndryshimet e rëndësishme në projektin **"3DPanel - Modular Kitchen Configurator"** dokumentohen në këtë skedar sipas standardit [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

Data e përditësimit: **2026-11-30**

---

## [3.0.0] - 2026-11-30

### Shtuar (Added)
- **Serveri `3dpanel-mcp` (20 mjete):** Urë WebSocket (`ws://127.0.0.1:3945`) dhe klient browser (`?mcp=true`) me 5 grupe veprimesh (`scene`, `cabinetry`, `production`, `quoting`, `building`) përfshirë `building_manage_room`, `assign_module_to_room` dhe `capture_viewport`.
- **Arkitektura LRGX Multi-Room (`BuildingWorkspace`):** Modul i pavarur për ndërtesën (`LrgxBuildingContext`), mbështetje për `interiorWalls` dhe `rooms` (`LrgxRoomZone`) në `PlanEditor2D.tsx` dhe `buildLrgxBuilding.ts`.
- **Konteksti 3D & Wall Snap në të 5 Modulet:** `<RoomPlacementBar />` dhe `useLrgxRoomContext3D` në `Kitchen`, `Wardrobe`, `Hallway`, `TvFurniture` dhe `LinkageDoor` me mënyrat `Solid / Transparent / Fsheh Muret`.
- **Projekti i Unifikuar `1:N`:** `encodeLrgxRecipePayload(settings, placements?)` eksporton `modulePlacements` drejt 3ds Max; verifikuar me **395 teste në 29 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅.

---

## [2.13.0] - 2026-11-24

### Shtuar (Added)
- **Arkitektura UI 4-Zonale:** Komponentët e unifikuar `<UnifiedTopHeaderBar />`, `<UnifiedViewportHUD />`, dhe `<UnifiedFooterBar />` të shtrirë në të 5 vertikalet (`Kuzhinë`, `Dollap`, `Garderobë`, `Mobilje TV`, `Dyer Pocket`).
- **Onboarding Tour Interaktiv (`src/features/onboarding/`):** Udhërrëfyes hap-pas-hapi me spotlight të animuar dhe popover në temën Dark (`3dpanel_onboarding_completed` në `localStorage`).
- **Sistemi i Tooltips Inteligjentë (`<AppTooltip />`):** Shpjegime kontekstuale me vonesë 300ms, animacion GPU-accelerated dhe badge të shkurtesave të tastierës (`H`, `Space`, `Ctrl + Enter`, `F1 / ?`).
- **Manual Interaktiv (`<UserGuideModal />`):** Dritare ndihme e arritshme nga ikona `?` (`Ndihmë`) ose tastet `F1` / `?` me 5 skeda teknike (`Kuzhina Modulare`, `Dollapë & Garderobë`, `Dyer Teleskopike Pocket`, `Shkurtesat (Hotkeys)`, `Nesting & Kostoja`).
- **Footer i Prodhimit te Dyer Pocket:** Shtohen butonat standardë `Pamja 2D PDF`, `Eksporto BOM`, dhe `Ndërto në 3ds Max` përmes `<UnifiedFooterBar />`.
- **Backsplash Engine (`src/services/backsplashEngine.ts`):** Gjenerim i vazhdueshëm dhe hermetik i pllakës së murit bazuar në polilinat e mureve (`Straight`, `LShape`, `UShape`).

### Ndryshuar (Changed)
- **Pozicionimi i Kontrolleve 3D:** Shiriti lundrues (`<UnifiedViewportHUD />`) zhvendoset konsistent në këndin **Lart-Djathtas** të viewport-it në të gjitha modulet, pa mbuluar panelin e Inspektorit.
- **Unifikimi i Emërtimeve:**
  - `Fshih Kanatat` u standardizua në `Fshih Dyert`.
  - `Hap Dyert & Sirtarët` u standardizua në `Hap Dyert (Brendësia)`.
- **Zhvendosja e 'Puthit me Murin':** Butoni `Puthit me Murin (Stretch)` u zhvendos nga shiriti i sekuencës në Header lart pranë kuotës së murit.

### Rregulluar (Fixed)
- **Backsplash L-Shape Gap:** Zgjidhur shkëputja e pllakës së murit tek këndi i brendshëm; matja tani ankorohet në polilinën e mureve ($L_A = \text{Muri}_A$, $L_B = \text{Muri}_B - t_{\text{backsplash}}$) dhe jo te karkasat e sipërme.
- **Kinematika e Kanatave të Qoshes:** Paneli i verbër i dollapit të sipërm (ura 21 cm) dhe `blind_filler` nuk rrotullohen më brenda karkasës gjatë komandës së hapjes (`canOpen: false`, `isOperable: false`, pa `hinge_cup`).
- **Përplasja e Dyerve Bi-Fold:** Vendosur hierarki prind-fëmijë (`leaf1Pivot.add(leaf2Pivot)`) në Three.js për `BaseCornerBiFold`.
- **Distancieri 2D i Sigurisë:** Shtuar `validateCornerClearance` që paralajmëron (`DISTANCIER_QOSHE_PAMJAFTUESHEM`) kur distancieri është `< 50 mm` me doreza të dala.
- **Verifikimi:** `tsc --noEmit` (0 gabime), `vitest run` (**266/266 teste në 19 skedarë**), `npm run build` (**1.13s**).

---

## [2.12.0] - 2026-11-23

### Shtuar (Added — Workflow "Eksporto PNG + AI Prompt Generator" me Kyçje të Perspektivës dhe Gjeometrisë)
- **Shërbimi Deterministik `aiRenderPromptGenerator.ts` (`src/services/aiRenderPromptGenerator.ts`)**:
  - Gjeneron 100% në TypeScript (pa kosto LLM dhe pa latencë) prompt-e të pasura arkitekturore për modele AI (Gemini, Midjourney v6, Stable Diffusion).
  - **Camera & Perspective Lock**: Llogarit këndin horizontal (azimuth) dhe vertikal (elevation) nga kamera Three.js dhe OrbitControls. Për pamjet 3/4 oblique (azimuth > 12°), zbaton direktivën e rreptë për kyçjen e pikave të ikjes dhe thellësisë së panelit anësor pa rrafshim frontal. Për pamjet ballore, ruan perspektivën 1-pikëshe me linja paralele.
  - **Geometry & State Description**: Përshkruan me saktësi strukturën për të 5 modulet (Kuzhinë, Dollap, Mobilje TV, Korridor, Dyer me Xhep), duke evidentuar gjendjen e dyerve të hapura (raftet e brendshme, sirtarët qendrorë, shiritat LED 3000K, kanatet e hapura 90°) kundrejt dyerve të mbyllura monolitike me fuga 2mm.
  - **4 Paleta Stilesh Fotorealiste**:
    1. `project_materials`: Materialet reale të specifikuara në projekt.
    2. `italian_luxury`: Kashmir greige ultra-mat, bronz shampanjë, arrë e brendshme dhe dritë e ngrohtë LED 3000K.
    3. `warm_walnut_contrast`: Arrë canaletto me fije organike, Fenix antracit mat dhe ndriçim i fshehur.
    4. `japandi_minimalist`: Lis i çelët evropian, mure suva gëlqereje dhe linja minimale të pastra.
  - **Pastrimi i Vijave CAD & Fuga 2mm**: Udhëzon modelet AI të fshijnë të gjitha vijat e telit (wireframe) dhe të konvertojnë skajet në fuga realiste 2mm me hije kontakti (ambient occlusion).
- **Komponenti UI `<AiPromptExportModal />` (`src/components/preview/AiPromptExportModal.tsx`)**:
  - Modal i dedikuar me përzgjedhës interaktiv të 4 stileve, toggle për staging të brendshëm (rroba, aksesorë, dekor), fushë tekstuale të modifikueshme të prompt-it dhe veprime të shpejta: "Shkarko PNG & Kopjo Prompt-in" dhe "Kopjo vetëm Prompt-in".
- **Integrimi në të 6 Pamjet 3D**:
  - Shtuar butoni **`Eksporto për AI ✨`** në toolbar-et e `ThreePerspectiveView`, `WardrobeThreeView`, `HallwayThreeView`, `TvFurnitureThreeView`, `LinkageDoorThreeView` dhe `<UnifiedHandlePreview3D />`.
- **Testimi**:
  - Krijuar `tests/aiPromptExport.test.tsx` me 8 teste të plota të automatizuara (256/256 teste kaluese në 17 skedarë).

## [2.11.2] - 2026-11-23

### Pastrim Kirurgjikal Arkitekturor (Surgical Architectural Refactoring — Graphify AST)
- **Eliminimi i Skedarëve Jetimë (Dead Code)**:
  - Fshirë `src/components/ModulePlaceholderWorkspace.tsx` dhe `src/components/bom/CostingQuotePanel.tsx` pasi u verifikua mungesa totale e referencave në kod dhe teste.
- **Shkëputja e Helper-ave të Dorezave nga UI i Kuzhinës**:
  - Zhvendosur `computeKitchenHandleBox` dhe `isHandleWithinPanel` te shërbimi i pastër `src/services/unifiedHandleGeometry.ts`.
  - Përditësuar `hallwayHandleHelpers.ts` dhe `PreviewMode3D.tsx` t'i importojnë drejtpërdrejt nga `unifiedHandleGeometry.ts`, duke ruajtur ri-eksportet për përputhshmëri të plotë me testet ekzistuese.
- **Thyerja e Cikleve Rrethore të Importit (Circular Dependencies)**:
  - Krijuar `src/services/kitchenModuleHelpers.ts` që izolon funksionet e pastra `checkSinkCooktopErgonomics` dhe `calculateCooktopOvenDrawerDimensions` së bashku me tipet e tyre.
  - Përditësuar `kitchenAutoFill.ts` që të importojë nga `kitchenModuleHelpers.ts` në vend të `ModuleInspector.tsx` dhe `App.tsx`.
  - Skanimi i verifikimit Graphify konfirmon: **0 cikle rrethore (Import Cycles: None detected)**.
- **Higjiena e Dokumentacionit & Cilësisë**:
  - Përditësuar badge-et e versionit në `ModuleLauncherHome.tsx` dhe `ProjectDocumentModal.tsx` në `v2.11.2`.
  - Shtuar `graphify-out/` në `.gitignore`.
  - Të gjitha 248 testet kaluese në 16 skedarë (100%), 0 gabime TypeScript (`tsc --noEmit`), build i suksesshëm.

## [2.11.1] - 2026-11-23

### Ndrequr & Përmirësuar (Fixed & Improved — Hotfix Vizual & Gjeometrik për UnifiedHandlePreview3D)
- **BUG-037 — Rregullimi i Koordinatave të Dorezave dhe Rrotullimit të Dyerve (Mobilje TV & Dollap)**:
  - Zgjeruar `UnifiedHandleSpec` me `worldX, worldY, worldZ, localX, localY, localZ, localInPivot, pivotGroupKey, drawerGroupKey`.
  - Në `tvFurnitureHandleHelpers.ts` dhe `wardrobeHandleHelpers.ts`: unifikuar koordinatat X (`-totalWidthCm / 2`), duke vendosur dorezat saktësisht brenda kufijve të secilit bay/panel në hapësirën botërore.
  - Në `UnifiedHandlePreview3D.tsx`: dyert dhe dorezat e tyre grupohen nën të njëjtin `pivotGroup` të pozicionuar në buzën e menteshës së asaj dere (`hingeX`). Kur klikohet "Hap Dyert & Sirtarët", kanati rrotullohet dhe doreza rrotullohet 100% e ngjitur me derën. Për sirtarët, paneli dhe doreza lëvizin së bashku në `pullOutZ`.
- **BUG-038 — Karkasa Transparente (Ghost Carcass) për Mobilje TV dhe Dollap**:
  - Implementuar `buildTvFurnitureGhostCarcass`: plinth, karkasë e jashtme, ndarëset e bays, raftet, paneli i shiritave akustikë, silueta e televizorit dhe kapakët e sipërm me material gjysmë-transparent dhe `EdgesGeometry`.
  - Implementuar `buildWardrobeGhostCarcass`: plinth, trupi kryesor, ndarëset e moduleve, raftet e brendshme, shufra metalike e rrobave, sirtarët e brendshëm dhe kutia e sipërme (top box).
  - Lidhur `TvFurnitureSchematicView` dhe `WardrobeSchematicView` me `customSceneBuilder`.
- **BUG-039 — Eliminimi i Kontrolleve të Dubluara në HallwaySchematicView**:
  - Hequr slider-in e dyfishtë të dritës së ambientit dhe butonin `Edged Faces` në tab-in `Preview Mode (Dorezat 3D)` në `HallwaySchematicView.tsx`.
- **Përditësimi i Versionit**:
  - Përditësuar badge-et në `ModuleLauncherHome.tsx` dhe `ProjectDocumentModal.tsx` në `v2.11.1`.
- **Testimi**:
  - Shtuar 4 teste të reja gjeometrike në `tests/unifiedHandlePreview.test.tsx` (gjithsej 248/248 teste kaluese në 16 skedarë, 0 gabime TypeScript).

## [2.11.0] - 2026-11-23

### Shtuar & Refakturuar (Added & Refactored — UnifiedHandlePreview3D & Unifikimi i Dorezave 3D në 5 Modulet)
- **Komponenti i Përbashkët `<UnifiedHandlePreview3D />` (`src/components/preview/UnifiedHandlePreview3D.tsx`)**:
  - Viewport i dedikuar Three.js për inspektimin e dorezave, hapjes/mbylljes së kanatave dhe sirtarëve, llogaritjes së kufijve dhe eksportit të pamjes 3D në PNG HD / Clipboard.
  - Ofron kamerë të dedikuar `'handles'` ("Afër Dorezave") me zoom të fokusuar në doreza, krahas `'iso'`, `'front'` dhe `'top'`.
  - Integron shiritin e përmbledhjes: numri i përgjithshëm i dorezave, dorezat jashtë kufijve me alarm vizual, pull-out lerp, panele transparente (Ghost Panels), dhe pastrim të plotë VRAM me `disposeThreeSubtree` dhe `useWebglGuard`.
- **Gjeometri Reale PBR e Dorezave (`src/services/unifiedHandleGeometry.ts`)**:
  - Mbështetje e plotë parametrike për të 10 stilet e dorezave plus dorezën e inkasuar: `Knob`, `LinearBar`, `LongVerticalBar`, `RingPull`, `HalfMoon`, `Butterfly`, `ProfileIncaso`, `GolaProfile`, `FingerPull`, `flush_handle` dhe `None`.
  - Materiale fotorealiste PBR me krom të lëmuar, ar saten, antrazit mat dhe pikturim të kuq paralajmërues kur doreza del jashtë kufirit të panelit.
- **Refaktorimi i Korridorit (`HallwayPreviewMode3D.tsx`)**:
  - Zëvendësuar ~730 rreshta kodi të dubluar Three.js me delegim direkt te `<UnifiedHandlePreview3D />`.
- **Përditësimi i Mobiljes TV (`TvFurnitureThreeView.tsx`, `TvFurnitureSchematicView.tsx`, `tvFurnitureHandleHelpers.ts`)**:
  - Zëvendësuar kutitë e thjeshta gri `BoxGeometry` me thirrje te `createUnifiedHandle3D`.
  - Shtuar tab-i `Preview Mode (Dorezat 3D)` në `TvFurnitureSchematicView` me llogaritje kufijsh (`outOfBoundsCount === 0`).
- **Përditësimi i Dollapit (`WardrobeSchematicView.tsx`, `wardrobeHandleHelpers.ts`)**:
  - Shtuar tab-i `Preview Mode (Dorezat 3D)` në `WardrobeSchematicView` me llogaritje kufijsh (`UnifiedPanelSpec[]` dhe `UnifiedHandleSpec[]`).
- **Përditësimi i Dyerve me Xhep (`LinkageDoorThreeView.tsx`, `LinkageDoorWorkspace.tsx`)**:
  - Zëvendësuar dorezën e vjetër me `createUnifiedHandle3D` të tipit `flush_handle` me thellim real.
  - Shtuar treguesi vizual i lëvizjes dhe lirisë së xhepit (`Dorezë e Inkasuar: 100% brenda xhepit ✓`).
- **Higjiena e Çmimeve të Hardware-it (`costingEngine.ts`)**:
  - Kontrolluar fjalët kyçe të shtrenjta (`mekanizëm`, `mekanizem`, `shportë`, `shporte`, `pull-out`, `kornizë`, `kornize`) me çmim 35.0 € PARA kontrollit të artikujve të vegjël `raft` (0.20 €).
- **Testimi**:
  - Krijuar `tests/unifiedHandlePreview.test.tsx` me 10 teste të reja (gjithsej 244/244 teste kaluese në 16 skedarë).

## [2.10.4] - 2026-11-23

### Ndrequr & Shtuar (Fixed & Added — Editimi i Izoluar 1:N & Higjiena e Kostimit)
- **Editimi i Izoluar 1:N nga Projekti i Unifikuar (`BUG-035`)**:
  - Në `ProjectDocumentModal.tsx`: përditësuar `onOpenPlacedModule` për të dërguar `(vertical, item.config, activeDoc.id, item.id, activeDoc.name, item.label)`.
  - Në `App.tsx`: shtuar gjendja `activeProjectContext` dhe shfaqur banner-i i lartë `Po editoni "[instanceLabel]" brenda projektit "[projectName]"` me veprimin `Ruaj & Kthehu te Projekti`.
  - Në të 4 workspace-et e jashtme (`WardrobeWorkspace`, `HallwayWorkspace`, `TvFurnitureWorkspace`, `LinkageDoorWorkspace`): shtuar callback-u `onConfigChange` që dërgon modifikimet e konfigurimit në `latestWorkspaceConfigRef`.
  - Veprimi `Ruaj & Kthehu te Projekti` përditëson në mënyrë strikte dhe të izoluar vetëm instancën përkatëse (`id === instanceId`) në `ProjectDocument` përmes `IProjectRepository`, pa prekur instancat simotra (p.sh. `Korridor #1` mbetet i paprekur kur editohet `Korridor #2`).
- **Çmimet Reale të Aksesorëve të Vegjël (`costingEngine.ts`)**:
  - Në `getDefaultHardwareUnitPrice(name)`: shtuar çmimi `0.20 €` për `kunja`, `rafti`, `mbajtëse rafti`, `konfirmat`, `lidhëse`, `vid` (në vend të fallback-ut të mëparshëm `4.0 €`).
- **Higjiena e Paketimit (`package.json`)**:
  - Zhvendosur `vite`, `@vitejs/plugin-react`, `@types/three` dhe `@types/qrcode` nga `"dependencies"` te `"devDependencies"`.
  - Fshirë lockfile-i i vjetër i tepërt `bun.lock`, duke mbajtur `package-lock.json` si burim zyrtar.
- **Përditësimi i Versionit**:
  - Sinkronizuar badge-et në `ModuleLauncherHome.tsx` dhe `ProjectDocumentModal.tsx` në `v2.10.4`.
- **Testimi**:
  - Shtuar test regresioni në `tests/commercialUi.test.tsx` për editimin dhe ruajtjen e izoluar 1:N të `Korridor #2` pa prekur `Korridor #1`.
  - Përditësuar testet e çmimeve hardware në `tests/costingAndFactory.test.tsx`.

## [2.10.3] - 2026-11-23

### Shtuar & Përmirësuar (Added & Improved — Çmimet e Hardware-it & Higjiena e Materialeve)
- **Çmimet Default Europiane për Hardware-in (`costingEngine.ts` & `excelExport.ts`)**:
  - Shtuar funksioni `getDefaultHardwareUnitPrice(name: string)` që cakton çmime reale tregu sipas fjalëve kyçe (p.sh. `Mentesha` 3.5 €, `Aventos` 45 €, `Shina Sirtari` 18 €, `Profil J-Pull/Gola` 12 €/ml, `Kllapë VESA` 25 €, `Pasqyrë` 45 €, `Shirit LED` 12 €/ml, `Piston Gaz` 8 €, `Dorezë` 5 €, `Këmbëza/Kllapa` 1.5 €).
  - Aksesorët dhe hardware-i në llogaritjen e kostos dhe në Fletën 3 të Excel-it (`3. Hardware & Aksesorë`) nuk dalin më kurrë me çmim `0.00 €`.
- **Seksioni i Palosshëm i Çmimeve të Hardware-it (`CostingAndQuotePanel.tsx`)**:
  - Shtuar seksioni i palosshëm (accordion) me ikonë, tregues të numrit të aksesorëve dhe mundësi modifikimi të çmimit njësi për secilin artikull hardware të gjetur në projekt.
  - Ruajtje automatike e çmimeve të personalizuara në `localStorage` (`3dpanel_custom_hardware_prices`) dhe buton "Rivendos Default".
- **Higjiena e Materialeve 16mm (`cutListAdapter.ts`)**:
  - Fundet dhe shpinat e sirtarëve me trashësi 16mm (`thicknessMm: 16`) nuk marrin më gabimisht etiketën `Melaminë e Bardhë 18mm`, por unifikohen saktësisht si `Melaminë e Bardhë 16mm`.
- **Sinkronizimi i Versionit & Badge-ve**:
  - Përditësuar badge-et në kokën e `ProjectDocumentModal.tsx` (`v2.10.3 · mm / Z-up`) dhe në Hero-n e `ModuleLauncherHome.tsx` (`3DPanel v2.10.3 · Studio & Prodhim`).
- **Testimi**:
  - Shtuar teste përkatëse në `tests/costingAndFactory.test.tsx` për `getDefaultHardwareUnitPrice`, llogaritjen e `hardwareCost` dhe eksportimin e Sheet 3 në Excel.
  - Gjithsej **233 / 233 teste kaluese** në 15 skedarë. ZERO gabime TypeScript (`npm run typecheck`).

## [2.10.2] - 2026-11-23

### Ndrequr (Fixed — Hotfix Kritik nga Testimi Real i Eksporteve: BUG-030 deri BUG-034)
- **BUG-030 (Kostoja e Fletëve & Hardware në Projektin e Unifikuar)**:
  - Në `costingEngine.ts` dhe `CostingAndQuotePanel.tsx`: vendosur çmimi fallback `default` (65 €) dhe paraplotësimi i çmimit për të gjitha fletët e pranishme në prerje/nesting, duke parandaluar koston `0.00 €`.
  - Në `projectBuildRequest.ts` dhe `ProjectDocumentModal.tsx`: implementuar `collectProjectHardwareItems(doc)` për grumbullimin dhe agregimin e hardware-it nga të gjitha dhomat e projektit (Kuzhinë, Dollap, Korridor, Mobilje TV, Dyer me Xhep), duke mbushur plotësisht Sheet 3 në Excel dhe llogaritur koston reale të aksesorëve.
- **BUG-031 (PDF Nesting Titulli & Simbolet Unicode)**:
  - Në `nestingVectorPdf.ts`: rritur `sheetTopY` në `marginTop + 22` mm duke eliminuar plotësisht mbivendosjen mes konturit të fletës dhe titullit `3DPanel Studio — Plani i Prerjes (Sheet Nesting)`.
  - Zëvendësuar karakteret Unicode `↻` dhe `⇄` me simbole të sigurta WinAnsi/Helvetica: `[Rrot 90]` dhe `[Fije]`.
- **BUG-032 (Kufiri Gjeometrik Guillotine në Nesting)**:
  - Në `sheetNestingEngine.ts`: vendosur guards strikte `p.xMm >= trimMarginMm`, `p.yMm >= trimMarginMm`, `p.xMm + p.placedLengthMm <= stockLengthMm - trimMarginMm` dhe `p.yMm + p.placedWidthMm <= stockWidthMm - trimMarginMm` gjatë kërkimit dhe prerjes, duke parandaluar tejkalimin e kufijve fizikë nga panelet pranë skajeve.
- **BUG-033 (Kantimi i Rremë HDF/Listela & Unifikimi i Materialeve)**:
  - Në `hallwayBom.ts` dhe `tvFurnitureBom.ts`: korrigjuar shpinat HDF 4mm, fundet e sirtarëve dhe listelat vertikale druri (slats) me kantim `0/0/0/0` (jo më `2/2/2/2`), duke hequr qindra metra kant false.
  - Në `cutListAdapter.ts`: pastruar prapashtesat në `normalizeMaterialKey` për unifikimin e `Lisi Natyral (Oak)`, `HDF 4mm` dhe `Melaminë e Bardhë 18mm` ndërmjet të gjitha moduleve.
- **BUG-034 (Zbërthimi i Preventivit PDF sipas Dhomave & Versioni v2.10.2)**:
  - Në `CostingAndQuotePanel.tsx` dhe `quoteVectorPdf.ts`: kur projekti përmban disa dhoma (Kuzhinë, Dollap, Korridor, etj.), preventivi PDF ndan zërat sipas dhomave përkatëse me çmimin përkatës komercial (me marzh të aplikuar, pa ekspozuar koston e brendshme).
  - Unifikuar versioni në UI dhe footer-at e PDF-ve në `v2.10.2`.

### Shtuar (Added — Lidhja e Plotë UI për Costing, Preventiv PDF, XLSX & Cilësimet)
- **Modali i Cilësimeve (`StudioAndFactorySettingsModal.tsx`)**:
  - 3 tab-e të pastra: `Studio & Branding` (emri, NIPT, kontaktet, monedha EUR/ALL, logo PNG/JPEG <= 200 KB me live preview, shënimi fundor), `Profili i Fabrikës` (ndërrimi i `FactoryProfile` aktiv, toggle për zbritjen -2 mm ABS pa para-frezim, kerf/trim/hdf), dhe `Materiale Custom` (shtimi/listimi/fshirja e `CustomBoardMaterial` me trashësi, përmasa, grainLocked dhe çmim/fletë).
  - Butoni i hyrjes **`Cilësimet`** në kokën e `ModuleLauncherHome.tsx`, si dhe lidhjet e shpejta në `NestingViewer.tsx` dhe `CostingAndQuotePanel.tsx`.
- **Paneli i Përbashkët `<CostingAndQuotePanel />` (`src/components/bom/CostingAndQuotePanel.tsx`)**:
  - Komponent DRY i ripërdorshëm në 2 kolona: Tarifat & Klienti (input-e me auto-fill nga materialet custom, tarifat e punës/montimit/transportit, marzhi %, TVSH %) dhe Përmbledhja Financiare.
  - Sy-toggle inovativ **`Fshih koston e brendshme / marzhin`** për privatësi kur klienti është ulur pranë arkitektit.
  - Kartelat KPI: Kosto e plotë e prodhimit, fitimi i llogaritur, çmimi i shitjes, TVSH dhe totali me TVSH.
  - Veprimet: **`Shkarko Preventiv PDF`** (pa koston e brendshme dhe me branding të studios) dhe **`Eksporto Excel (.xlsx)`** (kontrolluar nga `getActiveEntitlements().canExportXlsx`).
- **Integrimi në të 6 Modulet e Sistemit**:
  - Shtuar tab-i **`Kostoja & Preventivi`** në `BomModal.tsx` (Kuzhinë), `WardrobeBomModal.tsx` (Dollap), `HallwayBomModal.tsx` (Korridor), `TvFurnitureBomModal.tsx` (Mobilje TV), `LinkageDoorWorkspace.tsx` (Dyer me Xhep), dhe `ProjectDocumentModal.tsx` (Projekti i Unifikuar 1:N).
  - Lidhja e `getActiveFactoryProfile()` te të gjitha gjenerimet e prerjeve dhe nestingut për kompensim të saktë industrial.
- **Miratimi & Kyçja e Projektit të Unifikuar**:
  - Shtuar butoni/treguesi **`Mirato & Kyç Projektin`** / **`I Kyçur (Rev. N)`** në `ProjectDocumentModal.tsx` duke menaxhuar fushat `lockedAt` dhe `revision`.
- **Testimi & Cilësia**:
  - Shtuar `tests/commercialUi.test.tsx` me 8 teste të automatizuara (100% kaluese).
  - Gjithsej **225 / 225 teste kaluese** në 15 skedarë. ZERO gabime TypeScript (`tsc --noEmit`).

---

## [2.10.0] - 2026-11-22

### Shtuar (Added — Paketa Komerciale, Fabrika & SaaS-ready)
- `FactoryProfile` me 3 presete industriale, ruajtje lokale dhe materiale custom me guards dhe kufi 1 MB.
- Kompensimi opsional i kantit për prerje (`-2 mm` për kantet >= 2 mm), duke ruajtur `finishedLengthMm`/`finishedWidthMm`.
- `StudioProfile` me ruajtje lokale, branding opsional në PDF dhe kufi 200 KB për logon.
- `calculateProjectCosting`, `exportCommercialQuoteToPdf` dhe `exportBomAndCostingToXlsx` me ndarje të qartë mes kostos së brendshme dhe çmimit të klientit.
- Tri fletë XLSX: përmbledhje/kosto, lista e prerjeve dhe hardware/aksesorë; paketa `xlsx` izolohet në `vendor-excel`.
- `IProjectRepository` dhe `getActiveEntitlements()` si nyje bazë për SaaS.
- `revision` dhe `lockedAt` në `ProjectDocument`.

### Verifikim
- Typecheck: kalon.
- Teste të targetuara: **42/42 kalojnë**; përfshihen **12 teste të reja** për costing/fabrikën.
- Production build: kalon.

---

## [2.9.2] - 2026-11-22

### Rregulluar (Fixed — Stabilizim pas refaktorimit)
- Përditësuar identiteti i paketës në `package.json` nga placeholder-i `react-example` në `3dpanel-studio`.
- Stabilizuar filtrimi i nesting-ut për materialet jo-drusore `stone`, `glass_*`, `alu_*` dhe `plinth_*`, që të mos trajtohen si fletë `2800 × 2070 mm`.
- Unifikuar `MatteAnthracite` dhe `Antracit Mat` në çelësin kanonik `Antracit Mat`.
- Mbuluar hotfix-i me teste regresioni për filtrimin e materialeve dhe grupimin e fletëve.

---

## [2.9.0] - 2026-11-22

### Shtuar (Added — Faza 4: Skena e Unifikuar `ProjectDocument` `1:N` mbi IndexedDB & `BUILD_PROJECT`)
- **Kontratat & Tipet e Projektit të Unifikuar (`src/types/projectDocument.ts`)**:
  - Definuar skemat **`PROJECT_DOCUMENT_SCHEMA` (`3dpanel.project.v3`)** dhe **`BUILD_PROJECT_SCHEMA` (`3dpanel.project.build.v1`)**, `ProjectScenePlacement` (`xMm, yMm, zMm, rotationDeg: 0|90|180|270`), `MaxCoordinatesMm` (`determinant: 1`), `PlacedModule<T>`, `ProjectDocument` (`1:N` me vargje për `kitchens`, `wardrobes`, `hallways`, `tvFurnitures`, `linkageDoors`), dhe `BuildProjectPayload`.
- **Adapteri `cm → mm` & Konvertimi Strikt `Y-up` ⇄ `Z-up` (`src/services/projectBuildRequest.ts`)**:
  - Implementuar **`cmToMm`**, **`assertValidScenePlacement`**, **`convertThreeYUpToMaxZUp`** me rregullin *right-handed* $(\text{Max.X}, \text{Max.Y}, \text{Max.Z}) = (\text{xMm}, -\text{zMm}, \text{yMm})$ ($\det = +1$, normalizim `-0 -> +0`), si dhe **`convertMaxZUpToThreeYUp`** (inversi i saktë).
  - Implementuar **`buildProjectPayload(doc)`**: validon të 5 vertikalet (`validateKitchenReport` + `validateKitchenV2`, `buildWardrobePayload`, `buildHallwayPayload`, `buildTvFurniturePayload`, `solveLinkageSystem` + `buildSolvedLinkageSpec`), shkallëzon dimensionet e skenës `cm → mm` dhe llogarit `objectsMaxMm` dhe përmbledhjen e instancave/moduleve/pjesëve.
  - Implementuar **`collectProjectCuttableParts(doc)`** për të grumbulluar `CuttablePanelPart[]` nga të gjitha instancat e kuzhinave, dollapëve, korridoreve dhe mobiljeve TV (me ID të izoluara `instanceId::partId` dhe prefiks `[label]`).
- **Ruajtja në IndexedDB me Fallback në `localStorage` (`src/services/projectDocumentStorage.ts`)**:
  - Implementuar CRUD i plotë mbi **IndexedDB (`3dpanel_projects_db`, store `projects`)** me rënie automatike të sigurt (*graceful fallback*) në `localStorage` (`3dpanel.projectDocs.v3`) dhe mbrojtje madhësie `5 MB`: `listProjectDocuments`, `getProjectDocument`, `saveProjectDocument`, `deleteProjectDocument`, `serializeProjectDocument`, `parseProjectDocument`, menaxhuesit imutable `1:N` (`addModuleToProjectDocument`, `updateModulePlacementInProjectDocument`, `updateModuleConfigInProjectDocument`, `removeModuleFromProjectDocument`), dhe **`importActiveWorkspacesToProjectDocument`** (migron hapësirat aktive me ndarje `4500 mm` në boshtin X) duke ruajtur 100% përputhshmërinë prapa të `projectStorage.ts`, `wardrobeStorage.ts`, `hallwayStorage.ts`, `tvFurnitureStorage.ts`.
- **Ura `maxBridge.ts` — Veprimi `BUILD_PROJECT` (`src/services/maxBridge.ts`)**:
  - Shtuar **`BUILD_PROJECT`** te `BridgeAction`/`VALID_ACTIONS`, fushat `supportsUnifiedProject: true` & `coordinateMapping: '(xMm, -zMm, yMm)'` te `HELLO`, dhe trajtuesi lokal i verifikimit (`PROJECT_NOT_OWNED`, `SCHEMA_MISMATCH`, `OUT_OF_RANGE` për `maxTransform` / nën-konfigurimet e pavlefshme, duke kthyer `DONE` me `rootGuid`, `units: 'mm'`, `determinant: 1`, `verticalCount`, `moduleCount`, `partCount`).
- **Menaxheri Grafik i Projektit `1:N` (`src/components/project/ProjectDocumentModal.tsx`, `ModuleLauncherHome.tsx`, `App.tsx`)**:
  - Shtuar butoni **`Projekti i Unifikuar (1:N)`** në kokën e `ModuleLauncherHome.tsx` (pa shtuar tab-e të reja në navigimin kryesor) dhe lidhja me `App.tsx` për hapjen e çdo instance të vendosur direkt në workspace-in e saj (`Hap në Workspace`) përmes `initialConfigOverride` / `initialInputOverride` (`WardrobeWorkspace`, `HallwayWorkspace`, `TvFurnitureWorkspace`, `LinkageDoorWorkspace` & `applyConfig` për Kuzhinën).
  - Mbështet krijimin e projekteve, importin `Sill Aktive`, shtimin `1:N` të të 5 vertikaleve, redaktimin e koordinatave `X/Y/Z (mm)` + `rotationDeg` me lexim live `Max Z-up`, eksportin/importin JSON (`3dpanel.project.v3`), **Nesting PDF** & **Etiketa QR** të bashkuara për gjithë projektin, dhe ekzekutimin `Testo BUILD_PROJECT (DEMO)` / `Ndërto në 3ds Max`.
- **Testimi & Verifikimi (`tests/projectDocument.test.tsx`)**:
  - Shtuar **10 teste të reja** (konvertimi `cm → mm` dhe `Y-up ⇄ Z-up` `det = +1`, `buildProjectPayload` me 7 instanca mbi të 5 vertikalet, Nesting + QR PDF i kombinuar, `maxBridge` `BUILD_PROJECT` & gabimet kontraktuale, IndexedDB mock CRUD + fallback `localStorage`, migrimi `importActiveWorkspacesToProjectDocument`, dhe UI E2E në `ModuleLauncherHome` / `ProjectDocumentModal` / `App.tsx`).
  - Suita e plotë arriti në **200 teste në 13 skedarë (100% kaluese)** me `tsc --noEmit`, `lint_applet`, `compile_applet` dhe `npm run build` të pastra.

---

## [2.8.5] - 2026-11-21

### Shtuar (Added — Sprint 3B: Moduli i 5-të "Mobilje TV" / Living Room TV Wall Unit)
- **Modeli i të Dhënave, Presetat & Ruajtja (`src/types/tvFurniture.ts`, `src/config/tvFurniturePresets.ts`, `src/services/tvFurnitureStorage.ts`)**:
  - Definuar kontrata **`TvFurnitureConfig`** (`kind: 'tvFurniture'`), **`TvBayItem`** (`Drawers`, `DropDownDoor`, `HingedDoors`, `OpenMediaShelf`), **`TvUpperBayItem`** (`ClosedCabinet`, `GlassVitrine`, `OpenShelf`), **`TV_SCREEN_DIMENSIONS_CM`** (`55"`, `65"`, `75"`), **`TV_FURNITURE_PRODUCTION_STANDARDS`** (`1.8 cm` pllakë, `0.4 cm` HDF me tërheqje `12 mm`, panele akustike `12 mm` + listela `25×22 mm`), dhe funksionet ndihmëse `createDefaultTvFurnitureConfig`, `computeTvScreenBounds`.
  - Krijuar 3 presete industriale (`INITIAL_TV_FURNITURE_CONFIG` `"Minimalist 240cm · 65\""`, `"Kompozit me Dollapë Sipër 300cm · 75\""`, `"Kompakt Skandinav 180cm · 55\""`) dhe ruajtje e sigurt në `localStorage` (`3dpanel.tvFurniture.v1` + `3dpanel.tvFurniture.customPresets.v1`, kufi `1 MB`, refuzim i `NaN`/`null`).
- **Validimi Inxhinierik me Zgjidhje 1-Klikim (`src/services/tvFurnitureValidation.ts`)**:
  - Implementuar `validateTvFurniture`: kontrollon hapësirën anësore të ekranit TV (`screenW + 20 cm` tolerancë `10 cm/anë`), përplasjen vertikale të ekranit me lowboard-in ose dollapët e sipërm, daljen e zonës akustike mbi `widthCm`, lartësinë ergonomike të qendrës TV (`90–130 cm`), dhe koherencën e gjerësive të `lowboardBays` / `upperBays` — duke ofruar **`applyFix`** me 1 klikim për çdo çështje të rregullueshme.
- **BOM Vektorial, Lista e Prerjeve & Nesting 2D + Etiketa QR (`src/services/tvFurnitureBom.ts`, `cutListAdapter.ts`, `TvFurnitureBomModal.tsx`)**:
  - Implementuar `generateTvFurnitureBom` me ndarjen modulare të panelit të bazës akustike (`<= 600 mm` gjerësi për seksion) që garanton 0 pjesë jashtë përmasave (`oversizedParts: []`) në fletët EU `2800×2070 mm` dhe Kompakt `2440×1220 mm`, listela `25×22 mm`, HDF `4 mm`, xham vitrine të përjashtuar nga lista e paneleve drusore/`CuttablePanelPart`, pajisje VESA, amortizatorë gazi `60N`, LED dhe `Prizë Kalim Kabllosh`.
  - Integruar adaptori `tvFurnitureCuttingPiecesToCuttableParts` në `cutListAdapter.ts`, tab-i `Plani i Prerjes (Nesting)` (`NestingViewer.tsx`) + `Printo Etiketat (QR)` (`panelLabelPdf.ts`), eksporti CSV dhe eksporti vektorial A4 Landscape **`buildTvFurnitureBomPdfDocument` / `exportTvFurnitureBomToPdf`** (`jsPDF` + `jspdf-autotable`).
- **Pamjet 2D CAD (`TV_FURNITURE_2D_BLUEPRINT`) & Eksporti White-Mode PDF (`src/components/tvFurniture/TvFurnitureSchematicView.tsx`, `src/services/cad2dStandard.ts`)**:
  - Shtuar `'tv_furniture'` në `getCadHdfThicknessCm()` (`0.4 cm` / `4 mm`) dhe implementuar të 3 pamjet CAD në `TvFurnitureSchematicView.tsx`: **Pamje Ballore (Front)** (me murin `wallBrickHatch`, TV me kornizë VESA, listelat akustike me shkëlqim LED, lowboard dhe dollapë sipër), **Planimetria (Top)** (`CadDoorSwingPlan`, `CadDrawerBoxPlan`), dhe **Prerje Anësore (Side Section)** (`tv-side-selector`, `CadWallAndFloorDatum`, `computeNonClippingSvgHeight`, HDF `0.4 cm`, plinthi `6 cm`), plus **`CadLegendStrip`** dhe eksport vektorial White-Mode PDF (`svgVectorPdf.ts`).
- **Pamja 3D Three.js & Ura `maxBridge.ts` (`TvFurnitureThreeView.tsx`, `tvFurniturePayload.ts`, `maxBridge.ts`)**:
  - Implementuar skena 3D studioje (`Three.js` WebGL) me listela druri 3D, TV të montuar në mur, dritë LED ambientale pas TV-së, `Hap Dyert & Sirtarët`, **`Edged Faces`** (`threeEdgedFaces.ts`), slider **`Ambient` (`20%–250%`)**, **`Sfond Transparent`** + `Eksporto PNG (Transparent)` / `Kopjo`.
  - Shtuar **`BUILD_TV_FURNITURE`** dhe `'tvFurniture'` në `HELLO` brenda `src/services/maxBridge.ts` + `buildTvFurniturePayload` (`tvFurniturePayload.ts`, njësitë `cm`), duke mbajtur `ProjectDocument` (`1:N`) dhe `BUILD_PROJECT` të shënuara qartë `[PLANNED / SPEC v2.9]`.
- **Workspace, Faqja Kryesore & Verifikimi (`TvFurnitureWorkspace.tsx`, `ModuleLauncherHome.tsx`, `App.tsx`, `tests/tvFurniture.test.tsx`)**:
  - Shtuar karta e 5-të **`Mobilje TV`** (`Hap Mobilje TV`) në `ModuleLauncherHome.tsx` dhe workspace-i i plotë (`TvFurnitureHeader` me Presetat e Ruajtura, `TvFurnitureTimeline` me `lowboardBays`/`upperBays` & Undo/Redo, `TvFurnitureInspector` me fiks/paralajmërim 1-klikim, `BridgeConsoleModal`).
  - Shtuar **12 teste të plota** në `tests/tvFurniture.test.tsx` (validim + `applyFix`, kolizion vertikal/ergonomi, BOM + listela + xhami, Nesting 2D + QR PDF + BOM PDF, CAD 2D `0.4 cm` + White-Mode PDF, `maxBridge` `HELLO` + `BUILD_TV_FURNITURE`, `tvFurnitureStorage`, 5 kartat e launcher-it, E2E në `App.tsx`, `Edged Faces` Three.js, Inspector + Undo, Status Bar 1-click Fix & Custom Presets).
  - Suita e plotë e testeve arriti në **190 teste në 12 skedarë (100% kaluese)** me `tsc --noEmit`, `lint_applet` dhe `npm run build` të pastra.

---

## [2.8.0] - 2026-11-21

### Shtuar (Added — Sprint 3A: CabinetRun Stretch `Auto vs Fixed` & `Auto-Fill` i Murit)
- **Kontrata Parametrike `widthMode?: 'Fixed' | 'Auto'` (`src/types/kitchen.ts`, `src/services/kitchenValidation.ts`)**:
  - Shtuar `ModuleWidthMode = 'Fixed' | 'Auto'`, fusha opsionale `ModularItem.widthMode`, dhe ndihmësit `getDefaultWidthMode(type)` & `getEffectiveWidthMode(module)`.
  - Ruajtur plotësisht përputhshmëria prapa: modulet ekzistuese pa `widthMode` trajtohen automatikisht si `'Fixed'` në `getEffectiveWidthMode` dhe validim (`V-02`). Modulet e reja të shtuara marrin `'Fixed'` për pajisjet/kolonat/qoshet/fundoret (`CooktopUnit`, `SinkUnit`, `DishwasherPanel`, `TallFridge`, `TallOvenTower`, `TallPantry`, `TallDisplay`, `CornerBase`, `BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`, `BaseSpiceCabinet`, `DustbinCabinet`, `EndPanel`) dhe `'Auto'` për modulet fleksibël (`StandardDoors`, `DrawerPack`, `OpenShelfBase`, `WallFiller`).
- **Motori i Përshtatjes & Auto-Fill të Kuzhinës (`src/services/kitchenAutoFill.ts`)**:
  - Implementuar **`stretchKitchenRun`**: lë modulet `'Fixed'` të paprekura, shpërndan diferencën proporcionale të gjerësisë mbi modulet `'Auto'` brenda kufijve fizikë nga `BASE_MODULE_METAS` (`getModuleWidthBounds`), shton/rregullon automatikisht `WallFiller` për hapësirat e vogla të mbetura (`0.5–15 cm`), jep sugjerim për `BaseSpiceCabinet` te hapësirat `15–30 cm`, dhe kthen gabim bllokues në shqip kur `targetWallLengthCm` është më i vogël se minimumi fizik (`Fixed + min Auto`).
  - Implementuar **`autoFillKitchenRun`** (dhe aliasi `generateAutoFilledRun`): gjeneron automatikisht një rresht të plotë kuzhine (`TallFridge` opsional, `SinkUnit`, `CooktopUnit`) duke garantuar ergonominë **`checkSinkCooktopErgonomics >= 60 cm`**, duke mbushur hapësirat me module standarde (`90/80/60/45/40/30 cm`), `BaseSpiceCabinet (15–30 cm)` ose `WallFiller (< 15 cm)`.
- **Ndërfaqja & Transaksioni Unik Undo (`ModuleInspector.tsx`, `ModuleTimeline.tsx`, `App.tsx`)**:
  - Shtuar çelësi **`[Fiks (Fixed)]` / `[Automatik (Auto)]`** në `ModuleInspector.tsx` me rekomandimin sipas tipit të modulit.
  - Shtuar butonat **`Përshtat me Murin (Stretch)`** dhe **`Plotëso Automatikisht`** në `ModuleTimeline.tsx` me modale parapamjeje (*Live Preview*) në gjuhën shqipe, emblemën `Auto` te modulet fleksibël dhe opsionin e aktivizimit të shpejtë të `Auto` kur rreshti ka vetëm module `Fixed`.
  - Çdo veprim Stretch/Auto-Fill në `App.tsx` kryen `commitHistory()` menjëherë para përditësimit të gjendjes në mënyrë që **`1 Ctrl+Z` të kthejë të gjithë rreshtin mbrapsht si një transaksion i vetëm**, duke invaliduar automatikisht edhe planin e vjetër të prerjeve përmes `computeCutListRevisionHash`.
- **Testimi & Verifikimi (`tests/autoFill.test.tsx`)**:
  - Shtuar **10 teste të reja** unitare dhe UI/integrimi (përputhshmëria prapa `undefined -> Fixed`, `stretchKitchenRun` rritje/zvogëlim & kufijtë min/max, `WallFiller < 15 cm`, sugjerimi `BaseSpiceCabinet 15–30 cm`, gabimi bllokues kur muri është shumë i ngushtë, `autoFillKitchenRun` me ergonomi `>= 60 cm` & `validateKitchenReport`, invalidimi i `computeCutListRevisionHash`, dhe UI toggle + `Ctrl+Z` 1-hapësh në `App.tsx`).
  - Suita e plotë e testeve arriti në **178 teste në 11 skedarë (100% kaluese)**.

---

## [2.7.0] - 2026-11-21

### Shtuar (Added — Sprint 2: Etiketat e Prodhimit me QR Code & Unifikimi Vektorial i BOM PDF)
- **Gjeneruesi Vektorial i Etiketave QR (`src/services/panelLabelPdf.ts`)**:
  - Implementuar `exportPanelLabelsToPdf` / `buildPanelLabelsPdfDocument` (`jsPDF` A4 Portrait, rrjetë `2 kolona × 5 rreshta = 10 etiketa/faqe` me vija prerjeje të holla të ndërprera) që gjeneron **1 etiketë fizike për çdo copë** (`1..quantity`).
  - Vizatimi i kodit QR kryhet **100% në mënyrë vektoriale** (`QRCode.create(payload, { errorCorrectionLevel: 'M' })` me `doc.rect(...)`, pa `<canvas>` apo `toDataURL()`, plotësisht kompatibël me JSDOM dhe me skanim të mprehtë në printim), me payload kompakt JSON `< 180 karaktere` (`buildPanelQrPayload`: `{ id, mod, p, dim, edge, mat, sh }`).
  - Çdo etiketë përfshin emrin e projektit, modulin, emrin e pjesës, përmasat `L × W × Th mm`, materialin, treguesin e fijes së drurit (`Fija e bllokuar` / `Rrotullim i lirë`) dhe shënimin `CNC Poligonale`, referencën e validuar të fletës (`Fleta #X · Pjesa #Y`, duke bllokuar/omituar numrat e fletëve kur plani është i skaduar), si dhe **skicën mini-drejtkëndëshe 4-anësore të kantimit** (`2 mm` vijë e trashë e zezë, `0.4 mm` vijë e hollë e ndërprerë, `0 mm` pa vijë + përmbledhja `Kant: T/B/L/R`).
- **Invalidimi me `PanelOverride` & Integrimi UI (`cutListAdapter.ts`, `sheetNestingEngine.ts`, `NestingViewer.tsx`, `BomModal.tsx`, `WardrobeBomModal.tsx`, `HallwayBomModal.tsx`)**:
  - Përditësuar `computeCutListRevisionHash(parts, overrides)` për të përfshirë mbishkrimet manuale `PanelOverride` (`grainLocked`, `materialKey`, `edgeBandingMm`).
  - Shtuar butoni **`Printo Etiketat (QR)`** në shiritin e kontrolleve të `NestingViewer` (bllokohet automatikisht kur `isStale === true` derisa përdoruesi të klikojë `Rillogarit Prerjet`) dhe në kokën e modaleve BOM të Kuzhinës, Dollapit dhe Garderobës së Korridorit.
- **Unifikimi i Plotë i Eksporteve BOM PDF (`src/services/bomVectorPdf.ts`, `pdfExport.ts`, `wardrobeBom.ts`, `hallwayBom.ts`)**:
  - Krijuar motori i unifikuar vektorial **`bomVectorPdf.ts`** mbi **`jsPDF` + `jspdf-autotable`** (`A4 Landscape`, kartela KPI, koka & funde të pastra me numërim faqesh `Faqja X / Y`, tabela vektoriale shumë-faqëshe).
  - Migruar plotësisht `exportBomToPdf` (Kuzhina), `exportLinkageBomToPdf` (*Linkage Pocket Door*), `exportWardrobeBomToPdf` (Dollapi) dhe `exportHallwayBomToPdf` (Korridori).

### Hequr & Optimizuar (Removed / Changed)
- **Heqja e plotë e `html2pdf.js`**:
  - Çinstaluar `html2pdf.js` nga `package.json`, fshirë workaround-et DOM `stripExternalStylesheets` / `renderOffscreenContainer`, dhe përditësuar `manualChunks` (`vendor-pdf`: `jspdf`, `jspdf-autotable`, `qrcode` = `454.28 kB` / `148.25 kB` gzip) në `vite.config.ts`.
- **Testimi & Verifikimi (`tests/labelsAndPdf.test.tsx`, `tests/app.test.tsx`, `tests/linkageDoor.test.tsx`)**:
  - Shtuar **12 teste të reja** në `tests/labelsAndPdf.test.tsx` (payload deterministik QR < 180 chars, pagination > 10 etiketa -> 2 faqe, kantimi 4-anësor `2mm`/`0.4mm`/`0mm`, bllokimi i referencave të skaduara, invalidimi me `PanelOverride`, dhe BOM PDF vektorial për të 4 modulet).
  - Suita e plotë e testeve arriti në **168 teste në 10 skedarë (100% kaluese)** me `tsc --noEmit` dhe `npm run build` të pastra.

---

## [2.6.0] - 2026-11-21

### Shtuar (Added — Sprint 1: 2D Sheet Nesting, CuttablePanelPart & Eksport Vektorial PDF)
- **Kontrata e Përbashkët `CuttablePanelPart` & Adaptorët e Moduleve (`src/types/cutList.ts`, `src/types/nesting.ts`, `src/services/cutListAdapter.ts`)**:
  - Definuar struktura e unifikuar `CuttablePanelPart`, `PanelOverride`, `EdgeBandingSidesMm` dhe presetet industriale të fletëve (`FACTORY_SHEET_PRESETS`: `2800 × 2070 mm` Standard EU dhe `2440 × 1220 mm` Kompakt, `trimMarginMm: 10`, `sawKerfMm: 4`) plus konfigurimi bazë në `src/config/rules.json`.
  - Implementuar adaptorët e pastër `kitchenPartSpecsToCuttableParts`, `kitchenCuttingPiecesToCuttableParts`, `wardrobeCuttingPiecesToCuttableParts` dhe `hallwayCuttingPiecesToCuttableParts`, me detektim automatik të fijeve të drurit (`isWoodGrainMaterial`: Lis/Arrë/Oak/Walnut me `grainLocked: true` by default; melaminë uniforme/HDF `false`) dhe llogaritje deterministike `computeCutListRevisionHash`.
- **Motori i Nesting-ut 2D (`src/services/sheetNestingEngine.ts`)**:
  - Implementuar `runSheetNesting` me algoritëm **2D Guillotine Bin-Packing**, grupim strikt sipas `(materialKey, thicknessMm)`, respektim të `trimMarginMm` e `sawKerfMm` mes çdo prerjeje, bllokim të rreptë të rrotullimit për panelet me fije (`grainLocked === true` ⇒ `rotated90 === false`), kontroll Pre-Flight për `oversizedParts`, gjenerim mbetjesh të dobishme (`offcuts`), statistikat KPI (`calculateSheetNestingKpis`: `efficiencyPct`, `wastePct`, `partsAreaM2`), dhe `modelRevisionHash` për invalidimin e planeve të vjetruara.
- **Ndërfaqja `Plani i Prerjes (Nesting)` & Eksporti Vektorial PDF (`src/components/bom/NestingViewer.tsx`, `src/components/BomModal.tsx`, `WardrobeBomModal.tsx`, `HallwayBomModal.tsx`, `src/services/nestingVectorPdf.ts`)**:
  - Integruar tab-i **`Plani i Prerjes (Nesting)`** brenda `BomModal`, `WardrobeBomModal` dhe `HallwayBomModal` me përzgjedhjen e formatit të fletës, kontrollet `Kerf` / `Trim`, toggle `Respekto fijet e drurit (⇄)`, vizualizim vektorial interaktiv SVG të fletëve dhe paralajmërimin `I skaduar — Rillogarit` kur ndryshon konfigurimi i projektit.
  - Krijuar `exportNestingToPdf` / `exportNestingPlanToPdf` mbi **`jsPDF` direkt** (A4 Landscape, pa rasterizim `html2pdf.js`) me vizatimin vektorial të fletëve, përmasat `L×W`, treguesin `↻ 90°`, ikonën e fijes `⇄` dhe statistikat e mbetjeve.
- **Testimi & Verifikimi (`tests/nesting.test.tsx`)**:
  - Shtuar **16 teste të reja** në `tests/nesting.test.tsx` (zero mbivendosje, kufijtë `trim`/`kerf`, `grainLocked`, ndarje materialesh, invalidim hash-i, adaptorët Kuzhinë/Dollap/Korridor, KPI, PDF dhe UI), duke e çuar suitën e plotë në **156 teste në 9 skedarë (100% kaluese)**.

---

## [2.5.1] - 2026-11-20

### Shtuar (Added)
- **Edged Faces & Kontrolli `Ambient` në Pamjen 3D të Dollapit (`WardrobeThreeView.tsx`, `WardrobeSchematicView.tsx`, `BUG-028`)**:
  - Shtuar butoni **`Edged Faces`** (`Grid3x3`, `applyEdgedFacesToGroup` / `removeEdgedFacesFromGroup` nga `src/utils/threeEdgedFaces.ts`) dhe slider-i i ndriçimit **`Ambient`** (`20% – 250%`) në shiritin e `Pamja 3D` të Dollapit, duke njësuar funksionalitetin me Kuzhinën dhe Garderobën e Korridorit.
  - Shtuar test regresioni në `tests/wardrobe.test.tsx` (12 teste kaluese).

### Rregulluar (Fixed)
- **Korridori — Pariteti 3D/2D i Dorezave, Dyerve, Sirtarëve, `Edged Faces` & Shufrës Varëse (`HallwayThreeView.tsx`, `HallwayPreviewMode3D.tsx`, `HallwaySchematicView.tsx`, `hallwayHandleHelpers.ts`, `BUG-027`)**:
  - Korrigjuar orientimi i shufrës varëse në 3D (`addHallwayHangingRod3D` me `rod.rotation.z = Math.PI / 2` paralel me murin e pasëm për çdo ndarje `bay`).
  - Implementuar hapja e dyerve dhe sirtarëve në 3D (`Hap Dyert & Sirtarët`), `Preview Mode (Dorezat 3D)` me verifikim gjeometrik të dorezave, `Edged Faces` + `Ambient` slider, si dhe ndarjet e plota të brendshme në pamjet 2D nga lart/anësore (`tests/hallway.test.tsx`: 10 teste kaluese).
- **Kufijtë SVG (`y >= 0`) & Seksioni `LinkageDoor` (`BUG-029`)**:
  - Parandaluar prerja (`clipping`) e titujve dhe kornizave në modulet e larta `270 cm` me `computeNonClippingSvgHeight`, dhe korrigjuar referenca `solution.trackPitch` në vend të `C.trackPitch` (`NaN mm`) në pamjen `Prerje Tërthore (Section)` të *Linkage Pocket Door*.
- **Sinkronizimi i HDF (`3 mm` Kuzhina vs `4 mm` Dollap/Korridor) & Higjiena e SSOT (`v2.5.1`)**:
  - Shtuar `getCadHdfThicknessCm(domain)` në `cad2dStandard.ts` dhe përditësuar `SchematicView.tsx` e `SideSectionView.tsx` që Kuzhina 2D të lexojë `0.3 cm` (`3 mm`) direkt nga `rules.json` (duke eliminuar diferencën `1 mm` me BOM/`partSpecGenerator.ts`), ndërsa Dollapi dhe Korridori ruajnë `0.4 cm` (`4 mm`).
  - Unifikuar skedari qendror në **`SSOT_v2.5.1.md`**, etiketuar qartë `ProjectDocument`/`BUILD_PROJECT` si `[PLANNED / SPEC v2.6]`, dhe fiksuar rregulli i prerë *right-handed* $(\text{Max.X}, \text{Max.Y}, \text{Max.Z}) = (\text{xMm}, -\text{zMm}, \text{yMm})$.
- **Verifikimi i Përgjithshëm:** Suita e plotë e testeve arriti në **140 teste në 8 skedarë (100% kaluese)** me `tsc --noEmit` dhe `compile_applet` të pastra.

---

## [2.5.0] - 2026-11-20

### Shtuar & Unifikuar (Standardi Unik Inxhinierik CAD 2D)
- **Standardi Qendror CAD 2D & Primitivët SVG (`src/services/cad2dStandard.ts`, `src/components/cad/Cad2dPrimitives.tsx`)**:
  - Krijuar burimi i vetëm i së vërtetës `CAD_2D_STANDARD` (konstantet fizike `1.8 cm` pllakë, HDF dinamik sipas domain-it `0.3 cm` Kuzhina / `0.4 cm` Dollap & Korridor me tërheqje `14 mm`, plinth i tërhequr, hapje `90°`, rafte këpucësh `14°`, paleta White-Mode PDF compatible, `computeNonClippingSvgHeight`, `computeDoorSwingArcPath`, dhe `computeUniformShelfPositions`).
  - Krijuar komponentët vektorialë të ripërdorshëm `<CadSvgDefs />`, `<CadModuleSideSelector />`, `<CadWallAndFloorDatum />`, `<CadDoorSwingPlan />`, `<CadSlidingRailPlan />`, `<CadDrawerBoxPlan />`, `<CadHangingRodPlan />`, `<CadHangingRodSideSection />`, dhe `<CadLegendStrip />`.
  - Definuar blueprint-i i detyrueshëm **`TV_FURNITURE_2D_BLUEPRINT`** (`Mobilje TV` — Lowboard 45 cm, Panel Akustik + LED, ekran 55"/65"/75", Dollapë të Sipërm 35 cm) si recetë standarde për modulet e ardhshme (`app/applet/docs/ssot/11_recetat_e_zgjerimit.md`).
- **Dollapi (`WardrobeSchematicView.tsx`)**:
  - Përmirësuar **Planimetria (Top)** në të tre krahët (`A/B/C`): mure me `wallBrickHatch`, gjurmë plinthi, anësore `1.8 cm`, shpinë HDF `0.4 cm`, ndarës vertikalë, shufra varëse paralele me murin, harqe hapjeje `90°` (`Hinged`), shina të shkallëzuara 2/3-katëshe (`Sliding`), rafte/këpucë/sirtarë + pull-out, profile kompozitë (`BedBridge`, `IntegratedDesk`, `VanityTable`, `TvTower`, `Nightstand`), dhe `<CadLegendStrip />`.
  - Përmirësuar **Pamja Anësore (Side Section)** me `<CadModuleSideSelector />` klikues, `<CadWallAndFloorDatum />`, llogaritje jo-prerëse `y >= 0`, prerje rrethore e shufrës me siluetë varëseje & kuotë `H`, rafte me pina, rafte këpucësh `14°`, sirtarë me shina, `TopBox` me raft të brendshëm (`>= 45 cm`), profile kanatash/dorezash, dhe vizore lartësie/thellësie.
- **Kuzhina (`SchematicView.tsx` & `SideSectionView.tsx`)**:
  - Përmirësuar **Planimetria (Top)** në krahët `A`, `B` dhe `C` me mure `wallBrickHatch`, anësore `1.8 cm`, shpinë HDF `0.3 cm` (`3 mm` nga `rules.json`), harqe `90°` (`StandardDoors`, `SinkUnit`, `TallPantry`, `TallDisplay`, `TallFridge`, `TallOvenTower`, `BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`), projeksione pull-out për `DrawerPack`/`CooktopUnit`/`BaseSpiceCabinet`/`DustbinCabinet`, dhe `<CadLegendStrip />`.
  - Shtuar `<CadModuleSideSelector />` interaktiv për çdo krah dhe prerje të detajuara të brendshme në `SideSectionView.tsx` (`SinkUnit` pa tavan + sifon, `DrawerPack`, `BaseSpiceCabinet`, `DustbinCabinet`).
- **Dyer me Xhep (`LinkageDoorSchematicView.tsx`)**:
  - Shtuar modaliteti i 4-të **`Prerje Tërthore (Section)`** me tavanin `wallBrickHatch`, kutinë e shinës së fshehur `50 mm Recess` me amortizatorë, seksionet e plota `40 mm` alumin + `8 mm` xham të temperuar në çdo shinë (`N × 46 mm`), rrotat `12 mm` anti-sway, xhepin `18 mm`, kanatin mbulues, dhe `<CadLegendStrip />` me eksport të plotë vektorial White-Mode PDF.
- **Korridori (`HallwaySchematicView.tsx`)**:
  - Rifaktorizuar tërësisht për të konsumuar primitivët e përbashkët `Cad2dPrimitives` duke ruajtur paritetin dhe testet ekzistuese.

---

## [2.4.0] - 2026-11-19

### Shtuar (Added)
- **5 Module të Reja Baze të Kuzhinës (Katalogu `3dpanel.catalog.v2` / `2026.11.1`, gjithsej 18 `BaseModuleType`)**:
  - **`BaseBlindCorner` (`BASE_BLIND_CORNER`)**: Modul qosheje e verbër (`90–120 cm`) me fashë distancuese (`fillerWidthCm`, default `4 cm`, `0–20 cm`), panel të verbër (`blindWidthCm` në `59.8–100 cm` = thellësia `56 cm` + dera `1.8 cm` + tolerancë `2.0 cm`), orientim majtas/djathtas (`blindSide: 'left' | 'right'`), 1 raft të brendshëm dhe mentesha `Mentesha Këndore Blind 90°–95°`.
  - **`BaseDiagonalCorner` (`BASE_DIAGONAL_CORNER`)**: Modul qosheje pentagonal CNC (`85–100 cm`) me gjeometri poligonale 5-këndore (`THREE.Shape` + `ExtrudeGeometry`) dhe dimensione eksplicite prerjeje CNC (`lengthMm`/`widthMm` = `W - D` = `340×340 mm` te `90 cm`; banak `302×302 mm`) për fundin, kornizën e sipërme, raftin dhe banakun, derë diagonale 45° ($\text{diagSpan} = \sqrt{2} \cdot (W - D) - 36\text{ mm}$, `445 mm` te `90 cm`), plint 3-pjesësh me gjatësi ballore $\sqrt{2} \cdot (W - (D - \text{setback}))$ dhe mentesha `Mentesha Këndore Blum 45°`.
  - **`BaseCornerBiFold` (`BASE_CORNER_BIFOLD`)**: Modul qosheje L 90° (`85–95 cm`) me pllakë fundi/kornizë/raft/banak CNC në formë L (`THREE.Shape` + prerje `lengthMm`/`widthMm` `340×340 mm` / banak `302×302 mm`), 2 kanate të palosshme (`W - D - 20 mm`, `320 mm` te `90 cm`), plint **2-pjesësh në kënd 90°** (`quantity: 2`, `390 mm` i tërhequr me `miter_45`), mentesha karkase `Mentesha Blum Clip-Top 165°–170°` + `Mentesha Bi-Fold 135°`, dhe 1 dorezë aktive.
  - **`BaseSpiceCabinet` (`BASE_SPICE`)**: Erëzues tërheqës (`15–30 cm`) me 0 rafte druri, 0 mentesha, vizualizim 3D të shportës metalike 3-katëshe në `ThreePerspectiveView.tsx` & `PreviewMode3D.tsx`, dhe artikuj BOM `Shportë Metalike Erëzuesi (3 Kate)` + `Shina Teleskopike me Amortizim (Erëzues)`.
  - **`DustbinCabinet` (`BASE_DUSTBIN`)**: Bazë me kosh mbeturinash (`40 | 45 | 50 | 60 cm`) me 0 rafte, 0 mentesha, kornizë tërheqëse `40kg` me 2 kosha riciklimi (`16L` për `<50 cm`, `20L` për `>=50 cm`) në 2D/3D/PartSpec dhe `Mekanizëm Teleskopik Koshash (40kg Soft-Close)` në BOM.
- **Llogaritje e Saktë e Profilit Gola/J-Pull & Plinthit për Qoshet (`bomCalculator.ts`)**:
  - Shtuar ndihmësi `getExposedFrontWidthCm()` për të llogaritur metrat linearë të profilit `ProfileIncaso` (J-Pull) dhe `GolaProfile` mbi gjerësinë aktive të dukshme (`BaseBlindCorner`: vetëm dera aktive `40.6 cm`; `BaseDiagonalCorner`: brinja diagonale `48.1 cm`; `BaseCornerBiFold`: `2 × 32 cm = 64 cm`), si dhe metrat e saktë të plinthit të ekspozuar për qoshet diagonale dhe Bi-Fold.
- **Validimi, Ndërfaqja & Pariteti (`kitchenValidation.ts`, `ModuleInspector.tsx`, `SchematicView.tsx`, `PreviewMode3D.tsx`)**:
  - Shtuar rregullat `V-02`, `V-03`, `V-04`, `V-08` me mbrojtje strikte `isFiniteInRange` kundër vlerave `NaN`/negative për `BaseBlindCorner` (`blindWidthCm`, `fillerWidthCm`, `blindSide`, kanat aktiv `>= 25 cm`), gjerësitë e lejuara të `BaseDiagonalCorner` / `BaseCornerBiFold` / `BaseSpiceCabinet` / `DustbinCabinet`, dhe paralajmërimin për `BaseDiagonalCorner + GolaProfile`.
  - Shtuar kontrole të dedikuara në `ModuleInspector.tsx`, shënjime teknike në pamjen ballore dhe planimetrinë 2D (`SchematicView.tsx`), dhe gjeometritë/dorezat e plota në `PreviewMode3D.tsx` (`baseRotY`, `localInPivot`, `addPolygonSlabWire`).
  - Zgjeruar `tests/parity.test.tsx` (20 teste, duke mbuluar të 18 tipet baze × 5 lloje dorezash me 0 mbivendosje, 0 doreza jashtë kufijve, dimensione CNC cutout, plint L 2-pjesësh dhe J-Pull të ekspozuar) dhe `tests/specV2.test.tsx` (22 teste).

### Rregulluar (Fixed)
- **Ballët e Sirtarëve Asimetrikë në `DrawerPack` (`partSpecGenerator.ts`, `ModuleInspector.tsx` - BUG-024)**:
  - Rregulluar gjenerimi i listës së prerjes për `DrawerPack` me 3 dhe 4 sirtarë që të ndjekë `getDrawerFrontLayouts` (`1+2`: `136 mm` sirtar i cekët + `2 × 286 mm` të thellë; `1+1+2`: `2 × 136 mm` + `2 × 286 mm`) në vend të ndarjes së barabartë, duke përditësuar edhe etiketën UI në `3 Sirtarë (1+2: 14+29+29 cm)`.
- **Unifikimi Strukturor i `SinkUnit` (`partSpecGenerator.ts`, `bomCalculator.ts`, `SchematicView.tsx`, `ThreePerspectiveView.tsx`, `PreviewMode3D.tsx` - BUG-025)**:
  - Eliminuar tavani i mbyllur duke e standardizuar me 2 traversa të sipërme (`100 mm`), fund melaminë + veshje mbrojtëse `Pllakë Alumini Për Fund Lavamani` (`inoxMat`) në BOM dhe 3D, dhe shpinë të shkurtuar poshtë (`_back_plumbing`, `200 mm`) me prerje hidraulike lart për sifonin.
- **Pariteti i Mekanizmit & Dorezave te `BaseCornerBiFold` (`kitchenInteriorSpec.ts`, `bomCalculator.ts` - BUG-026)**:
  - Shtuar mbështetja `extraBaseHinges` (`bifold_135`) dhe kufizuar numri i dorezave të bazës në `1` për dyert e palosshme Bi-Fold.

### Testimi & Cilësia
- **128 teste në 7 skedarë (100% kaluese)** me Vitest (`tsc --noEmit`, `lint_applet`, `compile_applet` dhe `npm run build` kalojnë me 0 gabime).

---

## [2.3.3] - 2026-11-18

### Përmirësuar & Rregulluar (P0 — Higjiena Arkitekturore & Kontrata SSOT)
- **Burimi i Vetëm i së Vërtetës për `Linkage Pocket Door` (`SolvedLinkageSpec`)**:
  - Shtuar skema kanonike JSON **`3dpanel.linkage.spec.v1`** (`SolvedLinkageSpec` në `src/types/linkageDoor.ts`) dhe funksionet `buildSolvedLinkageSpec` / `exportSolvedLinkageSpecJson` në `src/services/linkageDoorSolver.ts`.
  - Përditësuar `generateCSharpModelCode` që C# (`Panel3D.Core.Doors.LinkageDoorSpecLoader`) të deserializojë direkt JSON-in e zgjidhur nga TypeScript (`FromJson`, `LoadEmbeddedSpec`, `Validate`), duke eliminuar dublimin e formulave matematikore dhe konstanteve fizike në C#.
  - Përditësuar modali **C# Engine** në `LinkageDoorWorkspace.tsx` me kalues **`C# Consumer` / `JSON (SolvedLinkageSpec)`** dhe butonin **`Shkarko JSON`**.
- **Deklarimi Eksplicit i Varësisë `jspdf` (`package.json`)**:
  - Deklaruar `jspdf@^4.2.1` direkt në `dependencies` të `package.json` (më parë përdorej nga `svgVectorPdf.ts` si varësi tranzitive përmes `html2pdf.js`).
- **Sinkronizimi i Plotë i Kapitujve SSOT (`app/applet/docs/ssot/`)**:
  - Përditësuar `README.md`, `00`–`08`, `10`–`12`, `14`–`17` (përfshirë `ADR-05`, `ADR-07`, `ADR-08`), dhe `docs/ssot/CHANGELOG.md` për të pasqyruar të 4 modulet, eksportet vektoriale PDF, `schematicViewport.ts`, kontratën `SolvedLinkageSpec` dhe **122 teste në 7 skedarë**.

---

## [2.3.2] - 2026-11-18

### Shtuar (Added)
- **Eksporti i Plotë në PDF për Modulin "Linkage Pocket Door" (sipas modelit të moduleve të tjera)**:
  - **Eksport Vektorial 2D White Mode (`LinkageDoorSchematicView.tsx` & `svgVectorPdf.ts`)**:
    - Shtuar butoni **`Shkarko PDF`** në shiritin e skicës 2D CAD (`Kombinuar`, `Planimetri (Top)`, `Ballore (Elevation)`) dhe butoni **`Pamja 2D PDF`** në header-in e `LinkageDoorWorkspace` (punon si nga `Skica 2D`, ashtu edhe nga `Pamja 3D` përmes gjenerimit offscreen).
    - Përdor motorin vektorial `export2dSvgToPdf` (`jsPDF`) me sfond të bardhë White Mode (`data-print-fill` për xhepin e drurit, xhamin e temperuar 8mm, dorezën e inkasuar dhe rrjetën CAD) dhe kokë/fund specifik për profilin `6063-T5`.
  - **Eksporti i Listës së Prerjes & Hardware (BOM) në PDF & CSV (`pdfExport.ts` & `linkageDoorSolver.ts`)**:
    - Shtuar funksioni `exportLinkageBomToPdf` (A4 landscape me `html2pdf.js` dhe `stripExternalStylesheets`) me kartela KPI (`L_clear`, `H_opening`, `N` kanate, `W_p × H_p`, xhami `8mm`, gjatësia e shinës, pesha/amortizatorët), sinjalizim inxhinierik dhe tabelë të formatuar të artikujve.
    - Shtuar funksioni `exportLinkageBomToCsv` me mbrojtje ndaj formula-injection dhe butonat **`Shkarko PDF`**, **`Shkarko CSV`**, **`Kopjo tekstin`** në modalin e BOM brenda `LinkageDoorWorkspace.tsx`.
  - **Testimi Automatik**: Shtuar 3 teste regresioni në `tests/linkageDoor.test.tsx` për eksportin vektorial 2D PDF (në pamjen 2D dhe 3D) dhe eksportin e BOM në PDF/CSV.

### Rregulluar (Fixed)
- **Sinkronizimi i Përshkrimit të Presetave të Shpejta (`LinkageDoorWorkspace.tsx` - BUG-022)**:
  - Korrigjuar përshkrimi i presetit **`Sallon 3200mm`** nga `D=900mm · 3 Kanate` në **`D=900mm · 4 Kanate`** dhe i **`Kompakt 1800mm`** nga `D=650mm · 2 Kanate` në **`D=650mm · 3 Kanate`**, në përputhje të plotë me llogaritjen e solver-it (`W_p <= D_pocket - 25mm`).
  - Shtuar test regresioni në `tests/linkageDoor.test.tsx`.
- **Përshtatja e Kolonave të Larta & Plintit në Pamjen 2D (`SchematicView.tsx` & `schematicViewport.ts` - BUG-023)**:
  - Respektuar lartësia e personalizuar `mod.heightCm` (`Math.max(tallOverallHeightCm, mod.heightCm || 0)`) në `computeSchematicElevationHeightCm` dhe gjeometrinë e kolonave të larta (`modBaseY`), duke siguruar që kolonat të futen plotësisht brenda sistemit të koordinatave dysheme-tavan (`ceilingHeightCm`).
  - Zëvendësuar konstanta e ngurtë `10 cm` e plintit me vlerën aktive `plinthHeightCm` në llogaritjen e `modBaseH` dhe lidhur `TopBox`/`Kornishë` me koordinatën e saktë `modBaseY`, duke shmangur mbivendosjen me plintin ose cungimin e kolonave.
  - Shtuar test regresioni në `tests/app.test.tsx` dhe përditësuar `bug-registry.md` (**23 defekte gjithsej**, **121 teste në 7 skedarë**, 100% kaluese).

---

## [2.3.1] - 2026-11-18

### Përmirësuar & Rregulluar (Fixed)
- **Shkëputja e Lartësisë Dysheme-Tavan (`H_opening`) nga Gjatësia Totale e Shinës në `LinkageDoorSchematicView` (BUG-021)**:
  - Shkalla izomorfe `isometricScale` tani llogaritet ndaj kornizës fikse referencë (`maxReferenceCeilingMm = Math.max(3200, H_opening)`), duke ankoruar dyshemenë `±0.00 mm` poshtë.
  - Ndryshimi i slider-it `H_opening` (`2000–3200 mm`) tani rrit/zvogëlon proporcionalisht lartësinë vertikale të derës dhe pozicionin e tavanit, pa ndryshuar gjatësinë horizontale të shinës (`drawW`) në skicën 2D, dhe sinkronizon gjerësinë e planimetrisë me pamjen ballore në modalitetin `Kombinuar`.
  - Shtuar test regresioni në `tests/linkageDoor.test.tsx`.
- **Shkallëzimi i Pamjes 2D në Bazë të Lartësisë Dysheme-Tavan (`SchematicView` & `SideSectionView` - BUG-020)**:
  - Krijuar `src/services/schematicViewport.ts` me funksionet `computeSchematicElevationHeightCm` dhe `computeSchematicViewportScale` për të llogaritur lartësinë e pamjes dhe shkallën e viewport-it drejtpërdrejt në bazë të `ceilingHeightCm` (p.sh. `270 cm` / `2700 mm`) në vend të lartësisë së kabinetit apo kufirit arbitrar `250 cm`.
  - Shtuar matje dinamike e dritares 2D me `ResizeObserver` në `SchematicView.tsx` dhe `SideSectionView.tsx`, në mënyrë që e gjithë lartësia dysheme-tavan (`±0.00 cm` deri te `Tavani +{ceilingHeightCm} cm`) të shfaqet proporcionalisht dhe pa prerje në ekran në zoom 100% (Fit), duke ruajtur koordinatat origjinale `viewBox` për eksportin vektorial PDF.
  - Shtuar aksi vertikal i kuotës `H = {ceilingHeightCm} cm ({ceilingHeightCm * 10} mm)` në anën e djathtë të pamjes ballore dhe treguesit e shkallës efektive në shiritin e poshtëm.
  - Shtuar 3 teste të reja regresioni në `tests/app.test.tsx`.

---

## [2.3.0] - 2026-11-18

### Shtuar (Added)
- **Moduli i Plotë Inxhinierik & Matematik "Linkage Pocket Door" (Dyer me Xhep)**:
  - **Modeli i të Dhënave & Konstantet e Profilit (6063-T5)** (`src/types/linkageDoor.ts`):
    - Parametrat e përdoruesit: `L_clear` (distanca e lirë), `H_opening` (lartësia), `isPocketMode` (futje në xhep apo palosje e brendshme), `D_pocket` (thellësia e xhepit), `hideFullyInPocket` (detyron fshehjen 100%), `panelCountMode` (`'AUTO'` | `2` | `3` | `4`), `hasCoverDoor` (kanati "Pivot & Slide" Salice Exedra / Hawa Concepta), `hasFloorStrip` (shiriti mbrojtës rrafsh 0-0 me parketin), `openRatio` ($0 \to 1$), `coverDoorRatio` ($0 \to 1$).
    - Konstantet fizike të sistemit: `frameFaceWidth: 20mm`, `frameDepth: 40mm`, `interPanelGap: 6mm`, `trackPitch: 46mm`, `sidePocketClearance: 10mm`, `overlap: 20mm`, `pocketTuckClosed: 30mm`, `closingJambGap: 10mm`, `pocketBackBuffer: 25mm`, `topTrackRecess: 50mm`, `bottomWheelGap: 12mm`, `glassThickness: 8mm`, kufijtë strukturorë të kanatit: $550\text{ mm} \le W_p \le 1050\text{ mm}$.
  - **Algoritmi Zgjedhës Matematikor (`solveLinkageSystem` në `src/services/linkageDoorSolver.ts`)**:
    - Formula e gjatësisë efektive: $L_{\text{req}} = L_{\text{clear}} + \text{pocketTuckClosed} - \text{closingJambGap}$ (ose $L_{\text{clear}} - 20\text{ mm}$ kur nuk ka xhep).
    - Formula e gjerësisë së barabartë të kanatit: $W_p(N) = \frac{L_{\text{req}} + (N - 1) \cdot \text{overlap}}{N}$.
    - Zgjedhja automatike inxhinierike (`AUTO`): teston me radhë $N \in \{2, 3, 4\}$ dhe zgjedh $N$-in optimal më të vogël që përmbush kufijtë strukturorë dhe thellësinë e xhepit ($W_p \le D_{\text{pocket}} - 25\text{ mm}$).
    - Shembulli testues zyrtar ($L_{\text{clear}} = 2500\text{ mm}, D_{\text{pocket}} = 700\text{ mm}$): refuzon $N=2$ ($1270\text{ mm} > 1050\text{ mm}$) dhe $N=3$ ($853.3\text{ mm} > 675\text{ mm}$ kur `hideFullyInPocket = true`), duke zgjedhur saktësisht $N = 4$ me $W_p = 645\text{ mm}$, protruzion $0\text{ mm}$, dhe fshehje 100%!
  - **Kinematika e Animacionit në Kohë Reale**:
    - Llogaritja e pozicioneve për çdo kanat $i \in \{1 \dots N\}$: $X_N^{\text{closed}} = D_{\text{pocket}} - \text{pocketTuckClosed}$, $X_i^{\text{closed}} = X_N^{\text{closed}} + (N - i) \cdot (W_p - \text{overlap})$, $X_i^{\text{open}} = \text{pocketBackBuffer}$, dhe $X_i(t) = X_i^{\text{closed}} + t \cdot (X_i^{\text{open}} - X_i^{\text{closed}})$ me offset të shinës paralele $Z_i = (i - 1) \cdot 46\text{ mm}$.
    - Rregulli i sigurisë anti-collision: kanati mbulues prej druri mund të mbyllet vetëm nëse $openRatio \ge 0.99$ dhe $protrusion == 0$.
  - **Pamja 3D Three.js me Materiale Fizike (`LinkageDoorThreeView.tsx`)**:
    - Profile alumini 20×40mm me prerje qoshesh 45° dhe eloksim të zi/antracit.
    - Xham i temperuar 8mm me `MeshPhysicalMaterial` (`transmission: 0.85`, `roughness: 0.05`, `color: #2b3036`).
    - Dorezë e inkasuar rrafsh vetëm në panelin ballor (Panel 1).
    - Shinë e fshehur tavani me kanale paralele dhe amortizatorë të dyfishtë soft-close/soft-open për çdo kanat.
    - Rrota të poshtme me sustë anti-sway (2 për çdo kanat) dhe shirit mbrojtës dyshemeje.
    - Kuti xhepi prej druri me faqe ndarëse 18mm dhe derë Pivot & Slide.
    - Eksport PNG me sfond transparent dhe kopjim të drejtpërdrejtë për AI generation (Nano Banana, Midjourney, Stable Diffusion).
  - **Pamja Skematike Teknike 2D CAD (`LinkageDoorSchematicView.tsx`)**:
    - Pamje e planimetrisë nga lart (Top Plan View) me lëvizje dinamike dhe linja kuotash.
    - Pamje ballore teknike (Front Elevation) me kuota lartësie, kanate xhami dhe xhep.
  - **Kodi i Motorit në C# (.NET) dhe Emetuesi MaxScript**:
    - Gjenerim i plotë i kodit të pastër C# (`generateCSharpModelCode`) me namespace `Panel3D.Core.Doors`.
    - Emetues parametrik MaxScript (`generateMaxScriptEmitter`) me `Dummy`, `Custom Attribute` rollout me spinner `openRatio`, dhe kontrollera `Float_Script` për lidhjen e kanateve.
  - **Hapësira e Punës dhe Integrimi në Ndërfaqe (`LinkageDoorWorkspace.tsx` & `ModuleLauncherHome.tsx`)**:
    - Shtuar karta e 4-të "Dyer me Xhep" në faqen kryesore Launcher me ikonografi teknike SVG.
    - Rrugëzim i pavarur dhe mbrojtje me `ErrorBoundary` në `App.tsx`.
    - Modalitet simulimi me Play/Pause për animacionin e hapjes/mbylljes.
    - Presete të gatshme: Kuzhinë 2500mm, Pivot & Slide me derë druri, Sallon 3200mm, dhe Ndarje Kompakte 1800mm.
  - **Testimi Automatik**:
    - Krijuar suita e re `tests/linkageDoor.test.tsx` me 12 teste të reja (gjithsej 112 teste në 7 skedarë, 100% kaluese).

### Rregulluar (Fixed)
- **Ekzekutimi i JSX në Vitest/OXC (BUG-016)**: Riemërtuar skedari i testeve nga `tests/linkageDoor.test.ts` në `tests/linkageDoor.test.tsx` për të shmangur gabimin e parser-it me sintaksën JSX.
- **Harmonizimi i Identifikuesve të BOM (BUG-017)**: Sinkronizuar identifikuesit e pajisjeve inxhinierike (`anti_sway_wheels` dhe `cover_door_hardware`) me specifikimin teknik dhe suitën e testeve.
- **Mbrojtja nga Përplasja 3D e Kanatit Mbulues (BUG-018)**: Zbatuar kushti i sigurisë $\text{canCloseCoverDoor} = (\text{openRatio} \ge 0.99) \land (\text{protrusion} == 0)$, duke bllokuar automatikisht mbylljen aksidentale të derës së drurit kur xhamat janë pjesërisht të hapur ose dalin jashtë xhepit.
- **Prerja e Kuotës Vertikale & Shkalla Izomorfe në Pamjen Ballore (BUG-019)**:
  - Zgjidhur defekti ku kuota vertikale `H_opening = 2700mm` pritej nga buza e majtë e SVG duke shfaqur gabimisht vetëm `"700 mm"`.
  - Zëvendësuar lartësia e ngjeshur artificiale (240px) me shkallëzim të saktë izomorf CAD ku kanati shfaqet në proporcion real me lartësi $2683\text{ mm}$ dhe gjerësi $645\text{ mm}$ (raporti $H/W \approx 4.16$).
  - Shtuar benchmark-et arkitekturore `TAVANI (+2700 mm)` dhe `DYSHEMEJA (±0.00 mm)` me kuotim të qartë dhe të pandërprerë.
- **Përditësimi i Regjistrit të Bug-eve (`bug-registry.md`)**: Regjistruar 19 defekte gjithsej (18 të zgjidhura, 1 aktive mjedisore në JSDOM), me 112 teste të verifikuara kaluese 100%.

---

## [2.2.0] - 2026-11-17

### Shtuar (Added)
- **Sistemi i Çzgjedhjes së Modulit (Deselect System)**:
  - Shtuar butoni ndërveprues **`Çzgjidh`** (`aria-label="Çzgjidh modulin"`) në shiritin e kontrolleve të të gjitha pamjeve 3D (`ThreePerspectiveView`, `PreviewMode3D`, `WardrobeThreeView`, `HallwayThreeView`), si dhe në shiritin e sekuencës (`ModuleTimeline`, `WardrobeTimeline`, `HallwayTimeline`) dhe në kokën e panelit të inspektimit (`ModuleInspector`, `WardrobeInspector`, `HallwayInspector`).
  - Çzgjedhje e drejtpërdrejtë me mausin me anë të Three.js `Raycaster`: klikimi në hapësirën boshe të studios ose riklikimi mbi modulin aktiv heq selektimin.
  - Klikimi në sfondin e skicës teknike 2D (SVG) çzgjedh modulin aktiv.
  - Shkurtorja globale e tastierës **`Escape`** (kur nuk ndodhemi brenda një fushe teksti ose dritare modale) çzgjedh menjëherë modulin në të tre ambientet (Kuzhinë, Dollap, Garderobë).
  - Gjendje boshe elegante e Inspektorit kur asnjë modul nuk është i zgjedhur ("*Nuk ka modul të zgjedhur*").
- **Eksport PNG me Sfond Transparent & Çzgjedhje Automatike për AI (Nano Banana & Image-to-Image)**:
  - **Sfond 100% Transparent (Alpha Channel)**: Aktivizuar `alpha: true` në konfigurimin e WebGLRenderer në të gjitha pamjet 3D. Gjatë eksportit PNG, `scene.background` dhe `scene.fog` vendosen përkohësisht në `null`, clearColor pastrohet me `(0x000000, 0)`, dhe rrafshi i dyshemesë (`studio-floor-plane`) së bashku me rrjetën (`studio-grid-helper`) fshihen përkohësisht për të nxjerrë siluetën e pastër të mobiljes në një kanvas transparent.
  - **Deselektim Automatik i Modulit**: Në momentin e klikimit të butonit `Eksporto PNG` ose `Kopjo`, çdo modul i përzgjedhur çzgjidhet automatikisht (`onSelectModule(null)`), dhe funksioni `runWithoutSelectionHighlight()` siguron që asnjë ngjyrë artificiale blu/kuqe, shkëlqim emissiv apo kuti selektimi të mos shfaqet në kanvasin e kapur.
  - **Butoni i Ndërrimit të Sfondit**: Shtuar butoni ndërveprues **`[Sfond Transparent]` / `[Sfond Studio]`** në shiritin e kontrolleve 3D, duke i dhënë mundësi përdoruesit të zgjedhë midis sfondit transparent (ideal për AI inpainting, image-to-image dhe montazh) dhe sfondit gri të studios neutrale.
  - **Eksport dhe Kopjim i Drejtpërdrejtë**: Butoni **`Eksporto PNG (Transparent)`** në rezolucion të lartë HD (~1920×1080px) dhe butoni **`Kopjo`** për ngjitje direkte me `Ctrl+V` në platformat e AI.
  - **Emërtim i Standardizuar**: Skedarët emërtohen automatikisht: `3DPanel_<Zona>_Transparent_YYYY-MM-DD_HHMMSS.png` (ose pa `Transparent` kur zgjidhet sfondi studio).
- **Pamja Anësore Teknike (Side Elevation / Section View)**:
  - Seksion teknik 2D (SVG) i prerjes tërthore të profilit të kuzhinës: bazë 56 cm thellësi × 82 cm lartësi, plinti 10×5 cm i tërhequr 5 cm (Notch Variant B), banak 3.8 cm që del 2 cm përpara dyerve (58–60 cm total), mur i pasmë me lartësi backsplash 60 cm, linjë ndriçimi LED poshtë të sipërmeve, dhe kabinete muri 35 cm në kuotën +145.8 cm me vija kuotash CAD.
- **Sistemi i Formës së Kuzhinës (Straight, L-Shape, U-Shape)**:
  - Përzgjedhës i formës në shiritin e sipërm (Top Bar) pranë përzgjedhësit të dorezave:
    1. **`I Drejtë (Straight)`**: Rreshti kryesor A.
    2. **`Në Formë L (L-Shape)`**: Krahu A (Muri Kryesor) dhe Krahu B (Muri Anësor me kënd 90°), me modul automatik qosheje (`CornerBase` 100 cm ose 60×60 cm) dhe skeda të ndara `[Krahu A]` / `[Krahu B]`.
    3. **`Në Formë U (U-Shape)`**: Krahu A (Qendër), Krahu B (Majtas 90°), Krahu C (Djathtas 90°) me 2 module qosheje dhe hapësirë të lirë qendrore.
  - Përditësimi i strukturës së eksportit JSON për urën 3ds Max:
    `{ action: "BUILD_KITCHEN", payload: { layout: "Straight" | "LShape" | "UShape", runA, runB, runC, globalHandle, plinthVariant: "VariantB" } }`.
- **Standardet Industriale Pascal3D & Unifikimi i Kuotave Vertikale**:
  - Kuota fikse e tavanit të kolonave të larta: **`Tall Datum = 217.8 cm`** (Plinti 10 cm + Karkasa 207.8 cm), në rrafsh të përsosur me majën e kabineteve të sipërme.
  - Përmasa ekzakte europiane të kornizave dhe kamareve:
    - `TallOvenTower`: bazë 72 cm, kamare furre 59.5 cm me kornizë inox, kamare mikrovale 39.0 cm, kabinet i sipërm 37.3 cm deri në kuotën +217.8 cm.
    - `TallFridge`: kamare frigoriferi 178.0 cm incaso, ngrirës i poshtëm deri në nivelin e bazës 72 cm.
    - Lavastovilje: gjerësi 60 cm / 45 cm, lartësi paneli 72 cm.
    - Vatra gatimi (Hob): 60 cm dhe 75 cm.
  - Formula e Urës së Qoshes për format L dhe U:
    `bridgeWidth = BaseDepth (56 cm) - WallDepth (35 cm) = 21 cm`, duke mundësuar lidhjen 90° pa përplasje kanatash.
- **Sistemi Profesional i Ndriçimit 3D (Studio 3-Point Lighting Rig)**:
  - Sfondi i skenës Three.js u kalua në gri neutrale studioje (`#323949` / `#1a1c23`) me mjegull të lehtë dhe rrjetë elegante dyshemeje (`0x394150`).
  - Ndriçim me 4 burime të balancuara:
    1. `HemisphereLight` për të eliminuar zonat 100% të zeza.
    2. `Key Light` me hije të buta PCF 2048×2048.
    3. `Fill Light` frontal i ftohtë për hijet anësore.
    4. `Rim/Edge Light` nga prapa për theksimin e siluetës së sipërme.
  - Ndriçim linear LED i integruar poshtë kabineteve të sipërme.
  - Reflektime PBR me `PMREMGenerator` dhe `RoomEnvironment` për materiale antracit, dru lisi, arrë, kashmiri dhe xham.
- **Infrastruktura e Stabilitetit & Mbrojtjes së Kodit**:
  - `ErrorBoundary` me ndërfaqe rikthimi në shqip për të izoluar gabimet e papritura pa rrëzuar gjithë aplikacionin.
  - Hook-u `useWebglGuard` për menaxhimin e humbjes/rikthimit të kontekstit WebGL (`webglcontextlost`, `webglcontextrestored`).
  - Utilitari `disposeThreeSubtree()` për pastrim të plotë të objekteve 3D (BufferGeometry, Material, Texture, Helpers).
  - Kontroll i rreptë i madhësisë (1 MB max) dhe strukturës së JSON në `localStorage`.
  - Ndarje modulare e chunk-eve në `vite.config.ts` (`vendor-three`, `vendor-pdf`, `vendor-icons`, `vendor-react`).
- **Regjistri i Bug-eve (`bug-registry.md`)**:
  - Krijimi i regjistrit të centralizuar të defekteve me status aktiv/zgjidhur dhe masat korrigjuese të marra.

### Ndryshuar (Changed)
- **Ruajtja e Këndit të Kamerës**: Në pamjet 3D të Dollapit (`WardrobeThreeView`) dhe Garderobës (`HallwayThreeView`), ndryshimi i modulit të zgjedhur nuk e rivendos më kamerën në origjinë; këndi i rrotullimit (Orbit/Pan/Zoom) ruhet i pandryshuar mes ndërveprimeve.
- **Pastrimi i Kohëmatësve & Memorisë**: Shtuar gjurmim i centralizuar `timersRef` dhe verifikim `isMountedRef` në të gjithë komponentët për të parandaluar `setState` pas çmontimit dhe rrjedhjet e memorjes në `URL.createObjectURL`.
- **Hierarkia Vertikale në Skicën 2D**:
  - Baza: 0–82 cm
  - Banaku: 82–85.8 cm (3.8 cm)
  - Backsplash: kuota 85.8–145.8 cm (60 cm boshllëk i pastër me vijë të ndërprerë kuote)
  - Të sipërmet: kuota 145.8–217.8 cm (72 cm lartësi).
- **Testimi i Automatizuar**:
  - Suita e testeve u zgjerua në **99 teste** të automatizuara në 6 skedarë (`app.test.tsx`, `stability.test.tsx`, `wardrobe.test.tsx`, `hallway.test.tsx`, `specV2.test.tsx`, `parity.test.tsx`), me kalim 100% të suksesshëm.

---

## [2.1.0] - 2026-11-16

### Shtuar (Added)
- Varianti i ri për `CooktopUnit`: `"Furrë + sirtar"` (`oven_drawer`) si parazgjedhje për modulet e reja, me nishë furre 59.5 cm, panel mbështetës furre me ventilim, trup furre si pajisje e jashtme, dhe sirtar të cekët poshtë.
- Seksioni vizual 3D i furrës (`ovenPlaceholder3D.ts`) për pamjet Perspective dhe Preview Mode 3D.
- Llogaritja parametrike e sirtarit poshtë furrës (`calculateCooktopOvenDrawerDimensions`) me linjëzim të ballit të sirtarit (11.9 cm standard / 10.3 cm Gola).
- Afishimi i specifikimeve të furrës dhe sirtarit në `ModuleInspector`.

### Ndryshuar (Changed)
- Ruajtja e përputhshmërisë prapa për projektet e vjetra (parazgjedhje `two_drawers`).
- Zgjeruar `parity.test.tsx` me 13 teste për vatrën dhe furrën.

---

## [2.0.0] - 2026-11-14

### Shtuar (Added)
- Moduli i Dollapëve të Dhomës së Gjumit (Wardrobe v2) i plotësuar në 4 faza arkitekturore me dyer të harkuara, doreza speciale dhe kompozite (`BedBridge`, `IntegratedDesk`, `VanityTable`, `TvTower`, `Nightstand`).
- Funksioni `handleAutoFixErgonomics` dhe butoni 'Fix' në `ModuleInspector` për varëset mbi 190 cm.
- Paneli në kohë reale i listës së pjesëve (BOM) për modulin e përzgjedhur.
- Dokumentacioni fillestar SSOT te `docs/ssot/`.

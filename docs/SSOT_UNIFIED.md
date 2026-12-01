# 3DPanel Studio — Dokumentacioni i Unifikuar SSOT (v3.0.0)

> **Shënim:** Ky skedar gjenerohet automatikisht nga kapitujt modularë në `docs/ssot/` përmes komandës `npm run build:docs` (`scripts/compileSsot.mjs`). Mos e editoni direkt këtë skedar — editoni kapitujt përkatës në `docs/ssot/`.

- **Versioni:** `v3.0.0`
- **Data e Kompilimit:** 2026-12-01
- **Kapituj të Përfshirë:** 20

## Tabela e Përmbajtjes

- [00. Përmbledhje e Produktit](#ssot-00-produkti) (`docs/ssot/00_produkti.md`)
- [01. Arkitektura](#ssot-01-arkitektura) (`docs/ssot/01_arkitektura.md`)
- [02. Harta e Kodit](#ssot-02-harta-e-kodit) (`docs/ssot/02_harta_e_kodit.md`)
- [03. Modeli i të Dhënave](#ssot-03-modeli-i-te-dhenave) (`docs/ssot/03_modeli_i_te_dhenave.md`)
- [04. Standardet dhe Konstantet e Prodhimit](#ssot-04-konstantet-e-prodhimit) (`docs/ssot/04_konstantet_e_prodhimit.md`)
- [05. Rregullat e Biznesit dhe Validimi](#ssot-05-rregullat-e-biznesit) (`docs/ssot/05_rregullat_e_biznesit.md`)
- [06. BOM dhe Lista e Prerjes](#ssot-06-bom-dhe-lista-e-prerjes) (`docs/ssot/06_bom_dhe_lista_e_prerjes.md`)
- [07. Pamjet 2D/3D dhe Skena Kanonike](#ssot-07-pamjet-2d-3d) (`docs/ssot/07_pamjet_2d_3d.md`)
- [08. Ura me 3ds Max & Serveri MCP](#ssot-08-ura-me-3dsmax) (`docs/ssot/08_ura_me_3dsmax.md`)
- [09. Sistemi UI/UX](#ssot-09-sistemi-ui-ux) (`docs/ssot/09_sistemi_ui_ux.md`)
- [10. Katalogu i Veçorive dhe Statusi](#ssot-10-katalogu-i-vecorive) (`docs/ssot/10_katalogu_i_vecorive.md`)
- [11. Recetat e Zgjerimit](#ssot-11-recetat-e-zgjerimit) (`docs/ssot/11_recetat_e_zgjerimit.md`)
- [12. Testimi dhe Cilësia](#ssot-12-testimi-dhe-cilesia) (`docs/ssot/12_testimi_dhe_cilesia.md`)
- [13. Konventat](#ssot-13-konventat) (`docs/ssot/13_konventat.md`)
- [14. Çështje të Njohura dhe Borxh Teknik](#ssot-14-ceshtjet-e-njohura) (`docs/ssot/14_ceshtjet_e_njohura.md`)
- [15. Tabela e Hendeqeve](#ssot-15-tabela-e-hendeqeve) (`docs/ssot/15_tabela_e_hendeqeve.md`)
- [16. Regjistri i Vendimeve (ADR)](#ssot-16-regjistri-i-vendimeve) (`docs/ssot/16_regjistri_i_vendimeve.md`)
- [17. Roadmap dhe Çështje të Hapura](#ssot-17-roadmap) (`docs/ssot/17_roadmap.md`)
- [18. Shtojca](#ssot-18-shtojca) (`docs/ssot/18_shtojca.md`)
- [19. Pyetjet e Shpeshta (FAQ)](#ssot-19-faq) (`docs/ssot/19_faq.md`)

---
<a id="ssot-00-produkti"></a>

# 00. Përmbledhje e Produktit

Data: 2026-12-01 | Versioni: `v3.1.0` | Burimi: `src/App.tsx`, `src/components/ModuleLauncherHome.tsx`, `src/components/lrgx/BuildingWorkspace.tsx`, `src/context/LrgxBuildingContext.tsx`, `server/mcp/`, `src/components/project/ProjectDocumentModal.tsx`

## Çfarë është 3DPanel Studio?
3DPanel Studio është një platformë web e avancuar (React 19 me TypeScript, Vite 8, Tailwind CSS v4 dhe Three.js) që shërben si konfigurator modular inxhinierik për **5 linja mobiljesh** dhe **1 motor të plotë arkitekturor ndërtese (`LRGX`)**:
1. **Kuzhina** (Straight, L-Shape, U-Shape, ishuj me kontroll qarkullimi >= 90cm, katalogu `3dpanel.catalog.v2` me **18 `BaseModuleType`**, shiritat LED 2D me vija të verdha të zbehta në front & planimetri, `PartSpec v2`, `CabinetRun Stretch` & `Auto-Fill`)
2. **Dollapë dhome gjumi** (`Wardrobe v2`, bays, topRows, kompozite)
3. **Garderoba korridori** (`Hallway`, stola, pasqyra, LED)
4. **Mobilje TV** (`Living Room TV Wall Unit`, lowboard, panel akustik me listela & LED, ekran `55"/65"/75"`, dollapë sipër & vitrinë xhami)
5. **Dyer me Xhep (`Linkage Pocket Door`)** (sistemi teleskopik me profile alumini `6063-T5`, xham i temperuar `8mm`, mekanizëm *Pivot & Slide* Salice/Hawa, dhe animacion kinematik)
6. **Ndërtesa & Ambientet Shumëkatëshe (`LRGX Building Engine`)** (`BuildingWorkspace`, `LrgxBuildingContext`, kontur poligonal, kate 1..N, muret ndarëse, dhomat `RoomZone`, dritare/dyer, çati Hip/Shed/Gable/Flat, shkallë dhe `<RoomPlacementBar />` për vendosje të unifikuar `1:N`)

Aplikacioni integron Standardin 4-Zonal UI/UX (`UnifiedTopHeaderBar`, `UnifiedViewportHUD`, `UnifiedFooterBar`), `UnifiedHandlePreview3D` (10 stile PBR), tour-in ndërveprues `OnboardingTour`, motorin e plotë komercial (`CostingEngine`, preventiv vektorial PDF me branding, eksport Excel me 3 fletë), serverin lokal **`3dpanel-mcp` (20 mjete në portën `3945` mbi WebSocket/JSON-RPC)** për automatizim me AI agjentë, menaxhimin e unifikuar të projekteve **`ProjectDocument` (`1:N`)** mbi **IndexedDB** (`3dpanel_projects_db`), Nesting 2D + Etiketa QR, dhe urën drejt **3ds Max 2024** përmes WebView2 (`3dpanel.msg.v2`, `BUILD_PROJECT` `cm → mm` / `Y-up → Z-up` me determinant +1) dhe recetën LRGX `1:N`.

## Përdoruesit dhe Përdorimi
- **Projektuesit e interierit dhe arkitektët:** Projektojnë ndërtesa të plota dhe ambiente të mobiluara me matje milimetrike, materiale melamine/MDF/alumin 6063-T5/xham, llogarisin koston & preventivin e klientit, dhe gjenerojnë dokumentacion prodhimi (BOM, nesting, vizatime teknike 2D PDF).
- **Fabrikat e prodhimit:** Personalizojnë parametrat industrialë (kerf, trim, zbritje kanti >= 2mm, presetet e fletëve) dhe printojnë etiketa QR me skemë 4-anësore kantimi.
- **Integriteti në prodhim & AI Agjentët:** Lidhja direkte me 3ds Max dhe serveri `3dpanel-mcp` mundësojnë testimin, inspektimin e skenës dhe automatizimin e modelimit 3D pa ndërhyrje manuale.

## Fjalor i Termave (Shqip / Anglisht)
- **Modul (Module):** Një njësi e vetme mobiljeje (p.sh. bazë, e lartë, kolonë, dollap).
- **LRGX:** Motori arkitekturor i ndërtesës (në `cm`, pa CSG/Booleans — vetëm prerje analitike qelizash `lrgxWallSubdivide`).
- **RoomPlacementBar:** Shirit i përbashkët që lidh çdo modul mobiljeje me Katin, Dhomën, Murin W# dhe Offset-in cm brenda ndërtesës LRGX.
- **3dpanel-mcp:** Serveri JSON-RPC (20 mjete) mbi WebSocket (`ws://127.0.0.1:3945`, query param `?mcp=true`) për kontroll të jashtëm me agjentë AI.
- **Krah (Arm / Run):** Një krah linear i rregullimit të kuzhinës ose dollapëve (Krahët A, B, C për LShape/UShape).
- **Kanatë / Derë (Door / Panel):** Pjesa lëvizëse e mbylljes së modulit (Hinged, Sliding, Pocket, LiftUp, ose kanat teleskopik alumini/xhami).
- **Topbox / Mbi-dollap (TopBox):** Modul shtesë i vendosur sipër dollapit kryesor.
- **Plinth / Baza (Plinth / Baza):** Pjesa e poshtme e ngritur e mobiljes nga dyshemeja.
- **Kant (Edge banding):** Shirit mbrojtës anësor i dërrasës (zakonisht 2 mm ose 0.4 mm).
- **BOM (Bill of Materials):** Lista e prerjes së materialeve, paneleve dhe harduerit (hardware).
- **Linkage Pocket Door:** Sistem dyersh teleskopike me xhep (`L_clear`, `D_pocket`, `H_opening`, pitch shinesh `46 mm`), i llogaritur në milimetra nga `solveLinkageSystem`.
- **SolvedLinkageSpec:** Kontrata kanonike JSON (`3dpanel.linkage.spec.v1`) e gjeneruar nga TypeScript SSOT për konsumim nga C#/.NET pa dubluar formulat.
- **Run / Rresht ose Lineare:** Gjatësia totale e instaluar e moduleve në një krah.

---

<a id="ssot-01-arkitektura"></a>

# 01. Arkitektura

Data: 2026-12-01 | Versioni: `v3.1.0` | Burimi: `src/App.tsx`, `server/mcp/`, `src/bridge/mcpClientBridge.ts`, `src/context/LrgxBuildingContext.tsx`, `src/components/lrgx/`, `src/services/maxBridge.ts`, `src/services/projectBuildRequest.ts`, `src/services/costingEngine.ts`

## Stack-u Teknologjik
- **Frontend Framework:** React 19 me TypeScript.
- **Ndërtuesi (Bundler):** Vite 8 (`manualChunks`: `vendor-three`, `vendor-pdf` me `jspdf`/`jspdf-autotable`/`qrcode`, `vendor-excel` me `exceljs`, `vendor-icons`, `vendor-react` në `vite.config.ts`).
- **Styling:** Tailwind CSS v4 (importuar te `src/index.css` me `@import "tailwindcss";`).
- **Ikonat:** `lucide-react`.
- **Grafika 3D:** Three.js (`three`, `@types/three`) me mbrojtje WebGL (`ErrorBoundary`, `useWebglGuard`, `disposeThreeSubtree`), `UnifiedViewportHUD` (kamera presets, FOV slider 20°–85°), eksport PNG HD deri në 4K transparent (`webglImageExport.ts`), dhe motori LRGX (`buildLrgxBuilding.ts`).
- **Serveri Lokal MCP (`3dpanel-mcp`):** Server JSON-RPC me **20 mjete** mbi WebSocket (`server/mcp/protocol.ts`, `server/mcp/index.ts`, `server/mcp/stdio.ts`, porta `3945`, query param `?mcp=true`) dhe bridge në shfletues (`src/bridge/mcpClientBridge.ts`) për automatizimin nga agjentë AI në 5 grupe funksionale (scene, cabinetry, production, quoting, building).
- **Eksporti Vektorial PDF & Etiketat QR (pa `html2pdf.js`):**
  - **Vektorial 2D (`svgVectorPdf.ts`) & Nesting (`nestingVectorPdf.ts`):** `jspdf` direkt (White Mode dhe skemat e fletëve pa rasterizim).
  - **Etiketat e Prodhimit QR (`panelLabelPdf.ts`):** `qrcode` (`QRCode.create` me `doc.rect`) + `jspdf` (rrjetë 2×5 A4 Portrait, skica 4-anësore e kantimit).
  - **Tabela BOM & Preventivi (`bomVectorPdf.ts`, `quoteVectorPdf.ts`):** `jspdf` + `jspdf-autotable` (tabelë vektoriale me KPI, branding studioje dhe fshehje të kostos së brendshme).
- **Ura Desktop (3ds Max):** `window.chrome.webview.postMessage` (`3dpanel.msg.v2` te `maxBridge.ts`, `kitchenBuildRequest.ts`, `projectBuildRequest.ts` me transformim të djathtë `cm → mm` `(xMm, -zMm, yMm)`) për të 5 modulet dhe recetën LRGX `1:N` (`encodeLrgxRecipePayload`), plus transferimin e gjendjes së hapur/fshehur të kanatave (`doorsOpen`, `doorsHidden`, këndet & zhvendosjet).

## Diagrami i Shtresave dhe Rrjedha e të Dhënave
1. **Shtresa e UI (Komponentët React):** `App.tsx`, `ModuleLauncherHome.tsx`, `BuildingWorkspace.tsx`, `RoomPlacementBar.tsx`, `UnifiedTopHeaderBar.tsx`, `UnifiedViewportHUD.tsx`, `UnifiedFooterBar.tsx`, `OnboardingTour.tsx`, `ProjectDocumentModal.tsx`, `ModuleInspector.tsx`, `SchematicView.tsx`, `ThreePerspectiveView.tsx`, `PreviewMode3D.tsx`, `UnifiedHandlePreview3D.tsx`, `WardrobeWorkspace.tsx`, `HallwayWorkspace.tsx`, `TvFurnitureWorkspace.tsx`, `LinkageDoorWorkspace.tsx`, `BomModal.tsx`, `NestingViewer.tsx`, `CostingAndQuotePanel.tsx`, `StudioAndFactorySettingsModal.tsx`.
2. **Shtresa e Gjendjes (State):**
   - **Gjendja LRGX:** Menaxhohet në mënyrë të pavarur në `LrgxBuildingContext.tsx` (`BuildingWorkspace`, `RoomPlacementBar`, `useLrgxRoomContext3D`) me persistence në `localStorage` (`3dpanel.lrgx.building.v1`), e ndarë plotësisht nga `App.tsx`.
   - **Gjendja e Mobiljeve:** Menaxhohet në `App.tsx` (Kuzhina), `WardrobeWorkspace.tsx`, `HallwayWorkspace.tsx`, `TvFurnitureWorkspace.tsx` dhe `LinkageDoorWorkspace.tsx` me histori Undo/Redo dhe mbrojtje WebGL.
3. **Shtresa e Logjikës së Biznesit, Matematikës & Validimit:** `src/config/rules.json`, `src/config/catalog.json`, `lrgxMath.ts`, `lrgxWallSnap.ts`, `kitchenValidation.ts`, `wardrobeValidation.ts`, `hallwayValidation.ts`, `tvFurnitureValidation.ts`, `linkageDoorSolver.ts`, `sheetNestingEngine.ts`, `costingEngine.ts`.
4. **Shtresa e Përllogaritjes (BOM & PartSpecs):** `bomCalculator.ts`, `partSpecGenerator.ts`, `kitchenInteriorSpec.ts`, `wardrobeBom.ts`, `hallwayBom.ts`, `tvFurnitureBom.ts`, `cutListAdapter.ts`, `linkageDoorSolver.ts`.
5. **Shtresa e Integrimit (MCP, 3ds Max Bridge, PDF, Excel & Storage):** `server/mcp/`, `mcpClientBridge.ts`, `maxBridge.ts`, `projectBuildRequest.ts`, `svgVectorPdf.ts`, `nestingVectorPdf.ts`, `bomVectorPdf.ts`, `quoteVectorPdf.ts`, `excelExport.ts`, `panelLabelPdf.ts`, `projectDocumentStorage.ts`, `factoryStorage.ts`, `studioStorage.ts`.

## Ku jeton gjendja?
- **`LrgxBuildingContext` (`3dpanel.lrgx.building.v1`):** Konfigurimi i ndërtesës LRGX (`stories`, `wallHeight`, konturi poligonal, muret ndarëse, dhomat `RoomZone`, çatia, hapjet dhe placements të moduleve) jeton në kontekst të dedikuar global dhe ruhet në `localStorage`.
- **`ProjectDocument` (`1:N`, `3dpanel.project.v3`):** Dokumenti i unifikuar i projektit (mban instanca të shumta `kitchens`, `wardrobes`, `hallways`, `tvFurnitures`, `linkageDoors` me koordinata globale `mm` dhe vendosje dhome) ruhet në **IndexedDB** (`3dpanel_projects_db`, store `projects`, me fallback në `localStorage`).
- **Hapësirat e Mobiljeve:** Kuzhina persistohet në `localStorage` përmes `projectStorage.ts`, ndërsa Dollapi, Korridori, Mobiljet TV dhe Dyer me Xhep menaxhojnë gjendjen dhe historikun e vet brenda workspace-ve përkatëse.
- **Serveri MCP:** Mbështetet në `mcpStateRef` në `App.tsx` për të sinkronizuar gjendjen live të skenës, moduleve dhe ndërtesës me klientët e jashtëm WebSocket.

---

<a id="ssot-02-harta-e-kodit"></a>

# 02. Harta e Kodit

Data: 2026-12-01 | Versioni: `v3.1.0` | Burimi: `src/`, `server/mcp/`, `tests/`

## Pema e Skedarëve dhe Përgjegjësitë
- `src/main.tsx`: Pika e hyrjes së aplikacionit React.
- `src/App.tsx`: Komponenti qendror që koordinohet mes launcher-it `ModuleLauncherHome` (5 module mobiljesh + 1 ndërtesë LRGX), Workspace-it të Kuzhinës, menaxhon historikun undo/redo, modalet, `activeProjectContext` (editimi i izoluar 1:N nga projekti me "Ruaj & Kthehu te Projekti"), `StudioAndFactorySettingsModal`, `RoomPlacementBar` dhe lidhjen e gjendjes me serverin `3dpanel-mcp` përmes `mcpStateRef`.
- `server/mcp/` (`protocol.ts`, `index.ts`, `stdio.ts`): Serveri lokal JSON-RPC me **20 mjete MCP** në 5 grupe (scene: `get_scene_summary`, `capture_viewport`, `clear_scene`, `load_preset`, `sync_to_3dsmax`; cabinetry: `list_modules`, `add_module`, `update_module`, `delete_module`; production: `get_bom`, `get_nesting_layout`, `export_pdf`; quoting: `get_cost_breakdown`, `get_quote`, `update_margins`; building: `building_set_outline`, `building_update_params`, `building_manage_room`, `assign_module_to_room`, `building_get_state`).
- `src/bridge/mcpClientBridge.ts`: Ura e klientit në browser për lidhjen me serverin WebSocket `3dpanel-mcp` (`ws://127.0.0.1:3945`, query param `?mcp=true`).
- `src/context/LrgxBuildingContext.tsx`: Konteksti i pavarur i ndërtesës LRGX (`LrgxBuildingProvider`, `useLrgxBuilding`, persistence në `localStorage` me çelës `3dpanel.lrgx.building.v1`), krejtësisht i ndarë nga `App.tsx`.
- `src/components/lrgx/`:
  - `BuildingWorkspace.tsx`: Hapësira 3D e pavarur për modelimin e ndërtesës LRGX shumëkatëshe.
  - `RoomPlacementBar.tsx`: Shirit i përbashkët (`<RoomPlacementBar moduleType="..." />`) në krye të të 5 mobiljeve për zgjedhjen e Katit, Dhomës, Murit W#, Offset-it cm dhe stilit të mureve (Solid / Transparent / Fsheh Muret).
  - `BuildingGeneratorPanel.tsx`: Paneli me 6 tab-e për konfigurimin arkitekturor (Base Plan, Walls & Levels, Doors & Windows, Roof & Chimney, Interior Trim, Stairs).
  - `PlanEditor2D.tsx`: Editori interaktiv 2D SVG për konturin poligonal dhe hapjet.
  - `buildLrgxBuilding.ts` & `LrgxBuilding3D.tsx`: Gjeneratori Three.js i ndërtesës (muret, dyshemeja, tavanet, çatia Hip/Shed/Gable/Flat, shkallët, hapjet pa CSG me `lrgxWallSubdivide`).
  - `useLrgxRoomContext3D.ts`: Hook që integron ndërtesën 3D në pamjet Three.js të të gjitha mobiljeve me pozicionim magnetik.
- `src/services/lrgxWallSnap.ts` & `src/services/lrgxMath.ts`: Algoritmet e snap-imit të mobiljeve me muret e dhomave dhe gjeometria 2D e konturit.
- `src/components/shared/`:
  - `UnifiedTopHeaderBar.tsx`: Shiriti standard i kokës me navigim Home, logo, titull, undo/redo, dhe butona veprimi.
  - `UnifiedViewportHUD.tsx`: Paneli i unifikuar HUD mbi pamjet 3D (kamera presets, slider-i FOV 20°–85°, shfaqja/fshehja e kanatave, hapja/mbyllja me hapësirë/H, Edged Faces).
  - `UnifiedFooterBar.tsx`: Shiriti fundor me metrika (gjatësi, kosto, pjesë, peshë) dhe butonat e veprimit (BOM, 2D PDF, 3D PNG, 3ds Max).
- `src/components/tour/OnboardingTour.tsx` & `src/hooks/useUserGuideShortcut.ts`: Udhërrëfyesi interaktiv i integruar i platformës (hapet me F1 / ? ose nga menuja).
- `src/types/handlePreview.ts` & `src/services/unifiedHandleGeometry.ts`: Kontrata e unifikuar e dorezave (`UnifiedHandleSpec`, `UnifiedPanelSpec`) dhe 10 stilet PBR të fotorealizmit.
- `src/components/preview/UnifiedHandlePreview3D.tsx`: Viewport 3D me kamerë të dedikuar `'handles'`, Edged Faces, Ghost Panels dhe animacion.
- `src/config/rules.json`, `src/config/catalog.json` & `src/config/tvFurniturePresets.ts`: Konstantet fizike (`3dpanel.rules.v2`), katalogu me 18 tipe baze dhe presetet e Mobiljes TV.
- `src/types/kitchen.ts`, `wardrobe.ts`, `hallway.ts`, `tvFurniture.ts`, `linkageDoor.ts`, `projectDocument.ts`, `cutList.ts`, `nesting.ts`, `costing.ts`, `lrgx.ts`: Tipe, interfejsë dhe konstante të sistemit.
- `src/services/maxBridge.ts`, `src/services/projectBuildRequest.ts` & `src/services/kitchenBuildRequest.ts`: Komunikimi me 3ds Max përmes WebView2 (`3dpanel.msg.v2`, `BUILD_PROJECT`, `encodeLrgxRecipePayload`), transformimi *right-handed* `(Max.X, Max.Y, Max.Z) = (xMm, -zMm, yMm)` ($\det = +1$) dhe transferimi i `openState` / `viewportState`.
- `src/services/cad2dStandard.ts` & `src/components/cad/Cad2dPrimitives.tsx`: Standardi unik CAD 2D, blueprint-i teknik dhe vizualizimi 2D i shiritave LED me vija të verdha të zbehta në `SchematicView`.
- `src/services/costingEngine.ts`, `src/services/quoteVectorPdf.ts`, `src/services/excelExport.ts`, `src/services/pdfBranding.ts`, `src/services/entitlements.ts`: Motori komercial, preventivi PDF me logon e studios dhe eksporti Excel (3 fletë).
- `src/services/factoryStorage.ts` & `src/services/studioStorage.ts`: Profilet e fabrikës dhe studios (përfshirë menaxherin e Preseteve të Materialeve).
- `src/services/kitchenAutoFill.ts`: Motori parametrik i përshtatjes së rreshtit (`CabinetRun Stretch` & `Auto-Fill`).
- `src/services/bomCalculator.ts`, `partSpecGenerator.ts`, `kitchenInteriorSpec.ts`: Përllogaritja e BOM dhe prerjet CNC `PartSpec v2`.
- `src/services/cutListAdapter.ts`, `sheetNestingEngine.ts`, `nestingVectorPdf.ts` & `panelLabelPdf.ts`: Adaptorët e listës së prerjes, motori Guillotine 2D, PDF nesting dhe etiketat QR 10/faqe.
- `src/services/wardrobeBom.ts`, `hallwayBom.ts`, `tvFurnitureBom.ts`, `linkageDoorSolver.ts`: BOM dhe solver-ët specifikë.
- `src/services/svgVectorPdf.ts`, `bomVectorPdf.ts`, `pdfExport.ts`: Eksporti vektorial 2D PDF dhe BOM PDF.
- `src/services/projectDocumentStorage.ts`, `projectStorage.ts`, `projectRepository.ts`: Ruajtja në IndexedDB dhe localStorage me kyçje të projektit.
- `src/utils/webglUtils.ts`, `webglImageExport.ts`, `threeEdgedFaces.ts`: Pastrimi VRAM `disposeThreeSubtree`, eksporti PNG 4K transparent dhe Edged Faces.
- `tests/`: Testet unitare, UI dhe integrimi me Vitest (**30 skedarë, 405 teste të kaluara 100% pa gabime**): `app.test.tsx` (41), `specV2.test.tsx` (26), `lrgxMath.test.ts` (26), `mcpProtocol.test.ts` (22), `nesting.test.tsx` (21), `v3Presets.test.ts` (20), `parity.test.tsx` (20), `linkageDoor.test.tsx` (18), `mcpClientBridge.test.ts` (17), `costingAndFactory.test.tsx` (15), `unifiedHandlePreview.test.tsx` (14), `labelsAndPdf.test.tsx` (12), `stability.test.tsx` (12), `wardrobe.test.tsx` (12), `tvFurniture.test.tsx` (12), `commercialUi.test.tsx` (11), `aiPromptExport.test.tsx` (11), `hallway.test.tsx` (10), `autoFill.test.tsx` (10), `projectDocument.test.tsx` (10), `lrgxMultiRoom.test.tsx` (9), `v3WorkshopSpecs.test.ts` (9), `cad2dStandard.test.tsx` (7), `uiComponents.test.tsx` (6), `viewportParityAndStateTransfer.test.tsx` (6), `kitchenCorner.test.ts` (6), `lrgxSprint3.test.tsx` (5), `mcpServer.test.ts` (4), `lrgxBuilding3d.test.ts` (4), `mcpStdio.test.ts`.

---

<a id="ssot-03-modeli-i-te-dhenave"></a>

# 03. Modeli i të Dhënave

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/types/kitchen.ts`, `src/types/wardrobe.ts`, `src/types/hallway.ts`, `src/types/tvFurniture.ts`, `src/types/linkageDoor.ts`, `src/types/projectDocument.ts`, `src/config/catalog.json`

## 1. Moduli i Kuzhinës (`ModularItem`)
| Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Unik | UUID ose string unikal | `src/types/kitchen.ts` |
| `baseType` | `BaseModuleType` | 18 tipe (`StandardDoors`, `DrawerPack`, `SinkUnit`, `CooktopUnit`, `BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`, `BaseSpiceCabinet`, `DustbinCabinet`, etj.) | Katalogu `3dpanel.catalog.v2` (`2026.11.1`) | `src/types/kitchen.ts`, `catalog.json` |
| `wallType` | `WallModuleType` | Enum (`StandardDoor`, `GlassCabinet`, etj.) | Llojet e vlefshme të murit | `src/types/kitchen.ts` |
| `widthCm` | `number` | `cm` | 15 – 160 cm (sipas tipit: p.sh. `BaseSpiceCabinet` 15–30, `DustbinCabinet` 40/45/50/60, `BaseDiagonalCorner` 85–100, `BaseCornerBiFold` 85–95, `BaseBlindCorner` 90–120) | `src/types/kitchen.ts` |
| `depthCm` | `number` | `cm` | 35 – 75 cm | `src/types/kitchen.ts` |
| `heightCm` | `number` | `cm` | 70 – 280 cm (kolonat respektojnë `mod.heightCm`) | `src/types/kitchen.ts` |
| `blindSide` | `'left' \| 'right'` | Opsional (`BaseBlindCorner`) | Orientimi i zonës së verbër të qoshes (default `'left'`) | `src/types/kitchen.ts` |
| `blindWidthCm` | `number` | `cm` (`BaseBlindCorner`) | `59.8 – 100 cm` (default `60 cm`), kanati aktiv `>= 25 cm` | `src/types/kitchen.ts` |
| `fillerWidthCm` | `number` | `cm` (`BaseBlindCorner`) | `0 – 20 cm` (default `4 cm`) | `src/types/kitchen.ts` |
| `material` | `CabinetMaterial` | Enum (materialet e karkasës/frontit) | Katalogu i materialeve | `src/types/kitchen.ts` |
| `hasLedStrip` | `boolean` | true / false | Ndriçimi LED nën kabinet | `src/types/kitchen.ts` |
| `widthMode` | `'Fixed' \| 'Auto'` | Opsional (`'Fixed'` by default prapa) | Kontrollon pjesëmarrjen në `stretchKitchenRun` (`getEffectiveWidthMode`) | `src/types/kitchen.ts`, `kitchenAutoFill.ts` |

## 2. Moduli i Dollapit (`WardrobeModule`)
| Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Unik | UUID | `src/types/wardrobe.ts` |
| `widthCm` | `number` | `cm` | 45 – 160 cm | `src/types/wardrobe.ts` |
| `heightCm` | `number` | `cm` | 200 – 280 cm | `src/types/wardrobe.ts` |
| `depthCm` | `number` | `cm` | 35 – 75 cm | `src/types/wardrobe.ts` |
| `bays` | `WardrobeBay[]` | Seksionet e brendshme | Llogaritja e ndarjeve | `src/types/wardrobe.ts` |
| `topRows` | `WardrobeTopRow[]` | Rreshtat e sipërm (TopBox) | Lartësia e topbox | `src/types/wardrobe.ts` |
| `composite` | `WardrobeCompositeSpec` | Specifikime kompozite | BedBridge, Desk, etj. | `src/types/wardrobe.ts` |
| `interior` | `WardrobeInteriorZone[]` | Zonat e brendshme | Varëse, rafte, sirtarë | `src/types/wardrobe.ts` |

## 3. Moduli i Korridorit (`HallwayModule`)
| Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Unik | UUID | `src/types/hallway.ts` |
| `widthCm` | `number` | `cm` | 60 – 200 cm | `src/types/hallway.ts` |
| `heightCm` | `number` | `cm` | 200 – 280 cm | `src/types/hallway.ts` |
| `depthCm` | `number` | `cm` | 35 – 60 cm | `src/types/hallway.ts` |
| `benchHeightCm` | `number` | `cm` | 40 – 55 cm | `src/types/hallway.ts` |

## 4. Moduli Dyer me Xhep (`LinkageDoorInput`, `LinkageDoorSolution`, `SolvedLinkageSpec`)
> **Shënim mbi njësitë:** Ndryshe nga modulet 1–3 që përdorin `cm` në UI/model, moduli *Linkage Pocket Door* operon natively në **`mm`**.

| Struktura / Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `LinkageDoorInput.L_clear` | `number` | `mm` | 1200 – 4500 mm | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.H_opening` | `number` | `mm` | 2000 – 3200 mm | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.D_pocket` | `number` | `mm` | 500 – 1200 mm (kur `isPocketMode = true`) | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.panelCountMode` | `'AUTO' \| 2 \| 3 \| 4` | Enum / numër kanatesh | `AUTO` zgjedh `N` minimal brenda xhepit | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.openRatio` | `number` | `0.0 – 1.0` | Raporti i hapjes së kanateve të xhamit | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.coverDoorRatio` | `number` | `0.0 – 1.0` | Raporti i derës mbuluese Pivot & Slide | `src/types/linkageDoor.ts` |
| `LinkageDoorSolution` | Objekt | `N`, `panelWidth`, `panelHeight`, `glassW`, `glassH`, `kinematics[]`, `canCloseCoverDoor` | `550 <= panelWidth <= 1050` në `AUTO` | `src/services/linkageDoorSolver.ts` |
| `SolvedLinkageSpec` | Kontratë JSON | `schema: '3dpanel.linkage.spec.v1'`, `units: 'mm'`, `constants`, `input`, `solution`, `bom` | Burim i vetëpërmbajtur për C#/.NET | `src/types/linkageDoor.ts` |

## 5. Moduli Mobilje TV (`TvFurnitureConfig`, `TvBayItem`, `TvUpperBayItem`)
| Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `kind` | `'tvFurniture'` | Diskriminator | Gjithmonë `'tvFurniture'` | `src/types/tvFurniture.ts` |
| `widthCm` | `number` | `cm` | `160 – 400 cm` (dhe `>= screenW + 20 cm`) | `src/types/tvFurniture.ts` |
| `heightCm` | `number` | `cm` | `200 – 300 cm` | `src/types/tvFurniture.ts` |
| `depthCm` | `number` | `cm` | `35 – 55 cm` (lowboard) | `src/types/tvFurniture.ts` |
| `lowboardHeightCm` | `number` | `cm` | `30 – 65 cm` (HDF `0.4 cm`, plint `0–15 cm`) | `src/types/tvFurniture.ts` |
| `tvScreenSizeInch` | `55 \| 65 \| 75` | `inch` | `123×71`, `145×83`, `168×96 cm` | `src/types/tvFurniture.ts` |
| `tvMountCenterYCm` | `number` | `cm` | Ergonomik `90–130 cm`; hapësirë minimalisht `+10 cm` mbi lowboard dhe `+8 cm` nën dollapët e sipërm | `src/services/tvFurnitureValidation.ts` |
| `lowboardBays` | `TvBayItem[]` | `Drawers`, `DropDownDoor`, `HingedDoors`, `OpenMediaShelf` | Shuma e gjerësive `=== widthCm` | `src/types/tvFurniture.ts` |
| `upperBays` | `TvUpperBayItem[]` | `ClosedCabinet`, `GlassVitrine`, `OpenShelf` | Aktive kur `hasUpperCabinets === true`, thellësia `25–45 cm` | `src/types/tvFurniture.ts` |

## 6. Skema e Unifikuar `ProjectDocument` (`1:N`) `[IMPLEMENTED v2.9.0]`
- **Statusi:** Implementuar plotësisht në `src/types/projectDocument.ts` (`3dpanel.project.v3`, `3dpanel.project.build.v1`), `src/services/projectDocumentStorage.ts` (IndexedDB `3dpanel_projects_db` me fallback `localStorage` dhe migrim `importActiveWorkspacesToProjectDocument`), dhe `src/services/projectBuildRequest.ts` (`cm → mm`, `(xMm, -zMm, yMm)`, $\det = +1$), duke ruajtur 100% përputhshmërinë prapa të `localStorage` për secilin vertikal.
- **Strukturat Kryesore:** `ProjectScenePlacement` (`xMm`, `yMm`, `zMm`, `rotationDeg`), `MaxCoordinatesMm` (`determinant: 1`), `PlacedModule<T>`, `ProjectDocument` (`kitchens`, `wardrobes`, `hallways`, `tvFurnitures`, `linkageDoors`), `BuildProjectPayload`.

---

<a id="ssot-04-konstantet-e-prodhimit"></a>

# 04. Standardet dhe Konstantet e Prodhimit

Data: 2026-11-20 | Versioni: `v2.5.1` | Burimi: `src/config/rules.json`, `src/types/kitchen.ts`, `src/types/wardrobe.ts`, `src/types/hallway.ts`, `src/types/linkageDoor.ts`, `src/services/cad2dStandard.ts`

## Tabela e Plotë e Konstanteve nga `rules.json` dhe Konventat e Prodhimit

| Koncepte / Fusha | Vlera | Njësia | Burimi | Statusi |
| :--- | :--- | :--- | :--- | :--- |
| `schema` | `3dpanel.rules.v2` | string | `rules.json` | E konfirmuar |
| `catalogVersion` | `2026.11.1` | string | `rules.json` | E konfirmuar |
| `units` | `cm` | string | `rules.json` | E konfirmuar |
| `bomUnits` | `mm` | string | `rules.json` | E konfirmuar |
| `carcassThicknessCm` | 1.8 | cm | `rules.json` | E konfirmuar |
| `backThicknessCm` | 0.3 | cm | `rules.json` (Kuzhina = `3 mm`; Dollapi & Korridori = `4 mm` / `0.4 cm` në `wardrobe.ts`/`hallway.ts`; unifikuar me `getCadHdfThicknessCm`) | E konfirmuar |
| `doorThicknessCm` | 1.8 | cm | `rules.json` | E konfirmuar |
| `doorGapCm` | 0.2 | cm | `rules.json` | E konfirmuar |
| `baseDepthCm` | 56 | cm | `rules.json` | E konfirmuar |
| `wallDepthCm` | 35 | cm | `rules.json` | E konfirmuar |
| `tallDepthOptionsCm` | [56, 58] | cm[] | `rules.json` | E konfirmuar |
| `defaultTallDepthCm` | 58 | cm | `rules.json` | E konfirmuar |
| `tallOverallHeightCm` | 217.8 | cm | `rules.json` | E konfirmuar |
| `tallCarcassHeightCm` | 207.8 | cm | `rules.json` | E konfirmuar |
| `baseHeightCm` | 82 | cm | `rules.json` | E konfirmuar |
| `wallClearanceCm` | 60 | cm | `rules.json` | E konfirmuar |
| `ceiling.defaultHeightCm` | 260 | cm | `rules.json` | E konfirmuar |
| `ceiling.minHeightCm` | 220 | cm | `rules.json` | E konfirmuar |
| `ceiling.maxHeightCm` | 360 | cm | `rules.json` | E konfirmuar |
| `ceiling.topBoxGapCm` | 0.3 | cm | `rules.json` | E konfirmuar |
| `ceiling.minTopBoxHeightCm` | 20 | cm | `rules.json` | E konfirmuar |
| `plinth.defaultHeightCm` | 10 | cm | `rules.json` | E konfirmuar |
| `plinth.minHeightCm` | 0 | cm | `rules.json` | E konfirmuar |
| `plinth.maxHeightCm` | 30 | cm | `rules.json` | E konfirmuar |
| `plinth.setbackCm` | 5 | cm | `rules.json` | E konfirmuar |
| `worktop.frontOverhangCm` | 2 | cm | `rules.json` | E konfirmuar |
| `worktop.canonicalDepthCm` | 59.8 | cm | `rules.json` | E konfirmuar |
| `worktop.thicknessesCm` | [1.2, 2, 3.8, 6, 12] | cm[] | `rules.json` | E konfirmuar |
| `worktop.defaultThicknessCm` | 3.8 | cm | `rules.json` | E konfirmuar |
| `worktop.maxSlabLengthCm` | 360 | cm | `rules.json` | E konfirmuar |
| `worktop.seatingOverhangMinCm` | 25 | cm | `rules.json` | E konfirmuar |
| `worktop.seatingOverhangMaxCm` | 35 | cm | `rules.json` | E konfirmuar |
| `worktop.cutoutCornerRadiusMm` | 8 | mm | `rules.json` | E konfirmuar |
| `backsplash.defaultHeightCm` | 60 | cm | `rules.json` | E konfirmuar |
| `backsplash.minThicknessCm` | 1.2 | cm | `rules.json` | E konfirmuar |
| `backsplash.maxThicknessCm` | 2.0 | cm | `rules.json` | E konfirmuar |
| `backsplash.defaultThicknessCm` | 1.6 | cm | `rules.json` | E konfirmuar |
| `island.minLengthCm` | 120 | cm | `rules.json` | E konfirmuar |
| `island.maxLengthCm` | 360 | cm | `rules.json` | E konfirmuar |
| `island.minDepthCm` | 60 | cm | `rules.json` | E konfirmuar |
| `island.maxDepthCm` | 120 | cm | `rules.json` | E konfirmuar |
| `island.defaultDepthCm` | 100 | cm | `rules.json` | E konfirmuar |
| `island.walkwayWarningCm` | 90 | cm | `rules.json` | E konfirmuar |
| `island.walkwayErrorCm` | 75 | cm | `rules.json` | E konfirmuar |
| `cornice.minHeightCm` | 8 | cm | `rules.json` | E konfirmuar |
| `cornice.maxHeightCm` | 12 | cm | `rules.json` | E konfirmuar |
| `cornice.defaultHeightCm` | 10 | cm | `rules.json` | E konfirmuar |
| `edgeBandingMm.visible` | 2 | mm | `rules.json` | E konfirmuar |
| `edgeBandingMm.internal` | 0.4 | mm | `rules.json` | E konfirmuar |
| `edgeBandingMm.none` | 0 | mm | `rules.json` | E konfirmuar |
| `limits.maxModules` | 60 | numër | `rules.json` | E konfirmuar |
| `limits.maxIslands` | 8 | numër | `rules.json` | E konfirmuar |
| `limits.maxPayloadBytes` | 1048576 | bytes | `rules.json` | E konfirmuar |
| `limits.bridgeTimeoutMs` | 30000 | ms | `rules.json` | E konfirmuar |

## 2. Konstantet Fizike të Sistemit `Linkage Pocket Door` (`SYSTEM_CONSTANTS`)

| Konstantja | Vlera | Njësia | Përshkrimi | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `frameFaceWidth` | 20 | mm | Gjerësia ballore e profilit alumin 6063-T5 | `src/types/linkageDoor.ts` |
| `frameDepth` | 40 | mm | Trashësia e kanatit të aluminit | `src/types/linkageDoor.ts` |
| `interPanelGap` | 6 | mm | Hapësira mes kanateve (`trackPitch = 46 mm`) | `src/types/linkageDoor.ts` |
| `sidePocketClearance` | 10 | mm | Toleranca anësore majtas/djathtas brenda xhepit | `src/types/linkageDoor.ts` |
| `overlap` | 20 | mm | Mbivendosja mes kanateve të mbyllura | `src/types/linkageDoor.ts` |
| `pocketTuckClosed` | 30 | mm | Futja e kanatit të fundit brenda grykës së xhepit | `src/types/linkageDoor.ts` |
| `closingJambGap` | 10 | mm | Toleranca te kolona/muri pritës | `src/types/linkageDoor.ts` |
| `pocketBackBuffer` | 25 | mm | Hapësira në fund të xhepit për amortizator/gomë | `src/types/linkageDoor.ts` |
| `topTrackRecess` | 50 | mm | Lartësia e shinës së fshehur në tavan | `src/types/linkageDoor.ts` |
| `bottomWheelGap` | 12 | mm | Hapësira poshtë kanatit për rrotën anti-sway | `src/types/linkageDoor.ts` |
| `glassThickness` | 8 | mm | Xham i temperuar 8 mm | `src/types/linkageDoor.ts` |
| `minPanelWidth` / `maxPanelWidth` | 550 / 1050 | mm | Kufijtë strukturorë të kanatit | `src/types/linkageDoor.ts` |
| `coverDoorMinWidth` / `coverPocketWidth` / `dividerThickness` | 300 / 60 / 18 | mm | Parametrat e kanalit Pivot & Slide (Salice/Hawa) | `src/types/linkageDoor.ts` |

---

<a id="ssot-05-rregullat-e-biznesit"></a>

# 05. Rregullat e Biznesit dhe Validimi

Data: 2026-11-24 | Versioni: `v2.13.0` | Burimi: `src/services/kitchenValidation.ts`, `src/services/backsplashEngine.ts`, `src/services/wardrobeValidation.ts`, `src/services/hallwayValidation.ts`, `src/services/linkageDoorSolver.ts`

## Përmbledhja e Rregullave të Validimit
1. **Kuzhina (`kitchenValidation.ts` - V-01..V-14):**
   - V-02: Llojet e panjohura (`layout`, `handle`, `doorStyle`, `blindSide` jashtë `'left' | 'right'`) refuzohen pa default të heshtur. Mesazhi: `"Forma e kuzhinës është e pavlefshme."`, `"Doreza globale është e panjohur."`, etj.
   - V-03 / V-04: Kufijtë e parametrave globalë (`plinth`, `worktop`, `wallLength`, `ceilingHeight`) dhe moduleve speciale të mbrojtur me `isFiniteInRange` kundër vlerave `NaN`/negative:
     - `BaseBlindCorner`: gjerësia `90–120 cm`, `blindWidthCm` në `59.8–100 cm` (thellësia `56` + dera `1.8` + tolerancë `2.0`), `fillerWidthCm` në `0–20 cm`, kanati aktiv `widthCm - blindWidthCm - fillerWidthCm >= 25 cm`.
     - `BaseDiagonalCorner`: `85–100 cm` (`V-04`), plus paralajmërim `V-08` me `GolaProfile`.
     - `BaseCornerBiFold`: `85–95 cm` (`V-04`).
     - `BaseSpiceCabinet`: `15–30 cm` (`V-04`).
     - `DustbinCabinet`: vetëm `40 | 45 | 50 | 60 cm` (`V-04`).
   - V-06: Kufiri i madhësisë së payload-it (maksimum 1 MB). Mesazhi: `"Madhësia e payload-it kalon kufirin 1 MB."`
   - V-12: Pronësia e projektit (`projectId`). Mesazhi: `"Ky projectId nuk i përket sesionit aktiv."`
   - Ergonomia: Distanca midis lavamanit dhe pllakës së gatimit $\ge 60$ cm (`checkSinkCooktopErgonomics`). Përfshin butonin 'Fix'.
   - **Backsplash në L-Shape / U-Shape (`backsplashEngine.ts`):** Gjatësia e pllakës së murit nuk varet më nga karkasat e sipërme apo ura 21 cm, por llogaritet direkt nga Wall Datum Polylines ($L_A = \text{Muri}_A$, $L_B = \text{Muri}_B - t_{\text{backsplash}}$), duke krijuar bashkim hermetik 90° pa boshllëk. Lartësia mbulon saktësisht hapësirën nga banaku (`85.8 cm`) te kabinetet e sipërme (`145.8 cm`) ose deri në tavan.
   - **Kinematika e Kanatave të Qoshes & Distancieri (`validateCornerClearance`):**
     - Elementet fikse me `role: 'blind_filler' | 'corner_post'` kanë `canOpen: false`, `isOperable: false`, `openAngle = 0` dhe asnjë operacion `hinge_cup` në BOM.
     - `BaseCornerBiFold` përdor hierarki prind-fëmijë (`leaf1Pivot.add(leaf2Pivot)`).
     - Kur doreza nuk është `None` ose `GolaProfile`, distancieri minimal është `fillerWidthCm >= 5` (`50 mm`), përndryshe lëshohet paralajmërimi `DISTANCIER_QOSHE_PAMJAFTUESHEM`.

2. **Dollapi (`wardrobeValidation.ts`):**
   - Ergonomia e varëses: $\le 190$ cm. Mbështet `issue.applyFix` dhe `issue.fixLabel` për rregullimin me 1 klikim.
   - Kufijtë e gjerësisë, thellësisë, lartësisë, plinthit, topbox, dhe numrit të kanatave.

3. **Korridori (`hallwayValidation.ts`):**
   - Validimi i lartësisë së stolit (benchHeightCm 40–55 cm), lartësisë së varëses ($\le 190$ cm), dhe thellësisë së varëses. Mbështet `issue.applyFix` dhe `issue.fixLabel`.

4. **Linkage Pocket Door (`linkageDoorSolver.ts`):**
   - **Kufijtë strukturorë & të xhepit:** Në modalitetin `AUTO`, zgjidhet numri minimal i kanateve $N \in \{2, 3, 4\}$ që plotëson $550 \le W_p \le 1050\text{ mm}$ dhe (kur `hideFullyInPocket = true`) $W_p \le D_{\text{pocket}} - 25\text{ mm}$.
   - **Sinjalizimi i daljes (`protrusion > 0`):** Shfaq paralajmërim inxhinierik me thellësinë e nevojshme të xhepit (`Math.ceil(W_p + 25) mm`).
   - **Siguria Anti-Collision (`canCloseCoverDoor`):** Kanati mbulues prej druri *Pivot & Slide* kyçet dhe nuk mund të mbyllet derisa $openRatio \ge 0.99$ dhe $protrusion == 0$.
   - **Integriteti `SolvedLinkageSpec`:** Ngarkuesi C# (`LinkageDoorSpecLoader.Validate`) verifikon skemën `3dpanel.linkage.spec.v1`, njësinë `mm`, dhe `Kinematics.Count == N`.

---

<a id="ssot-06-bom-dhe-lista-e-prerjes"></a>

# 06. BOM dhe Lista e Prerjes

Data: 2026-11-21 | Versioni: `v2.7.0` | Burimi: `src/services/bomCalculator.ts`, `src/services/partSpecGenerator.ts`, `src/services/kitchenInteriorSpec.ts`, `src/services/linkageDoorSolver.ts`, `src/services/bomVectorPdf.ts`, `src/services/pdfExport.ts`, `src/services/panelLabelPdf.ts`, `src/services/svgVectorPdf.ts`

## Formulat e BOM dhe Pjesëve (PartSpecs)
- **Panelet (Melaminë 18mm / MDF):** Llogariten sipas dimensioneve të karkasës, dyerve, rafteve dhe sirtarëve (`partSpecGenerator.ts`, `wardrobeBom.ts`, `hallwayBom.ts`).
- **Kanti (Edge banding):** 2 mm për skajet e dukshme (frontale/top) dhe 0.4 mm për skajet e brendshme/fshehura.
- **Linkage Pocket Door (`generateLinkageBom`):** Llogarit profilet vertikale/horizontale `6063-T5` me prerje 45°, xhamin e temperuar `8mm` (`glassW × glassH`), shinën e tavanit me `N` kanale (`pitch 46mm`), amortizatorët (`2 × N`), rrotat anti-sway (`2 × N`), mekanizmin teleskopik (`N - 1`), shiritin `0-0` të dyshemesë, karkasën e xhepit dhe mekanizmin *Pivot & Slide*.
- **Paneli në kohë reale në ModuleInspector:** Shfaqet në kohë reale si tabelë me emrin e pjesës (`partName`), dimensionet në milimetra ($L \times G \times Th$), dhe sasinë (`quantity`) për modulin e selektuar.
- **Eksporti:**
  - **CSV** me mbrojtje ndaj *formula-injection* (përfshirë `exportLinkageBomToCsv`).
  - **PDF Tabelar Vektorial (BOM):** Përmes `bomVectorPdf.ts` (`jsPDF` + `jspdf-autotable` A4 Landscape me 0 rasterizim, në Kuzhinë, Dollap, Korridor & `LinkageDoor`; `html2pdf.js` është hequr plotësisht).
  - **Etiketat e Prodhimit me QR Code:** Përmes `panelLabelPdf.ts` (`QRCode.create` + `doc.rect` vektorial A4 Portrait `2 × 5 = 10` etiketa/faqe me koordinatë flete `Fleta #X · Pjesa #Y`, skemë 4-anësore kantimi dhe mbrojtje nga plani i skaduar).
  - **PDF Skematik Vektorial 2D:** Përmes `svgVectorPdf.ts` (`jsPDF` direkt në White Mode) dhe `nestingVectorPdf.ts` (A4 Landscape për fletët e prerjes).

---

## Specifikat e Përgjithësuara të Prodhimit & CNC (v2.4.0)

### 1. Qoshet e Reja, Prerjet CNC dhe Plinthi (`partSpecGenerator.ts` & `bomCalculator.ts`)
- **`BaseBlindCorner` (`90–120 cm`):** Emeton `Panel i Verbër (Blind)` (`blindWidthCm`), `Fashë Ndërmjetëse Qoshe (Filler)` (`fillerWidthCm`, default `4 cm`), `Derë Qoshe e Verbër` me gjerësi aktive $W_{\text{mm}} - \text{blindWidthMm} - \text{fillerWidthMm} - 4\text{ mm}$ (`406 mm` te `105 cm`), 1 raft dhe `Mentesha Këndore Blind 90°–95°`.
- **`BaseDiagonalCorner` (`85–100 cm`):** Emeton pllaka CNC 5-këndore (`Fund CNC Pesëkëndor 45°`, `Kornizë / Tavan CNC 45°`, `Raft CNC Pesëkëndor 45°`, `Banak`) me operacione eksplicite `cutout` (`lengthMm`/`widthMm` = $W_{\text{mm}} - D_{\text{mm}}$, `340×340 mm` te `90 cm`; rafti `322×322 mm`; banaku `302×302 mm`), `Derë Diagonale 45°` ($\text{diagSpan} = \sqrt{2}(W_{\text{mm}} - D_{\text{mm}}) - 36\text{ mm}$ = `445 mm` te `90 cm`), `Mentesha Këndore Blum 45°`, dhe `Plint 3-Pjesësh 45°` me gjatësi ballore $\sqrt{2} \cdot \max(100, W_{\text{mm}} - (D_{\text{mm}} - \text{setback}))$.
- **`BaseCornerBiFold` (`85–95 cm`):** Emeton pllaka CNC në formë L 90° (`Fund CNC Formë L 90°`, `Kornizë / Tavan CNC Formë L`, `Raft CNC Formë L 90°`, `Banak`) me prerje `W - D` (`340×340 mm` / banak `302×302 mm`), 2 `Dyer Bi-Fold L 90° (Palë)` ($W_{\text{mm}} - D_{\text{mm}} - 20\text{ mm}$ = `320 mm`), **plint 2-pjesësh në kënd 90°** (`quantity: 2`, $W_{\text{mm}} - D_{\text{mm}} + \text{setback}$ = `390 mm` me `miter_45`), `Mentesha Blum Clip-Top 165°–170°` + `Mentesha Bi-Fold 135°`, dhe **1 dorezë aktive** (`BUG-026`).
- **Gjerësia e Ekspozuar e Dorezave/Plinthit (`getExposedFrontWidthCm`):** `ProfileIncaso` (J-Pull) dhe `GolaProfile` llogariten mbi gjatësinë e ekspozuar të kanateve (`BaseBlindCorner`: `40.6 cm`; `BaseDiagonalCorner`: `48.1 cm`; `BaseCornerBiFold`: `2 × 32 cm = 64 cm`), ndërsa `plinthTotalCm` përdor gjatësinë reale të ekspozuar të plinthit për qoshet.

### 2. Tërheqësit Specialë, Sirtarët Asimetrikë & Lavamani
- **`BaseSpiceCabinet` (`15–30 cm`):** 0 rafte druri, 0 mentesha, `Front Erëzuesi Tërheqës`, plus `Shportë Metalike Erëzuesi (3 Kate)` dhe `Shina Teleskopike me Amortizim (Erëzues)`.
- **`DustbinCabinet` (`40 | 45 | 50 | 60 cm`):** 0 rafte, 0 mentesha, `Front Koshi Tërheqës` (`40kg`, `2× 16L | 20L`), plus `Mekanizëm Teleskopik Koshash (40kg Soft-Close)` dhe `2× Kosh Plastik Riciklimi (16L/20L)`.
- **`DrawerPack` (`BUG-024`):** Ndjek `getDrawerFrontLayouts` duke gjeneruar grupe të ndara prerjeje: `1+2` (`1 × 136 mm` sirtar i cekët + `2 × 286 mm` të thellë) dhe `1+1+2` (`2 × 136 mm` + `2 × 286 mm`).
- **`SinkUnit` (`BUG-025`):** Pa tavan të mbyllur (vetëm 2 traversa `100 mm`), fund melaminë me veshje `Pllakë Alumini Për Fund Lavamani`, dhe `Shpindë e Shkurtuar Hidraulike HDF 3mm` (`200 mm`) me prerje për sifon.

---

## Hierarkia e Përbërësve dhe Llogaritja për `CooktopUnit` (Varianti "Furrë + sirtar" / `oven_drawer`)

Për të ndihmuar zhvilluesit dhe arkitektët të kuptojnë strukturën e komponentëve dhe formulat e prodhimit për modulin e vatrës së gatimit me furrë të integruar, hierarkia paraqitet si më poshtë:

```text
CooktopUnit (Moduli Bazë - lartësia e paracaktuar 82 cm, plinthi 10 cm)
├── 1. Karkasa (Carcass & Base)
│   ├── Anësoret (Left / Right Panels): Lartësia e modulit (82 cm), Thellësia (56 cm), Trashësia (1.8 cm)
│   ├── Plinthi: Lartësia (10 cm), Mbështetje me thellësi 5 cm
│   └── Fundi i Karkasës: Trashësia 1.8 cm
├── 2. Nishë për Furrë (Oven Niche - 59.5 cm / ovenOpeningHeightCm)
│   ├── Paneli Mbështetës i Furrës (Oven Support Shelf): Me prerje ventilimi, i vendosur në ovenShelfBottomCm
│   └── Pajisja e Jashtme (Oven Appliance OVEN60 + Pllakë HOB): Lartësia nishë 59.5 cm, pa mentesha, jo prodhim
├── 3. Sirtari i Poshtëm (Shallow Drawer)
│   ├── Kaviteti i Brendshëm (drawerCavityHeightCm): ~8.9 cm (në lartësi totale 82 cm)
│   ├── Ballë Sirtari (Drawer Front): Lartësia e linjëzuar (~11.9 cm standard / ~10.3 cm Gola)
│   └── Shina Sirtari me Ventilim (Vented Drawer Slides): 1 palë, pa mentesha
└── 4. Doreza & Profili Gola
    └── Profil Gola U-Channel (nëse handle == 'GolaProfile') ose doreza standarde vetëm për sirtar
```

### Formulat Matematikore të Llogaritjes (`calculateCooktopOvenDrawerDimensions`)
- **Nisha e Furrës (`ovenOpeningHeightCm`):** Konstant prodhimi prej `59.5 cm`.
- **Panelet Mbështetëse & Karkasa (`enclosingPanelsThicknessCm`):** `1.8 cm × 2 = 3.6 cm` (Fundi i karkasës + Paneli mbështetës i furrës).
- **Lartësia Min. e Modulit (`minRequiredHeightCm`):** `plinthHeightCm + 59.5 + 3.6 + 6` (minimale 79.1 cm për plinth 10 cm).
- **Lartësia e Brendshme e Sirtarit (`internalDrawerHeightCm`):**
  $$\text{totalModuleHeightCm} - \text{plinthHeightCm} - 59.5 - 3.6$$
- **Lartësia e Ballit të Sirtarit (`drawerFrontHeightCm`):**
  $$\text{drawerFrontTopCm} - \text{drawerFrontBottomCm}$$
  *(Ku `drawerFrontTopCm` llogaritet nga `ovenNicheBottomCm` minus hapësirën e dorezës: `0.4 cm` për doreza standarde, `2.0 cm` për profil Gola).*

---

<a id="ssot-07-pamjet-2d-3d"></a>

# 07. Pamjet 2D/3D dhe Skena Kanonike

Data: 2026-11-23 | Versioni: `v2.11.0` | Burimi: `src/services/cad2dStandard.ts`, `src/components/cad/Cad2dPrimitives.tsx`, `src/components/preview/UnifiedHandlePreview3D.tsx`, `src/services/unifiedHandleGeometry.ts`, `src/components/SchematicView.tsx`, `src/services/schematicViewport.ts`, `src/services/svgVectorPdf.ts`, `src/components/ThreePerspectiveView.tsx`, `src/components/PreviewMode3D.tsx`, `src/components/SideSectionView.tsx`, `src/components/wardrobe/WardrobeSchematicView.tsx`, `src/components/wardrobe/WardrobeThreeView.tsx`, `src/components/hallway/HallwaySchematicView.tsx`, `src/components/hallway/HallwayPreviewMode3D.tsx`, `src/components/tvFurniture/`, `src/components/linkageDoor/`, `src/utils/webglImageExport.ts`, `src/utils/threeEdgedFaces.ts`

## Standardi Unik Inxhinierik CAD 2D (`CAD_2D_STANDARD` & `Cad2dPrimitives`)
- **Kontrata Qendrore (`src/services/cad2dStandard.ts`):** Përcakton konstantet fizike (`1.8 cm` pllakë, trashësi HDF e sinkronizuar me domain-in përmes `getCadHdfThicknessCm`: **`0.3 cm / 3 mm`** për Kuzhinën nga `rules.json`, dhe **`0.4 cm / 4 mm`** për Dollapin/Korridorin me tërheqje `14 mm`, plinth i tërhequr, rafte këpucësh `14°`, hapje kanatash `90°`), paletën e kontrastit të lartë të pajtueshme me White-Mode PDF, listën e shtresave të detyrueshme (`front`, `top`, `side`), funksionin `computeNonClippingSvgHeight` (garanton `y >= 0` pa prerje të kornizave/titujve edhe te lartësi `270 cm`), `computeDoorSwingArcPath`, dhe blueprint-in e gatshëm **`TV_FURNITURE_2D_BLUEPRINT`** për modulin e ardhshëm **`Mobilje TV`**.
- **Primitivët e Përbashkët SVG (`src/components/cad/Cad2dPrimitives.tsx`):** `<CadSvgDefs />`, `<CadModuleSideSelector />`, `<CadWallAndFloorDatum />`, `<CadDoorSwingPlan />`, `<CadSlidingRailPlan />`, `<CadDrawerBoxPlan />`, `<CadHangingRodPlan />`, `<CadHangingRodSideSection />`, dhe `<CadLegendStrip />` — me atribute inline dhe `data-print-fill` për eksport 100% vektorial.

## Pamjet 2D dhe Skicimi
- **SchematicView (Kuzhinë):** Pamja Ballore dhe Planimetria 2D në të tre krahët (`A`, `B`, `C`) me mure strukturore (`wallBrickHatch`), gjurmë plinthi, anësore `1.8 cm`, shpinë HDF `0.3 cm` (`3 mm` nga `rules.json`), harqe hapjeje `90°`, projeksione pull-out për sirtarë/erëzues/kosha, qoshe `Blind`/`Diagonal`/`Bi-Fold`, projeksion `35 cm` i të sipërmeve, dhe `<CadLegendStrip />`.
- **SideSectionView (Kuzhinë):** Prerje tërthore teknike me përzgjedhës klikues `<CadModuleSideSelector />` për çdo krah, kanal shpinde `3 mm` (`getCadHdfThicknessCm('kitchen')`), prerje të specializuara për `SinkUnit` (pa tavan, fund inox, sifon), `DrawerPack`, `BaseSpiceCabinet` (shportat), `DustbinCabinet`, dhe sirtarë të brendshëm.
- **WardrobeSchematicView (Dollap) & HallwaySchematicView (Korridor):** Planimetri me ndarës `1.8 cm`, shpinë HDF `0.4 cm` (`4 mm`), shufra varëse paralele me murin, harqe `90°` (`Hinged`), shina të shkallëzuara 2/3-katëshe (`Sliding`), rafte/këpucë/sirtarë + `<CadLegendStrip />`, si dhe Prerje Anësore pa prerje (`y >= 0`) me `<CadModuleSideSelector />`, shufër rrethore me siluetë varëseje, rafte me pina, rafte këpucësh `14°`, `TopBox` me raft të brendshëm (`>= 45 cm`), dhe seksione kompozite (`TvTower`, `BedBridge`, `Desk`/`Vanity`).
- **LinkageDoorSchematicView:** Katër modalitete: `Kombinuar`, `Planimetri (Top)`, `Ballore (Elevation)` dhe **`Prerje Tërthore (Section)`** — prerja e 4-të shfaq tavanin e hijeëzuar, kutinë e shinës `50 mm Recess` me amortizatorët, profilin `40 mm` të aluminit me xhamin `8 mm` në çdo shinë (`N × 46 mm` me `solution.trackPitch`), rrotat `12 mm` anti-sway, xhepin `18 mm` dhe kanatin mbulues, plus `<CadLegendStrip />`.
- **Shkallëzimi Proporcional (`schematicViewport.ts`):** Llogarit lartësinë dysheme-tavan bazuar direkt në `ceilingHeightCm` (`computeSchematicElevationHeightCm` / `computeSchematicViewportScale`) me `ResizeObserver` në `SchematicView` dhe `SideSectionView`, duke ruajtur `viewBox` kanonik për eksportin PDF.
- **Eksporti Vektorial 2D PDF (`svgVectorPdf.ts`):** Konverton skicat SVG në PDF vektoriale A4 Landscape (White Mode me `jsPDF`) në Kuzhinë, Dollap, Korridor dhe Linkage Pocket Door (përfshirë eksportin offscreen kur përdoruesi është në pamjen 3D).

## Pamja 3D (Three.js) & Preview Mode Unifikuar
- **ThreePerspectiveView, UnifiedHandlePreview3D, PreviewMode3D, WardrobeThreeView, HallwayThreeView, HallwayPreviewMode3D & LinkageDoorThreeView:** Përdorin Three.js me ndriçim 3-point, `RoomEnvironment`, kontrolle `Ambient` (`20%–250%`) dhe **`Edged Faces`** (`src/utils/threeEdgedFaces.ts`) në të gjitha modulet.
- **UnifiedHandlePreview3D & Gjeometritë PBR (`src/services/unifiedHandleGeometry.ts`):** Komponent i ripërdorshëm me kamerë të dedikuar `'handles'` ("Afër Dorezave"), kontroll kufijsh në hapësirën lokale (`validateHandleWithinPanelBounds`), shirit përmbledhës (`Gjithsej doreza` dhe `outOfBoundsCount`), dhe 10 stile dorezash PBR (`Knob`, `LinearBar`, `LongVerticalBar`, `RingPull`, `HalfMoon`, `Butterfly`, `ProfileIncaso`, `GolaProfile`, `FingerPull`, `flush_handle`). Mbështetet në të 5 modulet (Kuzhinë, Korridor, Dollap, Mobilje TV, Dyer me Xhep).
- **Gjeometritë Speciale & Pariteti 3D (`ThreePerspectiveView` & `PreviewMode3D`):** Pllaka poligonale CNC (`THREE.Shape` + `ExtrudeGeometry` dhe `addPolygonSlabWire`) për `BaseDiagonalCorner` (pentagonal) dhe `BaseCornerBiFold` (formë L), pozicionim lokal i saktë i dorezave (`baseRotY` + `localInPivot` duke garantuar `outOfBoundsCount === 0`), shportë metalike 3-katëshe (`BaseSpiceCabinet`), kosha të dyfishtë (`DustbinCabinet`), dhe `SinkUnit` pa tavan me veshje alumini `inoxMat` në fund.
- **Eksporti HD PNG Transparent (`webglImageExport.ts`):** Renderon sinkronisht 1920px me `alpha: true` dhe `runWithoutSelectionHighlight()` duke çzgjedhur automatikisht modulin aktiv (për integrim të pastër në AI Image-to-Image).

---

<a id="ssot-08-ura-me-3dsmax"></a>

# 08. Ura me 3ds Max & Serveri MCP

Data: 2026-12-01 | Versioni: `v3.1.0` | Burimi: `src/services/maxBridge.ts`, `server/mcp/`, `src/bridge/mcpClientBridge.ts`, `src/services/projectBuildRequest.ts`, `src/services/kitchenBuildRequest.ts`, `src/services/tvFurniturePayload.ts`, `src/components/BridgeConsoleModal.tsx`, `src/services/linkageDoorSolver.ts`

## 1. Protokolli i Komunikimit WebView2 (`3dpanel.msg.v2`)
- **Skema e Kërkesës (Request Schema):** `BRIDGE_SCHEMA_REQ = '3dpanel.msg.v2'` (`src/services/maxBridge.ts` & `src/services/kitchenBuildRequest.ts` me 18 `BaseModuleType` të katalogut `2026.11.1`).
- **Skema e Përgjigjes (Response Schema):** `BRIDGE_SCHEMA_RES = '3dpanel.res.v2'` (`src/services/maxBridge.ts`).
- **Origjina e Pritur:** `EXPECTED_ORIGIN = '3dpanel.local'`.
- **Veprimet e Urës (`BridgeAction`) `[IMPLEMENTED]`:**
  - `'HELLO'` (`supportedVerticals: ['kitchen', 'wardrobe', 'hallway', 'tvFurniture', 'linkageDoor']`, `supportsUnifiedProject: true`, `coordinateMapping: '(xMm, -zMm, yMm)'`, `units: 'cm/mm'`)
  - `'VALIDATE_KITCHEN'`
  - `'BUILD_KITCHEN'`
  - `'BUILD_WARDROBE'`
  - `'BUILD_HALLWAY'`
  - `'BUILD_TV_FURNITURE'`
  - `'BUILD_LINKAGE_DOOR'`
  - `'BUILD_PROJECT'` (**`[IMPLEMENTED]`**): Eksport në bllok (`3dpanel.project.build.v1`, `units: 'mm'`, `determinant: 1`) i `ProjectDocument` (`1:N`) për të 5 vertikalet përmes `buildProjectPayload` (`src/services/projectBuildRequest.ts`).
  - `'EXPORT_BOM'`
  - `'CANCEL'`
- **Gjendjet e Urës (`BridgeState`):** `'RECEIVED' | 'ACCEPTED' | 'BUILDING' | 'DONE' | 'FAILED' | 'REJECTED'`.
- **Idempotenca:** Kontrolli përmes `seenRequests.has(requestId)` parandalon ridërtimin e të njëjtit `requestId`.
- **Transporti & FIFO:** Përdor `window.chrome.webview.postMessage` me queue FIFO dhe timeout default `30000 ms`.
- **Trajtimi i Gabimeve:** Klasa `BridgeError` kap gabimet e urës me kode specifike (`BridgeErrorCode`).

## 2. Konvertimi i Koordinatave `Y-up` ⇄ `Z-up` & Njësive (`cm → mm`)
- `kitchenBuildRequest.ts`, Dollapi (`wardrobePayload.ts`), Korridori (`hallwayPayload.ts`), Mobiljet TV (`tvFurniturePayload.ts`) dhe motori arkitekturor LRGX serializojnë përmasat në **`cm`** (`"units": "cm"`), ndërsa `LinkageDoor` operon në **`mm`**.
- Gjatë konvertimit për 3ds Max, shkallëzimi `cm → mm` (`× 10`) aplikohet **para** mapimit të boshteve (`xMm = xCm * 10`, `yMm = yCm * 10`, `zMm = zCm * 10`).
- **Rregulli i Prerë *Right-Handed* ($\det = +1$, pa pasqyrim):**
  $$(\text{Max.X},\ \text{Max.Y},\ \text{Max.Z}) = (\text{xMm},\ -\text{zMm},\ \text{yMm})$$
  `wardrobePayload.ts`, `hallwayPayload.ts` dhe `tvFurniturePayload.ts` i konvertojnë të gjitha `boundsCm`, `openBoundsCm` dhe `hingePivotCm` në hapësirën kanonike Z-up (`coordinateSystem: '3dsMax_Zup_RightHanded'`, `determinant: 1`), kështu frontet e Krahut A drejtohen drejt **`-Max.Y`**, Krahu B (`+90°`) shtrihet drejt `-Max.Y` duke shikuar `+Max.X` dhe Krahu C (`-90°`) shtrihet drejt `-Max.Y` duke shikuar `-Max.X`.

## 3. Transferimi i Stadit Hapur/Mbyllur (`openState` / `viewportState`) & Gjeometria e Veçantë
- Gjendjet e kanatave dhe sirtarëve (`doorsOpen`, `doorsHidden`, `openAngleDeg`, `openRotXDeg`, `pullOutMm`, `slideOffsetMm`) transmetohen automatikisht në payload-et e ndërtimit drejt 3ds Max:
  - Kanatat rrotulluese eksportojnë këndin real të hapjes dhe `hingePivotCm` në `-Max.Y`.
  - Sirtarët eksportojnë zhvendosjen e tërheqjes dhe `openBoundsCm` të zhvendosura drejt frontit (`-Max.Y`).
  - `OpenTower` me `hasCurvedEnd: true` (`wardrobePayload.ts`) serializohet me `shape: 'curved'` + `curvedGeometry` (`radiusCm`, `curveSegments: 16`, `contourPointsCm`, `arcPointsCm`) dhe `_ShtyllaKendore` (pa `_AnaDjathtas`).
  - Dyer me xhep (`generateMaxScriptEmitter` në `linkageDoorSolver.ts`) gjenerojnë xhepin me zgavër 5-paneleshe `18mm` + ndarës, 4 profile `20×40mm` + xham `8mm`, rrota anti-sway, amortizatorë, shirit dyshemeje, dorezë të inkasuar dhe kinematikën 3-aksëshe **Pivot & Slide** (`X_Position`, `Y_Position`, `Z_Rotation`) për `LinkageSystem_CoverDoor`.

## 4. Receta e Ndërtesës LRGX dhe Placements `1:N` (`encodeLrgxRecipePayload`)
- `encodeLrgxRecipePayload(settings, placements)` serializon strukturën e plotë shumëkatëshe LRGX në JSON Schema v3/v4 (`engine_version: "0.6"`, `units: "cm"`):
  - Konturi i jashtëm poligonal, muret ndarëse të brendshme (`interiorWalls`) dhe dhomat/zonat funksionale (`rooms: LrgxRoomZone[]`).
  - Timpanët trekëndorë të çatisë Gable (`gableEndWalls`: `LRGX_GableEnds_1..2`) dhe pllaka e sipërme (`topSlab`: `LRGX_TopSlab`) nga burimi i unifikuar `lrgxMath.ts`.
  - Të gjitha fushat Schema v4 në `params` (`entranceSteps`, `entryDrop`, `entryCount`, `entryTread`, `entryMargin`, `entryLanding`, `autoTerraces`, `terraceRail`, `postSpacing`, `infillSpacing`, `levelsJSON`, `terracesJSON`) dhe skripti plotësues `generateLrgxMaxScriptEmitter`.
  - Pozicionimet `modulePlacements` të të gjitha mobiljeve të ndërlidhura me katin, dhomën, murin W# dhe offset-in cm.

## 5. Serveri Lokal MCP (`3dpanel-mcp` — 20 Mjete)
- Serveri ekzekutohet lokalisht mbi WebSocket (`ws://127.0.0.1:3945`, aplikacioni hapet me `?mcp=true`) ose stdio, duke mundësuar lidhjen me AI agjentë (Cursor, Claude Desktop, Antigravity):
  - **Scene (5):** `get_scene_summary`, `capture_viewport`, `clear_scene`, `load_preset`, `sync_to_3dsmax`.
  - **Cabinetry (4):** `list_modules`, `add_module`, `update_module`, `delete_module`.
  - **Production (3):** `get_bom`, `get_nesting_layout`, `export_pdf`.
  - **Quoting (3):** `get_cost_breakdown`, `get_quote`, `update_margins`.
  - **Building (5):** `building_set_outline`, `building_update_params`, `building_manage_room`, `assign_module_to_room`, `building_get_state`.

---

<a id="ssot-09-sistemi-ui-ux"></a>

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

---

<a id="ssot-10-katalogu-i-vecorive"></a>

# 10. Katalogu i Veçorive dhe Statusi

Data: 2026-12-01 | Versioni: `v3.1.0` | Burimi: `src/`, `server/mcp/`, `tests/`

| Veçoria | Statusi | Skedarët Kryesorë | Testet |
| :--- | :--- | :--- | :--- |
| Moduli i Kuzhinës (Straight, LShape, UShape, Tall Datum / `mod.heightCm`, 18 `BaseModuleType`) | E IMPLEMENTUAR | `src/App.tsx`, `src/config/catalog.json`, `src/components/SchematicView.tsx`, `src/services/schematicViewport.ts`, `src/services/bomCalculator.ts` | `tests/app.test.tsx`, `tests/specV2.test.tsx` |
| Zgjerimi Parametrik i Rreshtit (`CabinetRun Stretch: Auto vs Fixed` & `Auto-Fill` i Murit, 1-step Undo) | E IMPLEMENTUAR | `src/types/kitchen.ts`, `src/services/kitchenAutoFill.ts`, `src/components/ModuleInspector.tsx`, `src/components/ModuleTimeline.tsx`, `src/App.tsx` | `tests/autoFill.test.tsx` |
| Qoshet CNC & Tërheqësit Specialë (`BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`, `BaseSpiceCabinet`, `DustbinCabinet`) | E IMPLEMENTUAR | `src/types/kitchen.ts`, `src/services/kitchenValidation.ts`, `src/services/partSpecGenerator.ts`, `src/services/bomCalculator.ts`, `src/components/PreviewMode3D.tsx` | `tests/parity.test.tsx`, `tests/specV2.test.tsx` |
| Pariteti `DrawerPack` (`1+2`/`1+1+2`), `SinkUnit` (pa tavan + alumin) & `BaseCornerBiFold` (1 dorezë + 135°) | E IMPLEMENTUAR | `src/services/partSpecGenerator.ts`, `src/services/kitchenInteriorSpec.ts`, `src/services/bomCalculator.ts`, `src/components/ModuleInspector.tsx` | `tests/parity.test.tsx` |
| CooktopUnit Varianti "Furrë + sirtar" (59.5 cm nishë) | E IMPLEMENTUAR | `src/services/kitchenInteriorSpec.ts`, `src/services/ovenPlaceholder3D.ts`, `src/App.tsx` | `tests/parity.test.tsx` |
| Standardi Unik CAD 2D (`0.3cm`/`0.4cm` HDF) & `Edged Faces`/`Ambient` në pamjet 3D | E IMPLEMENTUAR | `src/services/cad2dStandard.ts`, `src/components/cad/Cad2dPrimitives.tsx`, `src/utils/threeEdgedFaces.ts` | `tests/cad2dStandard.test.tsx`, `tests/wardrobe.test.tsx`, `tests/hallway.test.tsx`, `tests/tvFurniture.test.tsx` |
| Vizualizimi 2D i Shiritave LED në `SchematicView` (vija të verdha të zbehta në ballinë & planimetri, legjendë CAD) | E IMPLEMENTUAR | `src/components/SchematicView.tsx`, `src/components/cad/Cad2dPrimitives.tsx`, `src/services/svgVectorPdf.ts` | `tests/cad2dStandard.test.tsx`, `tests/app.test.tsx` |
| 2D Sheet Nesting, `CuttablePanelPart` & Eksport Vektorial PDF (`jsPDF`) | E IMPLEMENTUAR | `src/types/cutList.ts`, `src/types/nesting.ts`, `src/services/cutListAdapter.ts`, `src/services/sheetNestingEngine.ts`, `src/components/bom/NestingViewer.tsx`, `src/services/nestingVectorPdf.ts` | `tests/nesting.test.tsx`, `tests/tvFurniture.test.tsx` |
| Etiketat e Prodhimit QR (`10/faqe`) & Unifikimi Vektorial BOM PDF (`jsPDF` + `autoTable`, pa `html2pdf.js`) | E IMPLEMENTUAR | `src/services/panelLabelPdf.ts`, `src/services/bomVectorPdf.ts`, `src/services/pdfExport.ts`, `src/services/wardrobeBom.ts`, `src/services/hallwayBom.ts`, `src/services/tvFurnitureBom.ts` | `tests/labelsAndPdf.test.tsx`, `tests/tvFurniture.test.tsx` |
| Moduli i Dollapit (Wardrobe v2, bays, topRows, composites) | E IMPLEMENTUAR | `src/types/wardrobe.ts`, `src/components/wardrobe/`, `src/services/wardrobeBom.ts` | `tests/wardrobe.test.tsx`, `tests/specV2.test.tsx` |
| Moduli i Garderobës së Korridorit | E IMPLEMENTUAR | `src/types/hallway.ts`, `src/components/hallway/`, `src/services/hallwayBom.ts` | `tests/hallway.test.tsx` |
| Moduli i 5-të: Mobilje TV (`Living Room TV Wall Unit`, `TV_FURNITURE_2D_BLUEPRINT`, listela, VESA/LED, 3D + Nesting/QR) | E IMPLEMENTUAR | `src/types/tvFurniture.ts`, `src/config/tvFurniturePresets.ts`, `src/services/tvFurniture*.ts`, `src/components/tvFurniture/` | `tests/tvFurniture.test.tsx` |
| Moduli Dyer me Xhep (`Linkage Pocket Door` 6063-T5, Pivot & Slide) | E IMPLEMENTUAR | `src/types/linkageDoor.ts`, `src/services/linkageDoorSolver.ts`, `src/components/linkageDoor/` | `tests/linkageDoor.test.tsx` |
| Kontrata SSOT `SolvedLinkageSpec` (`3dpanel.linkage.spec.v1`) & C# Consumer | E IMPLEMENTUAR | `src/types/linkageDoor.ts`, `src/services/linkageDoorSolver.ts`, `LinkageDoorWorkspace.tsx` | `tests/linkageDoor.test.tsx` |
| Moduli i Pavarur `BuildingWorkspace` & Motori `LRGX` Multi-Room (`1:N`, muret ndarëse, dhomat `RoomZone`, çatia Hip, shkallët, `RoomPlacementBar`) | E IMPLEMENTUAR | `src/context/LrgxBuildingContext.tsx`, `src/components/lrgx/`, `src/services/lrgxWallSnap.ts`, `src/services/lrgxMath.ts` | `tests/lrgxMultiRoom.test.tsx`, `tests/lrgxSprint3.test.tsx`, `tests/lrgxBuilding3d.test.ts`, `tests/lrgxMath.test.ts` |
| Serveri Lokal MCP `3dpanel-mcp` (20 mjete, protocol JSON-RPC, WebSocket 3945, `?mcp=true`) | E IMPLEMENTUAR | `server/mcp/protocol.ts`, `server/mcp/index.ts`, `server/mcp/stdio.ts`, `src/bridge/mcpClientBridge.ts` | `tests/mcpProtocol.test.ts`, `tests/mcpServer.test.ts`, `tests/mcpClientBridge.test.ts` |
| Standardi 4-Zonal UI/UX (`UnifiedTopHeaderBar`, `UnifiedViewportHUD`, `UnifiedFooterBar`) & `OnboardingTour` | E IMPLEMENTUAR | `src/components/shared/`, `src/components/tour/OnboardingTour.tsx`, `src/hooks/useUserGuideShortcut.ts` | `tests/uiComponents.test.tsx` |
| Kontrolli i Kamerës 3D (FOV 20°–85°), Fullscreen 4K & 12 Presete AI Render Prompt | E IMPLEMENTUAR | `src/components/shared/UnifiedViewportHUD.tsx`, `src/services/aiRenderPromptGenerator.ts`, `src/components/preview/AiPromptExportModal.tsx`, `src/hooks/useViewportFullscreen.ts` | `tests/aiPromptExport.test.tsx` |
| Transferimi i Stadit Hapur/Mbyllur/Fshehur (`openState` / `viewportState`) drejt 3ds Max | E IMPLEMENTUAR | `src/services/maxBridge.ts`, `src/services/kitchenBuildRequest.ts`, `src/services/wardrobePayload.ts`, `src/services/hallwayPayload.ts`, `src/services/tvFurniturePayload.ts` | `tests/viewportParityAndStateTransfer.test.tsx` |
| Eksport Vektorial 2D White Mode PDF & Eksport BOM PDF/CSV | E IMPLEMENTUAR | `src/services/svgVectorPdf.ts`, `src/services/bomVectorPdf.ts`, `src/services/pdfExport.ts` | `tests/app.test.tsx`, `tests/labelsAndPdf.test.tsx`, `tests/tvFurniture.test.tsx`, `tests/linkageDoor.test.tsx` |
| Eksport 3D PNG HD Transparent & Deselect (`Çzgjidh` / `Escape`) | E IMPLEMENTUAR | `src/utils/webglImageExport.ts`, `src/utils/webglUtils.ts`, `src/components/ErrorBoundary.tsx` | `tests/stability.test.tsx` |
| Ura WebView2 me 3ds Max (`3dpanel.msg.v2`: Kuzhinë, Dollap, Korridor, Mobilje TV, LinkageDoor, `BUILD_PROJECT`, LRGX Recipe) | E IMPLEMENTUAR | `src/services/maxBridge.ts`, `src/services/projectBuildRequest.ts`, `src/services/kitchenBuildRequest.ts`, `src/services/tvFurniturePayload.ts`, `src/components/BridgeConsoleModal.tsx` | `tests/app.test.tsx`, `tests/specV2.test.tsx`, `tests/tvFurniture.test.tsx`, `tests/projectDocument.test.tsx` |
| Skena e Unifikuar `ProjectDocument` (`1:N` mbi IndexedDB + Fallback) & Nesting/QR i Kombinuar | E IMPLEMENTUAR | `src/types/projectDocument.ts`, `src/services/projectDocumentStorage.ts`, `src/services/projectBuildRequest.ts`, `src/components/project/ProjectDocumentModal.tsx`, `ModuleLauncherHome.tsx`, `App.tsx` | `tests/projectDocument.test.tsx` |
| Miratimi dhe Kyçja e Projektit (`lockedAt`, `revision`, `IProjectRepository`) | E IMPLEMENTUAR | `src/services/projectRepository.ts`, `src/components/project/ProjectDocumentModal.tsx` | `tests/commercialUi.test.tsx` |
| Cilësimet e Studios & Fabrikës (`StudioProfile`, `FactoryProfile`, `CustomBoardMaterial`, Menaxheri i Material Presets, Kerf/Trim) | E IMPLEMENTUAR | `src/services/studioStorage.ts`, `src/services/factoryStorage.ts`, `src/components/settings/StudioAndFactorySettingsModal.tsx` | `tests/costingAndFactory.test.tsx`, `tests/commercialUi.test.tsx` |
| Motori i Kostos & Preventivit Komercial (`CostingEngine`, Marzhi %, TVSH, Kosto e Brendshme vs Preventiv Klienti) | E IMPLEMENTUAR | `src/services/costingEngine.ts`, `src/components/bom/CostingAndQuotePanel.tsx` | `tests/costingAndFactory.test.tsx`, `tests/commercialUi.test.tsx` |
| Preventiv Vektorial PDF me Branding të Studios (`quoteVectorPdf.ts`, pa marzh të brendshëm) & Eksport XLSX (3 fletë) | E IMPLEMENTUAR | `src/services/quoteVectorPdf.ts`, `src/services/excelExport.ts`, `src/services/pdfBranding.ts`, `src/services/entitlements.ts` | `tests/costingAndFactory.test.tsx`, `tests/commercialUi.test.tsx` |
| Paneli BOM në kohë reale & Auto-Fix Ergonomia ($\le 190\text{ cm}$ / $\ge 60\text{ cm}$ / TV) | E IMPLEMENTUAR | `src/components/ModuleInspector.tsx`, `src/components/tvFurniture/TvFurnitureInspector.tsx`, `src/services/partSpecGenerator.ts` | `tests/app.test.tsx`, `tests/wardrobe.test.tsx`, `tests/tvFurniture.test.tsx` |
| Unifikimi i Dorezave 3D (`UnifiedHandlePreview3D`, 10 stile PBR + flush_handle, kamerë e dedikuar dhe kontroll kufijsh) | E IMPLEMENTUAR | `src/types/handlePreview.ts`, `src/services/unifiedHandleGeometry.ts`, `src/components/preview/UnifiedHandlePreview3D.tsx`, `src/components/hallway/HallwayPreviewMode3D.tsx`, `src/components/tvFurniture/`, `src/components/wardrobe/`, `src/components/linkageDoor/` | `tests/unifiedHandlePreview.test.tsx` |

---

<a id="ssot-11-recetat-e-zgjerimit"></a>

# 11. Recetat e Zgjerimit

Data: 2026-11-21 | Versioni: `v2.8.5` | Burimi: `src/`

## 1. Shtimi i një lloji të ri moduli kuzhine
- **Skedarët e prekur:** `src/config/catalog.json`, `src/types/kitchen.ts`, `src/services/kitchenInteriorSpec.ts`, `src/services/partSpecGenerator.ts`, `src/services/bomCalculator.ts`, `src/services/kitchenValidation.ts`, `src/components/ModuleInspector.tsx`, `SchematicView.tsx`, `ThreePerspectiveView.tsx`, `PreviewMode3D.tsx`.
- **Hapat:** Shto hyrjen te `catalog.json`, tipin te `BaseModuleType` / `ModuleTypeIdV2`, përditëso `BASE_MODULE_METAS`, shto specifikën e brendësisë (`kitchenInteriorSpec.ts`), logjikën e prerjes (`partSpecGenerator.ts`), rregullat (`kitchenValidation.ts`), gjeometrinë 2D/3D, dhe verifiko paritetin te `tests/parity.test.tsx` & `tests/specV2.test.tsx`.

## 2. Shtimi i një lloji të ri moduli dollapi (Wardrobe)
- **Skedarët e prekur:** `src/types/wardrobe.ts`, `src/services/wardrobeBom.ts`, `src/components/wardrobe/WardrobeInspector.tsx`.
- **Hapat:** Përditëso `WardrobeModulePresetKind`, shto trajtimin te llogaritja e BOM dhe workspace. Shto test te `tests/wardrobe.test.tsx`.

## 3. Shtimi i një lloji të ri moduli korridori (Hallway)
- **Skedarët e prekur:** `src/types/hallway.ts`, `src/services/hallwayBom.ts`, `src/components/hallway/HallwayInspector.tsx`.
- **Hapat:** Përditëso tipet e hallway, shto logjikën e BOM dhe shto test te `tests/hallway.test.tsx`.

## 4. Zgjerimi i `Linkage Pocket Door` (Dyer me Xhep)
- **Skedarët e prekur:** `src/types/linkageDoor.ts`, `src/services/linkageDoorSolver.ts`, `src/components/linkageDoor/`.
- **Hapat:** Përditëso `SYSTEM_CONSTANTS` / `solveLinkageSystem` në TypeScript, ruaj pajtueshmërinë me kontratën `SolvedLinkageSpec` (`3dpanel.linkage.spec.v1`) pa dubluar formulat në C#, dhe shto teste regresioni në `tests/linkageDoor.test.tsx`.

## 5. Shtimi i një materiali të ri
- **Skedarët e prekur:** `src/types/kitchen.ts`, `src/components/ModuleInspector.tsx`.
- **Hapat:** Shto çelësin te `CabinetMaterial` dhe meta-të dhënat te `CABINET_MATERIALS`. Shto test validimi te `tests/app.test.tsx`.

## 6. Shtimi i një doreze të re
- **Skedarët e prekur:** `src/types/kitchen.ts` (ose `wardrobe.ts`), `src/components/ModuleInspector.tsx`.
- **Hapat:** Shto çelësin te `HandleType` / `WardrobeHandleType` dhe meta-të dhënat te `HANDLE_METAS`.

## 7. Shtimi i një stili të ri kanate (DoorStyle)
- **Skedarët e prekur:** `src/types/kitchen.ts` ose `src/types/wardrobe.ts`, `src/components/ThreePerspectiveView.tsx`.
- **Hapat:** Shto tipin te `DoorStyle` / `WardrobeDoorStyle`, shto renderimin 3D në Three.js dhe shto testin përkatës.

## 8. Shtimi i një rregulli të ri validimi
- **Skedarët e prekur:** `src/services/kitchenValidation.ts` (ose `wardrobeValidation.ts` / `hallwayValidation.ts`).
- **Hapat:** Shto kodin e rregullit (p.sh. `V-15`), mesazhin në shqip, dhe testin unitar te `tests/specV2.test.tsx`.

## 9. Shtimi i një pjese të re BOM / PartSpec
- **Skedarët e prekur:** `src/services/partSpecGenerator.ts`, `src/services/wardrobeBom.ts`, `src/services/linkageDoorSolver.ts`.
- **Hapat:** Shto gjenerimin e pjesës në funksionin e përllogaritjes dhe shto testin përkatës të BOM.

## 10. Shtimi i një veprimi të ri ure (BridgeAction)
- **Skedarët e prekur:** `src/services/maxBridge.ts`, `src/components/BridgeConsoleModal.tsx`.
- **Hapat:** Shto aksionin te `BridgeAction` union dhe shto trajtimin e mesazhit në klient/host.

## 11. Shtimi i një preseti të ri
- **Skedarët e prekur:** `src/config/referenceScenarios.ts`, `src/config/wardrobePresets.ts`, `src/config/hallwayPresets.ts`, `src/components/linkageDoor/LinkageDoorWorkspace.tsx`.
- **Hapat:** Shto konfigurimin e presetit, sinkronizo tekstin e kartës me solver-in, dhe shto testin përkatës.

## 12. Shtimi i një ekrani të ri në Home / Launcher
- **Skedarët e prekur:** `src/components/ModuleLauncherHome.tsx`, `src/App.tsx`.
- **Hapat:** Shto butonin e modulit te launcher-i dhe shto navigimin/workspace-in përkatës te `App.tsx`.

## 13. Standardi i Detyrueshëm CAD 2D për Module të Reja (zbatuar te `Mobilje TV` `v2.8.5`)
- **Skedarët referencë:** `src/services/cad2dStandard.ts` (`CAD_2D_STANDARD`, `TV_FURNITURE_2D_BLUEPRINT`), `src/components/cad/Cad2dPrimitives.tsx`, `src/components/tvFurniture/TvFurnitureSchematicView.tsx`, `src/services/svgVectorPdf.ts`.
- **Checklist i Paritetit 2D për çdo modul të ri (dhe i verifikuar te `tests/tvFurniture.test.tsx`):**
  1. **Pamja Ballore (`front`):** Dyshemeja `±0.00 cm`, tavani `roomHeightCm`, karkasa `1.8 cm` me ndarës/rafte/sirtarë, kalim `X-Ray Brendësia` ↔ `Pamje me Dyer`, dhe për `Mobilje TV`: lowboard-i `45 cm` me grommet kabllosh, paneli akustik prapa TV me shirit LED, silueta e ekranit (`55"/65"/75"`) në lartësi ergonomike `~105 cm`, dhe vitrinat anësore me rafte xhami.
  2. **Pamja nga Lart (`top`):** `<CadSvgDefs />`, muri me `wallBrickHatch`, anësoret `1.8 cm`, shpina HDF `0.4 cm`, `<CadDoorSwingPlan />` (`90°`) ose `<CadDrawerBoxPlan />` (pull-out me vija të ndërprera), projektimi `35 cm` i dollapëve të sipërm mbi konzolën `45 cm`, dhe `<CadLegendStrip />` brenda kanvasit SVG.
  3. **Pamja Anësore (`side`):** Llogarit lartësinë pa prerje me `computeNonClippingSvgHeight`, rendit `<CadModuleSideSelector />` sipër vijës së tavanit (`y >= 0`), përdor `<CadWallAndFloorDatum />`, dhe për `Mobilje TV` vizato prerjen e konzolës `45 cm`, panelin akustik + kllapën VESA + ekranin TV + aureolën LED dhe dollapët e sipërm `35 cm` me vizore lartësie.
  4. **Eksporti Vektorial PDF:** Të gjitha format me mbushje të errët duhet të përdorin ngjyra nga `PRINT_SHAPE_FILL_MAP` ose atributin `data-print-fill` për White-Mode PDF dhe të testohen te `tests/cad2dStandard.test.tsx`.

---

<a id="ssot-12-testimi-dhe-cilesia"></a>

# 12. Testimi dhe Cilësia

Data: 2026-12-01 | Versioni: `v3.1.0` | Burimi: `tests/`, `package.json`, `vite.config.ts`

## Gjendja e Ekzekutimit dhe Mjedisit
- **Menaxheri i Paketave & Varësitë:** `package.json` deklaron në mënyrë eksplicite `jspdf` (`^4.2.1`), `jspdf-autotable`, `exceljs`, `qrcode` (+ `@types/qrcode`), `three`, `react` 19 dhe `lucide-react` (`html2pdf.js` është hequr plotësisht). Lockfile-i i repos është `bun.lock` (me përputhshmëri me `npm install`).
- **TypeScript (`tsc --noEmit`) & Lint:** Verifikimi i tipeve me `tsc --noEmit` dhe `npm run lint` kalojnë pastër me **0 gabime**.
- **Ndarja e Chunks në Vite (`vite.config.ts`):** Bundle-i ndahet në `vendor-three`, `vendor-pdf` (`jspdf`, `jspdf-autotable`, `qrcode`), `vendor-excel` (`exceljs`), `vendor-icons` dhe `vendor-react`, duke garantuar ngarkim të shpejtë të pavarur.
- **Paralajmërimi WebGL në Teste (`BUG-014`):** `THREE.WebGLRenderer: Error creating WebGL context` shfaqet në stderr gjatë ekzekutimit headless në JSDOM (sepse JSDOM nuk ofron WebGL kontekst të plotë), por izolohet me siguri nga `useWebglGuard` / `ErrorBoundary` dhe nuk pengon kalimin e testeve. Pastrimi i plotë me `disposeThreeSubtree()` shmang rrjedhjet e memories (VRAM leak).
- **Protokolli MCP & Inspektimi Live:** Serveri `3dpanel-mcp` (20 mjete në portën `3945`) testohet me teste të automatizuara protokollare dhe lejon vërtetim vizual live përmes `capture_viewport`.
- **Rezultatet e Verifikimit:** **413/413 teste në 32 skedarë** kalojnë 100% me Vitest:
  - `app.test.tsx` (41): Undo/Redo, eksport PDF/BOM, navigim Home 3×2, presete, kanata hapur/mbyllur, panele të palosshme, eksport 2D White Mode.
  - `specV2.test.tsx` (26): Specifikimet PartSpec v2, katalogu, qoshet, distancat e qarkullimit të ishullit (walkway clearance >= 90cm).
  - `lrgxMath.test.ts` (26): Gjeometria e konturit LRGX, poligonet, llogaritja e mureve dhe niveleve.
  - `mcpProtocol.test.ts` (22): Skemat dhe veprimet e 20 mjeteve MCP në 5 grupe funksionale.
  - `nesting.test.tsx` (21): Motori 2D Guillotine Bin-Packing, fletët, grain lock, trim, kerf, offcuts.
  - `v3Presets.test.ts` (20): Presetet industriale dhe ruajtja e konfigurimeve.
  - `parity.test.tsx` (20): Pariteti i moduleve baze, sirtarët asimetrikë, lavamani, nisha e furrës.
  - `linkageDoor.test.tsx` (18): Motori i dyerve teleskopike me xhep, Pivot & Slide, kontrata `SolvedLinkageSpec`.
  - `mcpClientBridge.test.ts` (17): Komunikimi i klientit në shfletues me WebSocket MCP.
  - `costingAndFactory.test.tsx` (15): Motori i kostos komerciale, zbritja e kantit, profilet e studios & fabrikës, presetet e materialeve.
  - `unifiedHandlePreview.test.tsx` (14): Inspektimi 3D i 10 stileve PBR të dorezave dhe kontrolli i kufijve.
  - `labelsAndPdf.test.tsx` (12): Etiketat QR 2×5 me skicë 4-anësore kantimi dhe unifikimi BOM PDF.
  - `stability.test.tsx` (12): Stabiliteti i shfletuesit, ErrorBoundary, WebGL Guard, deselect me Escape.
  - `wardrobe.test.tsx` (12): Moduli i dollapit, bays, topRows, kompozite dhe eksporti BOM.
  - `tvFurniture.test.tsx` (12): Moduli i mobiljes TV, panelet me listela, blueprint-i 2D dhe eksporti 3D.
  - `commercialUi.test.tsx` (11): UI komerciale, miratimi & kyçja e projektit, editimi i izoluar 1:N.
  - `aiPromptExport.test.tsx` (11): Gjeneruesi i promptit AI, slider-i i FOV (20°–85°), 12 presete materialesh, modaliteti Fullscreen 4K.
  - `hallway.test.tsx` (10): Moduli i korridorit, stoli, pasqyra, shufra e varjes dhe presetet.
  - `autoFill.test.tsx` (10): CabinetRun Stretch (`Auto vs Fixed`) dhe Auto-Fill me ergonomi >= 60cm.
  - `projectDocument.test.tsx` (10): Projekti i unifikuar 1:N mbi IndexedDB dhe eksporti `BUILD_PROJECT`.
  - `lrgxMultiRoom.test.tsx` (9): Motori multi-room LRGX, dhomat, muret ndarëse, `RoomPlacementBar` dhe snap-i 3D.
  - `v3WorkshopSpecs.test.ts` (9): Specifikimet e prodhimit për punishte dhe tolerancat mekanike.
  - `cad2dStandard.test.tsx` (7): Standardi CAD 2D, linjat dhe vizualizimi 2D me vija të verdha të zbehta i shiritave LED (`hasLedStrip`).
  - `uiComponents.test.tsx` (6): Standardi 4-zonal UI/UX, `UnifiedViewportHUD` me shkurtoret H dhe Space.
  - `viewportParityAndStateTransfer.test.tsx` (6): Transferimi i stadit hapur/mbyllur/fshehur drejt 3ds Max.
  - `kitchenCorner.test.ts` (6): Gjeometria e qosheve të kuzhinës dhe muret e kryqëzuara.
  - `lrgxSprint3.test.tsx` (5): Editori 2D SVG, çatia Hip, Undo/Redo LRGX dhe integrimi në 3D.
  - `mcpServer.test.ts` (4): Testet e serverit MCP dhe shpërndarja e thirrjeve.
  - `lrgxBuilding3d.test.ts` (4): Gjenerimi i gjeometrive 3D të ndërtesës pa operacione CSG.
  - `mcpStdio.test.ts` (7): Transporti i standardeve të hyrje/daljeve për MCP CLI.
  - `p0ParityFixes.test.ts` (4): Pariteti P0 React ⇄ 3ds Max (`LRGX_GableEnds` + `LRGX_TopSlab` + Schema v4 `params`, kontrata *right-handed* `-Max.Y` te Dollapi/Korridori/TV/`BUILD_PROJECT`, `OpenTower` me `hasCurvedEnd`, dhe `LinkageDoor` me zgavër 5-paneleshe + *Pivot & Slide* 3-aksësh).
  - `v31GeometryParity.test.ts` (4): Pariteti v3.1.0 i detajeve arkitekturore & gjeometrisë 3D (`LRGX_TopSlab` edhe për `roof=2` + shkallët L/U me sheshpushim & parmakë, 4 doreza PBR + `LED` te `OpenShelfBase` + `drawerPullOutCm` 4-vlerësh në Kuzhinë, kanata dekorative `WRD_*` + doreza kompozite + `LED` për raft/shufër në Dollap, dhe pjerrësia `rotationXRad=0.24` e `shoeShelf` në Korridor).

---

<a id="ssot-13-konventat"></a>

# 13. Konventat

Data: 2026-11-14 | Commit Hash: `local-HEAD` | Burimi: `src/`

## Konventat e Kodimit
- **Gjuha e Shkrimit:** TypeScript strict mode, React functional components me hooks.
- **Emërtimi:** CamelCase për funksionet dhe variablat, PascalCase për komponentët dhe tipet.
- **UI Copy:** Në gjuhën shqipe për të gjitha mesazhet, butonat dhe etiketat.
- **Komponentët e Inputit:** Përdorimi i dizejnimit të unifikuar me `NumberField` për fushat numerike me kufizime min/max.

---

<a id="ssot-14-ceshtjet-e-njohura"></a>

# 14. Çështje të Njohura dhe Borxh Teknik

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/` | Referenca Zyrtare: `/bug-registry.md`

## 1. Regjistri i Defekteve (Bug Registry)
Për pasqyrën e plotë të të gjitha **29 defekteve teknike (`BUG-001` – `BUG-029`, 28 të zgjidhura / 1 aktive mjedisore)**, shkaqeve rrënjësore dhe masave korrigjuese të zbatuara, referojuni skedarit të centralizuar:
👉 **[`/bug-registry.md`](/bug-registry.md)**

## 2. Përmbledhje e Shpejtë e Statusit
- **Madhësia e Chunks në Vite:** **Zgjidhur (`BUG-007`)** me ndarjen modulare në `vite.config.ts` (`vendor-three`, `vendor-pdf`, `vendor-icons`, `vendor-react`).
- **WebGL Crash & Memory Leaks:** **Zgjidhur (`BUG-002`, `BUG-003`)** me `ErrorBoundary`, `useWebglGuard` dhe `disposeThreeSubtree`.
- **Eksport PNG me Highlight të hequr:** **Zgjidhur (`BUG-001`, `BUG-011`)** me `runWithoutSelectionHighlight`.
- **Deselect në 3D & 2D:** **Zgjidhur (`BUG-012`)** me butonin `Çzgjidh`, klikimin në hapësirë boshe dhe tastin `Escape`.
- **Shkalla 2D & Kolonat/Presetat e `LinkageDoor`:** **Zgjidhur (`BUG-019` – `BUG-023`)** me `schematicViewport.ts`, ankorimin izomorf te `DYSHEMEJA`, dhe lartësinë `mod.heightCm` + `plinthHeightCm`.
- **Varësia `jsPDF` & Dublimi i Solver-it C# (`P0`):** **Zgjidhur (`v2.3.3`)** me deklarimin eksplicit të `jspdf` në `package.json` dhe kontratën `SolvedLinkageSpec` (`3dpanel.linkage.spec.v1`).
- **Pariteti `DrawerPack` (`1+2`), `SinkUnit` & `BaseCornerBiFold` (`v2.4.0`):** **Zgjidhur (`BUG-024` – `BUG-026`)** — fronte asimetrike `136 mm` + `286 mm`, lavaman pa tavan me pllakë alumini dhe shpinë `200 mm`, plus 1 dorezë & mentesha `165°` + `Bi-Fold 135°`.
- **Standardi CAD 2D, Korridori & Dollapi `Edged Faces` (`v2.5.0–v2.5.1`):** **Zgjidhur (`BUG-027` – `BUG-029`)** — shufra varëse paralele 3D & pamjet 2D/3D të Korridorit, kontrollet `Edged Faces` + `Ambient` në Dollap 3D, kanvasi jo-prerës `y >= 0`, dhe `solution.trackPitch` në seksionin e *Linkage Pocket Door*.
- **Unifikimi i Eksportit BOM PDF & Etiketat QR (`v2.7.0`):** **Zgjidhur** — hequr `html2pdf.js` nga i gjithë projekti, unifikuar të gjitha raportet BOM mbi `jsPDF` + `jspdf-autotable` (`bomVectorPdf.ts`), dhe shtuar etiketat vektoriale QR (`panelLabelPdf.ts`).
- **Konteksti WebGL në JSDOM (`BUG-014`):** **Aktiv / I njohur** – mjedisi i testeve headless shfaq paralajmërime Three.js, ndërsa **200/200 teste në 13 skedarë** kalojnë 100% me sukses.
- **Gjendja e Funksioneve Arkitekturore (`v2.9.0`):** Të gjitha fazat 1–4 janë **`[IMPLEMENTED]`** (`BUILD_LINKAGE_DOOR`, `BUILD_TV_FURNITURE` & `BUILD_PROJECT` `cm → mm` `(xMm, -zMm, yMm)` në `maxBridge.ts`, `ProjectDocument 1:N` mbi IndexedDB + fallback `localStorage`, `getCadHdfThicknessCm` 3mm/4mm, eksporti vektorial BOM/QR PDF, `CabinetRun Stretch` / `Auto-Fill`, dhe moduli i 5-të `Mobilje TV`). Mbetet vetëm integrimi i jashtëm CI për ekzekutimin *smoke* WebGL me Playwright në Chromium real.

---

<a id="ssot-15-tabela-e-hendeqeve"></a>

# 15. Tabela e Hendeqeve

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/`, `tests/`

| Specifikimi / Kërkesa | Statusi në Kod | Përshkrimi i Hendekut / Gjendja |
| :--- | :--- | :--- |
| Wardrobe v2 Phase 1-4 & `Edged Faces`/`Ambient` (`v2.5.1`) | E IMPLEMENTUAR | Të gjitha fazat, bay-t, topRows, kontrollet 3D `Edged Faces` + `Ambient` dhe skenarët referencë janë të implementuara dhe testuara (`wardrobe.test.tsx`: 12 teste). |
| Korridori 3D/2D & `HallwayPreviewMode3D` (`v2.5.1`) | E IMPLEMENTUAR | Shufra varëse paralele në 3D, hapja e dyerve/sirtarëve, Preview 3D, `Edged Faces`, dhe ndarjet 2D (`hallway.test.tsx`: 10 teste). |
| Standardi Unik CAD 2D & Sinkronizimi HDF `3mm`/`4mm` (`v2.5.0–v2.5.1`) | E IMPLEMENTUAR | `CAD_2D_STANDARD`, `getCadHdfThicknessCm`, `Cad2dPrimitives.tsx`, blueprint `TV_FURNITURE_2D_BLUEPRINT`, `Prerje Tërthore (Section)` te `LinkageDoor` (`cad2dStandard.test.tsx`: 6 teste). |
| Linkage Pocket Door + `BUILD_LINKAGE_DOOR` + `SolvedLinkageSpec` | E IMPLEMENTUAR | Moduli i 4-t me eksport vektorial 2D, BOM PDF/CSV, MaxScript, C# (`3dpanel.linkage.spec.v1`), dhe `BUILD_LINKAGE_DOOR` në `maxBridge.ts`. |
| Katalogu 18-Module (`BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`, `BaseSpiceCabinet`, `DustbinCabinet`) | E IMPLEMENTUAR | Implementuar në `catalog.json`, `kitchenValidation.ts` (`NaN`-safe), `partSpecGenerator.ts`, `bomCalculator.ts`, 2D/3D/Preview3D dhe `BUG-024..026` (`parity.test.tsx`: 20 teste). |
| `BUILD_PROJECT` & Unifikimi i Njësive `cm` ↔ `mm` (`v2.9.0`) | E IMPLEMENTUAR | `src/services/projectBuildRequest.ts` (`cm → mm`, `(xMm, -zMm, yMm)`, $\det = +1$) dhe `BUILD_PROJECT` në `src/services/maxBridge.ts` për të 5 vertikalet (`projectDocument.test.tsx`: 10 teste). |
| Unifikimi i eksportit BOM PDF mbi `jsPDF` vektorial (`v2.7.0`) | E IMPLEMENTUAR | `html2pdf.js` u hoq plotësisht; `bomVectorPdf.ts` (`jsPDF` + `jspdf-autotable`) eksporton BOM vektorial A4 Landscape për Kuzhinën, Dollapin, Korridorin & `LinkageDoor`. |
| Etiketat e Prodhimit QR + Kantimi 4-anësor (`v2.7.0`) | E IMPLEMENTUAR | `panelLabelPdf.ts` gjeneron etiketa A4 Portrait (`2 × 5`) me QR vektorial (`QRCode.create` + `doc.rect`), koordinatë flete `Fleta #X · Pjesa #Y`, skemë kantimi 4-anësore dhe bllokim të planit të skaduar (`labelsAndPdf.test.tsx`: 12 teste). |
| 2D Sheet Nesting & `CuttablePanelPart` (`v2.6.0`) | E IMPLEMENTUAR | `sheetNestingEngine.ts`, `cutListAdapter.ts`, `NestingViewer.tsx` dhe `nestingVectorPdf.ts` (`nesting.test.tsx`: 16 teste). |
| `CabinetRun Stretch (Auto vs Fixed)` & `Auto-Fill` i Murit (`v2.8.0`) | E IMPLEMENTUAR | `widthMode?: 'Fixed' \| 'Auto'` (prapa `Fixed`), `stretchKitchenRun`, `autoFillKitchenRun` (`>= 60 cm` ergonomi), modale parapamjeje në `ModuleTimeline.tsx`, toggle në `ModuleInspector.tsx` dhe Undo 1-hapësh në `App.tsx` (`autoFill.test.tsx`: 10 teste). |
| Moduli i 5-të `Mobilje TV` (`TV_FURNITURE_2D_BLUEPRINT`, `v2.8.5`) | E IMPLEMENTUAR | Lowboard + listela akustike modulare (`<=600 mm`) + TV `55"/65"/75"` + dollapë sipër, `applyFix` 1-klikim, BOM vektorial + Nesting 2D + QR, CAD 2D (`0.4 cm` HDF) + White-Mode PDF, 3D (`Edged Faces`, `Ambient`, LED), `BUILD_TV_FURNITURE` në `maxBridge.ts` (`tvFurniture.test.tsx`: 12 teste). |
| `ProjectDocument` (`1:N`) mbi IndexedDB (`v2.9.0`) | E IMPLEMENTUAR | `src/types/projectDocument.ts`, `src/services/projectDocumentStorage.ts` (`3dpanel_projects_db` + fallback `localStorage` + migrim nga 5 workspace-et), `ProjectDocumentModal.tsx` (`Projekti i Unifikuar (1:N)`), dhe `200/200` teste Vitest/JSDOM (`13` skedarë). |
| Playwright E2E WebGL në Chromium real (CI) | I HAPUR (CI) | Mjedisi aktual është container JSDOM pa driver GPU Chromium; rekomandohet runner i jashtëm CI për testet *smoke* WebGL. |

---

<a id="ssot-16-regjistri-i-vendimeve"></a>

# 16. Regjistri i Vendimeve (ADR)

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/`

## ADR-01: Struktura `bays`, `topRows` dhe `composite` për Dollapë
- **Konteksti:** Fleksibilitet në ndarjen e brendshme të dollapëve dhe moduleve kompozite.
- **Vendimi:** Përdorimi i strukturave të pavarura `bays[]`, `topRows[]`, dhe `composite` unike.
- **Arsyeja:** Lejon konfigurim të detajuar sipas specifikimeve të prodhimit.

## ADR-02: `rules.json` si Burim Konstantesh
- **Konteksti:** Nevoja për standarde të unifikuara prodhimi.
- **Vendimi:** Përdorimi i `rules.json` si skeda referencë për trashësitë, lartësitë dhe kufijtë.
- **Arsyeja:** Konsistencë midis validimit, BOM dhe vizualizimit.

## ADR-03: Ura v2 me Envelope dhe `requestId`
- **Konteksti:** Komunikim i besueshëm me 3ds Max përmes WebView2.
- **Vendimi:** Përdorimi i envelope-ave me skema v2, `requestId`, dhe kontroll idempotent.
- **Arsyeja:** Siguri në transmetimin e të dhënave dhe parandalim të dyfishimit të kërkesave.

## ADR-04: Ruajtja në `localStorage`
- **Konteksti:** Ruajtja e gjendjes së projektit midis seancave.
- **Vendimi:** Përdorimi i `projectStorage.ts`, `wardrobeStorage.ts` dhe `hallwayStorage.ts` me kufi 1 MB për ruajtjen lokale.
- **Arsyeja:** Përvojë e vazhdueshme pa humbje të të dhënave.

## ADR-05: Katër Module Të Ndara (Home Launcher)
- **Konteksti:** Mbështetje për Kuzhina, Dollapë, Garderoba Korridori dhe Dyer me Xhep (`Linkage Pocket Door`).
- **Vendimi:** Ndarja në 4 module kryesore të aksesueshme nga ekrani Home (`ModuleLauncherHome.tsx`).
- **Arsyeja:** Organizim i pastër i domain-eve të prodhimit dhe izolim i llogaritjeve mekanike `mm` të dyerve teleskopike.

## ADR-06: Varianti "Furrë + sirtar" për CooktopUnit dhe Nishë 59.5 cm
- **Konteksti:** Nevoja për standardizimin e modulit të vatrës së gatimit me furrë të integruar dhe sirtar poshtë.
- **Vendimi:** Shtohet varianti `oven_drawer` (parazgjedhje për modulet e reja) me nishë furre 59.5 cm (`ovenOpeningHeightCm`), panel ventilimi, trup furre 3D (`ovenPlaceholder3D.ts`), dhe llogaritje të saktë të brendësisë së sirtarit, duke ruajtur variantin `two_drawers` për përputhshmëri prapa.
- **Arsyeja:** Përputhje e saktë me specifikimet kanonike të prodhimit dhe skicën 2D/3D.

## ADR-07: `SolvedLinkageSpec` (`3dpanel.linkage.spec.v1`) si Burim i Vetëm për C#/.NET
- **Konteksti:** Gjenerimi i mëparshëm i kodit C# (`generateCSharpModelCode`) dublonte konstantet dhe formulën `Solve()` nga `linkageDoorSolver.ts`, duke rrezikuar drift matematikor.
- **Vendimi:** Solver-i TypeScript mbetet burimi i vetëm autoritativ i matematikës dhe prodhon kontratën `SolvedLinkageSpec` JSON (`units: 'mm'`), ndërsa C# (`LinkageDoorSpecLoader.FromJson`) vetëm deserializon dhe validon zgjidhjen.
- **Arsyeja:** Eliminon dublimin e logjikës së prodhimit mes dy gjuhëve.

## ADR-08: Eksport Vektorial 2D PDF me `jsPDF` (White Mode)
- **Konteksti:** Rasterizimi me `html2canvas` krijonte PDF të rënda dhe prekej nga ngjyrat `oklch` të Tailwind CSS v4.
- **Vendimi:** Shtimi i `svgVectorPdf.ts` mbi `jsPDF` (deklaruar eksplicit në `package.json`) për të kthyer elementët SVG të skicave 2D drejtpërdrejt në primitivat vektoriale PDF mbi sfond të bardhë.
- **Arsyeja:** Printime CAD të mprehta në çdo shkallë zmadhimi në të gjitha 4 modulet.

## ADR-09: Katalogu 18-Module, Prerjet Eksplicite CNC & Gjerësia e Ekspozuar e Profilit (`v2.4.0`)
- **Konteksti:** Shtimi i 5 moduleve speciale të kuzhinës (`BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`, `BaseSpiceCabinet`, `DustbinCabinet`) kërkonte që prerjet CNC (`W - D`), plintet L/45°, menteshat speciale dhe metrat e profilit Gola/J-Pull të përputheshin ekzaktësisht mes `PartSpec`, BOM, 2D dhe 3D.
- **Vendimi:** Kodifikimi i gjeometrive CNC me operacione eksplicite `cutout` (`lengthMm`/`widthMm`), plint 2-pjesësh L 90° (`miter_45`) për Bi-Fold, llogaritja e profileve Gola/J-Pull mbi gjerësinë aktive të dukshme (`getExposedFrontWidthCm`), dhe verifikimi automatik i paritetit 18×5 në `tests/parity.test.tsx`.
- **Arsyeja:** Eliminon mospërputhjet e listës së prerjes dhe harxhimet e gabuara të aluminit/menteshave në prodhim.

## ADR-10: Skena e Unifikuar `ProjectDocument` (`1:N`) mbi IndexedDB & `BUILD_PROJECT` (`v2.9.0`)
- **Konteksti:** Projektet reale të arkitekturës kërkojnë ruajtjen e disa instancave të çdo vertikali (p.sh. 2 kuzhina + 3 dollapë + 1 mobilje TV + 2 dyer xhepi) brenda një projekti të vetëm, pa thyer skemat `localStorage` të moduleve ekzistuese dhe me transformim të saktë koordinatash drejt 3ds Max.
- **Vendimi:** Implementimi i `ProjectDocument` (`3dpanel.project.v3`) me ruajtje parësore në **IndexedDB (`3dpanel_projects_db`, kufi 5 MB)** + fallback `localStorage`, migrim `importActiveWorkspacesToProjectDocument`, adaptori `projectBuildRequest.ts` (`cm → mm`, `(Max.X, Max.Y, Max.Z) = (xMm, -zMm, yMm)`, $\det = +1$), veprimi `BUILD_PROJECT` në `maxBridge.ts`, dhe menaxheri `ProjectDocumentModal.tsx` i hapur nga `ModuleLauncherHome`.
- **Arsyeja:** Lejon menaxhimin `1:N`, Nesting/QR të kombinuar për gjithë apartamentin/vilën dhe eksportin në bllok drejt 3ds Max duke ruajtur 100% përputhshmërinë prapa të `localStorage` për punën ditore në secilin workspace.

---

<a id="ssot-17-roadmap"></a>

# 17. Roadmap dhe Çështje të Hapura

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/`

## Të Përfunduara (`v2.4.0` – `v2.9.0`)
- **Code Splitting në Vite (`BUG-007`):** Konfiguruar `manualChunks` (`vendor-three`, `vendor-pdf`, `vendor-icons`, `vendor-react`) në `vite.config.ts`.
- **Katalogu 18-Module & Pariteti CNC/BOM (`v2.4.0`):** Shtuar 5 modulet speciale të kuzhinës, prerjet CNC (`W - D`), plint L 2-pjesësh, `getExposedFrontWidthCm`, validimi `NaN`-safe dhe `BUG-024..026`.
- **Standardi Unik CAD 2D, Korridori & Dollapi `Edged Faces` (`v2.5.0–v2.5.1`):** Krijuar `CAD_2D_STANDARD` + `Cad2dPrimitives.tsx` (me sinkronizim `0.3 cm` / `0.4 cm` HDF via `getCadHdfThicknessCm`), blueprint-i `TV_FURNITURE_2D_BLUEPRINT` (`Mobilje TV`), `Prerje Tërthore (Section)` te *LinkageDoor*, kontrollet `Edged Faces` + `Ambient` në të 3 modulet 3D, dhe `BUILD_LINKAGE_DOOR` në `maxBridge.ts` (140 teste në 8 skedarë).
- **Sprint 1 — 2D Sheet Nesting, `CuttablePanelPart` & Eksport Vektorial PDF (`v2.6.0`):** Krijuar `cutList.ts`, `nesting.ts`, `cutListAdapter.ts`, motori 2D Guillotine Bin-Packing (`sheetNestingEngine.ts`) me Grain Lock, Saw Kerf, Trim Margin, Offcuts & Job Invalidation (`modelRevisionHash`), UI interaktive `NestingViewer.tsx` në `BomModal`/`WardrobeBomModal`/`HallwayBomModal`, dhe eksporti vektorial A4 Landscape me `jsPDF` (`nestingVectorPdf.ts`), gjithsej **156 teste në 9 skedarë**.
- **Sprint 2 — Etiketat QR të Prodhimit & Unifikimi Vektorial i BOM PDF (`v2.7.0`):** Krijuar `panelLabelPdf.ts` (`QRCode.create` + `doc.rect` vektorial A4 Portrait `2 × 5 = 10` etiketa/faqe, skemë 4-anësore kantimi, koordinatë flete `Fleta #X · Pjesa #Y`, dhe përfshirje e `PanelOverride` në `computeCutListRevisionHash`), hequr plotësisht `html2pdf.js` dhe unifikuar të gjitha raportet BOM (Kuzhinë, Dollap, Korridor, `LinkageDoor`) mbi `jsPDF` + `jspdf-autotable` (`bomVectorPdf.ts`), gjithsej **168 teste në 10 skedarë**.
- **Sprint 3A — `CabinetRun Stretch (Auto vs Fixed)` & `Auto-Fill` i Murit (`v2.8.0`):** Shtuar `widthMode?: 'Fixed' | 'Auto'` me përputhshmëri prapa (`undefined -> 'Fixed'`), motori `src/services/kitchenAutoFill.ts` (`stretchKitchenRun`, `autoFillKitchenRun` me ergonomi `>= 60 cm`), çelësi `[Fiks / Automatik]` në `ModuleInspector.tsx`, modale parapamjeje në `ModuleTimeline.tsx`, dhe Undo/Redo 1-hapësh në `App.tsx`, gjithsej **178 teste në 11 skedarë**.
- **Sprint 3B — Moduli i 5-të `Mobilje TV` (`TV_FURNITURE_2D_BLUEPRINT`, `v2.8.5`):** Workspace i plotë 2D/3D/BOM (`src/types/tvFurniture.ts`, `src/config/tvFurniturePresets.ts`, `src/services/tvFurniture*.ts`, `src/components/tvFurniture/*`), panele akustike modulare `<= 600 mm` me listela druri & LED, validim me zgjidhje 1-klikim (`applyFix`), Nesting 2D + etiketa QR + BOM vektorial A4 Landscape, 3 pamje CAD (`0.4 cm` HDF) + White-Mode PDF, 3D (`Edged Faces`, `Ambient`, PNG transparent), karta e 5-të në `ModuleLauncherHome.tsx`, dhe `BUILD_TV_FURNITURE` në `maxBridge.ts`, gjithsej **190 teste në 12 skedarë**.
- **Faza 4 — `ProjectDocument` (`1:N`) mbi IndexedDB & `BUILD_PROJECT` (`cm → mm`, `Y-up ⇄ Z-up`) (`v2.9.0`):** Krijuar `src/types/projectDocument.ts`, `src/services/projectBuildRequest.ts` (`(xMm, -zMm, yMm)`, $\det = +1$), `src/services/projectDocumentStorage.ts` (IndexedDB `3dpanel_projects_db` + fallback `localStorage` + migrim nga workspace-et aktive), `BUILD_PROJECT` në `src/services/maxBridge.ts`, dhe `ProjectDocumentModal.tsx` (`Projekti i Unifikuar (1:N)` në `ModuleLauncherHome.tsx` & `App.tsx` me Nesting/QR të kombinuar), gjithsej **200 teste në 13 skedarë**.

## Hapat e Ardhshëm (CI / Infrastrukturë)
1. **Playwright WebGL E2E në Chromium real (CI Runner):** Ekzekutimi i testeve *smoke* vizuale WebGL/Canvas në një mjedis CI me shfletues real Chromium (jashtë container-it headless JSDOM ku mungon driver GPU).

---

<a id="ssot-18-shtojca"></a>

# 18. Shtojca

Data: 2026-11-14 | Commit Hash: `pa git` (Arka e Arkivit 2026-11-14) | Burimi: `src/`, `public/`

## Harta e Aseteve dhe Skedarëve Jashtë Shtrirjes
- **Asetet Grafike & Specifikimet (`public/assets/aistudio/`):**
  - `Specifikim_i_integrimit_t__pjes_ve_p_r_konfigurimet_e_dollap_ve__Wardrobe____3DP_96f18934.md`
  - `image_503ad3f4.png`, `image_93b78e83.png`, `image_bd70c13b.png`
- **Skedarët Dokumentarë & Planifikimit në Rrënjë / Jashtë Src:**
  - `NDRYSHIMET_DHE_INTEGRIMI_3DSMAX_2024.md`
  - `PLANI_*` (nëse ekzistojnë)
- **Skedarët SSOT (`docs/ssot/`):** 00 deri 18, README.md, CHANGELOG.md.

---

<a id="ssot-19-faq"></a>

# 19. Pyetjet e Shpeshta (FAQ)

Data: 2026-11-16 | Commit Hash: `local-HEAD` | Burimi: `src/services/kitchenInteriorSpec.ts`, `src/App.tsx`, `src/services/partSpecGenerator.ts`

Ky dokument përmbledh pyetjet e shpeshta rreth konfigurimit të modulit të vatrës së gatimit (`CooktopUnit`), varianteve të tij dhe llogaritjeve të materialeve dhe prerjeve.

---

### Pyetja 1: Si llogaritet lartësia e nishës për furrën te moduli `CooktopUnit` me variantin "Furrë + sirtar"?
**Përgjigjje:** Nisha e furrës ka një lartësi standarde fikse prej **`59.5 cm`** (`KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm`), e cila është e dizajnuar për të akomoduar të gjitha furrat standarde të integruara 60 cm.

### Pyetja 2: Si llogaritet lartësia e sirtarit të poshtëm dhe e ballit të tij?
**Përgjigjje:** Lartësia e brendshme e sirtarit llogaritet automatikisht përmes formulës:
$$\text{Lartësia e Brendshme} = \text{Lartësia e Modulit} - \text{Plinthi} - 59.5\text{ cm (Nisha)} - 3.6\text{ cm (Panelet Mbështetëse)}$$
Në një modul standard 82 cm me plinth 10 cm, kaviteti i sirtarit është rreth **`8.9 cm`**. Balli i sirtarit llogaritet për t'u linjëzuar saktë nën nishë, duke lënë hapësirën e nevojshme sipas llojit të dorezës (`0.4 cm` për doreza standarde ose `2.0 cm` për profil Gola).

### Pyetja 3: Çfarë ndodh me projektet e vjetra apo ruajtjet ekzistuese që nuk kanë pronësi të variantit të vatrës?
**Përgjigjje:** Për të mbrojtur BOM-in dhe prerjet e projekteve ekzistuese nga ndryshimet e papritura, çdo modul `CooktopUnit` pa variant të përcaktuar merr automatikisht vlerën **`"2 sirtarë"`** (`two_drawers`). Modulet e reja që shtohen nga përdoruesi marrin si parazgjedhje variantin **`"Furrë + sirtar"`** (`oven_drawer`).

### Pyetja 4: A përfshin BOM-i mentesha ose dyer për modulin "Furrë + sirtar"?
**Përgjigjje:** Jo. Ky variant ka:
- `0` dyer me mentesha (dhe `0` mentesha në listën e hardware).
- `1` sirtar të cekët poshtë (`1` palë shina sirtari me ventilim).
- `1` panel mbështetës furre me prerje ventilimi.
- Furrën e listuar si pajisje e jashtme (`OVEN60`) dhe pllakën (`HOB`).

### Pyetja 5: Si ndikon lloji i dorezës (`GolaProfile` vs dorezat e jashtme) te lartësia e ballit të sirtarit?
**Përgjigjje:** Kur përdoret profili Gola (`GolaProfile`), sistemi llogarit një hapësirë prej `2.0 cm` poshtë nishës për profilin U-channel (balli i sirtarit bëhet `10.3 cm`), kurse për dorezat lineare/bar hapësira është `0.4 cm` (balli bëhet `11.9 cm`), duke siguruar që asnjë pjesë të mos përplaset dhe pamja 3D të jetë plotësisht e saktë.

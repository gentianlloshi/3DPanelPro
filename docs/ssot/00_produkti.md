# 00. Përmbledhje e Produktit

Data: 2026-11-30 | Versioni: `v3.0.0` | Burimi: `src/App.tsx`, `src/components/ModuleLauncherHome.tsx`, `src/components/lrgx/BuildingWorkspace.tsx`, `src/context/LrgxBuildingContext.tsx`, `server/mcp/`, `src/components/project/ProjectDocumentModal.tsx`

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

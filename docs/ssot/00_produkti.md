# 00. Përmbledhje e Produktit

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/App.tsx`, `src/components/ModuleLauncherHome.tsx`, `src/components/project/ProjectDocumentModal.tsx`, `src/components/tvFurniture/TvFurnitureWorkspace.tsx`, `src/components/linkageDoor/LinkageDoorWorkspace.tsx`

## Çfarë është 3DPanel?
3DPanel është një aplikacion web (React SPA me TypeScript, Vite, Tailwind CSS dhe Three.js) që shërben si konfigurator modular inxhinierik për **5 linja produktesh**:
1. **Kuzhina** (Straight, L-Shape, U-Shape, ishuj, katalogu `3dpanel.catalog.v2` me **18 `BaseModuleType`** përfshirë qoshet CNC & tërheqësit specialë, `PartSpec v2`, `CabinetRun Stretch` & `Auto-Fill`)
2. **Dollapë dhome gjumi** (`Wardrobe v2`, bays, topRows, kompozite)
3. **Garderoba korridori** (`Hallway`, stola, pasqyra, LED)
4. **Mobilje TV** (`Living Room TV Wall Unit`, lowboard, panel akustik me listela & LED, ekran `55"/65"/75"`, dollapë sipër & vitrinë xhami)
5. **Dyer me Xhep (`Linkage Pocket Door`)** (sistemi teleskopik me profile alumini `6063-T5`, xham i temperuar `8mm`, mekanizëm *Pivot & Slide* Salice/Hawa, dhe animacion kinematik)

Aplikacioni lejon projektimin parametrik, vizualizimin 2D (SVG CAD me eksport vektorial White Mode PDF) dhe 3D (Three.js me eksport HD PNG transparent), llogaritjen e listës së prerjes (BOM CSV/PDF), menaxhimin e unifikuar të projekteve **`ProjectDocument` (`1:N`)** mbi **IndexedDB** (`3dpanel_projects_db`), Nesting 2D + Etiketa QR të bashkuara, dhe eksportin drejt **3ds Max 2024** përmes urës WebView2 (`3dpanel.msg.v2`, përfshirë `BUILD_PROJECT` `cm → mm` / `Y-up → Z-up`), MAXScript-it dhe kontratës `SolvedLinkageSpec` JSON për C#/.NET.

## Përdoruesit dhe Përdorimi
- **Projektuesit e interierit dhe marangozët:** Krijojnë porosi të personalizuara me matje milimetrike, materiale melamine/MDF/alumin 6063-T5/xham, llogarisin materialet, dhe gjenerojnë dokumentacion prodhimi (BOM & vizatime teknike 2D PDF).
- **Integriteti në prodhim:** Lidhja direkte me softuerin 3ds Max dhe konsumatorët C#/.NET për automatizimin e modelimit 3D në nivel prodhimi.

## Fjalor i Termave (Shqip / Anglisht)
- **Modul (Module):** Një njësi e vetme mobiljeje (p.sh. bazë, e lartë, kolonë, dollap).
- **Krah (Arm / Run):** Një krah linear i rregullimit të kuzhinës ose dollapëve (Krahët A, B, C për LShape/UShape).
- **Kanatë / Derë (Door / Panel):** Pjesa lëvizëse e mbylljes së modulit (Hinged, Sliding, Pocket, LiftUp, ose kanat teleskopik alumini/xhami).
- **Topbox / Mbi-dollap (TopBox):** Modul shtesë i vendosur sipër dollapit kryesor.
- **Plinth / Baza (Plinth / Baza):** Pjesa e poshtme e ngritur e mobiljes nga dyshemeja.
- **Kant (Edge banding):** Shirit mbrojtës anësor i dërrasës (zakonisht 2 mm ose 0.4 mm).
- **BOM (Bill of Materials):** Lista e prerjes së materialeve, paneleve dhe harduerit (hardware).
- **Linkage Pocket Door:** Sistem dyersh teleskopike me xhep (`L_clear`, `D_pocket`, `H_opening`, pitch shinesh `46 mm`), i llogaritur në milimetra nga `solveLinkageSystem`.
- **SolvedLinkageSpec:** Kontrata kanonike JSON (`3dpanel.linkage.spec.v1`) e gjeneruar nga TypeScript SSOT për konsumim nga C#/.NET pa dubluar formulat.
- **Run / Rresht ose Lineare:** Gjatësia totale e instaluar e moduleve në një krah.

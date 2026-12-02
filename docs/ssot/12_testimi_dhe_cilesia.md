# 12. Testimi dhe Cilësia

Data: 2026-12-02 | Versioni: `v3.1.2` | Burimi: `tests/`, `package.json`, `vite.config.ts`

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

# 01. Arkitektura

Data: 2026-11-30 | Versioni: `v3.0.0` | Burimi: `src/App.tsx`, `server/mcp/`, `src/bridge/mcpClientBridge.ts`, `src/context/LrgxBuildingContext.tsx`, `src/components/lrgx/`, `src/services/maxBridge.ts`, `src/services/projectBuildRequest.ts`, `src/services/costingEngine.ts`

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

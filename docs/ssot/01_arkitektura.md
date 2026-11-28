# 01. Arkitektura

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/App.tsx`, `src/services/maxBridge.ts`, `src/services/projectBuildRequest.ts`, `src/services/projectDocumentStorage.ts`, `src/components/project/ProjectDocumentModal.tsx`, `src/services/svgVectorPdf.ts`, `src/services/bomVectorPdf.ts`, `src/services/panelLabelPdf.ts`, `src/services/tvFurnitureBom.ts`, `src/services/linkageDoorSolver.ts`, `src/config/catalog.json`

## Stack-u Teknologjik
- **Frontend Framework:** React 19 me TypeScript.
- **Ndërtuesi (Bundler):** Vite 8 (`manualChunks`: `vendor-three`, `vendor-pdf` me `jspdf`/`jspdf-autotable`/`qrcode`, `vendor-icons`, `vendor-react` në `vite.config.ts`).
- **Styling:** Tailwind CSS v4 (importuar te `src/index.css` me `@import "tailwindcss";`).
- **Ikonat:** `lucide-react`.
- **Grafika 3D:** Three.js (`three`, `@types/three`) me mbrojtje WebGL (`ErrorBoundary`, `useWebglGuard`, `disposeThreeSubtree`) dhe eksport PNG HD transparent (`webglImageExport.ts`).
- **Eksporti Vektorial PDF & Etiketat QR (pa `html2pdf.js`):**
  - **Vektorial 2D (`svgVectorPdf.ts`) & Nesting (`nestingVectorPdf.ts`):** `jspdf` direkt (White Mode dhe skemat e fletëve pa rasterizim).
  - **Etiketat e Prodhimit QR (`panelLabelPdf.ts`):** `qrcode` (`QRCode.create` me `doc.rect`) + `jspdf` (rrjetë 2×5 A4 Portrait, skica 4-anësore e kantimit).
  - **Tabela BOM (`bomVectorPdf.ts`, `pdfExport.ts`, `wardrobeBom.ts`, `hallwayBom.ts`, `tvFurnitureBom.ts`):** `jspdf` + `jspdf-autotable` (tabelë vektoriale A4 Landscape me KPI dhe numërim faqesh).
- **Ura Desktop (3ds Max):** `window.chrome.webview.postMessage` (`3dpanel.msg.v2` te `maxBridge.ts`, `kitchenBuildRequest.ts`, `tvFurniturePayload.ts` dhe **`BUILD_PROJECT` / `projectBuildRequest.ts`** me transformim të djathtë `cm → mm` `(xMm, -zMm, yMm)`) për Kuzhinën/Dollapin/Korridorin/Mobiljet TV/`Linkage Pocket Door` në skenë të unifikuar `1:N`, plus **MaxScript + `SolvedLinkageSpec` JSON (`3dpanel.linkage.spec.v1`)** për `Linkage Pocket Door` standalone.

## Diagrami i Shtresave dhe Rrjedha e të Dhënave
1. **Shtresa e UI (Komponentët React):** `App.tsx`, `ModuleLauncherHome.tsx`, `ProjectDocumentModal.tsx`, `ModuleInspector.tsx`, `SchematicView.tsx`, `ThreePerspectiveView.tsx`, `PreviewMode3D.tsx`, `WardrobeWorkspace.tsx`, `HallwayWorkspace.tsx`, `TvFurnitureWorkspace.tsx`, `LinkageDoorWorkspace.tsx`, `BomModal.tsx`, `bom/NestingViewer.tsx`, `BridgeConsoleModal.tsx`.
2. **Shtresa e Gjendjes (State):** Menaxhohet në `App.tsx` (Kuzhina & hapja e instancave nga `ProjectDocumentModal`), `WardrobeWorkspace.tsx`, `HallwayWorkspace.tsx`, `TvFurnitureWorkspace.tsx` dhe `LinkageDoorWorkspace.tsx` përmes `useState`, hook-eve të dedikuara (`useHistory`, `useWebglGuard`) dhe `ErrorBoundary`.
3. **Shtresa e Logjikës së Biznesit, Matematikës & Validimit:** `src/config/rules.json`, `src/config/catalog.json`, `src/config/tvFurniturePresets.ts`, `kitchenValidation.ts`, `wardrobeValidation.ts`, `hallwayValidation.ts`, `tvFurnitureValidation.ts`, `linkageDoorSolver.ts`, `schematicViewport.ts`, `sheetNestingEngine.ts`.
4. **Shtresa e Përllogaritjes (BOM & PartSpecs):** `bomCalculator.ts`, `partSpecGenerator.ts`, `kitchenInteriorSpec.ts`, `wardrobeBom.ts`, `hallwayBom.ts`, `tvFurnitureBom.ts`, `cutListAdapter.ts`, `linkageDoorSolver.ts`.
5. **Shtresa e Integrimit (3ds Max Bridge, PDF & Storage):** `maxBridge.ts`, `kitchenBuildRequest.ts`, `tvFurniturePayload.ts`, `projectBuildRequest.ts`, `svgVectorPdf.ts`, `nestingVectorPdf.ts`, `bomVectorPdf.ts`, `panelLabelPdf.ts`, `pdfExport.ts`, `projectDocumentStorage.ts`, `projectStorage.ts`, `wardrobeStorage.ts`, `hallwayStorage.ts`, `tvFurnitureStorage.ts`.

## Ku jeton gjendja?
- **`ProjectDocument` (`1:N`, `3dpanel.project.v3`):** Dokumenti i unifikuar i projektit (që mban instanca të shumta `kitchens`, `wardrobes`, `hallways`, `tvFurnitures`, `linkageDoors` me koordinata globale `mm`) ruhet në **IndexedDB** (`3dpanel_projects_db`, store `projects`, me fallback automatik në `localStorage`, kufi 5 MB për JSON) përmes `projectDocumentStorage.ts` dhe menaxhohet te `ProjectDocumentModal.tsx` (`Sill Aktive`, eksport/import JSON, Nesting & QR të bashkuar, `BUILD_PROJECT`).
- Gjendja e **Kuzhinës** (`projectConfig`, modulet dhe preferencat) ruhet në `App.tsx` dhe persistohet në `localStorage` (kufi 1 MB) përmes `projectStorage.ts`, me shkarkim/ngarkim JSON.
- **Dollapi**, **Korridori** dhe **Mobiljet TV** menaxhojnë gjendjen dhe historikun e vet brenda `WardrobeWorkspace.tsx` (`wardrobeStorage.ts`), `HallwayWorkspace.tsx` (`hallwayStorage.ts`) dhe `TvFurnitureWorkspace.tsx` (`tvFurnitureStorage.ts`).
- **Linkage Pocket Door** mban konfigurimin parametrik në `LinkageDoorWorkspace.tsx` dhe eksporton kontratën e zgjidhur JSON `SolvedLinkageSpec` (`3dpanel.linkage.spec.v1`).

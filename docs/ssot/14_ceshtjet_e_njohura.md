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

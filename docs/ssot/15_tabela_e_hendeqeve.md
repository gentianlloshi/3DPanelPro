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

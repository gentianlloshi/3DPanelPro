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

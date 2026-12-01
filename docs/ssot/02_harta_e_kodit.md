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

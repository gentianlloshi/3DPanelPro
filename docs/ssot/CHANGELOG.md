# Regjistri i Ndryshimeve (CHANGELOG.md)

Data: 2026-12-02
Versioni: `v3.1.2`
Shtrihet në skedarët burim: `src/`, `tests/`, `server/mcp/`, `docs/ssot/`, `docs/audit/`

## [3.1.2] - 2026-12-02
### Rregulluar & Verifikuar (Wardrobe Arched/Open-Sync dhe ura e hostit 3ds Max)
- Kornizat `Arched` të kanatave të dollapit gjenerohen si volume perimetrale të mbyllura me quads, reliev ballor dhe pa Z-fighting; dorezat ndjekin transformin e kanatave të hapura.
- Pasqyra e `VanityTable` gjenerohet si disk `Cylinder` me unazë `Torus`; stoli ka sedilje cilindrike dhe katër këmbë cilindrike.
- Ura WebView2 dhe endpoint-i lokal `ws://127.0.0.1:8766/bridge` heqin gjendjen `DEMO` dhe ndërtojnë realisht skenën në instancën aktive të 3ds Max 2024.
- Verifikimi live konfirmoi 2 korniza Arched me nga 108 quads dhe 0 open edges, 8 doreza të sinkronizuara dhe kufij strukturorë `Z=0–240 cm`.
- Testimi final: 32 skedarë / 414 teste Vitest, TypeScript me 0 gabime, build prodhimi i pastër dhe 177/177 teste C#.

## [3.1.0] - 2026-12-01
### Shtuar & Përmirësuar (Pariteti i Detajeve Arkitekturore & Gjeometrisë 3D — `feat/v3.1-geometry-parity`)
- **`LRGX` Pllaka e Sipërme & Shkallët L/U (`src/engine/lrgx/lrgxMath.ts`, `src/components/lrgx/buildLrgxBuilding.ts`):**
  - Pllaka e sipërme `LRGX_TopSlab` tani ndërtohet edhe për çatinë e sheshtë (`settings.roof === 2`) krahas çatisë me dy ujra (`settings.roof === 1`).
  - `lrgxStairData` dhe `buildLrgxBuilding.ts` tani gjenerojnë gjeometrinë 3D në Three.js për shkallët **L-Shape (`stairKind === 2`)** dhe **U-Shape (`stairKind === 3`)** me `landingDepth`, `stairGap` dhe `turnSide`, inkluziv sheshpushimin (`LRGX_StairLanding_L*`) dhe parmakët shumë-degësh në paritet 1:1 me 3ds Max.
- **Kuzhina (`src/types/kitchen.ts`, `src/config/catalog.json`, `src/services/unifiedHandleGeometry.ts`, `src/services/kitchenBuildRequest.ts`, `src/components/ThreePerspectiveView.tsx`, `src/components/PreviewMode3D.tsx`):**
  - Shtuar shiriti `LED` te moduli `OpenShelfBase` (`variant: 'niche'`) në `ThreePerspectiveView.tsx` dhe renderimi i shiritave `LED_OpenShelf_*`, `LED_TallDisplay_*` e `LED_UnderWall_*` në `PreviewMode3D.tsx`, si dhe rregulluar emetimi i fixture `LED` (`niche`) në `extractFixturesFromConfig` (`kitchenBuildRequest.ts`).
  - Zgjeruar `HandleType`, `catalog.json`, `unifiedHandleGeometry.ts`, `addKitchenHandle` dhe `PreviewMode3D.tsx` për 4 stilet e tjera PBR të dorezave (`LongVerticalBar`, `RingPull`, `HalfMoon`, `Butterfly`).
  - Përditësuar `drawerPullOutCm` në `kitchenBuildRequest.ts` për 4 vlera individuale (`[22, 18, 14, 10]`) te konfigurimet asimetrike `1+1+2` (`drawerCount >= 4`).
- **Dollapi (`src/services/wardrobePayload.ts`):**
  - Eksportimi i detajeve 3D të kanatave dekorative (`Shaker`, `Slatted`, `PartialFluted`, `Arched` me `archedGeometry` 25-pikëshe, `MilledInlay`) si nën-objekte të ndara `WRD_*` në `objects[]` (si për kanatat me mentesha ashtu edhe ato rrëshqitëse).
  - Shtimi i dorezave të sirtarëve te modulet kompozite (`BedBridge`, `IntegratedDesk`, `VanityTable`, `Nightstand`) dhe emetimi i shiritave `LED` në lartësinë e saktë të çdo rafti (`shelf_edge`) dhe zone varëseje (`inside_hanging`).
- **Korridori (`src/services/hallwayPayload.ts`):**
  - Shtuar `rotationXRad: 0.24`, `tiltGeometry` dhe dimensionet e projektuara për raftet e pjerrëta të këpucëve (`shoeShelf`).
- **Testimi:** Shtuar suita `tests/v31GeometryParity.test.ts` (4 teste për paritetin `v3.1.0`).

## [3.0.0] - 2026-12-01
### Rregulluar (HAPI 1 — Pariteti Kritik P0 React ⇄ 3ds Max sipas `AUDIT_REPORT.md`)
- **`LRGX` Timpanët Gable, `LRGX_TopSlab` & Schema v4 (`src/engine/lrgx/lrgxMath.ts`, `src/components/lrgx/buildLrgxBuilding.ts`, `src/services/maxBridge.ts`):**
  - Nxjerrë funksionet e unifikuara `lrgxGableEndWalls` dhe `lrgxTopSlabData` në `lrgxMath.ts` për paritet 1:1 mes Three.js dhe 3ds Max.
  - `encodeLrgxRecipePayload` tani serializon `gableEndWalls` (`LRGX_GableEnds_1..2`), `topSlab` (`LRGX_TopSlab`) dhe ruan të 12 fushat e Schema v4 në `params` (`entranceSteps`, `entryDrop`, `entryCount`, `entryTread`, `entryMargin`, `entryLanding`, `autoTerraces`, `terraceRail`, `postSpacing`, `infillSpacing`, `levelsJSON`, `terracesJSON`).
  - Eksportuar `generateLrgxMaxScriptEmitter` për gjenerimin e `LRGX_GableEnds_1..2` (`Editable_Poly` + `Shell`) dhe `LRGX_TopSlab` në 3ds Max.
- **Kontrata Kanonike *Right-Handed* (`-Z_three -> -Max.Y`, $\det = +1$) (`wardrobePayload.ts`, `hallwayPayload.ts`, `tvFurniturePayload.ts`, `projectBuildRequest.ts`):**
  - Korrigjuar orientimi lokal i krahëve `A`/`B`/`C` dhe `objectsMaxMm` që frontet, dyert, sirtarët, dorezat dhe shiritat LED të dalin drejt `-Max.Y` me `coordinateSystem: '3dsMax_Zup_RightHanded'`, `axisMapping: '(x, -z, y)'`, `determinant: 1` (dhe `rotationDeg` te `tvFurniture`).
- **`OpenTower` me `hasCurvedEnd: true` (`src/services/wardrobePayload.ts`):**
  - Serializon gjeometrinë e lakuar (`shape: 'curved'`, `curvedGeometry` me `radiusCm`, `curveSegments: 16`, `contourPointsCm`, `arcPointsCm`) për fundin, tavanin dhe raftet e bay-t të fundit, heq `_AnaDjathtas` dhe shton `_ShtyllaKendore` në përputhje 1:1 me `WardrobeThreeView.tsx`.
- **`LinkageDoor` (`generateMaxScriptEmitter` në `src/services/linkageDoorSolver.ts`):**
  - Rregulluar qendra/origjina e paneleve dhe xhepit (`xInit + panelW * 0.5`, baza `Z = 0`, panelet në `bottomWheelGap = 12mm`), ndërtuar xhepi real me zgavër 5-paneleshe `18mm` + `PocketDivider`, shtuar 4 profile `20×40mm` + xham `8mm` + rrota anti-sway + amortizatorë + shirit dyshemeje + dorezë e inkasuar, dhe implementuar kinematika 3-aksëshe **Pivot & Slide** (`X_Position`, `Y_Position`, `Z_Rotation`) për `LinkageSystem_CoverDoor`.
- **Verifikimi:** Shtuar `tests/p0ParityFixes.test.ts` (4 teste) dhe përditësuar `tests/viewportParityAndStateTransfer.test.tsx`; **409/409 teste në 31 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅.

## [3.0.0] - 2026-11-30 (patch: git-workflow)
### Shtuar (Git Workflow & Branch Protection Guardrails)
- **`AGENTS.md` & `CLAUDE.md`:** Seksioni `## 4. GIT WORKFLOW & BRANCH PROTECTION` i shtuar me rregullat: ndalohen commit-et direkte në `main`, Conventional Commits (`feat:`, `fix:`, `chore:`...), verifikimi para merge-it (`npm run build:docs`, `tsc --noEmit`, `vitest run`, `npm run build`), sinkronizimi me remote pas çdo merge-i.
- **`.githooks/pre-commit`:** Skript bash i ri që bllokon commit-et direkte në `main` (përveç merge commits) dhe ekzekuton `npx tsc --noEmit` automatikisht para çdo commit-i. Aktivizuar me `git config core.hooksPath .githooks`.
- Dega `chore/git-workflow-rules` u krijua, u verifikua (`405 teste ✅`, `tsc 0 ✅`, `build ✅`), u commit-ua, u shty, u bashkua në `main` me `--no-ff`, dhe dega e vjetër u fshi.

## [3.0.0] - 2026-11-30
### Shtuar & Përmirësuar (FOV 3D, Fullscreen 4K + AI Prompt, 12 Presete AI, Përputhja 1:1 WebView ↔ 3ds Max & Transferimi i Stadit Hapur/Mbyllur)
- **Kontrolli i Kamerës 3D (FOV 20°–85°) & Ekuivalenti 35mm (`~XXmm`):** Shtuar slider-i i FOV në **`UnifiedViewportHUD.tsx`**, **`ThreePerspectiveView.tsx`**, **`PreviewMode3D.tsx`**, **`UnifiedHandlePreview3D.tsx`**, **`BuildingWorkspace.tsx`** dhe **`LinkageDoorThreeView.tsx`**. Fusha **`calculateCameraPerspective`** në **`src/services/aiRenderPromptGenerator.ts`** dhe **`AiPromptExportModal.tsx`** lexojnë FOV-in real të kamerës dhe e injektojnë automatikisht në promptin AI.
- **Modaliteti Ekran i Plotë (4K Screenshot) & AI Prompt në Fullscreen:** Krijuar hook-u **`src/hooks/useViewportFullscreen.ts`** (`wrapperRef`, fallback i sigurt në iframe) me eksport PNG deri në **4K (`3840px`)** në **`src/utils/webglImageExport.ts`**. Butoni **`Eksporto për AI ✨`** dhe **`<AiPromptExportModal />`** (`z-[80]`) mbeten plotësisht të disponueshëm në Ekran të Plotë në të gjitha pamjet 3D (përfshirë **`PreviewMode3D.tsx`**).
- **12 Presete Materialesh AI:** Zgjeruar **`AiPromptExportModal.tsx`** dhe **`aiRenderPromptGenerator.ts`** nga 4 në **12 presete kuruar** (*Materialet e Projektit*, *Luks Italian*, *Kontrast Druri*, *Japandi*, *Lis i Tymosur & Tunxh*, *E Gjelbër Sage & Terrazzo*, *Obsidian Mat & Arrë me Kanale*, *Travertin Mesdhetar*, *Mikroçimento & Çelik*, *E Bardhë Shkëlqim & Calacatta Gold*, *Blu Nordike & Dru Frashëri*, *Argjilë Terrakota & Lis Evropian*).
- **Përputhja e Modelit WebView ↔ 3ds Max:**
  - **`src/services/wardrobePayload.ts`:** Korrigjuar koordinatat dhe `rotationDeg` për krahët `LShape` (+90°) dhe `UShape` (-90°) pa mbivendosje në qoshe, plus `TopRow`, sirtarët me kuti/doreza dhe nënpjesët e moduleve kompozite.
  - **`src/services/hallwayPayload.ts`:** Përdor ndihmësit e përbashkët `hallwayHandleHelpers`, rregullon krahun B (`+90°`) dhe emeton jastëkun, panelin akustik, raftin e kapeleve, LED, shufra varjeje, sirtarët me kuti dhe `TopBox`.
  - **`src/services/tvFurniturePayload.ts`:** Sirtarët të ndarë (`_Sirtar_*`, `_Kuti`, `_Doreze`), `DropDownDoor` (`openRotXDeg`), kanatat e ndara, raftet, grommet, LED dhe dollapët e sipërm (duke ruajtur `TV_LB_ShpinaHDF` dhe `TV_Ekran_*`).
  - **`src/components/linkageDoor/LinkageDoorThreeView.tsx` & `src/services/linkageDoorSolver.ts`:** Rregulluar zhvendosja e dyfishtë e paneleve në xhep dhe shtuar animacioni **`LinkageSystem_CoverDoor`** në gjeneruesin MaxScript.
- **Transferimi i Stadit Hapur/Mbyllur/Fshehur drejt 3ds Max:** Ngritur gjendjet `doorsOpen` dhe `doorsHidden` në të gjitha hapësirat e punës (`App.tsx`, `WardrobeWorkspace`, `HallwayWorkspace`, `TvFurnitureWorkspace`, `LinkageDoorWorkspace`) me transmetim të `viewportState` dhe `openState` (`openAngleDeg`, `openRotXDeg`, `pullOutCm`/`pullOutMm`, `slideOffsetCm`/`slideOffsetMm`, `openBoundsCm`/`openBoundsMm`) në **`BUILD_KITCHEN`**, **`BUILD_WARDROBE`**, **`BUILD_HALLWAY`**, **`BUILD_TV_FURNITURE`**, **`SolvedLinkageSpec`** dhe **`BUILD_PROJECT`**.
- **Vizualizimi 2D i Shiritave LED në `SchematicView`:** Shtuar vizualizimi grafik 2D i pozicioneve të shiritave LED me vija me ngjyrë të verdhë të zbehtë (`#fef08a` / `#fef9c3`) me efekt ndriçimi (glow filter), linjë thelbësore të ndërprerë dhe etiketë teknike `LED` në Pamjen Ballore (Front) nën dollapët e sipërm e bazat, si dhe në Planimetri (Top View) përgjatë projeksionit të krahëve A, B dhe C sipas vetisë `hasLedStrip` të secilit modul, shoqëruar me artikull të dedikuar në legjendën CAD dhe eksportin PDF.
- **405 teste në 30 skedarë** (përfshirë testin e ri për vizualizimin 2D të LED në `tests/cad2dStandard.test.tsx`), `tsc --noEmit` = 0 gabime, `npm run build` = ✅.

### Shtuar (Sprint LRGX-6: Projekti i Unifikuar 1:N & MCP Multi-Room Workflow)
- Zgjeruar **`src/services/maxBridge.ts`** (`encodeLrgxRecipePayload(settings, placements?)`) me parametrin opsional `placements: LrgxModulePlacement[]`, duke eksportuar `modulePlacements` **1:N** (kitchen / wardrobe / hallway / tvFurniture / linkageDoor → `level` + `roomId` + `wallIndex` + `offsetCm`) drejtpërsëdrejti drejt 3ds Max. Kur `lrgxEnabled=true`, handler `sync_to_3dsmax` në **`src/App.tsx`** dërgon placements bashkë me recetën LRGX.
- Shtuar veprimi MCP **`assign_module_to_room`** (5-i i grupit `building`) në **`server/mcp/protocol.ts`**, **`server/mcp/index.ts`** dhe **`src/App.tsx`** (**20 veprime MCP gjithsej**: 5 scene, 4 cabinetry, 3 production, 3 quoting, 5 building).
- `mcpStateRef` tani ekspozon `lrgxPlacements` (placements 1:N) që lexohet nga handler `sync_to_3dsmax`.
- Shtuar **`Sprint LRGX-6`** describe block në **`tests/lrgxMultiRoom.test.tsx`** me 2 teste: `encodeLrgxRecipePayload` me dhe pa placements.
- Përditësuar **`tests/mcpProtocol.test.ts`** (20 veprime, 5 building group, `assign_module_to_room`) dhe **`tests/mcpServer.test.ts`** (toHaveLength 20).
- **Test live `capture_viewport` LRGX-6.2 i kryer me sukses** nëpërmjet MCP:
  - `building_set_outline` → Drejtkëndësh 1200×800cm, `lrgxEnabled: true`, 4 pika konturi ✅
  - `building_update_params` → `stories: 2`, `wallHeight: 270cm` ✅
  - `building_manage_room` → `Kuzhina` (Kati 1, `room_mx3eub9x_1`) + `Dhoma e Gjumit` (Kati 2, `room_mx3eue2g_2`) ✅
  - `assign_module_to_room` → kitchen → Kuzhina (W0, +0cm) ✅ | wardrobe → Dhoma e Gjumit (W1, +20cm) ✅
  - `capture_viewport 1280×720 JPEG` → Struktura LRGX e dukshme me dysheme + mure ✅
- **395 teste në 29 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅.

### Shtuar (Sprint LRGX-5: `RoomPlacementBar`, Transparenca e Mureve & Konteksti 3D LRGX në të 5 Modulet)
- Krijuar **`src/components/lrgx/RoomPlacementBar.tsx`**: bar i përbashkët `<RoomPlacementBar moduleType="..." />` me selektore **Kati → Dhoma → Muri Wn → Offset cm** dhe çelësin e mënyrës së mureve 3D (**Solid / Transparent / Fsheh Muret**), i integruar në **Kitchen** (`App.tsx`), **Wardrobe**, **Hallway**, **TvFurniture** dhe **LinkageDoor** (`Workspace.tsx`).
- Krijuar **`src/components/lrgx/useLrgxRoomContext3D.ts`**: hook i ripërdorshëm `useLrgxRoomContext3D` që monton grupin 3D `LRGX_Building` brenda skenës Three.js të çdo moduli (respekton `wallDisplayMode`) dhe ekspozon funksionin `applyLrgxPlacementToGroup` (Kati, Offset, snap me `extractLrgxWallSnapZones`).
- Zgjeruar **`src/components/lrgx/buildLrgxBuilding.ts`** (`BuildLrgxBuildingOptions.wallDisplayMode`) dhe **`src/components/lrgx/LrgxBuilding3D.tsx`** (`wallDisplayMode` prop) për muret transparente ose të fshehura kur kamera ndodhet brenda dhomës.
- Integruar `useLrgxRoomContext3D` në **`WardrobeThreeView.tsx`**, **`HallwayThreeView.tsx`**, **`TvFurnitureThreeView.tsx`**, **`LinkageDoorThreeView.tsx`**.
- Gjeneratori i kuzhinës **`ThreePerspectiveView.tsx`** tani lexon `wallDisplayMode` nga `useLrgxBuilding()` dhe snap-on me `applyLrgxPlacementToGroup`.
- Shtuar 3 teste të reja **Sprint LRGX-5** në **`tests/lrgxMultiRoom.test.tsx`** (**386 teste në 28 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

### Shtuar (Sprint LRGX-4: Ndarja si Modul i Pavarur `BuildingWorkspace`, Muret Ndarëse & Dhomat `RoomZone`)
- Krijuar **`src/context/LrgxBuildingContext.tsx`** (`LrgxBuildingProvider`, `useLrgxBuilding`) me ruajtje automatike në `localStorage` (`3dpanel.lrgx.building.v1`) për `settings`, `enabled`, `wallDisplayMode` dhe `placements`, duke e shkëputur gjendjen LRGX nga **`src/App.tsx`** që të aksesohet nga të gjitha modulet.
- Krijuar moduli i pavarur **`src/components/lrgx/BuildingWorkspace.tsx`** (`activeModule === 'building'`) me skenë të dedikuar 3D Three.js, `OrbitControls`, kapje viewport-i për MCP dhe **`BuildingGeneratorPanel`** të integruar (`embedded`), i aksesueshëm nga karta **"Ndërtesa & Dhomat (LRGX)"** në **`src/components/ModuleLauncherHome.tsx`**.
- Zgjeruar **`src/types/lrgx.ts`**, **`src/components/lrgx/buildLrgxBuilding.ts`**, **`src/components/lrgx/PlanEditor2D.tsx`**, **`src/components/lrgx/BuildingGeneratorPanel.tsx`** dhe **`src/services/maxBridge.ts`** (`encodeLrgxRecipePayload`) me muret ndarëse të brendshme (`interiorWalls: LrgxInteriorWall[]`) dhe zonat e dhomave (`rooms: LrgxRoomZone[]`).
- Shtuar veprimi MCP **`building_manage_room`** (`add`, `update`, `remove`, `list`) në **`server/mcp/protocol.ts`**, **`server/mcp/index.ts`** dhe **`src/App.tsx`** (**19 veprime MCP**).
- Shtuar **`tests/lrgxMultiRoom.test.tsx`** dhe përditësuar **`tests/mcpProtocol.test.ts`**, **`tests/mcpServer.test.ts`**, **`tests/linkageDoor.test.tsx`** (**383 teste në 28 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

### Shtuar (Sprint LRGX-3+: Çatia Hip, Undo/Redo LRGX & Wall Snap Live në 3D)
- Shtuar çatia **Hip (4 ujëra, `roof === 5`)** me 4 panele (`LRGX_Roof_Hip_1..4`) në **`src/components/lrgx/buildLrgxBuilding.ts`**.
- Shtuar **Undo/Redo** i dedikuar dhe selektori **Ngjit Kuzhinën 3DPanel (Wall Snap)** në **`src/components/lrgx/BuildingGeneratorPanel.tsx`**, duke e pozicionuar dhe rrotulluar automatikisht `kitchenGroup` te muri i brendshëm i zgjedhur në **`src/components/ThreePerspectiveView.tsx`** (**379 teste në 27 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

### Shtuar (Sprint LRGX-3: UI-ja e Ndërtesës, Wall Snapping & Ura 3ds Max)
- Krijuar **`src/components/lrgx/PlanEditor2D.tsx`**: editor interaktiv 2D SVG për konturin poligonal (drag kulmesh me snap 10 cm), muret e klikueshme `W0..Wn-1`, hapjet dhe vrimën e shkallëve.
- Krijuar **`src/components/lrgx/BuildingGeneratorPanel.tsx`** dhe lidhur në **`src/App.tsx`** (butoni `Ndërtesa LRGX`): 6 seksionet e `LRGX_Main` (Base Plan, Walls & Levels, Doors & Windows, Roof & Chimney, Interior Trim, Straight Stairs), Presetet (`Drejtkëndësh`, `L-Shape`, `U-Shape`, `Vilë 2K`) dhe validimi live `lrgxValidate`.
- Krijuar **`src/services/lrgxWallSnap.ts`**: `extractLrgxWallSnapZones` dhe `snapFurnitureToLrgxWall` për ngjitjen magnetike të mobiljeve 3DPanel përgjatë mureve të brendshme pa bllokuar dyert dhe dritaret e ulëta.
- Zgjeruar **`src/services/maxBridge.ts`** (`encodeLrgxRecipePayload`) dhe **`src/App.tsx`** (`sync_to_3dsmax`): dërgon recetën e plotë JSON Schema v3/v4 (`engine_version: "0.6"`, `units: "cm"`, indekse 1-based) së bashku me mobiljet në 3ds Max.
- Shtuar **`tests/lrgxSprint3.test.tsx`** me 5 teste (**378 teste në 27 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

### Shtuar (Sprint LRGX-2: Gjeneratori 3D Three.js & Zgjerimi i `3dpanel-mcp`)
- Krijuar **`src/components/lrgx/buildLrgxBuilding.ts`** dhe **`src/components/lrgx/LrgxBuilding3D.tsx`**:
  - Muret me prerje rrjete `xs`/`zs` (`lrgxWallSubdivide`) dhe qoshe miter pa CSG, plus kornizat, xhamat dhe kanatet e hapura të dyerve.
  - Dyshemetë dhe tavanet me `THREE.Shape` + `shape.holes` për vrimën e shkallëve (`stairData.hole`).
  - Shkallët e drejta me `InstancedMesh` (hapa & ballina) dhe parmakët (`Rail`/`Post`).
  - Plintat (`skirting`), kornizat e tavanit (`crown`), çatia Flat/Shed/Gable (+ trekëndëshat e fasadës) dhe oxhaku (`LRGX_Chimney`).
- Zgjeruar **`server/mcp/protocol.ts`** dhe **`src/App.tsx`** (`building_set_outline`, `building_update_params`, `building_manage_opening`) për konture të lira `points` / `rectangle`, të gjitha fushat LRGX dhe hapjet me `wallIndex`/`level`/`centerPercent`, pa prekur logjikën ekzistuese të kuzhinës.
- Integruar në **`src/components/ThreePerspectiveView.tsx`** dhe **`src/components/SchematicView.tsx`** me pastrim automatik `disposeThreeSubtree`.
- Shtuar **`tests/lrgxBuilding3d.test.ts`** (**373 teste në 26 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).
- Verifikuar live me `3dpanel-mcp` ndërtimi i godinës 2-katëshe me çati Gable, oxhak, shkallë dhe 4 dritare (`lrgxValidation.valid = true`).

### Shtuar (Sprint LRGX-1: Motori Matematikor & Validimi LRGX 0.6)
- Vendosur rregulla dhe guardrail në **`docs/skills/lrgx_building_engine.md`** (`SKILL: LRGX-BUILDING-ENGINE`).
- Krijuar **`src/types/lrgx.ts`**: skema e plotë `LrgxSettings` & `LrgxOpening` (`schema: 3 | 4`, `units: 'cm'`) në përputhje të plotë me `Room_Generator_Next_0_6.ms` (përfshirë çatinë `1..5` me Hip, `stairOffset`, `stairKind`, `landingDepth`, `chimneyX/Y`, `SlidingDoor`, `Arch`, `entranceSteps`, `autoTerraces`), plus gjeneratorët `createRectangleOutline`, `createLShapeOutline`, `createUShapeOutline`, `createDefaultLrgxSettings`.
- Krijuar **`src/engine/lrgx/lrgxMath.ts`**: portimi në cm i `lrgxArea`, `lrgxGetBounds`, `lrgxOnSegment`, `lrgxIntersects`, `lrgxValidatePolygon` (deri në 256 segmente, horizontalitet Z, kolinearitet, vetë-prerje), `lrgxOffsetSingle` / `lrgxOffset` (miter limit & kontrollet e shembjes së brinjëve), `lrgxInside`, `lrgxInsideContour`, `lrgxWallSubdivide` (rrjeta `xs`/`zs` pa CSG), `lrgxStairData` (me `stairOffset` + `hole` + `landing`) dhe `lrgxRoofBasis` / `lrgxRoofZ` (Flat/Shed/Gable + `ridge90`).
- Krijuar **`src/engine/lrgx/lrgxValidation.ts`**: portimi i `lrgxOpeningValidation` (distancat `>= max(5cm, wallThickness)`, kufijtë miter, prag 0 për dyert/harqet, hapja/mentesha, panelet e dyerve rrëshqitëse) dhe `lrgxValidate` (headroom `>= 220 cm`, `stairOffset >= stairWidth`, konturi dhe përplasja e shkallëve me hapjet).
- Shtuar **`tests/lrgxMath.test.ts`** me **26 teste unitare** (**370 teste në 25 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

### Shtuar (Sprint 3: Arkitektura & Dhoma LRGX — `building_*`)
- Finalizuar të **3 skemat e mbetura** (`refined: true` — **18/18 veprime të kompletuara** në **`server/mcp/protocol.ts`**): **`building_set_outline`**, **`building_update_params`** dhe **`building_manage_opening`**.
- Regjistruar handler-at në **`src/App.tsx`** për konfigurimin e konturit (`layoutShape`, `wallLengthCm`, `cornerAB`, `cornerAC`), parametrave arkitekturorë (`ceilingHeightCm`, `plinthHeightCm`, `worktopDepthCm`, `worktopThicknessCm`, `backsplashMode`, `topBoxEnabled`, `corniceEnabled`) dhe hapjeve (`buildingOpenings` — `add`/`update`/`remove`/`list`).
- Përditësuar `tests/mcpProtocol.test.ts` (**344 teste në 24 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

### Shtuar & Rregulluar (Sprint 2: Prodhimi/Preventivi + Rregullimi i `capture_viewport`)
- **Rregulluar `capture_viewport` (imazhi i zi WebGL):** Shtuar `setViewportCapturer` / `getViewportCapturer` në **`src/bridge/mcpClientBridge.ts`** dhe regjistruar në **`src/components/ThreePerspectiveView.tsx`** mbi `runWithoutSelectionHighlight` + `captureThreeCanvasImage` që pamja 3D të renderohet freskët para leximit të pikselave.
- **Sprint 2 (`production` + `quoting` — 6 veprime):**
  - Finalizuar skemat Zod (`refined: true`) në **`server/mcp/protocol.ts`** për **`run_2d_nesting`**, **`get_cutlist_bom`**, **`export_dxf_or_labels`**, **`calculate_quote`**, **`sync_to_3dsmax`** dhe **`export_glb`**.
  - Regjistruar të 6 handler-at në **`src/App.tsx`** mbi `generateBomFromConfig`, `kitchenPartSpecsToCuttableParts`, `runSheetNesting`, `calculateProjectCosting`, `sendTo3dsMax` dhe `buildKitchenPayload`.
- Shtuar testet e Sprint 2 në `tests/mcpProtocol.test.ts` (**344 teste në 24 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

## [Unreleased] - 2026-11-28
### Shtuar (Sprint 1: Mjetet `cabinet_*` të `3dpanel-mcp`)
- Finalizuar skemat Zod (`refined: true`) në **`server/mcp/protocol.ts`** për **`cabinet_add`**, **`cabinet_update`**, **`cabinet_delete`** dhe **`cabinet_list_presets`**.
- Regjistruar handler-at **`cabinet_list_presets`**, **`cabinet_add`**, **`cabinet_update`** dhe **`cabinet_delete`** në **`src/App.tsx`** mbi `getMcpBridge().registerHandler(...)`.
- Përditësuar **`src/bridge/mcpClientBridge.ts`** (`setActiveModule` ridërgon `hello` kur është i lidhur që `get_bridge_status` të jetë gjithmonë i sinkronizuar).
- Rregulluar `CaptureViewportParamsSchema` në **`server/mcp/protocol.ts`** (`cameraPreset`, `cameraPosition`, `cameraTarget` pa `z.union`/`z.tuple`) për kompatibilitet të plotë me JSON Schema-n e Antigravity MCP.
- Shtuar testet e Sprint 1 në `tests/mcpProtocol.test.ts` (**343 teste në 24 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

### Shtuar (Sprint 0 / Detyra 0.3: Serveri stdio MCP `3dpanel-mcp` & Handler-at bazë)
- Krijuar **`server/mcp/index.ts`**: serveri `McpServer` mbi `StdioServerTransport` (`@modelcontextprotocol/sdk`), që nis `WsBridge` në `127.0.0.1:3945` (ose `MCP_WS_PORT`), ekspozon `get_bridge_status` + të **18 veprimet** e `BRIDGE_ACTION_SPECS` (`registerTool` me `inputSchema` Zod dhe `annotations`), dhe kthen bllok `image` + `text` për `capture_viewport`.
- Shtuar skripti `"mcp": "tsx server/mcp/index.ts"` te `package.json`.
- Regjistruar handler-at bazë në **`src/App.tsx`** (`get_scene_state`, `undo`, `redo`, `clear_project`, `capture_viewport`) mbi `getMcpBridge().registerHandler(...)`.
- Shtuar **`tests/mcpServer.test.ts`** me **4 teste** (duke e çuar suitën në **342 teste në 24 skedarë**, `tsc --noEmit` = 0 gabime, `npm run build` = ✅).

### Shtuar (Sprint 0 / Detyra 0.2: `mcpClientBridge.ts` + Hapi 4: Galeria e Preseteve v3.0.0)

#### Sprint 0 — Detyra 0.2: Ura WebSocket e Klientit (`src/bridge/mcpClientBridge.ts`)
- Krijuar **`src/bridge/mcpClientBridge.ts`** — ura WebSocket e anës së shfletuesit që lidhet me `server/mcp/wsBridge.ts` nëpërmjet `ws://127.0.0.1:3945` (skema `3dpanel.mcp.v1`):
  - `McpClientBridge` — klasa singleton me `connect()`, `destroy()`, `call<A>(action, params): Promise<ToolResult>`, `subscribeStatus()`.
  - Rilidhje automatike çdo `MCP_RECONNECT_INTERVAL_MS` (2000 ms) kur serveri nuk është aktiv.
  - `PendingRequestRegistry` i importuar nga `protocol.ts` — korrelacion `requestId`-based, timeout, `failAll()` kur WebSocket mbyllet.
  - `BridgeHello` dërguar menjëherë pas `open` me `clientId` (UUID sesioni), `appVersion: '3.0.0'`, `activeModule`, dhe `actions: BRIDGE_ACTIONS`.
  - Kalim në `'connected'` vetëm pasi vjen `hello_ack` nga serveri.
  - `getMcpBridge()` — singleton global (për `App.tsx`).
  - `useMcpBridge()` — hook React që ekspozon `{ call, status }` te komponentët (`ThreePerspectiveView`, etj.).
- Shtuar **`tests/mcpClientBridge.test.ts`** me **17 teste** (mock WebSocket, `vi.useFakeTimers()`): lidhja, `hello`, `call()` me përgjigje/timeout/gabim, kërkesat hyrëse (`registerHandler` / `NOT_IMPLEMENTED_YET`), rilidhja, `subscribeStatus`, `destroy`, mesazhe të pavlefshme.
- Lidhur në `src/App.tsx`: kur URL-ja përmban `?mcp=true`, `getMcpBridge().connect(activeModule)` aktivizohet automatikisht dhe `setActiveModule` sinkronizohet me modulin aktiv.

#### Hapi 4 — Galeria e Preseteve v3.0.0
- **Kitchen K09–K12** (`src/config/referenceScenarios.ts`): K09 *Walnut • Ivory • Amber* (LShape), K10 *Taupe • Marble • Brass* (Straight + Fluted + HiddenBacksplashNiche), K11 *Forest • Marble • Brass* (UShape), K12 *Luxury Reveal* (Fluted 22 mm + WalnutVeneer + HiddenBacksplashNiche). Eksportohen `REFERENCE_SCENARIOS_BASE` (K01–K08) dhe `REFERENCE_SCENARIOS` (K01–K12).
- **TV Furniture R04–R36** (`src/config/tvFurniturePresets.ts`): 33 presete të reja (R04 Dark Walnut → R36 Luxury Reveal Fluted) duke sjellë totalin në **36 presete**.
- **`TvScreenSizeInch`** zgjeruar me **`85`** (`src/types/tvFurniture.ts`) dhe shtuar dimensionet: `85: { widthCm: 190, heightCm: 109, depthCm: 5.5 }`.
- Shtuar **`tests/v3Presets.test.ts`** me **20 teste** (Kitchen, Wardrobe, TVSET, FLUTED_STANDARDS).

#### Rregullime TypeScript (0 gabime `strict: true`)
- `src/components/PreviewMode3D.tsx`: Rregulluar qasja `mod.style` → `(mod as unknown as Record<string, unknown>)['style']`.
- `src/config/tvFurniturePresets.ts`: Rregulluar `'BrassBar'` → `'LinearBar'`, `'RingPull'` → `'Knob'`, `50` → `55`, `43` → `65`.
- `tests/v3Presets.test.ts`: Rregulluar cast-et me `as unknown as Array<Record<string, unknown>>` dhe assertions e `layoutShape` (`'LShape'`, `'UShape'`).

#### Metrika: **338 teste kalojnë (23 skedarë)** · `tsc --noEmit` = **0 gabime** · `npm run build` = ✅

### Shtuar (Sprint 0 / Detyra 0.1: `3dpanel-mcp`, protokolli i urës)
- Krijuar **`server/mcp/protocol.ts`** (skedar i pastër: vetëm `zod`, pa Node/DOM, i përdorshëm nga serveri MCP dhe nga shfletuesi): skema `3dpanel.mcp.v1`, WebSocket `ws://127.0.0.1:3945`, zarfet `request` / `response` / `progress` / `hello` / `hello_ack` me `requestId` (UUID), timeout parazgjedhur `10000 ms` (30000 ms për `run_2d_nesting`, `sync_to_3dsmax`, `export_dxf_or_labels`, `export_glb`), rilidhje çdo `2000 ms`, regjistri i 18 veprimeve me skema parametrash (`capture_viewport`, `undo`, `redo`, `clear_project`, `get_scene_state` të finalizuara; të tjerat vendmbajtëse deri në Detyrën 0.3), `PendingRequestRegistry` (korrelacioni dhe timeout), dhe `ToolResult` `{ ok, data?, error? }`.
- Shtuar **20 teste** te `tests/mcpProtocol.test.ts`.
- Shtuar në `devDependencies`: `@modelcontextprotocol/sdk`, `zod`, `ws`, `@types/ws`, `tsx`.

## [2.9.0] - 2026-11-22
### Shtuar (Faza 4: Skena e Unifikuar `ProjectDocument` `1:N` mbi IndexedDB & `BUILD_PROJECT`)
- Krijuar kontrata **`src/types/projectDocument.ts`** (`PROJECT_DOCUMENT_SCHEMA = '3dpanel.project.v3'`, `BUILD_PROJECT_SCHEMA = '3dpanel.project.build.v1'`, `ProjectScenePlacement`, `MaxCoordinatesMm`, `PlacedModule<T>`, `ProjectDocument 1:N`, `BuildProjectPayload`).
- Krijuar adapteri **`src/services/projectBuildRequest.ts`**: konvertimi `cmToMm`, transformimi strikt *right-handed* $(\text{Max.X}, \text{Max.Y}, \text{Max.Z}) = (\text{xMm}, -\text{zMm}, \text{yMm})$ ($\det = +1$), validimi & ndërtimi i të 5 vertikaleve (`buildProjectPayload`), dhe `collectProjectCuttableParts` për Nesting/QR të kombinuar.
- Krijuar ruajtja **`src/services/projectDocumentStorage.ts`** mbi **IndexedDB (`3dpanel_projects_db`, store `projects`)** me fallback të sigurt në `localStorage` (`5 MB`), migrimi `importActiveWorkspacesToProjectDocument`, dhe menaxheri grafik **`src/components/project/ProjectDocumentModal.tsx`** (`Projekti i Unifikuar (1:N)` në `ModuleLauncherHome.tsx` & `App.tsx`).
- Implementuar **`BUILD_PROJECT`** dhe fushat `supportsUnifiedProject` / `coordinateMapping` në `src/services/maxBridge.ts`, si dhe **10 teste të reja** në `tests/projectDocument.test.tsx`, duke e çuar suitën në **200 teste në 13 skedarë (100% kaluese)**. Për detajet e plota, shih [`/CHANGELOG.md`](/CHANGELOG.md).

## [2.8.5] - 2026-11-21
### Shtuar (Sprint 3B: Moduli i 5-të `"Mobilje TV"` / Living Room TV Wall Unit)
- Krijuar modeli dhe presetet e **`Mobilje TV`** (`src/types/tvFurniture.ts`, `src/config/tvFurniturePresets.ts`, `src/services/tvFurnitureStorage.ts`) me lowboard (`Drawers`, `DropDownDoor`, `HingedDoors`, `OpenMediaShelf`), TV (`55"`, `65"`, `75"`), panel akustik `12 mm` + listela `25×22 mm` me LED, dollapë të sipërm opsionalë (`ClosedCabinet`, `GlassVitrine`, `OpenShelf`), 3 presete industriale dhe ruajtje `1 MB` / `NaN`-safe në `localStorage`.
- Implementuar validimi me zgjidhje 1-klikim (`src/services/tvFurnitureValidation.ts`), BOM-i vektorial + panele akustike modulare `<= 600 mm` + HDF `4 mm` (`src/services/tvFurnitureBom.ts`), integrimi me Nesting 2D & Etiketat QR (`cutListAdapter.ts`, `TvFurnitureBomModal.tsx`), dhe pamjet CAD 2D **`TV_FURNITURE_2D_BLUEPRINT`** (`0.4 cm` HDF, Ballore/Planimetri/Prerje Anësore + White-Mode PDF) në `TvFurnitureSchematicView.tsx`.
- Implementuar skena 3D studioje me listela 3D, LED pas TV-së, `Edged Faces` & `Ambient` + PNG transparent (`TvFurnitureThreeView.tsx`), kontrata 3ds Max (`tvFurniturePayload.ts` + **`BUILD_TV_FURNITURE`** dhe `'tvFurniture'` në `HELLO` te `src/services/maxBridge.ts`), karta e 5-të `Hap Mobilje TV` në `ModuleLauncherHome.tsx`, workspace-i i plotë (`src/components/tvFurniture/*`), dhe `tests/tvFurniture.test.tsx` (12 teste), duke e çuar suitën në **190 teste në 12 skedarë (100% kaluese)**. Për detajet e plota, shih [`/CHANGELOG.md`](/CHANGELOG.md).

## [2.8.0] - 2026-11-21
### Shtuar (Sprint 3A: `CabinetRun Stretch (Auto vs Fixed)` & `Auto-Fill` i Murit)
- Shtuar fusha opsionale `widthMode?: 'Fixed' | 'Auto'` (`ModuleWidthMode`, `getDefaultWidthMode`, `getEffectiveWidthMode`) në `src/types/kitchen.ts` me përputhshmëri të plotë prapa (`undefined -> 'Fixed'`) dhe validim `V-02` në `src/services/kitchenValidation.ts`.
- Krijuar **`src/services/kitchenAutoFill.ts`** (`getModuleWidthBounds`, `stretchKitchenRun` me ruajtje të `'Fixed'`, rishpërndarje proporcionale mbi `'Auto'` brenda kufijve `BASE_MODULE_METAS`, `WallFiller` `0.5–15 cm`, sugjerim `BaseSpiceCabinet` `15–30 cm`, gabim bllokues për mure shumë të ngushta, dhe `autoFillKitchenRun` me ergonomi `>= 60 cm`).
- Integruar çelësi `[Fiks (Fixed)]` / `[Automatik (Auto)]` në `src/components/ModuleInspector.tsx`, butonat dhe modalet e parapamjes *Live Preview* (`Përshtat me Murin (Stretch)` & `Plotëso Automatikisht`) në `src/components/ModuleTimeline.tsx`, dhe transaksioni 1-hapësh Undo/Redo (`commitHistory()`) në `src/App.tsx`.
- Shtuar `tests/autoFill.test.tsx` (10 teste), duke e çuar suitën në **178 teste në 11 skedarë (100% kaluese)**. Për detajet e plota, shih [`/CHANGELOG.md`](/CHANGELOG.md).

## [2.7.0] - 2026-11-21
### Shtuar & Unifikuar (Sprint 2: Etiketat QR të Prodhimit & Unifikimi Vektorial i BOM PDF)
- Krijuar gjeneruesi vektorial i etiketave të prodhimit **`src/services/panelLabelPdf.ts`** (`QRCode.create` + `jsPDF.rect` 100% vektorial, zero `<canvas>`, format A4 Portrait `2 × 5 = 10` etiketa/faqe, skemë 4-anësore kantimi `2 mm` / `0.4 mm` / `0 mm`, koordinatë `Fleta #X · Pjesa #Y`, `CNC Poligonale`, dhe mbrojtje kur plani i nesting-ut është i skaduar).
- Përditësuar `computeCutListRevisionHash` (`src/services/cutListAdapter.ts`, `src/services/sheetNestingEngine.ts`) që të përfshijë `PanelOverride` (`materialKey`, `grainLocked`, `edgeBandingMm`) dhe shtuar butoni **`Printo Etiketat (QR)`** në `NestingViewer.tsx`, `BomModal.tsx`, `WardrobeBomModal.tsx` dhe `HallwayBomModal.tsx`.
- Hequr plotësisht varësia **`html2pdf.js`** (`package.json`, `vite.config.ts`) dhe unifikuar të 4 eksportet BOM PDF (Kuzhinë, Dollap, Korridor, `LinkageDoor`) mbi motorin vektorial **`jsPDF` + `jspdf-autotable`** (`src/services/bomVectorPdf.ts`).
- Shtuar `tests/labelsAndPdf.test.tsx` (12 teste), duke e çuar suitën në **168 teste në 10 skedarë (100% kaluese)**. Për detajet e plota, shih [`/CHANGELOG.md`](/CHANGELOG.md).

## [2.6.0] - 2026-11-21
### Shtuar (Sprint 1: 2D Sheet Nesting, `CuttablePanelPart` & Eksport Vektorial PDF)
- Krijuar kontrata e përbashkët `CuttablePanelPart` (`src/types/cutList.ts`), presetet e fletëve `2800×2070` / `2440×1220` (`src/types/nesting.ts`, `src/config/rules.json`) dhe adaptorët për Kuzhinë, Dollap & Korridor (`src/services/cutListAdapter.ts`) me detektim fije druri (`grainLocked`) dhe `computeCutListRevisionHash`.
- Implementuar motori i pastër 2D Guillotine Bin-Packing (`src/services/sheetNestingEngine.ts`) me grupim `(materialKey, thicknessMm)`, kufij `trimMarginMm` / `sawKerfMm`, bllokim rrotullimi për `grainLocked`, verifikim `oversizedParts`, mbetje `offcuts` dhe `calculateSheetNestingKpis`.
- Integruar tab-i **`Plani i Prerjes (Nesting)`** (`src/components/bom/NestingViewer.tsx`) brenda `BomModal`, `WardrobeBomModal` dhe `HallwayBomModal`, me banner invalidimi `"I skaduar — Rillogarit"` dhe eksport vektorial A4 Landscape me `jsPDF` (`src/services/nestingVectorPdf.ts`).
- Shtuar `tests/nesting.test.tsx` (16 teste), duke e çuar suitën në **156 teste në 9 skedarë (100% kaluese)**. Për detajet e plota, shih [`/CHANGELOG.md`](/CHANGELOG.md).

## [2.5.0 – 2.5.1] - 2026-11-20
### Shtuar & Rregulluar (Standardi Unik CAD 2D, Korridori 3D/2D, Dollapi `Edged Faces` & Auditimi SSOT)
- Krijuar **Standardi Unik Inxhinierik CAD 2D** (`src/services/cad2dStandard.ts`, `src/components/cad/Cad2dPrimitives.tsx`) me `CAD_2D_STANDARD`, `getCadHdfThicknessCm` (`0.3 cm` / `3 mm` për Kuzhinën nga `rules.json` vs `0.4 cm` / `4 mm` për Dollapin & Korridorin), `computeNonClippingSvgHeight`, komponentët vektorialë White-Mode PDF dhe blueprint-in e detyrueshëm **`TV_FURNITURE_2D_BLUEPRINT`** (`Mobilje TV`, Receta #13).
- Aplikuar standardi në **Kuzhinë** (`SchematicView` Top View + `SideSectionView` me `3 mm` HDF), **Dollap** (`WardrobeSchematicView` Top & Side + `Edged Faces`/`Ambient` në `WardrobeThreeView`), **Korridor** (`HallwayThreeView` shufra paralele + hapja e dyerve/sirtarëve + `HallwayPreviewMode3D` + `Edged Faces` + plan/prerje 2D, `BUG-027`), dhe **Linkage Pocket Door** (tab-i i 4-t **`Prerje Tërthore (Section)`** me eksport PDF, `BUG-029`).
- Unifikuar skedari qendror **`SSOT_v2.5.1.md`**, etiketuar qartë `ProjectDocument`/`BUILD_PROJECT` si `[PLANNED / SPEC v2.6]` (ndryshe nga `BUILD_LINKAGE_DOOR` `[IMPLEMENTED]`), dhe fiksuar rregulli i prerë *right-handed* $(\text{Max.X}, \text{Max.Y}, \text{Max.Z}) = (\text{xMm}, -\text{zMm}, \text{yMm})$.
- Suita e testeve u zgjerua në **140 teste në 8 skedarë (100% kaluese)**. Për detajet e plota, shih [`/CHANGELOG.md`](/CHANGELOG.md).

## [2.4.0] - 2026-11-19
### Shtuar & Rregulluar (Katalogu 18-Module, CNC & Pariteti BOM)
- Shtuar **5 modulet e reja baze të kuzhinës** (`BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`, `BaseSpiceCabinet`, `DustbinCabinet`) në `catalog.json` (`3dpanel.catalog.v2` / `2026.11.1`), `kitchen.ts`, `kitchenValidation.ts` (`V-02`/`V-03`/`V-04`/`V-08` me mbrojtje `isFiniteInRange` ndaj `NaN`), `partSpecGenerator.ts` (prerje eksplicite CNC `lengthMm`/`widthMm`, plint 3-pjesësh 45° dhe plint 2-pjesësh L 90°), `bomCalculator.ts` (metrat e ekspozuar J-Pull/Gola dhe plinthit, plus mekanizmat 40kg/16L/20L/shportë 3-katëshe/mentesha 45°/95°/165°+135°) dhe pamjet 2D/3D/Preview3D.
- Rregulluar ballët asimetrikë `1+2` / `1+1+2` për `DrawerPack` (`BUG-024`), unifikimi i `SinkUnit` pa tavan të mbyllur (`BUG-025`), dhe numërimi i 1 doreze + menteshave `135°` për `BaseCornerBiFold` (`BUG-026`).
- Suita e testeve u zgjerua në **128 teste në 7 skedarë (100% kaluese)**. Për detajet e plota, shih [`/CHANGELOG.md`](/CHANGELOG.md).

## [2.3.3] - 2026-11-18
### Përmirësuar & Ndryshuar (P0 — Konsolidim SSOT)
- **Kontrata `SolvedLinkageSpec` (`3dpanel.linkage.spec.v1`)**: `linkageDoorSolver.ts` prodhon JSON-in kanonik të zgjidhur (`buildSolvedLinkageSpec` / `exportSolvedLinkageSpecJson`), kurse C# (`LinkageDoorSpecLoader`) e konsumon pa dubluar formulat `Solve()`.
- **Deklarimi eksplicit i `jspdf` (`^4.2.1`)**: Shtuar në `package.json` për eksportin vektorial 2D (`svgVectorPdf.ts`).
- **Sinkronizimi i Plotë SSOT**: Kapitujt `00`–`17` të `app/applet/docs/ssot/` u përditësuan për të mbuluar modulin e 4-t `Linkage Pocket Door`, `schematicViewport.ts`, `svgVectorPdf.ts` dhe **122 teste në 7 skedarë**.

## [2.3.0 – 2.3.2] - 2026-11-18
- Shtuar moduli i 4-t **Linkage Pocket Door** (`6063-T5`, *Pivot & Slide*, animacion kinematik 3D/2D, BOM CSV/PDF, MaxScript rig, White Mode Vector 2D PDF) dhe shërbimi `schematicViewport.ts` për shkallëzimin proporcional `ceilingHeightCm` (`BUG-016` – `BUG-023` zgjidhur). Për detajet e plota të këtyre versioneve, referojuni [`/CHANGELOG.md`](/CHANGELOG.md).

## [2.2.0] - 2026-11-17
### Shtuar
- **Sistemi i Çzgjedhjes së Modulit (Deselect)**:
  - Shtuar butoni `Çzgjidh` në shiritin 3D, në kokën e `ModuleInspector`/`WardrobeInspector`/`HallwayInspector` dhe në shiritin e sekuencës (`ModuleTimeline`, `WardrobeTimeline`, `HallwayTimeline`).
  - Çzgjedhje me klikim në hapësirë boshe të skenës 3D (Three.js `Raycaster`), riklikim mbi modulin e përzgjedhur, klikim në sfondin bosh 2D SVG, dhe me tastin `Escape`.
- **Eksport PNG me Sfond Transparent & Çzgjedhje Automatike për AI (Nano Banana & Image-to-Image)**:
  - Sfond 100% Transparent (Alpha Channel): Aktivizuar `alpha: true` në të gjithë WebGLRenderers. Gjatë eksportit PNG, `scene.background` dhe `scene.fog` bëhen `null`, clearColor vendoset me `(0x000000, 0)`, dhe rrafshi i dyshemesë (`studio-floor-plane`) me rrjetën (`studio-grid-helper`) fshihen përkohësisht.
  - Deselektim Automatik: Në klikim të `Eksporto PNG` ose `Kopjo`, çdo modul aktiv çzgjidhet automatikisht (`onSelectModule(null)`), dhe `runWithoutSelectionHighlight()` siguron zero konture ose shkëlqime selektimi në imazh.
  - Butoni i Ndërrimit të Sfondit: Butoni ndërveprues `[Sfond Transparent]` / `[Sfond Studio]` në shiritin 3D për kalim të menjëhershëm midis kanvasit pa sfond dhe studios neutrale.
  - Butonat `Eksporto PNG (Transparent)` (HD 1920px supersampling) dhe `Kopjo` (clipboard PNG me shkarkim fallback) në të gjitha pamjet 3D.
  - Emërtim me etiketë `_Transparent`: `3DPanel_<Zona>_Transparent_YYYY-MM-DD_HHMMSS.png`.
- **Pamja Anësore Teknike (Side Elevation / Section View)**:
  - Prerje tërthore teknike 2D (SVG) e profilit të kuzhinës me bazë 56×82 cm, plint 10×5 cm (Notch Variant B i tërhequr 5 cm), banak 3.8 cm që del 2 cm, backsplash 60 cm me linjë ndriçimi LED, dhe të sipërme 35 cm me kuota CAD.
- **Sistemi i Formës së Kuzhinës (Straight, L-Shape, U-Shape)**:
  - Përzgjedhës i formës në Top Bar: I Drejtë (Straight), Në Formë L (me Krahun A, Krahun B me kënd 90° dhe CornerBase), dhe Në Formë U (Krahët A, B, C me 2 module qosheje).
  - Përditësimi i eksportit JSON për 3ds Max me `layout`, `runA`, `runB`, `runC`.
- **Standardet Pascal3D & Unifikimi i Kuotave Vertikale**:
  - Kuota fikse e tavanit të kolonave: `Tall Datum = 217.8 cm` (Plinti 10 cm + Karkasa 207.8 cm).
  - Përmasat standarde europiane për nishat: furrë 59.5 cm, mikrovalë 39.0 cm, frigorifer 178.0 cm, lavastovilje 60/45 cm, vatër 60/75 cm.
  - Formula e Urës së Qoshes për format L/U: `bridgeWidth = BaseDepth (56 cm) - WallDepth (35 cm) = 21 cm`.
- **Sistemi i Ndriçimit 3D (Studio 3-Point Lighting Rig)**:
  - Sfondi gri neutrale studioje (`#323949`), ndriçim 3-point (`HemisphereLight`, `Key Light` me hije të buta PCF 2048, `Fill Light`, `Rim Light`), ndriçim linear LED nën të sipërmet, dhe reflektime PBR me `RoomEnvironment`.
- **Stabiliteti & Mbrojtja e Kodit**:
  - `ErrorBoundary` me ndërfaqe rikthimi në shqip, hook `useWebglGuard` për menaxhimin e humbjes/rikthimit të kontekstit WebGL, pastrim me `disposeThreeSubtree()`, kufizim 1 MB në `localStorage`, dhe chunking i optimizuar në `vite.config.ts`.
- **Regjistri i Bug-eve (`bug-registry.md`)**:
  - Krijimi i regjistrit të plotë të defekteve me status aktiv/zgjidhur.

### Ndryshuar
- Ruajtja e këndit të kamerës gjatë përzgjedhjes së moduleve në Dollap dhe Garderobë 3D (nuk rivendoset më kamera).
- Pastrim i plotë i kohëmatësve `timersRef` dhe referencave të çmontimit `isMountedRef`.
- Hierarki vertikale e saktë në skicën 2D: Baza (0–82 cm), Banaku 3.8 cm (82–85.8 cm), Backsplash (85.8–145.8 cm me vijë të ndërprerë 60 cm), Të sipërmet (145.8–217.8 cm).
- Suita e testeve u zgjerua në **99 teste** që kalojnë 100% me sukses.

## [2.1.1] - 2026-11-17
### Shtuar
- Eksporti i pamjes **3D Perspektivë si imazh PNG me rezolucion të lartë (HD)** (`src/utils/webglImageExport.ts`) dhe kopjimi i drejtpërdrejtë në clipboard (`Kopjo` / `Ctrl+V`) në `ThreePerspectiveView`, `PreviewMode3D`, `WardrobeThreeView` dhe `HallwayThreeView`, plus opsioni `Rrjeta` / `Pa Rrjetë` për sfond të pastër studioje në input-e image-to-image me Nano Banana ose modele të tjera AI.
- Komponenti `ErrorBoundary` (`src/components/ErrorBoundary.tsx`) për izolimin e gabimeve të renderimit dhe rikuperimin e drejtpërdrejtë në UI (`Provo përsëri` / `Kthehu në Home`) rreth moduleve lazy (`WardrobeWorkspace`, `HallwayWorkspace`) dhe të gjitha skenave 3D WebGL (`SchematicView`, `WardrobeSchematicView`, `HallwaySchematicView`).
- Moduli i përbashkët `src/utils/webglUtils.ts` me zbulim të memorizuar `detectSoftwareGl()` dhe pastrim rekursiv të deduplikuar `disposeThreeSubtree()` për geometri, materiale, tekstura dhe `LineSegments` (`EdgesGeometry`, `Box3Helper`).
- Testet e regresionit të stabilitetit në `tests/stability.test.tsx` (100% izolim `ErrorBoundary`, validim strikt i parserëve JSON dhe pastrimi i resurseve Three.js).

### Ndryshuar
- **Stabiliteti Three.js & WebGL**: Integrimi i `useWebglGuard` dhe mbrojtja ndaj humbjes/rikthimit të kontekstit (`contextLost`, `retryCount`), pastrimi i `RoomEnvironment`, `PMREMGenerator` `envTarget`, `GridHelper`, `OrbitControls`, `ResizeObserver`, dhe fshirja e sigurt e `gl.deleteSync` në `WardrobeThreeView`, `HallwayThreeView`, `ThreePerspectiveView` dhe `PreviewMode3D`.
- **Cikli i jetës React & eksporti**: Shtuar vargjet e sakta të varësive për eksportin PDF 2D, pastrim i `isMountedRef` / `setTimeout` / `URL.revokeObjectURL` në `App`, `WardrobeWorkspace`, `HallwayWorkspace` dhe modalet BOM/Bridge; rregulluar `handleUndo`/`handleRedo` në `WardrobeWorkspace` me përditësim funksional të gjendjes.
- **Siguria e parserëve & paketimi**: Përforcim strukturor në `projectStorage.ts`, `wardrobeStorage.ts` dhe `hallwayStorage.ts` (kufi `1 MB`, kontrolle për objekte/vargje/numra të fundëm, `localStorage` guards); ndarje optimale e chunk-eve (`vendor-three`, `vendor-pdf`, `vendor-icons`, `vendor-react`) në `vite.config.ts`.

## [2.1.0] - 2026-11-16
### Shtuar
- Varianti i ri për `CooktopUnit`: `"Furrë + sirtar"` (`oven_drawer`) si parazgjedhje për modulet e reja, duke integruar nishë furre 59.5 cm (`ovenOpeningHeightCm`), panel mbështetës furre me prerje ventilimi, trup furre si pajisje e jashtme (`OVEN60` + `HOB`), dhe një sirtar të cekët poshtë.
- Seksioni vizual 3D i furrës (`ovenPlaceholder3D.ts`) për pamjet Perspective dhe Preview Mode 3D.
- Llogaritja e saktë e brendësisë së sirtarit (`calculateCooktopOvenDrawerDimensions`) në `App.tsx` me zbritjen e plinthit, nishës 59.5 cm dhe paneleve mbështetëse (3.6 cm total), duke garantuar lartësi minimale dhe front sirtari të linjëzuar (`11.9 cm` standard / `10.3 cm` Gola).
- Afishimi i detajeve të llogaritura të furrës dhe sirtarit në `ModuleInspector`.
- Përmirësime në shfrytëzimin e hapësirës UI dhe skajet e paneleve transparente në Preview Mode 3D.

### Ndryshuar
- Shtohet opsioni i përzgjedhjes së variantit të vatrës në katalog dhe inspektor (`Furrë e Integruar + 1 Sirtar Poshtë` vs `2 Sirtarë (Pa Furrë)`).
- Ruajtja e përputhshmërisë prapa (projektet e vjetra pa variant mbeten `two_drawers`).
- Zgjeruar `parity.test.tsx` me 13 teste për verifikimin e specifikimit të vatrës dhe dimensionimit.

## [2.0.0] - 2026-11-14
### Shtuar
- Moduli i Dollapëve (Wardrobe v2) i plotëuar në 4 faza (`N-01..N-18`, `G-01..G-28`, `WS01..WS10`), me pamje 2D/3D për dyer të harkuara (arched), doreza (Butterfly, HalfMoon, RingPull), rafte me skaje të lakuar në OpenTower, dhe kompozite (`BedBridge`, `IntegratedDesk`, `VanityTable`, `TvTower`, `Nightstand`).
- Funksioni `handleAutoFixErgonomics` në `App.tsx` dhe butoni 'Fix' në `ModuleInspector` për rregullimin e lartësisë së varëses (`≤ 190 cm`).
- Paneli në kohë reale i listës së komponentëve (BOM) për modulin e selektuar në `ModuleInspector`.
- Dokumentacioni SSOT i plotë te `docs/ssot/`.

### Ndryshuar
- Përditësuar udhëzuesi teknik për integrimin C# + MAXScript dhe React/Vite.
- Përmirësuar logjika e gjeometrisë 3D dhe raporteve BOM.


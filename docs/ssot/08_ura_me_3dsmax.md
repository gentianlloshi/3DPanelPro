# 08. Ura me 3ds Max & Serveri MCP

Data: 2026-12-01 | Versioni: `v3.1.0` | Burimi: `src/services/maxBridge.ts`, `server/mcp/`, `src/bridge/mcpClientBridge.ts`, `src/services/projectBuildRequest.ts`, `src/services/kitchenBuildRequest.ts`, `src/services/tvFurniturePayload.ts`, `src/components/BridgeConsoleModal.tsx`, `src/services/linkageDoorSolver.ts`

## 1. Protokolli i Komunikimit WebView2 (`3dpanel.msg.v2`)
- **Skema e Kërkesës (Request Schema):** `BRIDGE_SCHEMA_REQ = '3dpanel.msg.v2'` (`src/services/maxBridge.ts` & `src/services/kitchenBuildRequest.ts` me 18 `BaseModuleType` të katalogut `2026.11.1`).
- **Skema e Përgjigjes (Response Schema):** `BRIDGE_SCHEMA_RES = '3dpanel.res.v2'` (`src/services/maxBridge.ts`).
- **Origjina e Pritur:** `EXPECTED_ORIGIN = '3dpanel.local'`.
- **Veprimet e Urës (`BridgeAction`) `[IMPLEMENTED]`:**
  - `'HELLO'` (`supportedVerticals: ['kitchen', 'wardrobe', 'hallway', 'tvFurniture', 'linkageDoor']`, `supportsUnifiedProject: true`, `coordinateMapping: '(xMm, -zMm, yMm)'`, `units: 'cm/mm'`)
  - `'VALIDATE_KITCHEN'`
  - `'BUILD_KITCHEN'`
  - `'BUILD_WARDROBE'`
  - `'BUILD_HALLWAY'`
  - `'BUILD_TV_FURNITURE'`
  - `'BUILD_LINKAGE_DOOR'`
  - `'BUILD_PROJECT'` (**`[IMPLEMENTED]`**): Eksport në bllok (`3dpanel.project.build.v1`, `units: 'mm'`, `determinant: 1`) i `ProjectDocument` (`1:N`) për të 5 vertikalet përmes `buildProjectPayload` (`src/services/projectBuildRequest.ts`).
  - `'EXPORT_BOM'`
  - `'CANCEL'`
- **Gjendjet e Urës (`BridgeState`):** `'RECEIVED' | 'ACCEPTED' | 'BUILDING' | 'DONE' | 'FAILED' | 'REJECTED'`.
- **Idempotenca:** Kontrolli përmes `seenRequests.has(requestId)` parandalon ridërtimin e të njëjtit `requestId`.
- **Transporti & FIFO:** Përdor `window.chrome.webview.postMessage` me queue FIFO dhe timeout default `30000 ms`.
- **Trajtimi i Gabimeve:** Klasa `BridgeError` kap gabimet e urës me kode specifike (`BridgeErrorCode`).

## 2. Konvertimi i Koordinatave `Y-up` ⇄ `Z-up` & Njësive (`cm → mm`)
- `kitchenBuildRequest.ts`, Dollapi (`wardrobePayload.ts`), Korridori (`hallwayPayload.ts`), Mobiljet TV (`tvFurniturePayload.ts`) dhe motori arkitekturor LRGX serializojnë përmasat në **`cm`** (`"units": "cm"`), ndërsa `LinkageDoor` operon në **`mm`**.
- Gjatë konvertimit për 3ds Max, shkallëzimi `cm → mm` (`× 10`) aplikohet **para** mapimit të boshteve (`xMm = xCm * 10`, `yMm = yCm * 10`, `zMm = zCm * 10`).
- **Rregulli i Prerë *Right-Handed* ($\det = +1$, pa pasqyrim):**
  $$(\text{Max.X},\ \text{Max.Y},\ \text{Max.Z}) = (\text{xMm},\ -\text{zMm},\ \text{yMm})$$
  `wardrobePayload.ts`, `hallwayPayload.ts` dhe `tvFurniturePayload.ts` i konvertojnë të gjitha `boundsCm`, `openBoundsCm` dhe `hingePivotCm` në hapësirën kanonike Z-up (`coordinateSystem: '3dsMax_Zup_RightHanded'`, `determinant: 1`), kështu frontet e Krahut A drejtohen drejt **`-Max.Y`**, Krahu B (`+90°`) shtrihet drejt `-Max.Y` duke shikuar `+Max.X` dhe Krahu C (`-90°`) shtrihet drejt `-Max.Y` duke shikuar `-Max.X`.

## 3. Transferimi i Stadit Hapur/Mbyllur (`openState` / `viewportState`) & Gjeometria e Veçantë
- Gjendjet e kanatave dhe sirtarëve (`doorsOpen`, `doorsHidden`, `openAngleDeg`, `openRotXDeg`, `pullOutMm`, `slideOffsetMm`) transmetohen automatikisht në payload-et e ndërtimit drejt 3ds Max:
  - Kanatat rrotulluese eksportojnë këndin real të hapjes dhe `hingePivotCm` në `-Max.Y`.
  - Sirtarët eksportojnë zhvendosjen e tërheqjes dhe `openBoundsCm` të zhvendosura drejt frontit (`-Max.Y`).
  - `OpenTower` me `hasCurvedEnd: true` (`wardrobePayload.ts`) serializohet me `shape: 'curved'` + `curvedGeometry` (`radiusCm`, `curveSegments: 16`, `contourPointsCm`, `arcPointsCm`) dhe `_ShtyllaKendore` (pa `_AnaDjathtas`).
  - Dyer me xhep (`generateMaxScriptEmitter` në `linkageDoorSolver.ts`) gjenerojnë xhepin me zgavër 5-paneleshe `18mm` + ndarës, 4 profile `20×40mm` + xham `8mm`, rrota anti-sway, amortizatorë, shirit dyshemeje, dorezë të inkasuar dhe kinematikën 3-aksëshe **Pivot & Slide** (`X_Position`, `Y_Position`, `Z_Rotation`) për `LinkageSystem_CoverDoor`.

## 4. Receta e Ndërtesës LRGX dhe Placements `1:N` (`encodeLrgxRecipePayload`)
- `encodeLrgxRecipePayload(settings, placements)` serializon strukturën e plotë shumëkatëshe LRGX në JSON Schema v3/v4 (`engine_version: "0.6"`, `units: "cm"`):
  - Konturi i jashtëm poligonal, muret ndarëse të brendshme (`interiorWalls`) dhe dhomat/zonat funksionale (`rooms: LrgxRoomZone[]`).
  - Timpanët trekëndorë të çatisë Gable (`gableEndWalls`: `LRGX_GableEnds_1..2`) dhe pllaka e sipërme (`topSlab`: `LRGX_TopSlab`) nga burimi i unifikuar `lrgxMath.ts`.
  - Të gjitha fushat Schema v4 në `params` (`entranceSteps`, `entryDrop`, `entryCount`, `entryTread`, `entryMargin`, `entryLanding`, `autoTerraces`, `terraceRail`, `postSpacing`, `infillSpacing`, `levelsJSON`, `terracesJSON`) dhe skripti plotësues `generateLrgxMaxScriptEmitter`.
  - Pozicionimet `modulePlacements` të të gjitha mobiljeve të ndërlidhura me katin, dhomën, murin W# dhe offset-in cm.

## 5. Serveri Lokal MCP (`3dpanel-mcp` — 20 Mjete)
- Serveri ekzekutohet lokalisht mbi WebSocket (`ws://127.0.0.1:3945`, aplikacioni hapet me `?mcp=true`) ose stdio, duke mundësuar lidhjen me AI agjentë (Cursor, Claude Desktop, Antigravity):
  - **Scene (5):** `get_scene_summary`, `capture_viewport`, `clear_scene`, `load_preset`, `sync_to_3dsmax`.
  - **Cabinetry (4):** `list_modules`, `add_module`, `update_module`, `delete_module`.
  - **Production (3):** `get_bom`, `get_nesting_layout`, `export_pdf`.
  - **Quoting (3):** `get_cost_breakdown`, `get_quote`, `update_margins`.
  - **Building (5):** `building_set_outline`, `building_update_params`, `building_manage_room`, `assign_module_to_room`, `building_get_state`.

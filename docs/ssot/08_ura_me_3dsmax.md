# 08. Ura me 3ds Max

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/services/maxBridge.ts`, `src/services/projectBuildRequest.ts`, `src/services/kitchenBuildRequest.ts`, `src/services/tvFurniturePayload.ts`, `src/components/BridgeConsoleModal.tsx`, `src/services/linkageDoorSolver.ts`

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
  - `'BUILD_PROJECT'` (**`[IMPLEMENTED v2.9.0]`**): Eksport në bllok (`3dpanel.project.build.v1`, `units: 'mm'`, `determinant: 1`) i `ProjectDocument` (`1:N`) për të 5 vertikalet përmes `buildProjectPayload` (`src/services/projectBuildRequest.ts`).
  - `'EXPORT_BOM'`
  - `'CANCEL'`
- **Gjendjet e Urës (`BridgeState`):** `'RECEIVED' | 'ACCEPTED' | 'BUILDING' | 'DONE' | 'FAILED' | 'REJECTED'`.
- **Idempotenca:** Kontrolli përmes `seenRequests.has(requestId)` parandalon ridërtimin e të njëjtit `requestId`.
- **Transporti & FIFO:** Përdor `window.chrome.webview.postMessage` me queue FIFO dhe kohëzgjatje timeout default `30000 ms` (`limits.bridgeTimeoutMs`).
- **Trajtimi i Gabimeve:** Klasa `BridgeError` kap gabimet e urës me kode specifike (`BridgeErrorCode`).

## 2. Konvertimi i Koordinatave `Y-up` ⇄ `Z-up` & Njësive (`cm → mm`)
- `kitchenBuildRequest.ts` (`buildKitchenConfigV2`), Dollapi, Korridori dhe Mobiljet TV (`tvFurniturePayload.ts`) serializojnë përmasat dhe koordinatat në **`cm`** (`"units": "cm"`), ndërsa `LinkageDoor` operon në **`mm`**.
- Gjatë konvertimit për 3ds Max, shkallëzimi `cm → mm` (`× 10`) aplikohet **para** mapimit të boshteve (`xMm = xCm * 10`, `yMm = yCm * 10`, `zMm = zCm * 10`).
- **Rregulli i Prerë *Right-Handed* ($\det = +1$, pa pasqyrim):**
  $$(\text{Max.X},\ \text{Max.Y},\ \text{Max.Z}) = (\text{xMm},\ -\text{zMm},\ \text{yMm})$$
  Ky transformim garanton ruajtjen e normaleve dhe orientimit `L-Shape`/`U-Shape` (një rrotullim rreth boshtit vertikal `Y` në Three.js mapohet në rotacion rreth boshtit vertikal `Z` në 3ds Max).

## 3. Integrimi Aktual për `Linkage Pocket Door` (`BUILD_LINKAGE_DOOR` + `MaxScript` + `SolvedLinkageSpec` C#) `[IMPLEMENTED]`
- `maxBridge.ts` mbështet plotësisht veprimin **`BUILD_LINKAGE_DOOR`** (nën-validohet dhe gjeneron përgjigjen e plotë me `trackLengthMm`), si dhe prodhon direkt:
  1. **MaxScript Rig (`generateMaxScriptEmitter`):** Krijon `LinkageSystem_Ctrl` me `Custom Attribute` dhe `Float_Script` parametrik në `mm`.
  2. **Kontrata JSON & C# Consumer (`SolvedLinkageSpec` — `3dpanel.linkage.spec.v1`):** `LinkageDoorSpecLoader` në C# (`Panel3D.Core.Doors`) deserializon direkt zgjidhjen e llogaritur nga TypeScript (`buildSolvedLinkageSpec` / `exportSolvedLinkageSpecJson`), pa dubluar formulat matematikore në C#.

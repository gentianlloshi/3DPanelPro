# NDRYSHIMET E REALIZUARA — 3DPanel (Integrimi v2)

Ky dokument përmbledh të gjitha ndryshimet e zbatuara në projektin **3DPanel — Kuzhina Modulare** për integrimin e specifikimit v2 (`3dpanel.kitchen.v2`, `catalogVersion: "2026.11.1"`).

---

## 1. Katalogu, Rregullat dhe Skenarët Referencë

- **`/tsconfig.json`**
  - U aktivizua `"resolveJsonModule": true` për importimin e drejtpërdrejtë dhe me tipe të skedarëve JSON të konfigurimit.
- **`/src/config/rules.json`** (`schema: "3dpanel.rules.v2"`, `catalogVersion: "2026.11.1"`)
  - U përcaktuan parametrat globalë të prodhimit në `cm` dhe `mm` për BOM:
    - Trashësia e karkasës `1.8 cm`, shpinës `0.3 cm`, derës `1.8 cm`, hapësira e derës `0.2 cm`.
    - Thellësia e bazës `56 cm`, murit `35 cm`, kolonave `[56, 58] cm`, lartësia standarde e kolonës `217.8 cm`.
    - **Thellësia kanonike e banakut (D-03)**: `59.8 cm` (`56 + 1.8 + 2.0`), me trashësi `[1.2, 2, 3.8, 6, 12] cm` dhe rreze prerjeje `8 mm`.
    - **Tavani & TOPBOX**: `220–360 cm` (parazgjedhur `260 cm`), lartësi minimale TOPBOX `20 cm`, hapësirë montimi `0.3 cm`.
    - **Plinthi**: `0–30 cm` (tërheqje `5 cm`), variante `recessed`, `flush`, `black`, `inset_grille`.
    - **Ishulli**: gjatësi `120–360 cm`, thellësi `60–120 cm`, paralajmërim kalimi `< 90 cm`, gabim `< 75 cm`.
    - **Kufijtë e sistemit**: maks `60` module, `8` ishuj, payload `1 MB` (`1048576` bytes), timeout i bridge `30000 ms`.
- **`/src/config/catalog.json`** (`schema: "3dpanel.catalog.v2"`)
  - Katalogu i mbyllur i tipeve të moduleve (`BASE_DOOR`, `BASE_DRAWER`, `BASE_SINK`, `BASE_HOB`, `BASE_DW`, `BASE_OPEN`, `BASE_CORNER`, `END_PANEL`, `FILLER`, `TALL_OVEN`, `TALL_FRIDGE`, `TALL_PANTRY`, `TALL_DISPLAY`), kabineteve të murit, stileve të fronteve (`Flat`, `Classic`, `FramedGlass`, `Fluted`), dorezave, varianteve të qosheve, plintheve dhe `fixtures` (`OVEN60`, `COMPACT45`, `FRIDGE`, `DISHWASHER`, `HOB`, `SINK`, `HOOD`, `LED`).
- **`/src/config/referenceScenarios.ts`**
  - U shtuan të 8 skenarët referencë **`K01`–`K08`**:
    - `K01`: Rresht i drejtë me 2 kolona skajore & nikë.
    - `K02`: Rresht i drejtë + Ishull `240×100` me skaje waterfall & aspirator cilindrik.
    - `K03`: Kuzhinë në `L` me kolonë skajore & `TOPBOX` 2 nivele.
    - `K04`: Formë `L` + Ishull me nika të hapura anash & wine rack.
    - `K05`: Kuzhinë në `U` me 2 qoshe (`leMans` + `blind`) & kolona.
    - `K06`: Stil klasik (`Classic`), kornishë (`F3`) & kolona/vitrina me xham.
    - `K07`: Fronte me brinjë (`Fluted`) & ishull `Fluted`.
    - `K08`: Kuzhinë kompakte me frigorifer të lirë në nikë (`isFreestandingFridge`).

---

## 2. Tipet, Skema Kanonike v2 dhe Ruajtja e Projektit

- **`/src/types/kitchen.ts`**
  - U integruan `RULES_CONFIG` dhe `CATALOG_CONFIG`, harta e konvertimit legacy ↔ v2, tipet e plota për `IslandItem`, `DoorStyle` (`Flat`, `Classic`, `FramedGlass`, `Fluted`), `HandleType` (përfshirë `Knob`, `FingerPull`), `WallModuleType` (përfshirë `LiftUp`, `WallCorner`, `PocketDoors`), `CornerVariant`, `PlinthVariant`, `WorktopMaterial`, `BacksplashMaterial`, `PartSpec`, `FixtureSpec`, `KitchenConfigV2`, dhe `KITCHEN_PRODUCTION_STANDARDS.worktopDepthCm = 59.8`.
- **`/src/services/kitchenBuildRequest.ts`**
  - `extractFixturesFromConfig(config)`: Nxjerr pajisjet elektro & LED si `FixtureSpec[]` (të ndara nga pjesët e prerjes).
  - `buildKitchenConfigV2(config)`: Ndërton modelin kanonik `3dpanel.kitchen.v2` me `room`, `layout`, `globals`, `runs`, `islands` dhe `fixtures`.
  - `buildKitchenPayload(config)`: Pasuron ngarkesën e ndërtimit me strukturën kanonike v2 duke ruajtur kompatibilitetin për nyjet dhe urat e qosheve.
- **`/src/services/projectStorage.ts`**
  - U përditësua në `3dpanel.kitchen.v2` (`3dpanel.project.v2`) me ruajtje të `projectId` GUID dhe mbështetje prapavepruese për `3dpanel-project-v1`.

---

## 3. Validimi (`V-01`..`V-14` & Shtojca B)

- **`/src/services/kitchenValidation.ts`**
  - `validateKitchenReport(config, options)`: Zbaton rregullat `V-01`..`V-14` duke kthyer `{ valid, errors, warnings }` me `ValidationRuleCode` dhe `BridgeErrorCode`:
    - `V-01` (`SCHEMA_MISMATCH`), `V-02` (`UNKNOWN_TYPE` — refuzim strikt pa defaulte të heshtura), `V-03` (`OUT_OF_RANGE`), `V-04` (`WIDTH_NOT_ALLOWED`), `V-05` (`EXCEEDS_WALL`), `V-06` (`PAYLOAD_TOO_LARGE` / kufiri 60 module / 8 ishuj), `V-07` (`EXCEEDS_CEILING` për kolona, mure dhe hapësirë TOPBOX `< 20 cm`), `V-08` (`FIXTURE_SLOT_INVALID` për furrë/frigorifer), `V-09` (ventilim pjatë gatimi), `V-10` (kalim ishulli `< 75 cm` gabim, `< 90 cm` paralajmërim), `V-11` (`SinkUnit`/`CooktopUnit` `< 60 cm`), `V-12` (`PROJECT_NOT_OWNED`), `V-14` (përputhshmëri kanonike v2).
  - `validateKitchenV2(raw)`: Validon drejtpërdrejt JSON-in e skemës `3dpanel.kitchen.v2`.
  - Ruajtja e `validateKitchen` dhe `equalizeCatalogWidths` për komponentët ekzistues.

---

## 4. Protokolli WebView2 Bridge v2

- **`/src/services/maxBridge.ts`**
  - Kontrata e re me mbështjellës `3dpanel.msg.v2` (kërkesa) dhe `3dpanel.res.v2` (përgjigje) me `requestId`, `sentAt`, `origin: "3dpanel.local"` dhe gjendje `RECEIVED | ACCEPTED | BUILDING | DONE | FAILED | REJECTED`.
  - Veprimet e kontratës: `HELLO`, `VALIDATE_KITCHEN`, `BUILD_KITCHEN`, `EXPORT_BOM`, `CANCEL`, me timeout `30s`.
  - `createLocalDispatcher(sessionProjectId)`: Implementim referencë lokal (edhe për modalin DEMO edhe për testimet e kontratës) me verifikim origjine (`ORIGIN_REJECTED`), skeme (`SCHEMA_MISMATCH`), veprimi (`UNKNOWN_ACTION`), pronësie projekti (`PROJECT_NOT_OWNED`), idempotencë sipas `requestId`, dhe `EXPORT_BOM` që kthen `{ sceneBuilt: false }`.

---

## 5. Gjenerimi i Pjesëve (`PartSpec`) dhe Llogaritja e BOM

- **`/src/services/partSpecGenerator.ts`**
  - `generatePartSpecs(config)`: Gjeneron listën e plotë të pjesëve CNC (`PartSpec[]`) me përmasa në `mm`, kanto `2mm`/`0.4mm`, operacione CNC (`cutout`, `cnc_notch`, `miter_45`, `groove_led`, `hinge_cup`) dhe `boundsCm` 3D pa mbivendosje (duke përfshirë banakun `59.8 cm`, TOPBOX, kornishën, backsplash-in, ishujt dhe këmbët waterfall).
  - `checkNoPartOverlaps(parts)`: Kontrollon mbivendosjet AABB midis pjesëve strukturore.
- **`/src/services/bomCalculator.ts`**
  - `generateBomFromConfig(config)`: Llogarit BOM-in drejtpërdrejt nga `PartSpec[]` + `FixtureSpec[]` (melamina, banaku `59.8 cm`, kanto `2mm` dhe `0.4mm`, xhami, kornisha, backsplash, LED, mekanizmat/ferramenta dhe skeda e ndarë e pajisjeve elektro `appliancesList` pa i futur në listën e prerjes).

---

## 6. Ndërfaqja e Përdoruesit & Pamjet 2D / Prerje / 3D

- **`/src/App.tsx`**: Integrimi i `projectId`, `islands`, `cornerAB`/`cornerAC`, parametrave të tavanit/TOPBOX/kornishës/banakut/backsplash-it, ngarkimit të skenarëve `K01`–`K08`, dialogut të brendshëm React për konfirmim rindërtimi të të njëjtit `projectId` (pa `window.confirm`), dhe mbështjellësit v2 të `maxBridge`.
- **`/src/components/Header.tsx`**: Zgjedhësi i skenarëve `K01`–`K08`, shenja `DEMO (pa host)`, kontrollet për `cornerAB`/`cornerAC`, stilet e fronteve, dorezat, tavani, `TOPBOX`, kornisha, varianti i plinthit, thellësia e kolonës (`56`/`58 cm`), banaku dhe backsplash-i.
- **`/src/components/ModuleTimeline.tsx` & `/src/components/ModuleInspector.tsx`**: Mbështetje për `TallDisplay`, `EndPanel`, `LiftUp`, `WallCorner`, `PocketDoors`, si dhe shtimin, përzgjedhjen dhe inspektimin e plotë të ishujve (`ISLAND`).
- **`/src/components/BomModal.tsx`**: 6 karta KPI, roli i pjesëve, operacionet CNC, dhe skedë e ndarë për `Fixtures / Pajisje`.
- **`/src/components/BridgeConsoleModal.tsx`**: Monitorimi i mesazheve `3dpanel.msg.v2` / `3dpanel.res.v2` me butona demo për `HELLO`, `VALIDATE_KITCHEN` dhe `EXPORT_BOM`.
- **`/src/components/SchematicView.tsx`, `/src/components/SideSectionView.tsx`, `/src/components/ThreePerspectiveView.tsx`**:
  - Prerja anësore dhe pamja 2D/3D pasqyrojnë banakun kanonik `59.8 cm`, vijën e tavanit, `TOPBOX W5`, kornishën `F3`, backsplash-in `X3`, stilet `Classic`/`FramedGlass`/`Fluted`, frigoriferin e lirë në nikë, dorezat `Knob`/`FingerPull` dhe ishujt me waterfall, daljen për ulëse dhe aspiratorin cilindrik.

---

## 7. Testimi dhe Verifikimi

- **`/vitest.config.ts`** & **`/tests/specV2.test.tsx`**:
  - Testet e validatorit (`V-01`, `V-02`, `V-07`, `V-08`, `V-10`, `V-11`, `V-12`).
  - Testet e kontratës Bridge v2 (`HELLO`, `VALIDATE_KITCHEN`, `BUILD_KITCHEN`, `EXPORT_BOM`, idempotenca, `ORIGIN_REJECTED`, `UNKNOWN_ACTION`, `PROJECT_NOT_OWNED`).
  - Testet për të 8 skenarët `K01`–`K08` (validim v2, `checkNoPartOverlaps === []`, banak `598 mm`, ndarje strikte e `fixtures` nga `cuttingList`, plus pjesët specifike `waterfall_leg`, `topbox`, `cornice` dhe `glass`).
- **Rezultatet e verifikimit**:
  - `npm run build` (Vite): **Sukses**
  - `tsc --noEmit`: **Sukses (0 gabime)**
  - `npx vitest run`: **2 skedarë testi, 23/23 teste të kaluara** (`tests/app.test.tsx` dhe `tests/specV2.test.tsx`)
  - Serveri lokal (`http://localhost:3000`): **HTTP 200**

---

## 8. Kufiri i Shtrirjes (Scope)

- Ndryshimet mbulojnë aplikacionin frontend React/Three.js, konfigurimet JSON, logjikën e validimit/BOM/Bridge v2 dhe testet automatike Vitest në këtë hapësirë pune. Pala pritëse C#/MAXScript në 3ds Max nuk ndodhet në këtë repository dhe simulohet përmes `createLocalDispatcher` në modalitetin `DEMO (pa host)`.

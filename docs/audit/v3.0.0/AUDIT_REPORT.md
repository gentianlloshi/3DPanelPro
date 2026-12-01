# Raporti i Auditimit Statik — 3DPanel Studio `v3.0.0` (FAZA 1)

**Objekti:** Krahasim statik kod-më-kod ndërmjet gjeometrisë 3D të gjeneruar në **React / Three.js** dhe payload-eve të serializuara për **3ds Max** (`3dpanel.msg.v2`, `BUILD_PROJECT` / `3dpanel.project.build.v1`, `LRGX` Schema v3/v4, dhe `generateMaxScriptEmitter`).  
**Fushëveprimi:** Auditim statik (pa modifikim të kodit burimor në `src/`).

---

## 1. Ndërtesa `LRGX` (`buildLrgxBuilding.ts` vs `encodeLrgxRecipePayload`)

**Skedarët e audituar:**
- Gjeneratori Three.js: `src/components/lrgx/buildLrgxBuilding.ts`, `src/engine/lrgx/lrgxMath.ts`, `src/components/lrgx/useLrgxRoomContext3D.ts`, `src/types/lrgx.ts`
- Serializuesi për 3ds Max: `encodeLrgxRecipePayload` (`LrgxMaxScriptRecipePayload`) në `src/services/maxBridge.ts` (rreshtat `730–979`)

### Tabela Krahasuese — `LRGX`

| Elementi / Parametri | React / Three.js (`buildLrgxBuilding.ts` & `lrgxMath.ts`) | Payload për 3ds Max (`encodeLrgxRecipePayload`) | Statusi & Hendeku |
| :--- | :--- | :--- | :--- |
| **Timpani trekëndor Gable (`LRGX_GableEnds`, `roof === 4`)** | Rreshtat `766–804`: Ndërton `LRGX_GableEnds` me 2 trekëndësha dy-faqësh (`DoubleSide`) në `uInMin` dhe `uInMax`, duke mbuluar `vInMin..vInMax` nga `zRoofBase` deri në `apexZ` me `mats.wall`. | Rreshtat `883–978`: Dërgon vetëm `params.roof: 4`, `pitch`, `overhang`, `roofThickness`, `ridge90`. **Nuk** eksporton gjeometrinë e timpanit dhe as ndonjë flag të veçantë mbylljeje. | **CRITICAL** — Delegimi i plotë te skripti i jashtëm `Room_Generator_Next_0_6.ms` është shkaku i timpanit të hapur (`image_7c56ae.jpg`). |
| **Trashësia e mureve & Prerjet (`lrgxWallSubdivide`)** | Ndërton mure me trashësi reale (`wallThickCm`) përmes ndarjes në rrjetë `xs`/`zs` (`lrgxWallSubdivide`) pa CSG/Booleans për të gjitha llojet e hapjeve (`Door`, `Window`, `SlidingDoor`, `Arch`). | Serializon `inW`, `inD`, `inH`, `wallThick` dhe vargun `openings[]` (duke ia lënë ndarjen/prerjen 3ds Max-it). | **NË PËRPUTHJE** (me bazë recetë). |
| **Vizualizimi i hapjeve (`addOpeningVisuals`)** | Rreshtat `257–356`: Renderon korniza, xham dhe kanata për `Window`, `Door`, `SlidingDoor`. Për `Arch`, prerja në mur është drejtkëndore në rrjetën `xs`/`zs` pa kornizë apo hark fizik 3D. | Eksporton `kind: 'Door' \| 'Window' \| 'SlidingDoor' \| 'Arch'` me dimensionet `w`, `h`, `sill`, `offset` në `openings[]`. | **MEDIUM** — `Arch` në Three.js mbetet hapje drejtkëndore pa hark/kornizë. |
| **Plintat & Kornizat (`skirting`, `crown`)** | Rreshtat `503–527`: Gjenerohen përgjatë gjithë gjatësisë së brendshme `inLen` në mënyrë të pandërprerë (kalojnë edhe mbi/përtej dyerve në Three.js). | Serializohen si booleane/parametra (`skirting`, `skirtingH`, `skirtingT`, `crown`, `crownH`, `crownT`) në `params`. | **LOW** — Mospërputhje vizuale në Three.js kur plinta nuk ndërpritet te dyert. |
| **Çatitë (`Flat`, `Slab`, `Shed`, `Hip`, `Gable`)** | `roof === 1`: ndërton `LRGX_TopSlab` (rreshti `553`). `roof === 2`: komenti në rreshtin `552` përmend `roof = 1 ose 2`, por kushti ekzekuton vetëm `settings.roof === 1` (`LRGX_TopSlab` mungon për `roof === 2`). `roof === 3` (`Shed`), `4` (`Gable`), `5` (`Hip`) ndërtohen plotësisht. | Serializon `roof`, `pitch`, `overhang`, `roofThickness`, `ridge90` për të gjitha vlerat. | **HIGH** — `LRGX_TopSlab` nuk ndërtohet në Three.js kur `settings.roof === 2`. |
| **Shkallët (`lrgxStairData`, `stairKind`)** | `lrgxMath.ts` (`405–488`) dhe `buildLrgxBuilding.ts` (`559–648`): Ndërtojnë vetëm shkallë të drejta (`straight flight`), duke injoruar `stairKind > 1` (`landingDepth`, `stairGap`, `turnSide`). | `encodeLrgxRecipePayload` (`930–933`) serializon të 4 fushat: `stairKind`, `landingDepth`, `stairGap`, `turnSide`. | **HIGH** — Shkallët L/U (`stairKind > 1`) nuk vizualizohen në Three.js, por dërgohen në Max. |
| **Muret e brendshme (`interiorWalls`)** | Rreshtat `531–549`: Ndërtohen me `addOrientedBox` si blloqe solide (pa prerje për dyer/hapje të brendshme). | Serializohen në `interiorWalls[]` me koordinatat fillim/fund, lartësi dhe trashësi. | **MEDIUM** — Muret e brendshme në Three.js nuk mbështesin prerje hapjesh. |
| **Indeksimi i mureve (`0-based` vs `1-based`)** | `openings[].wallIndex` dhe `stairWall` në state janë `0-based`. | `openings[].wall = op.wallIndex + 1` (rreshti `940`) dhe `params.stairWall = settings.stairWall + 1` (rreshti `925`) kthehen në **1-based**, ndërsa `modulePlacements[].wallIndex` (rreshti `973`) mbetet **0-based** (`number \| null`). | **MEDIUM** — Kontratë hibride `1-based` / `0-based` brenda të njëjtit payload `LRGX`. |
| **Parametrat Schema v4 (`entranceSteps`, `terraces`, `levelsJSON`)** | `buildLrgxBuilding.ts` **nuk** renderon shkallë hyrjeje (`entranceSteps`) ose tarraca (`autoTerraces` / `terracesJSON`). `wallDisplayMode` (`solid`/`transparent`/`hidden`) është vetëm për Three.js. | Rreshtat `887–894` aktivizojnë `schema: 4` kur `entranceSteps \|\| autoTerraces \|\| levelsJSON !== '' \|\| terracesJSON !== ''`, por **asnjë** nga këto fusha (dhe as `entryDrop`, `entryCount`, `entryTread`, `entryMargin`, `entryLanding`, `terraceRail`, `postSpacing`, `infillSpacing`) nuk serializohet brenda `params` (rreshtat `901–937`)! | **CRITICAL** — `schema: 4` shënohet si aktiv, por të dhënat v4 fshihen gjatë serializimit. |
| **Dhomat & Vendosjet (`rooms[]`, `modulePlacements[]`)** | `useLrgxRoomContext3D.ts` konsumon `rooms` dhe `modulePlacements` për kontekstin e dhomës së modulit aktiv. | Rreshtat `962–976`: Serializohen plotësisht `rooms[]` dhe `modulePlacements[]`. | **NË PËRPUTHJE**. |

---

## 2. Të 5 Modulet e Mobiljeve (React Three.js vs Payload JSON)

### 2.1 Kuzhina (`ThreePerspectiveView.tsx` + `PreviewMode3D.tsx` vs `kitchenBuildRequest.ts`)

**Arkitektura e eksportit:** Kuzhina përdor payload semantik **`3dpanel.kitchen.v2`** (`KitchenConfigV2` + `runs.A/B/C` me `productionSpec`, `cornerWallBridges`, `cornerPost`) në `src/services/kitchenBuildRequest.ts` (`1–428`), dhe **jo** listë të para-teseluar `objects[]` (ndryshe nga Dollapi/Korridori/TV). `generatePartSpecs` përdoret vetëm për BOM/prerje, jo në `buildKitchenPayload`.

| Elementi | ThreePerspectiveView.tsx & PreviewMode3D.tsx | `kitchenBuildRequest.ts` (`3dpanel.kitchen.v2`) | Statusi & Hendeku |
| :--- | :--- | :--- | :--- |
| **Korpuset & Konstruksioni** | Ndërton anët, fundin, tavanin/traversat, shpinën HDF, krahët L/U dhe urat këndore (`cornerWallBridges`, `cornerPost`). | Serializon `runs.A/B/C[]`, `productionSpec`, `cornerWallBridges`, `cornerPost`, `globals`. | **NË PËRPUTHJE** (në nivel recete). |
| **Lavamani (`SinkUnit`) & Profili Alumini** | `ThreePerspectiveView.tsx` (`1534–1599`, `2427–2633`) & `PreviewMode3D.tsx` (`2082–2107`): 2 anë, fund, 2 traversa të sipërme (pa tavan), shpinë e shkurtuar 20 cm, `aluLiner` `0.25 cm`, banak i prerë në 4 pjesë + kornizë inoksi + vaskë + rubinet (`ThreePerspectiveView`). | Rreshtat `75–83`: Dërgon vetëm `typeId: 'BASE_SINK'` + fiksturë `SINK`, duke u mbështetur te MaxScript për gropën e banakut, `aluLiner` dhe shpinën e shkurtuar. | **MEDIUM** — Varet plotësisht nga sinkronizimi i skriptit MaxScript për specifikat e `BASE_SINK`. |
| **Nisha e Furrës (`59.5 cm`) & Pianura** | Të dyja pamjet 3D (`ThreePerspectiveView.tsx` `1693–1832`, `2634–2641`; `PreviewMode3D.tsx` `2149`, `2261–2349`) heqin traversën e përparme, lënë nishën e saktë `59.5 cm` (`kitchenInteriorSpec.ts`), `ovenShelf`, `createCooktopOvenPlaceholder3D`, sirtarin e poshtëm dhe pianurën. | Dërgon `cooktopVariant: 'oven_drawer'` + fiksturat `OVEN60` (`heightCm: 59.5, variant: 'under_hob'`) dhe `HOB`. | **NË PËRPUTHJE**. |
| **Sirtarët Asimetrikë (`1+2`, `1+1+2`)** | `getDrawerFrontLayouts` / `getDrawerHeightsCm` (`src/types/kitchen.ts` `244–336`): 3 sirtarë `[14, (h-14)/2, (h-14)/2]`, 4 sirtarë `[14, 14, (h-28)/2, (h-28)/2]`. | Serializon vetëm `drawerCount` dhe `openState.drawerPullOutCm: [22, 18, 14]` (sirtari i 4-t nuk ka vlerë individuale në `drawerPullOutCm`). | **MEDIUM** — Mungon vlera e 4-t në `drawerPullOutCm` dhe lartësitë fikse `14 cm` varen nga llogaritja në Max. |
| **Banaku (`worktop` & `worktopCornerJoint`)** | `ThreePerspectiveView.tsx` & `PreviewMode3D.tsx` ndërtojnë gjithmonë pllaka drejtkëndore banaku (pa bashkim me prerje 45°). | Rreshti `331`: Serializon `globals.worktop.cornerJoint` (`'straight' \| 'miter45'`). | **LOW** — `miter45` serializohet në JSON, por nuk vizualizohet në React 3D. |
| **Plinti (`plinth`)** | Renderohet nën korpuset bazë dhe kolona në të dyja pamjet 3D. | Serializohet te `globals.plinth` (`heightCm`, `recessCm`, materiali). | **NË PËRPUTHJE**. |
| **Dorezat (`10 stile PBR` vs `6 tipe Kuzhine`)** | `HandleType` në Kuzhinë (`src/types/kitchen.ts` `102–108`, `HANDLE_LEGACY_TO_V2` `410–417`) mbështet 6 stile (`None`, `LinearBar`, `ProfileIncaso`, `GolaProfile`, `Knob`, `FingerPull`). `addKitchenHandle` (`ThreePerspectiveView.tsx` `424–488`) implementon vetëm këto 5 forma 3D (çdo stil tjetër bie te `LinearBar`). `unifiedHandleGeometry.ts` (`94–314`) ka 10 stile PBR (`+ LongVerticalBar, RingPull, HalfMoon, Butterfly, flush_handle`). | Serializon `globals.handleType` dhe materialin/ngjyrën e dorezave. | **MEDIUM** — Kuzhina nuk i përdor ende 4 stilet e tjera (`LongVerticalBar`, `RingPull`, `HalfMoon`, `Butterfly`) që ekzistojnë te `UnifiedHandlePreview3D`. |
| **Shiritat `LED`** | `ThreePerspectiveView.tsx` renderon `LED` vetëm te `TallDisplay` (`1232–1236`) dhe modulet e murit (`2968–2977`). **Nuk** renderon `LED` te `OpenShelfBase`. `PreviewMode3D.tsx` **nuk** renderon asnjë shirit `LED`. | `extractFixturesFromConfig` (`169–190`) gjeneron `LED` për modulet e murit me `hasLedStrip`, `TallDisplay` (`variant: 'tall_display'`), **dhe** `OpenShelfBase` (`variant: 'niche'`). | **HIGH** — `OpenShelfBase` eksportohet me LED në payload por mungon në 3D; `PreviewMode3D.tsx` s'ka LED fare. |
| **`doorsOpen` / `doorsHidden`** | Ndryshojnë gjendjen e kanatave/sirtarëve në të dyja pamjet 3D. | Serializohen si për çdo modul (`runs.A/B/C[].openState`) ashtu edhe globalisht (`viewportState`). | **NË PËRPUTHJE**. |

---

### 2.2 Dollapi (`WardrobeThreeView.tsx` vs `wardrobePayload.ts`)

> **Shënim strukturor:** Skedari `WardrobePreviewMode3D.tsx` **nuk ekziston** në repo (inspektimi i `/src/components/wardrobe` konfirmoi praninë e `WardrobeThreeView.tsx` dhe `WardrobeSchematicView.tsx`, ku ky i fundit përdor `UnifiedHandlePreview3D`). Eksporti `3dpanel.wardrobe.v1` në `src/services/wardrobePayload.ts` (`1–1296`) gjeneron lista eksplicite `objects[]` (`WRD_<arm>_<nr>_<part>`).

| Elementi | `WardrobeThreeView.tsx` (`1–1438`) | `wardrobePayload.ts` (`1–1296`) | Statusi & Hendeku |
| :--- | :--- | :--- | :--- |
| **Bays, Raftet, Shufrat & `topRows`** | Ndërton bays të brendshëm, ndarës, rafte, shufra rrobash, sirtarë të brendshëm/jashtëm dhe `topRows`. | Eksporton të gjitha panelet me `boundsCm` eksplicite dhe `WRD_*` naming. | **NË PËRPUTHJE**. |
| **Moduli Këndor/Hapur i Lakuar (`hasCurvedEnd` / `OpenTower`)** | Rreshtat `396–413`, `874–930`: Ndërton fund/tavan/rafte të lakuara (`addRoundedShelf` me `ExtrudeGeometry`), shirit LED të lakuar dhe shtyllë këndore pasme (`t × hc-2t × t`), duke hequr panelin anësor të djathtë. | Rreshtat `738–776`, `984–1002`: Trajton të gjitha modulet jo-kompozite si kuti drejtkëndore të plota (anësore e plotë, fund/rafte drejtkëndore) dhe e injoron `hasCurvedEnd`! | **CRITICAL** — `OpenTower` me `hasCurvedEnd` eksportohet gabimisht si kuti e mbyllur drejtkëndore. |
| **Stilet e Kanatave (`Shaker`, `Glass`, `Arched`, `Slatted`, `PartialFluted`, `MilledInlay`, `TwoTone`, `Mirror`)** | Rreshtat `415–523`: Renderon korniza të skalitura, listela, harqe me `ExtrudeGeometry`, dhe shirita inkrustimi ari (`MilledInlay`). | Eksporton një panel të thjeshtë drejtkëndor (`localBounds: {w, d: tCm, h}`) duke ruajtur vetëm stilin në metadata dhe materialin për `TwoTone`, `Mirror`, `Glass`, `BlackFrameGlass`. | **HIGH** — Detajet 3D të dyerve dekorative nuk eksportohen si pjesë të ndara në `objects[]`. |
| **Kanatat `Sliding` / `Hinged`** | Renderon hapjen rrotulluese (`±75.6°`) dhe rrëshqitëse të kanatave sipas `doorsOpen`/`doorsHidden`. | Eksporton `doorType`, `openAngleDeg` (`±75.6°`), `hingePivotCm` dhe `slideOffsetCm`. | **NË PËRPUTHJE**. |
| **Dorezat (`10 stile PBR`)** | `addWardrobeHandle` (`525–610`): Renderon forma reale 3D (`TorusGeometry` `RingPull`, `Shape` `HalfMoon`, `Butterfly`, rozetë `Knob`, etj.). | Rreshtat `237–251`, `1061–1083`, `1155–1178`: Eksporton bounding box-e të thjeshtuara (`1.4×2.0×h`, `12×1.6×1.1`, `1.3×1.0×28`). Gjithashtu injoron `handle !== 'None'` te sirtarët e `BedBridge`/`Desk`/`Vanity`/`TvTower`/`Nightstand` (dhe i mungojnë fare në payload te `Desk`/`Vanity`/`BedBridge`/`Nightstand`). | **HIGH** — Sirtarët e njësive kompozite dalin pa doreza në payload; format PBR zëvendësohen me kuti. |
| **Kompozitët (`BedBridge`, `VanityTable`) & LED** | `VanityTable` ka pasqyrë rrethore me LED (`749–762`); `BedBridge` ka jastëkë dhe raft shtesë në open-view (`!showDoors`, rreshti `681`); LED vendoset për çdo raft dhe shufër (`920–946`). | `VanityTable` pasqyra eksportohet si drejtkëndore (rreshti `453`); jastëkët/rafti `!showDoors` mungojnë; LED (`1094–1112`) emeton 1 shirit të vetëm gjenerik (`z: plinth+4`) për `inside_hanging`/`shelf_edge`. | **MEDIUM** — Pozicionimi i shiritave LED dhe detajet e kompozitëve nuk përputhen 1:1. |

---

### 2.3 Korridori (`HallwayThreeView.tsx` + `HallwayPreviewMode3D.tsx` vs `hallwayPayload.ts`)

| Elementi | `HallwayThreeView.tsx` & `HallwayPreviewMode3D.tsx` | `hallwayPayload.ts` (`1–697`) | Statusi & Hendeku |
| :--- | :--- | :--- | :--- |
| **Korpusi, Stoli, Pasqyra, Panelet, Varëset, LED** | `HallwayThreeView.tsx` renderon të gjithë elementët (përfshirë `hasBenchCushion`, `hasSlattedBack`, `RaftKapelesh`, `hasLedStrip`, `hasMirror`, `hookCount`). `HallwayPreviewMode3D.tsx` (`150–427`) i fsheh me qëllim aksesorët lifestyle/decor për inspektimin e kutisë (`isWithinBounds`). | Ndan `collectHallwayPanelAndHandleSpecs` me `ThreeView`, me paritet të lartë strukturor për stolin, pasqyrën, panelet vertikale, varëset dhe LED. | **NË PËRPUTHJE** (me heqje të qëllimshme decor në `PreviewMode3D`). |
| **Raftet e Këpucëve (`shoeShelfCount`)** | `HallwayThreeView.tsx`: Raftet e këpucëve vendosen me pjerrësi (`rotation.x = 0.24` rad). | Rreshtat `368–379`: Eksporton `boundsCm` si kuti horizontale të parrotulluara (`z: sz - tCm*0.4`, pa kënd pjerrësie). | **MEDIUM** — Humbet këndi i pjerrësisë së rafteve të këpucëve në eksport. |
| **Dyert e Kutisë së Sipërme (`topBoxDoors`)** | Rreshtat `698–719` (`ThreeView`) dhe `333–339` (`PreviewMode3D`): Nuk krijojnë doreza te `topBoxDoors`. | Rreshtat `532–553`: Gjithashtu nuk eksporton doreza për `topBoxDoors`. | **LOW** — Konsistente mes tyre, por mungojnë dorezat nëse priten te dyert e sipërme. |
| **Dorezat** | `ThreeView` renderon forma 3D përmes `addHallwayHardwareHandle3D`. | Rreshtat `456`, `590`: Eksporton `Box` të thjeshtuar me thellësi fikse `d: 2.0 cm`. | **LOW** — Thjeshtim gjeometrik standard i bounding box-it. |

---

### 2.4 Mobilje TV (`TvFurnitureThreeView.tsx` vs `tvFurniturePayload.ts`)

> **Shënim strukturor:** Skedari `TvFurniturePreviewMode3D.tsx` **nuk ekziston** në repo (`TvFurnitureSchematicView.tsx` përdor `UnifiedHandlePreview3D`).

| Elementi | `TvFurnitureThreeView.tsx` (`250–760`) | `tvFurniturePayload.ts` (`1–488`) | Statusi & Hendeku |
| :--- | :--- | :--- | :--- |
| **Lowboard, Listela Akustike, TV (`55"/65"/75"`), VESA, Dollapët e Sipërm, Vitrina Xhami, LED** | Ndërton plintin, lowboard-in, sirtarët + kutitë e brendshme, `DropDownDoor` (`75.6°`), `HingedDoors` (`±68.4°`), bazën dhe listelat (`TV_Akustik_Baza` + `Listela`), mbajtësen VESA + ekranin TV (`55"/65"/75"`), LED, dhe modulet e sipërme (`ClosedCabinet`, `GlassVitrine`, `OpenShelf` me `±63°`). | Paritet pothuajse 1:1 me `TvFurnitureThreeView.tsx` në të gjithë elementët, përfshirë `±63°` (`Math.PI * 0.35`) për dollapët e sipërm dhe kutitë e xhamit. | **NË PËRPUTHJE**. |
| **Dorezat e Dollapëve të Sipërm (`UpperBays`)** | Rreshtat `610–635`: Nuk gjeneron doreza te dyert e moduleve të sipërme. | Rreshtat `449–467`: Gjithashtu nuk eksporton doreza për `UpperBays`. | **LOW** — Konsistente, por pa doreza për modulet e sipërme. |
| **Kalimi i Kabllove (`cableGrommet`) & Dorezat PBR** | Renderon grommet cilindrik (`CylinderGeometry(3,3,0.5)`) dhe doreza 3D me `createUnifiedHandle3D`. | Eksporton grommet si `Box` `6×6×0.5 cm` dhe dorezat si kuti `d: 2.0 cm`. | **LOW** — Thjeshtim gjeometrik i bounding box-eve. |

---

### 2.5 Dyer me Xhep (`LinkageDoorThreeView.tsx` vs `linkageDoorSolver.ts`)

**Arkitektura e eksportit:** `BUILD_PROJECT` / `BUILD_LINKAGE_DOOR` dërgojnë `SolvedLinkageSpec` (`3dpanel.linkageDoor.spec.v1`, `units: 'mm'`) me `constants`, `input`, `solution`, `bom` (`flush_handle`, `floor_strip`, `dampers`, `anti_sway_wheels`, `pocket_box`), dhe `viewportState`. Gjithashtu ekziston `generateMaxScriptEmitter` në `src/services/linkageDoorSolver.ts` (`299–407`).

| Elementi / Mekanizmi | `LinkageDoorThreeView.tsx` (`180–520`) | `linkageDoorSolver.ts` (`SolvedLinkageSpec` & `generateMaxScriptEmitter`) | Statusi & Hendeku |
| :--- | :--- | :--- | :--- |
| **Korniza Alumini `6063-T5` & Xhami `8mm`** | Ndërton 4 profile të veçanta `20×40mm` (2 stiles + 2 rails) + xhamin e brendshëm `8mm` për çdo kanatë teleskopike. | `SolvedLinkageSpec` ka të gjitha dimensionet (`constants`/`solution`). `generateMaxScriptEmitter` emeton vetëm një `Box` të thjeshtuar `LinkageSystem_Panel_i` pa xham të ndarë dhe pa profile `20×40mm`. | **HIGH** — Emitter-i MaxScript humbet strukturën kornizë+xham. |
| **Mekanizmi *Pivot & Slide* (`CoverDoor`)** | Rreshtat `422–434`: Kryen **Pivot & Slide** real — rrotullohet `90°` (`Math.PI/2`) ndërsa tërhiqet përgjatë boshtit Z brenda kanalit anësor `60mm` (`pW - C.coverPocketWidth/2`). | `generateMaxScriptEmitter` (`393–400`): Animon vetëm `X_Position` në mënyrë lineare (`D_pocket + 10 - (c/100) * 0.72*D_pocket`) me **zero** rrotullim dhe **zero** lëvizje në boshtin tjetër. | **CRITICAL** — Kinematika *Pivot & Slide* në emitter është e gabuar (vetëm lëvizje lineare). |
| **Kutia e Xhepit (`pocket_box`)** | Ndërton 5 panele `18mm` të zgavruara (`backWall`, `topCap`, `leftOuter`, `rightOuter`, + `divider` i brendshëm `18mm`). | `generateMaxScriptEmitter` (`384–387`): Emeton një `Box` të vetme solide `LinkageSystem_PocketCabinet` pa zgavër dhe pa ndarësin e brendshëm `18mm`. | **CRITICAL** — Xhepi në MaxScript është bllok solid ku kanatat nuk futen realisht brenda zgavrës. |
| **Komponentët e BOM (`anti_sway_wheels`, `dampers`, `floor_strip`, `flush_handle`)** | Renderohen të plotë në 3D (përfshirë dorezën `flush_handle` `320mm` në Panelin 1, shiritin e dyshemesë, amortizatorët, rrotat anti-lëkundje). | Përfshihen plotësisht në `SolvedLinkageSpec.bom`, por **mungojnë tërësisht** në `generateMaxScriptEmitter`. | **HIGH** — Të gjithë aksesorët mekanikë mungojnë te skripti i gjeneruar MaxScript. |
| **Bug i Pivot-it & Boshteve në MaxScript (`width`/`length`/`pos.z`/`xInit`)** | `panelGroup.position.set(k.xCurrent, ...)` me origjinën në qendër/skaj sipas gjeometrisë vendore; baza në `y = 0`. | `LinkageSystem_PocketCabinet` (`384–387`) vendos `pos:[D_pocket/2, 0, H_opening/2]` (duke e ngritur bazën në Z në `H_opening/2` në vend të `0` sepse `Box` i 3ds Max e ka pivot-in në bazë!). Gjithashtu `LinkageSystem_Panel_i` (`352–355`) përdor `xInit` (skaji i majtë `xClosed`) si qendër `pos.x` në vend të `xInit + panelW/2`, duke zhvendosur çdo kanatë me gjysmë gjerësie. | **CRITICAL** — Gabim i sigurt pozicionimi në 3ds Max kur ekzekutohet kodi i `generateMaxScriptEmitter`. |

---

## 3. Verifikimi i Transformimit të Koordinatave (`cm -> mm`, `Y-up -> Z-up`, $\det = +1$)

### 3.1 Transformimi Global (`projectBuildRequest.ts`, `canonicalScene.ts`, `buildLrgxBuilding.ts`)
- **Kontrata zyrtare (`convertThreeYUpToMaxZUp` në `src/services/projectBuildRequest.ts` rreshtat `84–93`):**
  $$(\text{Max.X}, \text{Max.Y}, \text{Max.Z}) = (\text{xMm}, -\text{zMm}, \text{yMm})$$
  Matrica e transformimit është:
  $$M = \begin{pmatrix} 1 & 0 & 0 \\ 0 & 0 & -1 \\ 0 & 1 & 0 \end{pmatrix}, \quad \det(M) = +1$$
  Kjo ruan sistemin *right-handed* pa asnjë pasqyrim (mirroring).
- **Transformimi i anasjelltë (`toThree` në `buildLrgxBuilding.ts` rreshti `62` dhe `maxPointToThree` në `canonicalScene.ts` rreshti `8`):**
  $$[x, z, -y] \quad (\det = +1)$$
  Bijeksion i saktë matematikor me transformimin kryesor.

### 3.2 Kuzhina — Krahët `L-Shape` & `U-Shape`
- `kitchenBuildRequest.ts` nuk bën "bake" të `boundsCm` për krahët; ai dërgon `runs.A/B/C` dhe `layout.type`.
- Në `ThreePerspectiveView.tsx`:
  - **Krahu A:** `rotY = 0` përgjatë `+X`.
  - **L-Shape Krahu B:** vendoset te `(totalRunALength, cornerDepth)` me `rotY = -Math.PI/2` (muri i djathtë drejt `+Z`, frontet drejt `-X`).
  - **U-Shape:** Krahu B në murin e majtë `(0, runBLength + worktopDepth)` me `rotY = +Math.PI/2` (frontet drejt `+X`), Krahu C në murin e djathtë `(totalRunALength, worktopDepth)` me `rotY = -Math.PI/2` (frontet drejt `-X`).
- Nën $(\text{Max.X}, \text{Max.Y}, \text{Max.Z}) = (\text{xMm}, -\text{zMm}, \text{yMm})$, asnjë krah i Kuzhinës **nuk pasqyrohet**: `+Z_three` korrespondon me `-Y_max`, Krahu B në `L-Shape` mbetet në murin e djathtë (`+X`), dhe në `U-Shape` B mbetet majtas (`-X`) e C djathtas (`+X`).

### 3.3 ANOMALI KRITIKE — Konventa `boundsCm` te `Wardrobe` / `Hallway` / `TvFurniture` ($\det = -1$)
1. **Reflektimi në boshtin `Y` (`+Y` vs `-Y`):**
   - Në pamjet Three.js (`WardrobeThreeView`, `HallwayThreeView`, `TvFurnitureThreeView`), muri i pasmë i Krahut A është te `zBack` dhe **dyert/frontet shikojnë drejt `+Z_three`**. Sipas kontratës $(\text{Max.X}, \text{Max.Y}, \text{Max.Z}) = (\text{xMm}, -\text{zMm}, \text{yMm})$, frontet duhet të drejtohen nga **`-Max.Y`** (`y <= 0`).
   - Megjithatë, `wardrobePayload.ts`, `hallwayPayload.ts`, dhe `tvFurniturePayload.ts` i ndërtojnë `boundsCm` në një kornizë Z-up ku shpina është te `y = 0` dhe **frontet shikojnë drejt `+y`** (`+d`). Pastaj `convertLocalCmBoundsToMm` (`src/services/projectBuildRequest.ts` rreshtat `127–143`) thjesht shumëzon `(x, y, z, w, d, h) * 10` në `objectsMaxMm` **pa e neguar `y`**!
   - Kjo implikon matricën $(X_{three}, Z_{three}, Y_{three}) \to (\text{Max.X}, \text{Max.Y}, \text{Max.Z})$:
     $$M_{\text{local}} = \begin{pmatrix} 1 & 0 & 0 \\ 0 & 0 & 1 \\ 0 & 1 & 0 \end{pmatrix}, \quad \det(M_{\text{local}}) = -1$$
   - Edhe pse `transformArmBox` i mban Krahun B (`x = 0`, muri i majtë, `originY = maxDepthA + ...`) dhe Krahun C (`x = totalA`, muri i djathtë, depth drejt `-X`) të lidhur saktë me njëri-tjetrin brenda hapësirës `+Y`, **drejtimi i krahëve në raport me dhomën/kamerën Three.js dhe `LRGX` (`-Y_max`) është i pasqyruar (flipped North/South)** dhe drejtimi i dyerve të Krahut A (`+Max.Y`) është i kundërt me Kuzhinën (`-Max.Y`)!
2. **Ndryshimi i anës së `L-Shape` ndërmjet moduleve:**
   - **Kuzhina** e vendos Krahun B të `L-Shape` në skajin e **djathtë** të Krahut A (`totalRunALength`, `rotY = -π/2`).
   - **Dollapi** (`WardrobeThreeView.tsx` rreshti `1112`, `wardrobePayload.ts` rreshti `1231`) dhe **Korridori** (`HallwayThreeView.tsx` rreshti `795`, `hallwayPayload.ts` rreshti `666`) e vendosin Krahun B të `L-Shape` në skajin e **majtë** (`0` / `startX`, `rotY = +π/2`).
3. **`rotationDeg` te `TvFurniture`:**
   - `projectBuildRequest.ts` (`352–361`) eksporton `objectsMaxMm` për `tvFurniture` pa fushën `rotationDeg` (e pranueshme aktualisht vetëm sepse TV Furniture është gjithmonë Linear/Straight, por duhet unifikuar me `wardrobe`/`hallway`).

---

## 4. Përmbledhje e Gjetjeve & Plani i Prioriteteve për Fazat Pasuese

| Prioriteti | Moduli | Gjetja Kryesore |
| :---: | :--- | :--- |
| **CRITICAL** | `LRGX` | `encodeLrgxRecipePayload` nuk eksporton timpanët trekëndorë (`LRGX_GableEnds`) për `roof === 4` dhe heq të gjitha fushat `Schema v4` (`entranceSteps`, `terraces`, `levelsJSON`, etj.) nga `params` edhe kur vendos `schema: 4`. |
| **CRITICAL** | `Wardrobe` / `Hallway` / `TV` | `boundsCm` përdor `+y` si drejtim i fronteve dhe `convertLocalCmBoundsToMm` nuk bën `y = -(y + d)` për të respektuar $(\text{Max.X}, \text{Max.Y}, \text{Max.Z}) = (\text{xMm}, -\text{zMm}, \text{yMm})$ ($\det = -1$ kundrejt `LRGX`/Kuzhinës). |
| **CRITICAL** | `Wardrobe` | `OpenTower` me `hasCurvedEnd` ndërtohet i lakuar në `WardrobeThreeView.tsx`, por serializohet si kuti drejtkëndore e mbyllur në `wardrobePayload.ts`. |
| **CRITICAL** | `LinkageDoor` | `generateMaxScriptEmitter` lëviz `CoverDoor` vetëm linearisht në X (pa *Pivot & Slide* 90°+Z), emeton xhep solid pa zgavër/divider, dhe ka bug në `pos.z = H_opening/2` + `pos.x = xInit` (në vend të `0` dhe `xInit + panelW/2`). |
| **HIGH** | `LRGX` | `LRGX_TopSlab` mungon për `roof === 2` dhe shkallët L/U (`stairKind > 1`) injorohen në Three.js. |
| **HIGH** | `Kuzhina` | Fikstura `LED` për `OpenShelfBase` gjenerohet në `kitchenBuildRequest.ts` por mungon në Three.js; `PreviewMode3D.tsx` nuk renderon fare `LED`; 4 stilet shtesë PBR të dorezave mungojnë në Kuzhinë. |
| **HIGH** | `Dollapi` & `LinkageDoor` | Stilet dekorative të dyerve (`Shaker`, `Arched`, `Slatted`, `MilledInlay`) në Dollap dhe profili `20×40mm` + BOM (`anti_sway_wheels`, `dampers`, `floor_strip`, `flush_handle`) te `generateMaxScriptEmitter` nuk eksportohen plotësisht. |
| **MEDIUM** | `LRGX`, `Kuzhina`, `Dollapi`, `Korridori` | Indeksimi miks `1-based`/`0-based` në `LRGX`; `BASE_SINK` + `drawerPullOutCm` (4 sirtarë) në Kuzhinë; LED dhe `VanityTable`/`BedBridge` në Dollap; raftet e pjerrëta të këpucëve (`0.24 rad`) në Korridor të sheshta në payload. |
| **LOW** | `LRGX`, `Kuzhina`, `Korridori`, `TV` | `skirting` mbi dyer në `LRGX`; `miter45` i parenderuar në 3D te Kuzhina; mungesa e dorezave te `topBoxDoors` (Korridor) dhe `UpperBays` (TV) si në Three.js ashtu edhe në payload; thjeshtimet `Box` të dorezave/grommet-it. |

---

## 5. Gjendja e Rregullimeve P0 (HAPI 1) & Bllokuesit e Mjedisit (HAPI 2 / Git)

### 5.1 Rregullimet e Implementuara & Të Verifikuara me Teste Unitare (`HAPI 1`)
1. **`LRGX` (`src/engine/lrgx/lrgxMath.ts`, `src/components/lrgx/buildLrgxBuilding.ts`, `src/services/maxBridge.ts`):**
   - U shtuan `lrgxGableEndWalls` dhe `lrgxTopSlabData` si burim i unifikuar për Three.js dhe 3ds Max.
   - `encodeLrgxRecipePayload` tani eksporton `gableEndWalls` (`LRGX_GableEnds_1..2`), `topSlab` (`LRGX_TopSlab`) dhe ruan të gjitha fushat Schema v4 në `params` (`entranceSteps`, `entryDrop`, `entryCount`, `entryTread`, `entryMargin`, `entryLanding`, `autoTerraces`, `terraceRail`, `postSpacing`, `infillSpacing`, `levelsJSON`, `terracesJSON`).
   - U eksportua `generateLrgxMaxScriptEmitter` për gjenerimin e `LRGX_GableEnds_1..2` (`Editable_Poly` me `Shell`) dhe `LRGX_TopSlab`.
2. **Kontrata *Right-Handed* (`-Z_three -> -Max.Y`, $\det = +1`) (`wardrobePayload.ts`, `hallwayPayload.ts`, `tvFurniturePayload.ts`, `projectBuildRequest.ts`):**
   - Të tre payload-et dhe krahët `A`/`B`/`C` tani orientohen me frontet drejt `-Max.Y` dhe përmbajnë `coordinateSystem: '3dsMax_Zup_RightHanded'`, `axisMapping: '(x, -z, y)'`, `determinant: 1` (dhe `rotationDeg` te `tvFurniture`).
3. **`OpenTower` me `hasCurvedEnd: true` (`src/services/wardrobePayload.ts`):**
   - Serializon `shape: 'curved'` + `curvedGeometry` (`radiusCm`, `curveSegments: 16`, `contourPointsCm`, `arcPointsCm`) për fundin, tavanin dhe raftet e bay-t të fundit, duke hequr `_AnaDjathtas` dhe emetuar `_ShtyllaKendore` në përputhje 1:1 me `WardrobeThreeView.tsx`.
4. **`LinkageDoor` (`generateMaxScriptEmitter` në `src/services/linkageDoorSolver.ts`):**
   - Rregullon qendrën e paneleve (`xInit + panelW * 0.5`) dhe origjinën Z të xhepit (`Z = 0`, panelet në `bottomWheelGap = 12mm`).
   - Ndërton xhepin real me zgavër 5-paneleshe 18mm (`PocketBackWall`, `PocketTopCap`, `PocketLeftOuter`, `PocketRightOuter`, `PocketDivider`).
   - Emeton 4 profile `20×40mm` + xham `8mm` + rrota anti-sway + amortizatorë + shirit dyshemeje + dorezë të inkasuar, dhe animon `LinkageSystem_CoverDoor` me kinematikë 3-aksëshe **Pivot & Slide** (`X_Position`, `Y_Position`, `Z_Rotation`).
   - Vërtetuar me paketën e re `tests/p0ParityFixes.test.ts` dhe `tests/viewportParityAndStateTransfer.test.tsx`.

### 5.2 FAZA 2: Evidencat Vizuale Live (`0X_react_*.png` & `0X_3dsmax_*.png`) & Rezultatet e Matura

Ekzekutuar live në stacionin lokal Windows me **3DPanel Studio v3.0.0** (`http://localhost:3000/?mcp=true`, `3dpanel-mcp`) dhe **Autodesk 3ds Max 2024** (`max-ultra-mcp`, PID `9636`, njësi sistemi `millimeters`).

| Skenari | Objekti & Specifikimi | Matjet Live në 3ds Max (`max_scene_summary` / `BoundingBox` mm) | React Screenshot | 3ds Max Screenshot | Statusi |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **1. `LRGX` 2-Katëshe Gable 30°** | `1000×800 cm`, `wallHeight: 270 cm`, dritare `W0`, shkallë, çati Gable `30°` | **63 objekte**; `LRGX_GableEnds_1..2` (`[200, 8200, 2540.34] mm`), `LRGX_TopSlab` (`[10200, 8200, 150] mm`); `BBox = [10800, 8800, 8420.34] mm` (timpanët dhe pllaka e sipërme plotësisht të mbyllur) | [01_react_lrgx_gable.png](./01_react_lrgx_gable.png) | [01_3dsmax_lrgx_gable.png](./01_3dsmax_lrgx_gable.png) | **PASS** |
| **2. Kuzhina `L-Shape` + Ishull (`doorsOpen: true`)** | Preset `K04`, 6+5 module + ishull, kanata të hapura `75.6°`, sirtar `220 mm` | **158 objekte** (`155` pjesë `KitchenBuilder`); `min = [-38, -4933.57, 0]`, `max = [2800, 0, 2178]`, `BBox = [2838, 4933.57, 2178] mm`; orientim $\det = +1$ (`-Max.Y`) me doreza & kanata të hapura | [02_react_kitchen_lshape.png](./02_react_kitchen_lshape.png) | [02_3dsmax_kitchen_lshape.png](./02_3dsmax_kitchen_lshape.png) | **PASS** |
| **3. Dollapi 3 Bays + `TopBox` + `OpenTower` (`hasCurvedEnd`)** | Preset `WS02` (`245 cm`) + `TB 40 cm` + `OpenTower` 16 segmente | **86 objekte** (`WardrobeBuilder` + extrude 16-segmentësh); `WRD_A_3_ShtyllaKendore` prezente (pa `_AnaDjathtas`); `doorY = -618..-600 mm` (`-Max.Y`); `BBox = [2450, 638, 2760] mm` | [03_react_wardrobe_curved.png](./03_react_wardrobe_curved.png) | [03_3dsmax_wardrobe_curved.png](./03_3dsmax_wardrobe_curved.png) | **PASS** |
| **4. Korridori (`Hallway`) & Mobilja TV (`TV Wall Unit`)** | Pasqyrë + stol + varëse (`Hallway`) + 60 listela akustike + TV `75"` + `LED` | **172 objekte** (`68` Hallway + `102` TV + `2` roots); `mir=1`, `tv=1`, `led=8`, `slats=60`; `min = [0, -488, 0]`, `max = [6209, 0, 2650]`, `BBox = [6209, 488, 2650] mm` (`-Max.Y`) | [04_react_hallway_tv.png](./04_react_hallway_tv.png) | [04_3dsmax_hallway_tv.png](./04_3dsmax_hallway_tv.png) | **PASS** |
| **5. Dyer me Xhep (`Linkage Pocket Door`)** | `L_clear = 2500 mm`, `H = 2700 mm`, `D_pocket = 700 mm`, `openRatio = 70%`, *Pivot & Slide* `100%` | **51 objekte**; 5 panele xhepi + ndarësi (`pocketParts = 6`); `LinkageSystem_CoverDoor` në `[360, -264, 12] mm` me `Z_Rotation = -90.0°` brenda kanalit; `BBox = [3240, 312, 2710] mm` | [05_react_linkage_door.png](./05_react_linkage_door.png) | [05_3dsmax_linkage_door.png](./05_3dsmax_linkage_door.png) | **PASS** |
| **6. Skena e Unifikuar `1:N` (`LRGX` + Kuzhina L1 `W0` + Dollapi L2 `W1`)** | Ndërtesa 2-katëshe `1000×800 cm` + `Kitchen` Kati 1 `W0` + `Wardrobe` Kati 2 `W1` | **296 objekte**; dhoma e brendshme `[-4900..+4900, -3900..+3900] mm`; Kuzhina `kMin=[-3900,-3900,0], kMax=[-1062,381,2178] mm`; Dollapi `wMin=[4262,-450,2850], wMax=[4900,2000,5250] mm` (**0 mm depërtim** në mure); `BBox = [10800, 8800, 8420.34] mm` | [06_react_project_1toN.png](./06_react_project_1toN.png) | [06_3dsmax_project_1toN.png](./06_3dsmax_project_1toN.png) | **PASS** |

> **Gjetje shtesë e zbuluar dhe e rregulluar gjatë ekzekutimit live në 3ds Max 2024 (`src/services/linkageDoorSolver.ts`):**
> 1. Në `Float_Script` të 3ds Max 2024, emri `"t"` është variabël e rezervuar read-only e kohës (`IScriptCtrl::AddTarget - Variable is read-only: t`); u riemërua në `"openPct"`.
> 2. Prindi i `LinkageSystem_CoverDoor` u ndryshua nga `pocketCabinet` (i zhvendosur në `[350, -156, 0]`) te `ctrlDummy` (`[0, 0, H_opening]`) në mënyrë që shprehjet botërore `fcCoverX` / `fcCoverY` ta pozicionojnë derën saktësisht brenda kanalit `60mm` (`[360, -264, 12]`).
> 3. **Shënim mbi `sync_to_3dsmax` në shfletues:** Kur aplikacioni hapet në Chrome (`http://localhost:3000/?mcp=true` pa hostin WebView2 të 3ds Max), `sync_to_3dsmax` kthen `APP_ERROR` (`Gjendje DEMO`); eksportet reale të gjeometrisë për FAZA 2 u ekzekutuan nëpërmjet payload-eve live JSON dhe gjeneruesve realë (`ThreeDPanel.Core.dll`, `generateLrgxMaxScriptEmitter`, `generateMaxScriptEmitter`) në `max-ultra-mcp`.
> 4. **Dega Git (`fix/3dsmax-parity-p0`):** Verifikuar (`npm run build:docs`, `tsc --noEmit`, `vitest run` 409/409, `npm run build`), komituar me `.githooks/pre-commit` aktiv, dhe bashkuar në `main` (`gentianlloshi/3DPanelPro`).


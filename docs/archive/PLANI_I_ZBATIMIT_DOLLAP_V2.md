# Plani i Zbatimit — Moduli i Dollapëve (Wardrobe v2)

**Data:** 14 nëntor 2026  
**Burimi referencë:** *Specifikim i integrimit të pjesëve për konfigurimet e dollapëve (Wardrobe) — 3DPanel (v0.1)* (`N-01..N-18`, `G-01..G-28`, `WS01..WS10`)  
**Statusi:** Zbatuar plotësisht (Fazat 1–4 të kompletuara dhe të verifikuara me build & teste)

---

## 1. Gjendja Aktuale (Çfarë është Implementuar Tashmë)

Nga verifikimi i kodit ekzistues (`src/types/wardrobe.ts`, `src/services/wardrobeValidation.ts`, `src/services/wardrobeBom.ts`, `src/services/wardrobePayload.ts`, `src/components/wardrobe/*`):

- [x] **N-01 (Kufijtë e menteshave):** `getHingeCountForDoorHeightCm` përdor kufij të saktë (`≤90 → 2`, `≤150 → 3`, `≤200 → 4`, `≤240 → 5`, `>240 → 6`).
- [x] **N-11 (`doorCount` minimal):** Validimi kontrollon `widthCm / doorCount ≤ 60` (`Math.ceil(W / 60)`) me buton `Fix`.
- [x] **Bazat e sistemit (`Wardrobe v1`):** `Hinged`, `Sliding` (mbivendosje `3 cm`), `Open`, `TopBox` si lartësi brenda modulit (`20–60 cm`), 5 stile bazë (`Flat`, `Shaker`, `Glass`, `Slatted`, `Mirror`), 6 doreza bazë, BOM me `Kanto 2mm / 0.4mm`, `Preset-et` + `Preset-et Custom` (`localStorage`), dhe butonat `Fix` për ergonominë (`>190 cm`).

---

## 2. Boshllëqet e Gjetura (Çfarë Mungon)

1. **Arkitektura e brendësisë (`N-02`):** Mungon ndarja `Modul → Bays[] (me gjerësi individuale) → Zona[]`. Aktualisht `verticalDividers` është thjesht një numër dhe gjithë moduli ndan të njëjtën listë `interior[]`.
2. **Rreshti i sipërm i pavarur (`N-03`, `G-09`):** `topBoxCm` nuk lejon rresht të pavarur me `1` ose `2` nivele dhe ndarje dyersh të ndryshme nga dyert e poshtme.
3. **Sirtarë të jashtëm (`N-10`, `G-07`):** Mungon `frontType: 'external' | 'internal'`, hapësira `2–3 mm` dhe kufizimi i udhëzuesve `≤ D - 5 cm`.
4. **Formulat e prodhimit (`N-06`, `N-07`, `N-08`, `N-09`, `N-14`, `N-15`):**
   - Llogaritja e zonave nuk zbret `(zona - 1) × 18 mm` për pllakat ndarëse midis zonave (`N-09`).
   - Thellësia minimale `Sliding` është fikse `45 cm`, e pavarur nga numri i shinave (`2/3/4`) dhe prania e varëses (`N-08`).
   - Kanata me mentesha përdor `W/n - 3 mm` në vend të `(W - (n - 1)*2 - 2*1) / n` (`N-15`).
   - Mungon rule-pack i përbashkët me kuzhinën për kanalin `4×8 mm` + distancën e pasme (`10–20 mm`), plinthin dhe formatin `L1/L2/W1/W2` në `mm` (`PartSpec[]`).
5. **Stile, doreza & materiale të reja (`N-04`, `N-05`, `G-02..G-06`, `G-14..G-20`):**
   - Mungojnë: dyer me hark (`Arched`), brinjë të pjesshme (`PartialFluted`), xham me kornizë të zezë / xham i plotë, dy ngjyra (`TwoTone`), frezim/inlay metalik (`MilledInlay`), skaje të rrumbullakosura (`CurvedEnd`).
   - Mungojnë dorezat: shufër e gjatë vertikale, rrethore, gjysmëhënë, fluture.
   - Mungon `finishType` (`melamine`, `painted_mdf`, `veneer`, `glass`, `fabric`) dhe `shape` (`rect`, `arched`, `curved`) në BOM.
6. **LED Multi-Zonal (`N-17`, `G-22`):** Mungojnë zonat specifike LED (`L1–L4`) në vend të 2 boolean-ëve.
7. **Module & Përbërje Dhome (`N-13`, `M2–M5`, `C1–C5`, `S3–S5`):**
   - Kullë e hapur anësore, vitrinë xhami, qoshe L / Walk-in e vërtetë, `ScribeFiller`, kornishë klasike.
   - Urë mbi shtrat + nikë/panel i tapicuar + sirtarë shtrati, tavolinë pune + rafte lundruese, tavolinë tualeti + pasqyrë LED, kullë TV, komodinë e integruar.
8. **Bridge v2, Anti-Përmbysja & Skenarët (`N-12`, `N-18`, `WS01–WS10`):**
   - Mungon verifikimi `PROJECT_NOT_OWNED` dhe skema kanonike e unifikuar te `BUILD_WARDROBE`, rregulli i plotë `W-V09`, dhe 10 skenarët referencë `WS01`–`WS10`.

---

## 3. Lista e Veçorive për Implementim (4 Faza)

### Faza 1 — Arkitektura Bazë e Dollapit (Bays, TopRows, Sirtarë të Jashtëm, Rregulla)
- [x] **1.1. Modeli `Module → Bays[] → Zones[]` (`N-02`):**
  - Zgjerimi i `WardrobeModule` me `bays: WardrobeBay[]` (ku çdo `bay` ka `id`, `widthCm`, `zones: WardrobeInteriorZone[]`), me ruajtje të kompatibilitetit prapaveprues për projektet ekzistuese v1.
  - Përditësimi i `WardrobeInspector`, `WardrobeSchematicView`, `WardrobeThreeView`, `WardrobeBom` dhe `wardrobePayload` për shfaqjen, redaktimin dhe prerjen e pavarur të çdo bay.
- [x] **1.2. `TopRows` i pavarur (`N-03`, `G-09`):**
  - Përkufizimi i rreshtit të sipërm si strukturë e pavarur (`topRows?: WardrobeTopRow[]`, 1 ose 2 nivele/shtresa) me gjerësi dhe ndarje kanatash të pavarur nga moduli poshtë.
- [x] **1.3. Sirtarë me Front të Jashtëm (`N-10`, `G-07`):**
  - Shtimi i `frontType: 'external' | 'internal'` te zonat `Drawers`.
  - Kur është `external`, kanatat sipër shkurtohen automatikisht, frontet e sirtarëve dalin në rrafsh me kanatat (me hapësirë `2–3 mm`), dhe gjatësia e udhëzuesve kufizohet në `≤ D - 5 cm`.
- [x] **1.4. Korrigjimi i formulave & validimeve të prodhimit (`N-06`, `N-07`, `N-08`, `N-09`, `N-15`):**
  - Zbritja e `(zones.length - 1) × 1.8 cm` nga lartësia e brendshme e çdo bay (`N-09`) + shufra `5 cm` nën tavanin e zonës.
  - Thellësia minimale dinamike për `Sliding`: e varur nga numri i shinave (`2/3/4`) dhe prania e zonës së varëses (`~50 cm` hapësirë e lirë brenda) (`N-08`, `W-V03`).
  - Formula e përbashkët e kanatës me mentesha: `(W - (n - 1) × 2 - 2 × 1) / n` në `mm` (`N-15`).
  - Parametra të unifikuar me kuzhinën për kanalin e shpinës (`4×8 mm` + distancë nga skaji `10–20 mm`) dhe plinthin (`sidesToFloor` / tërheqja nga fronti) (`N-06`, `N-07`).

---

### Faza 2 — Stilet e Reja, Dorezat, Materialet (`finishType`/`shape`) & LED Multi-Zonal
- [x] **2.1. Taksonomia e re e fronteve në 2D, 3D & BOM (`N-04`, `G-05`, `G-14..G-18`, `G-20`):**
  - `Arched` (dyer/fronte me hark ose kontur).
  - `PartialFluted` (brinjë vetëm në pjesën e poshtme ose seksion të pjesshëm).
  - `BlackFrameGlass` / `FullGlass` (xham me kornizë të zezë ose xham i plotë për varëse/vitrina).
  - `TwoTone` (material/ngjyrë dytësore për fronte, nika ose rreshtin e sipërm).
  - `MilledInlay` (frezim dekorativ + inlay metalik ari/alumini).
  - `CurvedEnd` (skaj ose kornizë e rrumbullakosur).
- [x] **2.2. Dorezat dekorative të reja (`N-04`, `G-02`, `G-03`):**
  - Shtimi i `LongVerticalBar`, `RingPull` (rrethore), `HalfMoon` (gjysmëhënë) dhe `Butterfly` (fluture) në `HANDLE_METAS`, 2D, 3D dhe BOM.
- [x] **2.3. Materialet jashtë melaminës & BOM sipas Core-it (`N-05`, `N-14`):**
  - Shtimi i `finishType` (`melamine`, `painted_mdf`, `veneer`, `glass`, `fabric`) dhe `shape` (`rect`, `arched`, `curved`) te pjesët e prerjes.
  - Llogaritja e sipërfaqes `m²` për MDF të lyer / veneer, shënimi i kodit të konturit dhe përjashtimi i kantit linear në skajet e lakuara.
  - Pasurimi i CSV/BOM me kolonat e buzëve `L1 / L2 / W1 / W2` në `mm` dhe unifikimi me `PartSpec`.
- [x] **2.4. Sistemi Multi-Zonal i LED (`L1–L4`) (`N-17`, `G-22`):**
  - Zëvendësimi/zgjerimi i `hasLedStrip` + `ledSensor` me listën e zonave LED (`inside_hanging`, `shelf_edge`, `vertical_profile`, `under_bridge_niche`) me sensor dhe gjatësi të llogaritur në BOM.

---

### Faza 3 — Module të Reja & Përbërje Dhome (`M2–M5` & `C1–C5`)
- [x] **3.1. Tipe të reja modulesh (`M2–M5`, `G-04`, `G-06`, `G-19`, `G-23`, `G-25`, `G-28`):**
  - `OpenTower`: Kullë e hapur me rafte, LED dhe opcion skaji të rrumbullakosur.
  - `GlassVitrine`: Vitrinë me xham të plotë, sirtarë poshtë dhe LED.
  - `CornerWardrobe` / `WalkInL`: Modul i mirëfilltë qosheje në `L` dhe konfigurim walk-in me xham.
  - `ScribeFiller` & `CrownCornice`: Mbyllje në nikë/tavan (`scribe`) dhe kornishë klasike.
  - Lartësi të pavarura midis moduleve në të njëjtin rresht (`stepa` / ura më të ulëta, `G-28`).
- [x] **3.2. Përbërjet e dhomës së gjumit (`Composites C1–C5`, `N-13`, `G-10..G-13`, `G-21`, `G-23..G-27`):**
  - `BedBridge` (`C1`): Urë mbi shtrat me kabinete/rafte/LED + nikë kokë shtrati + panel i tapicuar (`S5`) + sirtarë shtrati.
  - `IntegratedDesk` (`C2`): Tavolinë pune e integruar / lundruese + rafte lundruese + kabinete sipër.
  - `VanityTable` (`C3`): Tavolinë tualeti + pasqyrë LED (drejtkëndëshe ose e rrumbullakët, `S4`) + stol.
  - `TvTower` (`C4`): Kullë TV midis dy dollapëve me sirtarë & kornishë klasike.
  - `Nightstand` (`C5`): Komodinë e integruar anash dollapit/shtratit.

---

### Faza 4 — Unifikimi Bridge v2, Validimi i Zgjeruar & 10 Skenarët Referencë (`WS01–WS10`)
- [x] **4.1. Kontrata Bridge v2 (`N-12`):**
  - Shtimi i verifikimit të pronësisë `PROJECT_NOT_OWNED` për `BUILD_WARDROBE` në `src/services/maxBridge.ts` dhe unifikimi me strukturën kanonike (`kind: 'wardrobe'`, `PartSpec[]`, `FixtureSpec[]`).
- [x] **4.2. Validimi i zgjeruar anti-përmbysje (`N-18`, `W-V09`):**
  - Rregulla specifike të fiksimit në mur për kullat e hapura, urat mbi shtrat dhe modulet e lidhura në seri.
- [x] **4.3. Skenarët referencë `WS01`–`WS10` (`§2.1`) & Testet Vitest:**
  - Implementimi i të 10 skenarëve (`WS01`..`WS10`) te `src/config/wardrobePresets.ts`.
  - Shkrimi i testeve automatike në `tests/wardrobe.test.tsx` për çdo skenar (`valid === true`, asnjë mbivendosje pjesësh, BOM i saktë dhe kontrata Bridge v2).

# Specifikim i integrimit të pjesëve për konfigurimet e kuzhinave — 3DPanel

**Versioni:** v0.1 (draft për shqyrtim) · **Data:** 12 nëntor 2026 · **Gjuha:** shqip

**Burimet:** \[R1\] Përmbledhje ekzekutive e React 3DPanel · \[R2\] Analizë integrimi `3DPanel4B` · \[R3\] Analizë rreziqesh dhe plan prodhimi · \[P\] PDF me rreth 45 pamje modelesh kuzhine · \[C\] Core C#/MaxScript i zhvilluar në këtë projekt (`PartSpec`, `ProductionRules`, `KitchenRun`, `BomBuilder`, buza, eksport Excel).

## 0. Si ta lexoni

**Qëllimi.** Të përcaktohen pjesët (module, pajisje, sipërfaqe, fronte, aksesorë), të dhënat dhe protokolli që duhen që 3DPanel të ndërtojë dhe të llogarisë konfigurimet që shihen në PDF, ashtu që React, hosti WebView2/3ds Max, Core C# dhe BOM-i të punojnë mbi të njëjtin model.

**Shënimet në tekst**

| Shënimi | Kuptimi |
| --- | --- |
| \[FAKT\] | Nga raportet R1–R3 ose nga Core C# që e kam ndërtuar vetë |
| \[PDF\] | Vëzhgim vizual nga PDF-ja (pa matje reale) |
| \[S\] | Supozim: vlerë tipike evropiane ose zgjedhje e imja; kërkon konfirmim nga projektuesi/prodhuesi |
| \[V\] | Vendim arkitekturor i propozuar; duhet miratuar |

**Kufijtë**

- Nuk kam parë kodin e React-it as `WebViewHost.cs`; për to mbështetem vetëm te raportet R1–R3.
- PDF-ja është lexuar vizualisht: shpeshtësitë janë orientuese dhe asnjë përmasë nuk është matur.
- Përmasat tipike nuk zëvendësojnë fletët teknike të pajisjeve dhe standardet e furnizuesit.
- Dokumenti nuk certifikon asgjë për prodhim/CNC. Sipas Portës 0 të R3, synohet niveli «konfigurim komercial»; niveli «prodhim/CNC» kërkon miratim inxhinierik dhe prova me makinë.

## 1. Çfarë kërkon PDF-ja: katalogu i veçorive

PDF-ja ka rreth 45 pamje (rendera dhe detaje) me kuzhina të drejta, në L, me ishull dhe gadishull/U. Shpeshtësia: ●●● mbi 15 pamje · ●● 8–15 · ● nën 8 (vlerësim vizual orientues).

| ID | Veçoria në PDF | Shpeshtësia | Kërkon (shih §6) |
| --- | --- | --- | --- |
| F-01 | Rresht i drejtë me kolona të larta në të dy skajet | ●●● | T1–T3, L1 |
| F-02 | Kolona me pajisje të integruara (furrë, furrë e dyfishtë, makinë kafeje, mikrovalë) | ●●● | T2, A1–A2 |
| F-03 | Kolona frigoriferi/pantry me dyer të ndara sipër–poshtë | ●●● | T1, T3 |
| F-04 | Kabinete të sipërme deri në tavan, në dy nivele (rreshti kryesor + kuti sipër) | ●●● | W5 |
| F-05 | Nikë e zhytur: të sipërmet futen midis kolonave, me kornizë përreth | ●● | L3, W1 |
| F-06 | Ishull me banak guri, lavaman ose pjatë gatimi | ●●● | I1, X1, X4 |
| F-07 | Ishull me skaje «waterfall», dalje për ulëse (bar), këmbë/mbështetje | ●● | I1–I2, X2 |
| F-08 | Gadishull / kuzhinë në U | ● | L2, I2 |
| F-09 | Kuzhinë në L; qoshe e poshtme dhe e sipërme (disa me kënd/diagonale) | ●● | B7, W6 |
| F-10 | Nika dhe rafte të hapura (të sipërme, anësore te ishulli, në kolona), shpesh me LED | ●● | B6, W3, I3 |
| F-11 | Dyer xhami (me brinjë/fluted, kornizë metalike) me LED | ●● | W2, T4 |
| F-12 | Fronte të rrafshëta pa doreza (push, gola/profil J) | ●●● | F1, F2 |
| F-13 | Fronte me kornizë (shaker) dhe klasike me profile | ●● | F1 |
| F-14 | Fronte/panele me brinjë (fluted/slatted) në të sipërmet dhe në ishull | ●● | F1, I3 |
| F-15 | Sirtarë: paketa 2–4, sirtarë të gjatë, organizer takëmesh | ●● | B2 |
| F-16 | Hood cilindrik (ishull/tavan), hood i integruar, kapak hood | ●● | A7, W7 |
| F-17 | Lavaman dhe pjatë gatimi në banak ose në ishull (prerje) | ●●● | B3–B4, X4, A5–A6 |
| F-18 | Banak i hollë guri dhe backsplash i vazhduar (slab) deri te e sipërmja ose tavani | ●●● | X1, X3 |
| F-19 | Kornishë/profile klasike mbi të sipërmet dhe kolonat | ● | F3 |
| F-20 | Plint i zi ose i tërhequr; grilë ventilimi te frigoriferi | ●● | F4 |
| F-21 | Dyer që rrëshqasin ose zhduken në nikë (pocket) | ● | W8 |
| F-22 | Frigorifer i lirë në nikë | ● | A3, T1 |
| F-23 | Raft vere (wine rack) dhe kube të hapura në ishull | ● | I3 |
| F-24 | Ndriçim LED nën të sipërmet, në nika dhe në kolona | ●●● | F5 (metadata) |
| F-25 | Panele anësore/mbyllëse dhe mbushëse | ●●● | B8 |
| F-26 | Tavolinë/bar i ngjitur me ishullin | ● | I2 |

### 1.1 Çfarë nuk futet në këtë specifikim

Mobilje dhe objekte dekorative, faucet-e, modele konkrete pajisjesh, ndriçimi si pajisje (LED mbahet vetëm si metadata dhe metra), pllakat si produkt (backsplash-i trajtohet vetëm si sipërfaqe).

### 1.2 Skenarët referencë që duhen rikrijuar (për testim, shih §7)

| ID | Skenari |
| --- | --- |
| K01 | Rresht i drejtë me dy kolona skajore, nikë e sipërme dhe pajisje në kolonë |
| K02 | Rresht i drejtë + ishull me hood cilindrik |
| K03 | L me kolonë në skaj dhe të sipërme në dy nivele |
| K04 | L me ishull dhe nika të hapura |
| K05 | U/gadishull me kolona |
| K06 | Klasik: kornishë, fronte me profile, kolona me xham |
| K07 | Fronte me brinjë (fluted/slatted) në të sipërmet dhe në ishull |
| K08 | Kuzhinë e vogël me frigorifer të lirë në nikë |

## 2. Matrica e boshllëqeve

| Aftësia | Core C# \[C\] | React / host \[R1–R3\] | Boshllëku |
| --- | --- | --- | --- |
| Layout i drejtë | ✔ | ✔ | — |
| L (qoshe e verbër / takim) | ✔ të dyja variantet | `LShape` pa variant qosheje | Fushë `cornerAB` në kontratë |
| U | Jo në versionin tim; sipas \[R2\] ekziston në Core-n e `3DPanel4B` | `UShape`; `cornerPost.runs` bosh për U \[R3\] | Verifikim i dy qosheve (AB dhe AC) |
| Kabinet bazë me dyer | ✔ | `StandardDoors` | — |
| Sirtarë | ✘ | `DrawerPack` | B2 |
| Lavaman, pjatë gatimi, pjatalarëse | ✘ (vetëm kabinete të zakonshme) | `SinkUnit`, `CooktopUnit`, `DishwasherPanel` | B3–B5, X4, A4–A6 |
| Kolona (frigorifer, furrë, pantry) | ✘ | `TallFridge`, `TallOvenTower`; `TallPantry` ekziston në React, mungon në C# \[R2\] | T1–T4 |
| Kabinete të sipërme me dyer | ✔ | ✔ | Tipe të reja W2–W8 |
| Kuti deri në tavan, dy nivele | ✘ | Nuk dihet | W5 |
| Nika/rafte të hapura | ✘ | `OpenShelfBase` | B6, W3 |
| Xham | ✘ | ✘ | W2, T4 |
| Ishull / gadishull | ✘ | ✘ | I1–I3 |
| Banak | Vetëm i drejtë, 3.8 cm, thellësi 59.8 cm | Thellësi standarde 58 cm, në BOM 60 cm \[R1\] | D-03: një thellësi e vetme |
| Fronte | Flat, Shaker, Slatted | 6 materiale fasade, doreza \[R1\] | Klasik, xham, doreza si taksonomi |
| Buza | ✔ e strukturuar (6 faqe, mm) | Tekstuale (`1L`, `2W`) \[R3\] | Një përshkrim i vetëm i strukturuar |
| BOM | ✔ nga skena (XLSX/CSV) | Formula në React, CSV në browser \[R3\] | D-01: një autoritet |
| Protokoll | — | Pa dispatcher sipas `action`, slot i vetëm, pa ACK, toast pas 600 ms \[R2\] | §5 |
| Validim | Pjesërisht | I pjesshëm, i shpërndarë në handler-a \[R3\] | Validator i vetëm (A1) |
| Ruajtje e projektit | — | Vetëm React state \[R1\] | JSON me `schema` |

## 3. Parimet arkitekturore të detyrueshme

- **A1 \[V\] Një model kanonik.** Një JSON konfigurimi me `schema` dhe `catalogVersion`; validimi pa efekte anësore, `validate(config) → errors/warnings`, përdoret nga UI, hosti dhe testet (R3 §2.1).
- **A2 \[V\] Katalog dhe rregulla jashtë kodit.** `catalog.json` (tipet e moduleve, gjerësi të lejuara, parametra, diapazone) dhe `rules.json` (trashësi, hapësira, thellësi, plint) ngarkohen nga React dhe nga Core. Dy implementime (TypeScript dhe C#) lejohen vetëm me teste pariteti mbi të njëjtat fixtures.
- **A3 \[V\] Asnjë default i heshtur.** `typeId`, enum, material ose layout i panjohur kthen gabim të strukturuar, jo `StandardDoors` (R2 §2.3 dhe §8).
- **A4 \[V\] Një listë e vetme pjesësh.** Geometria dhe BOM-i burojnë nga `PartSpec` (dimensione, rol, material, fibër, buzë, operacione). Formatimi i raportit nuk është përcaktimi i pjesës (R3 §2.2).
- **A5 \[V\] Pajisjet janë fixtures.** Furra, frigoriferi, hood-i, lavamani, pjata dhe LED modelohen me nikë, kërkesa hapësire, pozicion dhe proxy vizual; nuk janë pjesë prodhimi dhe futen në listën e pajisjeve, jo në prerje.
- **A6 \[V\] Autoriteti i BOM-it prodhues është Core (hosti).** BOM-i i React është paraprak dhe i etiketuar si i tillë derisa fixtures e pariteti të kalojnë (R3 Porta 1).
- **A7 \[V\] Ndërtimi është transaksional.** Një kërkesë = një Undo, me pronësi të objekteve (GUID projekti) dhe ACK/ERROR të lidhur me `requestId` (R2 §4).

## 4. Komponentët e sistemit (pjesët që e bëjnë të mundur integrimin)

| ID | Komponenti | Përgjegjësia | Ku jeton | Statusi |
| --- | --- | --- | --- | --- |
| K1 | Katalog (`catalog.json`) | Tipet e moduleve, parametra, diapazone, gjerësi të lejuara | I përbashkët | I ri |
| K2 | Rregulla (`rules.json`) | Trashësi, hapësira, thellësi, plint, buzë, kufij | I përbashkët; zëvendëson `ProductionRules` të koduar | Pjesërisht \[C\] |
| K3 | Validatori | `validate(config)`, kode gabimesh (§5.4) | C# në host + port TS me fixtures pariteti | I ri |
| K4 | Layout engine | Krahët A/B/C, qoshet, nikat, përafrimi me murin | Core | Pjesërisht \[C\]: i drejtë, L |
| K5 | Gjeneratorët e moduleve | `ModuleSpec → PartSpec[]` për çdo tip | Core | Pjesërisht \[C\]: bazë dhe e sipërme |
| K6 | Fixtures | Nika, hapësira, pozicion, proxy për pajisje | Core | I ri |
| K7 | Banak dhe backsplash | Variante, prerje, waterfall, ndarje në copa | Core | Pjesërisht \[C\] |
| K8 | Sistemi i fronteve | Stile, materiale, doreza, kornishë, LED | Core + katalog | Pjesërisht \[C\]: 3 stile |
| K9 | Motori i BOM-it | Prerje, buzë, pajisje, hardware, sipërfaqe | Core (autoritet); React si paraprak | Pjesërisht \[C\] |
| K10 | Bridge dhe dispatcher | `switch(action)`, radhë FIFO, ACK/ERROR, kontrolle sigurie | Host C# | Duhet rishkruar \[R2\] |
| K11 | Shkruesi i skenës | Gjeneron MAXScript nga `PartSpec`, një Undo, GUID pronësie | Host + MAXScript | Pjesërisht \[C\] |
| K12 | Adapteri i materialeve | `MaterialId` → `VRayMtl`, UV me përmasa reale | MAXScript | I ri |
| K13 | Harness testesh | Fixtures K01–K08, pariteti TS/C#, kontratë, prova në Max | Repo | I ri |

```
React UI ──(config JSON v2 + requestId)──► WebViewHost ──► Dispatcher (action)
                                                   ├─ VALIDATE_KITCHEN → Validator (K3)
                                                   ├─ BUILD_KITCHEN → Layout (K4) → Moduli (K5)
                                                   │       + Fixtures (K6) + Banak (K7) + Fronte (K8)
                                                   │       → PartSpec[] → Shkruesi i skenës (K11) → Max (Undo, GUID)
                                                   └─ EXPORT_BOM → BOM (K9) → XLSX/CSV
 ◄── RECEIVED / ACCEPTED / BUILDING / DONE / FAILED (requestId) ─┘
```

## 5. Kontrata React ↔ host (v2)

### 5.1 Zarfi i kërkesës dhe i përgjigjes

```
# kërkesë (React → host)
schema: 3dpanel.msg.v2
requestId: UUID unik për çdo kërkesë
action: HELLO | VALIDATE_KITCHEN | BUILD_KITCHEN | EXPORT_BOM | CANCEL
sentAt: 2026-11-12T20:10:00Z
payload: {…}

# përgjigje (host → React), një ose më shumë për të njëjtin requestId
schema: 3dpanel.res.v2
requestId: i njëjti
state: RECEIVED | ACCEPTED | BUILDING | DONE | FAILED | REJECTED
progress: 0–100 (opsionale)
result: { moduleCount, partCount, rootGuid, warnings[] }   # vetëm me DONE
error: { code, message, path, details }                    # vetëm me FAILED/REJECTED
```

- Radhë FIFO; çdo kërkesë ka ID; i njëjti `requestId` nuk ndërton dy herë (idempotencë). Zëvendëson slotin e vetëm `PendingScript` \[R2 §4.1\].
- UI ndan gjendjet: Dërguar → Pranuar → Në ndërtim → Përfunduar / Dështoi. Asnjë toast suksesi para `DONE` (zëvendëson timeout-in 600 ms) \[R2 §4.2\].
- Pa përgjigje në 30 s \[S\] shfaqet «pa përgjigje», jo sukses. Pa host (demo/mock) shfaqet gjendje DEMO e dukshme.

### 5.2 Veprimet

| Veprimi | Efekti në skenë | Përgjigja |
| --- | --- | --- |
| `HELLO` | Asnjë | Versioni i hostit, `catalogVersion`, `typeId` të mbështetura, njësitë e skenës, versioni i Max |
| `VALIDATE_KITCHEN` | Asnjë | Lista e gabimeve dhe paralajmërimeve (§5.4) |
| `BUILD_KITCHEN` | Krijon ose zëvendëson përmbajtjen e `projectId` në një Undo | `DONE` me `rootGuid`, numër modulesh dhe pjesësh |
| `EXPORT_BOM` | Vetëm lexon skenën sipas `projectId`; nuk ndërton | Rruga e skedarit XLSX/CSV ose gabim |
| `CANCEL` | Ndërpret kërkesën në radhë ose që po ndërtohet | `FAILED` me kodin `CANCELLED` |

Veprim i panjohur refuzohet me `REJECTED/UNKNOWN_ACTION` (zëvendëson sjelljen aktuale ku `EXPORT_BOM` mund të kalojë te gjeneratori i kuzhinës \[R2 §3\]).

### 5.3 Modeli kanonik (shembull i shkurtuar, skenari K02)

```
schema: 3dpanel.kitchen.v2
catalogVersion: 2026.11.1
projectId: UUID
units: cm
room: { wallA: 420, wallB: 0, wallC: 0, ceilingHeight: 260 }
layout: { type: Straight, cornerAB: none, cornerAC: none }
globals:
  baseDepth: 56
  wallDepth: 35
  tallDepth: 56            # shih D-04
  plinthHeight: 10
  worktop: { thickness: 3.8, frontOverhang: 2, material: stone-grey }
  wallClearance: 60        # nga sipërfaqja e banakut
  front: { style: Flat, material: veneer-oak, handle: handleless-J }
runs:
  A:
    - { id: m1, typeId: TALL_OVEN, width: 60, params: { slots: [oven60, compact45] } }
    - { id: m2, typeId: BASE_DRAWER, width: 80, params: { drawers: 3, system: metal } }
    - { id: m3, typeId: BASE_SINK, width: 80 }
    - { id: m4, typeId: BASE_HOB, width: 80 }
    - { id: m5, typeId: TALL_FRIDGE, width: 60, params: { niche: 178 } }
  wallA: auto            # të sipërmet sa gjatësia e të ulëtave, ose listë modulesh
islands:
  - { id: i1, typeId: ISLAND, length: 240, depth: 100, params: { waterfall: both, seating: { side: back, overhang: 30 } } }
fixtures:
  - { id: f1, typeId: HOOD_ISLAND_CYLINDER, at: i1, params: { diameter: 40 } }
```

### 5.4 Rregullat e validimit

| Kodi | Rregulli | Rëndësia |
| --- | --- | --- |
| V-01 | `schema` ose `catalogVersion` i panjohur ose i papërputhshëm | Gabim |
| V-02 | `typeId`, layout, material, doreza ose enum i panjohur | Gabim (asnjë default) |
| V-03 | Parametër jashtë diapazonit, jo i fundëm (NaN/Infinity) ose i llojit të gabuar | Gabim |
| V-04 | Gjerësia jo në `allowedWidths` të tipit ose jashtë min/max (përfshirë barazimin automatik) | Gabim |
| V-05 | Shuma e gjerësive tejkalon murin | Gabim; nën mur: paralajmërim me sugjerim mbushëseje |
| V-06 | Më shumë se 60 module ose 8 ishuj, ose payload mbi 1 MB \[S\] | Gabim |
| V-07 | Lartësia totale e kolonës ose e kutisë së sipërme kalon tavanin | Gabim |
| V-08 | Pajisje pa nikë të përshtatshme ose slot i zënë | Gabim |
| V-09 | Pjatë gatimi me ventilim të pamjaftueshëm (sirtar, hapësirë pas) | Paralajmërim |
| V-10 | Hapësira e kalimit rreth ishullit: nën 90 cm paralajmërim, nën 75 cm gabim \[S\] | Si më sipër |
| V-11 | Prerje lavamani/pjate në modul më të ngushtë se minimumi i fixture-s | Gabim |
| V-12 | `BUILD_KITCHEN` mbi `projectId` që nuk i përket sesionit | Refuzim |
| V-13 | Origjina e mesazhit ≠ `3dpanel.local` ose `Source` i papritur | Refuzim |
| V-14 | Hartëzim i humbur: fushë e UI që nuk ka destinacion në Core (p.sh. `wallHeightCm`, `hasLedStrip`, `material`, `productionSpec` \[R2 §2.3\]) | Gabim derisa të mapohet ose të hiqet nga skema |

### 5.5 Siguria (zbatim konkret i R2 §4.4)

- Kontrolli i origjinës dhe i `action` para çdo përpunimi; madhësia maksimale e payload-it; numri maksimal i moduleve.
- MAXScript gjenerohet vetëm nga `PartSpec` të validuar, kurrë nga fusha arbitrare të JSON-it (siç bën `EmitScript` te \[C\]).
- Emrat e objekteve pastrohen dhe shpëtohen; asnjë tekst nga UI nuk bëhet kod.
- Regjistrim i strukturuar pa përmbajtje projekti (R2 §8).

### 5.6 Pronësia dhe rindërtimi

- Çdo objekt i krijuar mban `3DP_ProjectId` (GUID) dhe `3DP_ModuleId`. Rindërtimi fshin vetëm objekte me `3DP_ProjectId` të njëjtë; kurrë sipas emrit ose prefiksit të gjerë (zëvendëson `Kuzhina_Ime` dhe `3DP_*` të rrugës së vjetër \[R2 §4.3\]).
- Nëse skena përmban objekte me atë `projectId`, UI kërkon konfirmim para zëvendësimit.
- Çdo ndërtim ose rindërtim është një hyrje e vetme Undo.

### 5.7 Hartëzimi i emërtimeve React → kontratë v2

| React / host i vjetër | Kontrata v2 |
| --- | --- |
| `Straight` | `layout.type: Straight` |
| `LShape` | `layout.type: L` + `cornerAB: blind ose meeting ose diagonal ose leMans` |
| `UShape` | `layout.type: U` + `cornerAB` dhe `cornerAC` |
| `modulesA/B/C` | `runs.A`, `runs.B`, `runs.C` |
| `StandardDoors`, `DrawerPack`, `SinkUnit`, `CooktopUnit`, `DishwasherPanel`, `TallOvenTower`, `TallFridge`, `TallPantry`, `OpenShelfBase`, `WallFiller`, `CornerBase` | `BASE_DOOR`, `BASE_DRAWER`, `BASE_SINK`, `BASE_HOB`, `BASE_DW`, `TALL_OVEN`, `TALL_FRIDGE`, `TALL_PANTRY`, `BASE_OPEN`, `FILLER`, `BASE_CORNER` (shih Shtojcën A) |
| `material` (per modul) | `finish.front` e modulit; `finish` global vetëm si parazgjedhje |

## 6. Katalogu i pjesëve

### 6.0 Konventat

- Njësi: cm në kontratë, mm në BOM. Koordinatat si te \[C\]: X përgjatë rreshtit, fronti i korpusit në Y = 0, thellësia drejt +Y, Z nga dyshemeja.
- Çdo modul prodhon `PartSpec` me rol, `MaterialId`, fibër dhe `EdgeBands`. Buza e parazgjedhur: 2 mm e dukshme, 0.4 mm e brendshme \[FAKT, e konfirmuar nga përdoruesi\].
- Role ekzistuese \[C\]: `side`, `bottom`, `top`, `shelf`, `back`, `plinth`, `panel`, `stile`, `rail`, `backing`, `slat`, `worktop`. Role të reja: `drawer_front`, `drawer_side`, `drawer_back`, `drawer_bottom`, `partition`, `niche_panel`, `end_panel`, `filler`, `glass`, `frame_profile`, `cornice`, `backsplash`, `waterfall_leg`, `overhang_support`.
- Materiale logjike të reja: `glass_clear`, `glass_fluted`, `glass_smoked`, `alu_frame`, `stone`, `veneer`, `front_fluted`.
- Vlerat \[S\] janë tipike evropiane dhe duhen konfirmuar para prodhimit. Prioriteti R1–R6 lidhet me planin në §9.

### 6.1 Familja B — kabinete të poshtme

| ID | Moduli | Parametrat kyç (diapazon, parazgjedhje) | Gjeometria dhe pjesët e prodhuara | Prioriteti |
| --- | --- | --- | --- | --- |
| B1 | `BASE_DOOR` | Gjerësi 30–120; dyer 1–4 sipas `DoorsForWidth`; raftet 0–3 | Si \[C\]: 2 anë, fund, kapak, raftet, shpinë 3 mm, plint, dyer; buza 2/0.4 mm | Ekziston |
| B2 | `BASE_DRAWER` | Gjerësi 30–120; sirtarë 2–4 (3); raporti i fronteve 1:1:2 \[S\]; sistemi `metal` ose `board`; gjatësia e shinës 35–55 (≤ thellësia − 5) \[S\]; organizer: asnjë ose takëmesh | Karkasë pa raft dhe pa dyer; `drawer_front` (4 skaje 2 mm); me `board`: `drawer_side/back/bottom`; me `metal`: vetëm front, fund dhe e pasme \[S\]; trarë sipër në vend të kapakut të plotë \[S\]; hardware: një palë shina për sirtar | R1 |
| B3 | `BASE_SINK` | Gjerësi 60–120; legen 1–2; prerje sipas A6; front: dyer ose sirtar sipër | Dy trarë përpara/mbrapa në vend të kapakut; pa fund të plotë (zonë sifoni) \[S\]; prerja kalon te X4 | R2 |
| B4 | `BASE_HOB` | Gjerësi 60/80/90; sirtar poshtë; hapësirë ventilimi pas \[S\] | Si B2 me kufizim thellësie të sirtarit për induksion \[S\]; prerje X4; trarë sipër | R2 |
| B5 | `BASE_DW` | Gjerësi 45/60; lartësia e panelit sipas dyshemesë − banak | Pa fund dhe pa raft (vetëm plint dhe trarë); `panel` front (4 skaje 2 mm); pajisja te A4 | R2 |
| B6 | `BASE_OPEN` | Gjerësi 20–60; raftet 1–4; LED opsional | Anë të dukshme me buzë 2 mm, shpinë, raftet; pa front; për ishull shih I3 | R2 |
| B7 | `BASE_CORNER` | Variant: `blind` \[C\], `meeting` \[C\], `diagonal`, `leMans`; gjerësia; SKU i mekanizmit | `blind` dhe `meeting` ekzistojnë; `diagonal`: front 45° dhe pjesë me prerje 45° (skaj 2 mm në kënd); `leMans`: karkasë L + mekanizëm (hardware) | R4 |
| B8 | `END_PANEL`, `FILLER` | Panel: lartësi (deri te banaku ose tavani), thellësi, material; mbushëse: gjerësi 2–20 | `end_panel` (buzë 2 mm te e dukshmja) dhe `filler` (shirit); mbyllje anash kolonave dhe hapësirave | R1 |

### 6.2 Familja T — kolona

| ID | Moduli | Parametrat kyç | Gjeometria dhe pjesët e prodhuara | Prioriteti |
| --- | --- | --- | --- | --- |
| T1 | `TALL_FRIDGE` | Gjerësi 60 (nikë 56) ose 90; nikë frigoriferi 88/122/178 cm \[S\]; dyer sipër 1–2; grilë ventilimi në plint | Karkasë e lartë (\[FAKT R1\]: lartësia 217.8 cm, thellësia e kolonës 58 cm; shih D-04), nikë me dy anë të brendshme, raft fiks mbi nikë, dyer sipër; frigoriferi i integruar mban derën e vet me kit montimi \[S\] ose front «dere mbi derë»; grila te F4 | R1 |
| T2 | `TALL_OVEN` | Slotet nga poshtë: `oven60` (nikë 59.5 cm), `compact45` (45.5), `microwave`, `coffee`; sirtar poshtë; dyer sipër | Nikë me ndarje fikse (`partition`) midis pajisjeve, hapësirë ventilimi pas \[S\]; pajisjet si fixtures A1–A2; dyer sipër/poshtë sipas slotit | R1 |
| T3 | `TALL_PANTRY` | Gjerësi 30–90; raftet 4–7 \[S\]; dyer të ndara poshtë/sipër | Karkasë e lartë, raftet, dyer të ndara; mungon në C# \[R2\] | R1 |
| T4 | `TALL_DISPLAY` | Gjerësi 30–60; xham `clear/fluted/smoked`; LED | Karkasë e lartë me dyer xhami (W2) ose pa dyer (W3); raftet xhami ose druri | R3 |

### 6.3 Familja W — kabinete të sipërme

| ID | Moduli | Parametrat kyç | Gjeometria dhe pjesët e prodhuara | Prioriteti |
| --- | --- | --- | --- | --- |
| W1 | `WALL_DOOR` | Gjerësi 30–120; lartësi 72 (alt. 90/96 \[S\]); thellësi 35 | Si \[C\] | Ekziston |
| W2 | `WALL_GLASS` | Gjerësi 30–90; kornizë `alu_black` ose `alu_bronze`; xham `clear/fluted/smoked`; raftet 1–3; LED | Karkasë pa dyer plus kornizë dere (`frame_profile`, gjatësia totale) dhe xham (`glass`, m², skaje të lëmuara); BOM: profil m, xham m², menteshë | R3 |
| W3 | `WALL_OPEN` | Gjerësi 20–90; raftet 1–3; shpinë opsionale; LED | Karkasë pa front, anë me buzë 2 mm, raftet 2/0.4 mm | R3 |
| W4 | `WALL_LIFTUP` | Gjerësi 40–120; dy fronte horizontale; mekanizëm lift | Karkasë me dy fronte (sipër/poshtë) dhe hardware lift | R3 |
| W5 | `TOPBOX` | Lartësia = tavan − (ngritja + lartësia e të sipërmes) − 0.3 cm \[S\], minimumi 20 cm; gjerësi si rreshti poshtë | Kuti mbi kolona ose mbi të sipërmet deri në tavan, dyer, ankorim | R3 |
| W6 | `WALL_CORNER` | `diagonal`, `blind` ose `open` | Front 45° ose anë e hapur | R4 |
| W7 | `WALL_HOOD` | Gjerësi 60/90; tip `slim`, `visor` ose `cover` | Kabinet me kapak dhe vend për hood të integruar (A7) | R3 |
| W8 | `POCKET_DOORS` | Gjerësi 80–180; 2 dyer që futen në nikë | Karkasë me shina dhe dyer; hardware | R4 |

### 6.4 Familja L — layout dhe nika

| ID | Elementi | Parametrat kyç | Gjeometria dhe rregullat | Prioriteti |
| --- | --- | --- | --- | --- |
| L1 | `STRAIGHT` | Rreshti A | Ekziston \[C\] | Ekziston |
| L2 | `U` | Rreshtat A, B, C; qoshet AB dhe AC (`blind`, `meeting`, `diagonal`, `leMans`); C në murin e djathtë me fronte drejt −X | Sipas \[R2\] ekziston në Core-n e `3DPanel4B`, por nuk thirret nga handler-i; rregulla të njëjta të përafrimit të të sipërmeve; të sipërmet fillojnë pas dyerve të rreshtit pingul | R4 |
| L3 | `NICHE` | Gjerësia e nikës; kolona anash; kornizë rreth (panel 2–4 cm) \[S\]; LED; backsplash në thellësi | Kolonat anash + kuti sipër + panel kornize; të sipërmet futen në nikë (lartësia e nikës = lartësia e kolonave) | R3 |

### 6.5 Familja I — ishull dhe gadishull

| ID | Moduli | Parametrat kyç | Gjeometria dhe pjesët e prodhuara | Prioriteti |
| --- | --- | --- | --- | --- |
| I1 | `ISLAND` | Gjatësi 120–360; thellësi 90–120 (100) \[S\]; fronte nga të dyja anët ose anë e mbyllur; lavaman/pjatë (X4); waterfall; ulëse | Rresht i lirë i moduleve bazë (B1–B6) me anën e pasme të përfunduar (fronte ose panel `end_panel` në vend të shpinës 3 mm); pa plint të tërhequr në anën e ulëseve \[S\]; mbështetje e banakut (`overhang_support`); buza 2 mm në anët e dukshme | R2 |
| I2 | `PENINSULA` / `BAR` | Gadishull i lidhur me L/U: gjatësi 60–240; dalja për ulëse 25–35 cm \[S\]; këmbë ose panel mbështetës; tavolinë ngrënieje e ngjitur (nivel tjetër) | Si I1 me një skaj të ngjitur te rreshti; banak me dalje; tavolina si `worktop` i veçantë | R4 |
| I3 | `ISLAND_SIDE` | Kolonë anësore e hapur (raftet 3–5, LED), wine rack (kube), panele me brinjë | `BASE_OPEN` në skaj të ishullit; wine rack: ndarje (`partition`) me hapje 10–12 cm \[S\]; panelet me brinjë shih F1 | R3 |

### 6.6 Familja X — banak, backsplash, prerje

| ID | Elementi | Parametrat kyç | Gjeometria dhe pjesët e prodhuara | Prioriteti |
| --- | --- | --- | --- | --- |
| X1 | `WORKTOP` | Trashësia {1.2, 2, 3.8, 6, 12} cm \[S\]; material `stone`, `laminate` ose `wood`; dalje fronte 2 cm \[C\]; dalje ulëseje 25–35 cm \[S\]; gjatësia maksimale e një pllake 360 cm \[S\]; lidhje në L e drejtë \[C\] ose miter 45° | Një ose më shumë `worktop` me buzë 2 mm vetëm në skajet e dukshme \[C\]; ndarje automatike kur gjatësia kalon maksimumin; thellësia kanonike 56 + derë + dalje = 59.8 cm (D-03) | R2 |
| X2 | `WATERFALL` | Skaje: `none`, `left`, `right`, `both`; trashësia e këmbës = trashësia e banakut | `waterfall_leg` si copë e veçantë (lartësia e ishullit), prerje 45° në lidhje, buza në skajet e dukshme | R2 |
| X3 | `BACKSPLASH` | Lartësia nga banaku deri te e sipërmja (60 cm \[FAKT\]) ose deri në tavan; trashësia 1.2–2 cm; material `stone`, `tile` ose `wood` | `backsplash` (m², jo prerje kutie); prerje për priza dhe hood; në nikë: përmasat e nikës | R2 |
| X4 | `CUTOUTS` | Prerje në banak për A5 dhe A6; pozicion (zhvendosje nga qendra e modulit) | Operacion mbi `worktop` (gjatësi, gjerësi, rreze këndesh 5–10 mm \[S\]); regjistrohet si operacion në BOM; shablloni sipas fixture-s | R2 |

### 6.7 Familja A — pajisje (fixtures)

Pajisjet nuk prodhohen nga studio: ato kanë nikë, kërkesa dhe proxy vizual, dhe dalin në **listën e pajisjeve**, jo në prerje (A5).

| ID | Fixture | Nikë / prerje tipike \[S\] | Kërkesa | Modelimi |
| --- | --- | --- | --- | --- |
| A1 | `OVEN60` | Nikë 56–56.8 × 59.5 × 55 cm | Ventilim pas, energji | Proxy kutie me dritare |
| A2 | `COMPACT45` (furrë, mikrovalë, kafe) | Nikë 56 × 45.5 cm | Si A1 | Proxy kutie |
| A3 | `FRIDGE` | Nikë e integruar 56 × 88/122/178 cm, ose frigorifer i lirë (K08) | Ventilim sipër/poshtë, grilë plinti | Proxy kutie |
| A4 | `DISHWASHER` | Gjerësi 60 cm; nikë lartësie 82–87 cm | Ujë dhe shkarkim anash; pa fund në modul | Panel front |
| A5 | `HOB` | Prerje 56 × 49 cm (60), 75 × 49 cm (80); induksion ose gaz | Ventilim poshtë, largësi nga muri | Proxy kutie në banak |
| A6 | `SINK` | Prerje sipas shabllonit; 1–2 legena; flush ose undermount | Modul ≥ 60 cm, hapësirë sifoni | Proxy kutie |
| A7 | `HOOD` | Tipe: `island_cylinder` (Ø 35–40 cm, lartësi deri në tavan), `under_wall`, `chimney`, `integrated` | Lartësia mbi pjatë 65–75 cm; kanal | Proxy cilindri; pozicion nga ishulli ose muri |
| A8 | `LED` | Metra linearë; vendndodhje: nën të sipërmet, nika, kolona; 2700–4000 K | Kanal frezimi ose profil | Metadata dhe sasi |

### 6.8 Familja F — fronte, doreza, kornishë, plint, LED

| ID | Elementi | Parametrat kyç | Pjesët dhe BOM | Prioriteti |
| --- | --- | --- | --- | --- |
| F1 | `FRONT_STYLE` | `Flat` \[C\], `Shaker` \[C\], `Slatted` \[C\], `Classic` (panel me profile + kornizë), `FramedGlass` (W2), `Fluted` (panele me brinjë për fronte dhe ishull). Parametra: gjerësia e kornizës, gjerësia e brinjës 2–4 cm, hapësira 0.5–1.5 cm, thellësia e reliefit 1.2–1.8 cm \[S\]; fibra | Fronti bazë + elementet e reliefit (m ose copë) | R5 (Classic, Fluted i zgjeruar) |
| F2 | `HANDLE` | Taksonomi e mbyllur: `handleless_push`, `handleless_J`, `handleless_gola`, `bar`, `knob`, `finger_pull`; pozicion standard | `handleless_J/gola`: profil (m) dhe frezim; `bar/knob`: hardware me sasi dhe shpim | R1 (taksonomia), R5 (pjesët) |
| F3 | `CORNICE` | Kornishë klasike: lartësi 8–12 cm \[S\], mbi të sipërmet dhe kolonat | `cornice` (m), prerje 45° në qoshe | R5 |
| F4 | `PLINTH_VARIANTS` | `flush`, `recessed` (5 cm \[C\]), `black`, `inset_grille` (për T1) | `plinth` me variant dhe prerje për grilë \[S\] | R1 |
| F5 | `LED` | Nën të sipërmet, në nika, në kolona, në ishull | Metadata dhe metra (A8); kanal frezimi \[S\] | R5 |

### 6.9 Rregullat kryq-modulare

- Të sipërmet: fundi = sipërfaqja e banakut + 60 cm \[FAKT\]; në L, rreshti B fillon te qoshja dhe A pas dyerve të B (derë + 2 mm) \[C\].
- Të sipërmet automatike mbulojnë të njëjtën gjatësi si të ulëtat, duke marrë gjerësitë e të ulëtave nga skaji i jashtëm; mbetja afër qoshes bëhet modul i vetëm 20–120 cm \[C\].
- Kolonat nuk kanë banak mbi to; banaku mbaron te kolona me panel `end_panel` ose e ndan kolona.
- Dyert e moduleve fqinje në qoshe kanë hapësirë të përbashkët derë + 2 mm \[C\]; për kolona kontrollohet përplasja me dyert në kënd 90°.
- Hood: pozicion mbi pjatë; W7 ose A7 ndërpret të sipërmet në atë zonë.
- Ishulli: hapësira e kalimit sipas V-10; ulësja kërkon dalje banaku dhe mbështetje (I2, X1).

## 7. Plani i testimit dhe pranimi

### 7.1 Llojet e testeve

| Lloji | Çfarë provon | Ku |
| --- | --- | --- |
| TV validator | Çdo kod V-01…V-14 me të paktën një rast pozitiv dhe një negativ | C# dhe TS |
| TP pariteti | I njëjti JSON → TS dhe C# japin të njëjtat dimensione (±0.1 mm), numër pjesësh, buza dhe sipërfaqe | Repo |
| TK kontrata | JSON-i i eksportuar nga React dërgohet te i njëjti dispatcher që përdor WebView2 \[R2 §6\]; `UNKNOWN_ACTION`, `UNKNOWN_TYPE`, idempotencë, FIFO, ACK/ERROR | Host |
| TG gjeometria | Asnjë çift pjesësh nuk mbivendoset (si `NoTwoPartsOverlap` \[C\]); pjesët brenda mbështjellësit; kolonat dhe kutitë deri në tavan | Core |
| TB BOM | Totali i pjesëve = numri i objekteve; buza; pariteti BOM Core ↔ React | Core + React |
| TM Max 2024 | Njësi cm/mm/inç; një Undo; rindërtim me `projectId`; dështim i hostit; V-Ray me/pa | 3ds Max |

### 7.2 Pranimi për skenarët K01–K08

| ID | Kriteret kryesore |
| --- | --- |
| K01 | 2 kolona skajore, nikë, module të poshtme; të sipërmet sa gjatësia e të ulëtave; pa mbivendosje; pajisjet në slot; lista e pajisjeve me 2 slotet |
| K02 | K01 + ishull 240 × 100 me hood cilindrik; kalimi ≥ 90 cm; prerje pjate në ishull; waterfall |
| K03 | L me kolonë në skaj; të sipërmet në dy nivele (rreshti + `TOPBOX`); `blind` dhe `meeting` krahasuar |
| K04 | L + ishull me nika të hapura anash (I3) |
| K05 | U me dy qoshe; të sipërmet në tre krahët; V-05 për mur të shkurtër |
| K06 | Klasik: `cornice` e vazhduar mbi të sipërmet dhe kolonat; kolona xhami (W2, T4) |
| K07 | Fronte `Fluted`; panele me brinjë te ishulli |
| K08 | Frigorifer i lirë në nikë; V-08 kur nika mungon |

Pranimi: të gjitha TG dhe TP kalojnë për secilin skenar; kodet V japin rezultatin e pritur; dizajneri nënshkruan krahasimin vizual me pamjen referencë dhe vlerat \[S\] përkatëse.

## 8. Vendimet dhe supozimet

### 8.1 Vendime që duhen miratuar

| ID | Vendimi |
| --- | --- |
| D-01 | Autoriteti i BOM-it prodhues është Core; BOM-i i React është paraprak dhe i etiketuar |
| D-02 | `catalog.json` dhe `rules.json` të përbashkëta (A2) |
| D-03 | Thellësia e banakut llogaritet nga rregullat: 56 + 1.8 + 2 = 59.8 cm; React dhe BOM-i i tij heqin vlerat e koduara 58/60 \[R1\] |
| D-04 | Thellësia e kolonës: 56 cm (fronti në rresht me bazën) ose 58 cm me 2 cm tërheqje; React ka 58 \[R1\]; vendos projektuesi |
| D-05 | Shtohet `TALL_PANTRY` në C# (mungon \[R2\]) |
| D-06 | `LShape` hartëzohet në `L` + `cornerAB` të detyrueshëm |
| D-07 | Dispatcher me `switch(action)` dhe refuzim të të panjohurave (P0 i R2) |
| D-08 | Pronësia me GUID për rindërtim (R2 §4.3) |
| D-09 | Enum i panjohur = gabim, jo default (R2 §2.3) |
| D-10 | Taksonomi e mbyllur e dorezave (F2) |
| D-11 | `ceilingHeight` në `room`; `TOPBOX` llogaritet nga tavani |
| D-12 | Njësitë: cm në kontratë, mm në BOM |
| D-13 | Pajisjet dhe LED janë fixtures, jo pjesë prodhimi (A5) |

### 8.2 Supozimet me ndikim më të madh (për nënshkrim nga projektuesi/CNC)

| ID | Supozimi | Ndikon |
| --- | --- | --- |
| S-01 | Dera 18 mm, overlay i plotë, shpina 3 mm, plinti 10 cm i tërhequr 5 cm \[C\] | Të gjitha pjesët |
| S-02 | Thellësia e kolonës 56 ose 58 cm | T1–T3, pjesa e përparme e rreshtit |
| S-03 | Sirtarët me anë metalike, raporti 1:1:2 | B2, hardware |
| S-04 | Nikat e pajisjeve (56 × 59.5, 56 × 45.5, 56 × 178) | T1–T2, A1–A4 |
| S-05 | Ventilimi dhe hapësirat pas pajisjeve | T2, B4 |
| S-06 | Trashësitë e banakut dhe gjatësia maksimale e pllakës 360 cm | X1, BOM |
| S-07 | Hapësira e kalimit rreth ishullit 90/75 cm, dalja e ulëseve 25–35 cm | I1–I2 |
| S-08 | Hapësira e `TOPBOX` 0.3 cm dhe lartësia e tavanit 260 cm | W5 |
| S-09 | Rrezet e prerjeve në banak 5–10 mm | X4 |
| S-10 | Pjesët me brinjë: gjerësia, hapësira dhe thellësia e reliefit | F1 |

## 9. Plani i zbatimit

| Faza | Përmbajtja | Pranimi |
| --- | --- | --- |
| R0 | Parakusht (P0 i R2): dispatcher, kontrata v2, ACK/ERROR, `UNKNOWN_*`, pronësi me GUID, test kontrate | K01 ndërtohet nga JSON-i i React përmes WebView2; `EXPORT_BOM` nuk ndërton skenë |
| R1 | Kolona dhe sirtarë: T1–T3, B2, B8, F2 (taksonomia), F4, `TALL_PANTRY` | K01 kalon TG/TB/TP |
| R2 | Ishull dhe banak: I1, B3–B6, X1–X4, A1–A6 | K02 kalon; prerjet në BOM |
| R3 | Të sipërmet e reja: W2, W3, W4, W5, W7, T4, L3, I3 | K06 dhe K07 pjesërisht |
| R4 | Layout dhe qoshe: L2 (U), B7 diagonal/leMans, W6, W8, I2 | K03, K04, K05 |
| R5 | Fronte dhe dekor: F1 (Classic, Fluted), F3, F5 | K06, K07 |
| R6 | V-Ray dhe prodhim: adapteri K12, hartëzim materialesh, eksport i provuar me CNC, nënshkrim inxhinierik | UAT dhe provë me makinë (R3 Porta 4) |

## 10. Pyetje të hapura

1. Cila është lartësia tipike e tavanit dhe doni `TOPBOX` në çdo konfigurim apo si opsion?
2. Cilat pajisje janë standardet tuaja (furrë 60, kompakt 45, frigorifer 178/88) dhe a keni fletët teknike të furnizuesit?
3. Sirtarët: sistem metalik (shina dhe anë metalike) apo kuti druri?
4. Cilat doreza «handleless» përdorni (profil J, gola, push)?
5. Dyert me xham: kush i prodhon kornizat prej alumini dhe xhami hyn në BOM apo porositet veçmas?
6. Banaku: kush e prodhon, në çfarë trashësish dhe gjatësish maksimale, dhe lidhja në L është e drejtë apo miter 45°?
7. Ishulli: thellësia dhe dalja tipike e ulëseve, dhe ndërtohet gjithmonë me të dyja anët e përfunduara?
8. Thellësia e kolonave: 56 apo 58 cm, dhe fronti i parapëlqyer është në rresht me bazën?

## Shtojca A — Hartëzimi i enum-eve të C# të vjetër

| `ModularKitchen.cs` / React | `typeId` v2 | Statusi |
| --- | --- | --- |
| `StandardDoors` | `BASE_DOOR` | Ekziston \[C\] |
| `DrawerPack` | `BASE_DRAWER` | R1 |
| `SinkUnit` | `BASE_SINK` | R2 |
| `CooktopUnit` | `BASE_HOB` | R2 |
| `DishwasherPanel` | `BASE_DW` | R2 |
| `TallOvenTower` | `TALL_OVEN` | R1 |
| `TallFridge` | `TALL_FRIDGE` | R1 |
| `TallPantry` (mungon në C#) | `TALL_PANTRY` | R1 |
| `OpenShelfBase` | `BASE_OPEN` | R2 |
| `WallFiller` | `FILLER` (e sipërme) | R1 |
| `CornerBase` | `BASE_CORNER` | `blind`, `meeting` ekzistojnë; të tjerat R4 |

## Shtojca B — Kodet e gabimeve

`UNKNOWN_ACTION`, `UNKNOWN_TYPE`, `SCHEMA_MISMATCH`, `OUT_OF_RANGE`, `WIDTH_NOT_ALLOWED`, `EXCEEDS_WALL`, `EXCEEDS_CEILING`, `FIXTURE_SLOT_INVALID`, `PROJECT_NOT_OWNED`, `ORIGIN_REJECTED`, `PAYLOAD_TOO_LARGE`, `MAXSCRIPT_ERROR`, `CANCELLED`, `TIMEOUT`.

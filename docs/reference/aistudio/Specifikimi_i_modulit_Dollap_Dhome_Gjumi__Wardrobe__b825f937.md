# Specifikimi i modulit "Dollap Dhome Gjumi" (Wardrobe)

3DPanel · Specifikim v1 · i përafruar me konventat e konfiguratorit Kuzhina (v4.2): melaminë 18 mm, shpinë HDF 4 mm, kant 2 mm, lista e prerjes me kolonat ekzistuese dhe eksport në 3ds Max.

## 1\. Qëllimi dhe shtrirja

Moduli ndërton dollapë rrobash për dhomë gjumi si seri modulesh të njëpasnjëshme përgjatë një muri (forma e drejtë, L ose U për dhomë garderobe). Çdo modul ka karkasë, sistem dyersh dhe brendësi të konfigurueshme. Rezultati është: pamje 2D (ballore, nga lart, anësore), pamje 3D, BOM me listë prerjeje dhe hardware, dhe ndërtim automatik në 3ds Max.

Brenda shtrirjes: dollap me kanata me menteshë, dollap me dyer rrëshqitëse, dollap të hapur (pa dyer), kuti e sipërme (topbox), sirtarë, rafte, varëse, ndriçim LED. Jashtë shtrirjes në v1: dollap me kënd jo-90°, dollap nën çati të pjerrët, shtretër me dollap të integruar.

## 2\. Standardet e prodhimit (konstante)

Një objekt `WARDROBE\_PRODUCTION\_STANDARDS`, si `KITCHEN\_PRODUCTION\_STANDARDS`. Vlerat janë propozim fillestar dhe duhen konfirmuar me punishten.

|Parametri|Vlera standarde|Kufijtë|
|-|-|-|
|Trashësia e panelit të karkasës|18 mm|fiksuar|
|Shpina HDF|4 mm, në kanal 4 mm × 8 mm thellësi|fiksuar|
|Kant pamjor (fronte, anë të dukshme)|2 mm ABS||
|Kant i brendshëm / pjesa e pasme|0.4 mm ABS||
|Thellësia e karkasës|60 cm|45–70 cm|
|Lartësia totale|240 cm|200–280 cm|
|Kutia e sipërme (topbox)|0 cm (pa)|0 ose 20–60 cm|
|Plinthi|6 cm|0–15 cm|
|Gjerësia e modulit|60 cm|45–120 cm|
|Hapësira midis dyerve (reveal)|2–3 mm||
|Hapat e sistemit 32 për rafte|32 mm, 37 mm nga fronti||

Rregullat e ngarkesës (të propozuara, parametra të ndryshueshëm):

* Rafti i lëvizshëm pa mbështetje në mes: gjatësia e lirë maksimale 80 cm.
* Shufra e varëses pa mbështetje në mes: gjatësia e lirë maksimale 100 cm.
* Anti-përmbysje: për lartësi mbi 180 cm kërkohen 2 kllapa mure për modul (shtohen automatikisht në BOM).

## 3\. Modeli i të dhënave

```ts
type WardrobeDoorSystem = 'Hinged' | 'Sliding' | 'Open';
type WardrobeInteriorKind =
  | 'HangLong' | 'HangShort' | 'HangDouble'
  | 'Shelves' | 'Drawers' | 'ShoeRack' | 'Empty';

interface WardrobeInteriorZone {
  id: string;
  kind: WardrobeInteriorKind;
  heightCm: number;      // lartësia e zonës (nga poshtë lart)
  shelfCount?: number;   // për 'Shelves'
  drawerCount?: number;  // për 'Drawers' (1–6)
}

interface WardrobeModule {
  id: string;
  widthCm: number;
  heightCm: number;
  depthCm: number;
  plinthCm: number;
  topBoxCm: number;                 // 0 = pa topbox
  doorSystem: WardrobeDoorSystem;
  doorCount: number;                // 1–4 (Hinged), 2–4 (Sliding), 0 (Open)
  doorStyle: 'Flat' | 'Shaker' | 'Glass' | 'Slatted' | 'Mirror';
  handle: HandleType;               // rizbërthe HANDLE\_METAS
  material?: CabinetMaterial;       // rizbërthe CABINET\_MATERIALS
  interior: WardrobeInteriorZone\[]; // të ndara me pllaka horizontale
  verticalDividers: number;         // 0–3 ndarës vertikalë të brendshëm
  hasLedStrip: boolean;
  ledSensor: boolean;
}
```

Projekti ruhet me të njëjtën skemë si kuzhina, por me fushë `kind: 'wardrobe'`. Çelësi i autosave: `3dpanel.wardrobe.v1`.

## 4\. Katalogu i moduleve

|Lloji|Gjerësi të lejuara|Brendësia fillestare|
|-|-|-|
|Varëse e gjatë (HangLong)|60–120|1 shufër për pallto/fustane + raft sipër|
|Varëse e dyfishtë (HangDouble)|60–120|dy shufra: lart 100 cm, poshtë 90 cm|
|Rafte për rroba të palosura (Shelves)|45–100|5–6 rafte me hapësirë 32–35 cm|
|Bllok sirtarësh (Drawers)|45–100|4 sirtarë + raft sipër|
|Raft këpucësh (ShoeRack)|60–100|rafte të pjerrëta, 20–25 cm secili|
|I përzier (Mixed)|80–120|varëse + rafte + 2 sirtarë|
|Qoshe (Corner)|100 fiks|dy krahë me varëse; përdoret në L/U|
|Kuti e sipërme (TopBox)|45–120|rafte të thella për valixhe/batanije|

## 5\. Ergonomia e brendësisë

* Hapësira nën shufër: bluza/xhaketa ≥ 100 cm; fustane/pallto ≥ 150 cm.
* Lartësia maksimale e shufrës së sipërme: 190 cm nga dyshemeja.
* Hapësira midis rafteve për rroba të palosura: 30–35 cm.
* Sirtarë: fronti 18–25 cm, thellësia e sirtarit sipas gjatësisë së udhëzuesve (40/45/50/55 cm, zgjidhet automatikisht sipas thellësisë së modulit).
* Ndriçim LED: brenda me sensor dere; vetëm në module me dyer të mbyllura ose në ato të hapura.

## 6\. Sistemi i dyerve

**Me menteshë (Hinged):** gjerësia e kanatës = gjerësia / numri i kanatave − 3 mm. Numri i menteshave për kanatë sipas lartësisë: deri në 90 cm → 2; 90–150 → 3; 150–200 → 4; 200–240 → 5; mbi 240 → 6. Kanata maksimale 60 cm gjerësi. Menteshat me mbylle të ngadaltë (soft-close), kupa Ø35 mm, thellësi 12.5 mm.

**Rrëshqitëse (Sliding):** 2–4 kanata në shina alumini sipër/poshtë. Mbivendosja midis kanatave: 3 cm. Gjerësia e kanatës = (gjerësia e hapjes + (n−1) × 3 cm) / n. Çdo shinë zë rreth 4.5 cm nga thellësia; thellësia minimale e modulit me n shina është 45 cm. Opsion: pasqyrë (Mirror) ose panel me kornizë alumini.

**Pa dyer (Open):** pa kanata; kërkohet kapak i sipërm dhe profil në skaje.

Stilet e kanatave: Flat, Shaker, Glass, Slatted dhe Mirror (i ri). Dorezat rizbërthejnë `HANDLE\_METAS` (J-Pull, Gola, shufër lineare, pa dorezë).

## 7\. Pjesët e prerjes (BOM)

Kolonat janë të njëjta me kuzhinën: Nr, Moduli, Pjesa, Materiali, Trashësia, Gjatësia, Gjerësia, Sasia, Kanto 2mm (+ kolona e re **Kanto 0.4mm**), Shënime CNC. Të gjitha dimensionet në mm. `Hc` = lartësia e karkasës pa plinth dhe topbox; `W` gjerësia; `D` thellësia.

|Pjesa|Sasia|Gjatësia × Gjerësia|Kanto|
|-|-|-|-|
|Anë e karkasës|2|Hc × D|1L fronti 2 mm|
|Pllakë lart/poshtë|2|(W − 36) × D|1L fronti 2 mm|
|Ndarës vertikal i brendshëm|sipas konfigurimit|(Hc − 36) × (D − 20)|1L fronti 0.4 mm|
|Raft i lëvizshëm|sipas konfigurimit|(gjerësia e lirë − 2) × (D − 20)|1L fronti 2 mm|
|Shpinë HDF 4 mm|1 për zonë|(W − 36 + 12) × (Hc − 36 + 12)|pa kant|
|Kanatë me menteshë|n|(Hd − 3) × (W/n − 3)|4 anë 2 mm|
|Kanatë rrëshqitëse|n|Hd × gjerësia e kanatës|4 anë 2 mm|
|Front sirtari|sipas konfigurimit|(lartësia e frontit − 3) × (W − 36 − 3)|4 anë 2 mm|
|Kuti sirtari (2 anë + e pasme)|sipas konfigurimit|gjatësia e udhëzuesit × lartësia|1L 0.4 mm|
|Fund sirtari HDF|1 për sirtar|sipas kutisë|pa kant|
|Plinth|1|(W − 4) × lartësia e plinthit|1L 2 mm|
|Panel i topbox-it (nëse ka)|sipas konfigurimit|si anët/lart-poshtë|1L 2 mm|

Hd = lartësia e kanatës (Hc ose Hc dhe topbox veç e veç). Shënime CNC: vrimat e sistemit 32 Ø5 mm, kanali i shpinës 4×8 mm, kupat e menteshave Ø35 × 12.5 mm në 22 mm nga skaji.

**Hardware (lista automatike):** mentesha (sipas rregullit më lart), shina dhe rrotulla (rrëshqitëse), udhëzues sirtarësh me mbylle të ngadaltë, shufra ovale me mbajtëse (në çdo 100 cm një mbështetje), kunja rafti, lidhëse (kamera ose konfirmat), këmbëza nivelimi (4 + 1 për çdo 80 cm), kllapa anti-përmbysje, bandë LED (m) dhe sensor, doreza.

## 8\. Rregullat e validimit

Mesazhet janë shqip, si te `validateKitchen`:

* Gjerësia e modulit jashtë 45–120 cm.
* Thellësia jashtë 45–70 cm; me dyer rrëshqitëse nën 45 cm → "Dyert rrëshqitëse kërkojnë thellësi së paku 45 cm."
* Lartësia totale jashtë 200–280 cm.
* Rafti ose shufra me gjatësi të lirë mbi kufi → "Shtoni ndarës vertikal: rafti kalon 80 cm."
* Shuma e zonave të brendshme ≠ lartësia e brendshme (me tolerancë 1 mm).
* Hapësirë nën shufër nën 100 cm (varëse e shkurtër) ose 150 cm (e gjatë).
* Sirtarët më shumë se 6 për zonë.
* ID të përsëritura ose bosh; muri i gjatë më i shkurtër se shuma e moduleve.
* Lartësia > 180 cm pa kllapa anti-përmbysje (shtohen automatikisht, vetëm njoftim).

## 9\. Përvoja e përdoruesit (UI/UX)

Hyrja nga Home: karta "Dollap" aktivizohet (në vend të "Specifikimet do të shtohen së shpejti") dhe hap konfiguratorin me të njëjtën strukturë si kuzhina:

* **Header:** gjatësia e murit, lartësia e dhomës, forma (e drejtë / L / U), sistemi i dyerve, dorezat, stili i kanatave, material global; butona Undo/Redo, Ruaj/Hap JSON.
* **Zona qendrore:** pamjet Ballore, Nga lart, Anësore, 3D; me kuota; veprimi "Puthit me Murin" me parapamje.
* **Timeline:** karta moduleshh me ikonë tipi, gjerësi, numër dyersh; `Alt+←/→` për rirenditje.
* **Inspektori:** përmasa (me `NumberField`), sistemi i dyerve, **redaktori i brendësisë**: lista vertikale e zonave me shtim/fshirje/ndryshim lartësie dhe parapamje e menjëhershme; ngjitje në rrjetin 32 mm.
* **Preset-e:** "Çift me varëse", "Familje me rafte", "Garderobë me topbox", "Garderobë me dyer rrëshqitëse".
* **Footer:** gjatësia totale, numri i dyerve, raftet, sirtarët, metrat e shufrës, sipërfaqja e melaminës, kantet; butonat Eksporto BOM dhe Ndërto në 3ds Max (`Ctrl+Enter`).
* Gabimet e validimit shfaqen si banner i përhershëm; toast me "Anulo" për veprimet destruktive; modalet me `Esc` dhe focus trap.

## 10\. Integrimi me 3ds Max

* Mesazhe të reja: `BUILD\_WARDROBE` dhe `EXPORT\_BOM` (e njëjta rrugë), payload nga një `buildWardrobePayload(config)` i validuar.
* Njësitë: cm. Emërtimi i objekteve: `WRD\_<krahu>\_<nr>\_<pjesa>`; shtresa (layers) sipas pjesës: karkasë, dyer, brendësi, hardware.
* Pivot i kanatave me menteshë në boshtin e menteshës; kanatat rrëshqitëse në rrafsh të veçantë (dy shina).
* Materiali ID sipas `CABINET\_MATERIALS`; pasqyra me material reflektues.
* Shpina dhe kanalet modelohen vetëm në LOD të lartë (opsion).

## 11\. Kriteret e pranimit

1. Një dollap 240×60×200 cm me 2 kanata me menteshë prodhon BOM me 4 mentesha për kanatë të gjatë dhe saktësi ±1 mm në prerje.
2. Ndryshimi i gjerësisë me NumberField përditëson pamjet dhe BOM-in në kohë reale; vlerat jashtë kufijve shfaqin gabim dhe nuk futen në model.
3. Dyert rrëshqitëse me thellësi 40 cm bllokojnë ndërtimin me mesazh të qartë.
4. Autosave dhe Ruaj/Hap JSON ruajnë dhe rikthejnë të gjitha zonat e brendshme.
5. Undo/Redo kthen çdo ndryshim, përfshirë shtimin e zonave të brendshme.
6. Eksporti CSV hapet saktë në Excel (ë/ç) me kolonat Kanto 2mm dhe Kanto 0.4mm.
7. Ndërtimi në 3ds Max prodhon po aq pjesë sa BOM-i; mospërputhja bllokon konfirmimin.

## 12\. Supozime që duhen konfirmuar

* Trashësia 18 mm dhe shpina HDF 4 mm janë standardi i punishtes (si te kuzhina).
* Kufijtë e hapësirës për rafte (80 cm) dhe shufra (100 cm) dhe numri i menteshave.
* Prodhuesi dhe vendosja e sistemit të dyerve rrëshqitëse (merr 4.5 cm thellësi për shinë).
* Nëse kantit 0.4 mm i duhet kolonë e veçantë në CSV apo mjafton shënimi te "Shënime CNC".
* Nëse topbox-i është i ndarë (panel i veçantë) apo pjesë e karkasës së vetme.


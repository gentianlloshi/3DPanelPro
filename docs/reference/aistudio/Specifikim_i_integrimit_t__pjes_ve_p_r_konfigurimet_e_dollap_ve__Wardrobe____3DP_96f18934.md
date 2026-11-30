# Specifikim i integrimit të pjesëve për konfigurimet e dollapëve (Wardrobe) — 3DPanel

**Versioni:** v0.1 (draft për shqyrtim) · **Data:** 13 nëntor 2026 · **Gjuha:** shqip

**Burimet:** \[W1\] «Specifikimi i modulit Dollap Dhomë Gjumi (Wardrobe)» v1 · \[W2\] PDF `Wardrobes.pdf` me 43 pamje (numërtuara 1–43 sipas rendit) · \[K\] Specifikimi i integrimit për kuzhinat (v0.1) · \[C\] Core C#/MaxScript i 3DPanel (`PartSpec`, `ProductionRules`, `KitchenRun`, `BomBuilder`, buza, Excel).

## 0. Si ta lexoni

**Qëllimi.** Të gjenden boshllëqet midis specifikimit të modulit Dollap \[W1\] dhe konfigurimeve që shihen në PDF \[W2\], dhe të përcaktohen pjesët, të dhënat dhe rregullat që duhen që moduli të ndërtohet mbi të njëjtën arkitekturë me kuzhinën \[K\] (një model kanonik, një dispatcher, një BOM, një listë pjesësh `PartSpec`).

| Shënimi | Kuptimi |
| --- | --- |
| \[FAKT\] | Nga \[W1\], \[K\] ose Core \[C\] |
| \[PDF\] | Vëzhgim vizual nga PDF-ja (pa matje reale) |
| \[S\] | Supozim: vlerë tipike ose zgjedhje e imja; kërkon konfirmim nga projektuesi/prodhuesi |
| \[V\] | Vendim arkitekturor i propozuar; duhet miratuar |

**Kufijtë**

- Nuk kam parë kodin React të konfiguratorit të dollapit; për të mbështetem vetëm te \[W1\].
- Shumë pamje në \[W2\] duken si rendera të gjeneruara (p.sh. 33, 34, 38, 40): gjeometria e tyre nuk është gjithmonë e prodhueshme. Ato përdoren si frymëzim për veçoritë, jo si plan prodhimi. Shpeshtësitë janë orientuese (●●● mbi 15 pamje · ●● 8–15 · ● nën 8).
- Vlerat tipike nuk zëvendësojnë fletët teknike të hardware-it dhe udhëzimet e furnizuesit. Dokumenti nuk certifikon asgjë për prodhim/CNC.

## 1. Analiza e specifikimit \[W1\]: çfarë është e mirë dhe çfarë duhet korrigjuar

**Çfarë është e fortë \[FAKT\].** Standardet e qarta të prodhimit (18 mm, kant 2/0.4 mm, sistemi 32 mm), formulat e prerjes për çdo pjesë, rregullat e menteshave dhe rrëshqitëseve, lista e hardware-it, mesazhet e validimit në shqip, kriteret e pranimit dhe seksioni i supozimeve të hapura. Ndarja në `WardrobeDoorSystem`, `WardrobeInteriorKind` dhe `WardrobeModule` është e pastër.

**Gjetjet (N-xx).** Rëndësia: Lartë = bllokon korrektësinë ose arkitekturën · Mesme = duhet zgjidhur para zbatimit · Ulët = pastrim.

| ID | Rëndësia | Gjetja | Pse ka rëndësi / veprimi |
| --- | --- | --- | --- |
| N-01 | Lartë | Kriteri i pranimit #1 (dollap 240×60×200 me 2 kanata, 4 mentesha për kanatë) kundërshton rregullat: me 2 kanata, secila del rreth 117 cm, ndërsa kanata maksimale është 60 cm dhe moduli maksimal 120 cm. Gjithashtu 200 cm është kufiri i përbashkët i dy intervaleve të menteshave (150–200 dhe 200–240). | Rregulli i menteshave duhet me kufij të qartë (≤ 90 → 2; ≤ 150 → 3; ≤ 200 → 4; ≤ 240 → 5; mbi 240 → 6); kriteri korrigjohet në 120×60×200 me 2 kanata dhe renditja e përmasave shënohet (G×T×L) |
| N-02 | Lartë | Brendësia është një listë e vetme zonash të stivuara nga poshtë lart, me `verticalDividers` si numër për gjithë modulin (pa gjerësi dhe pa pozicion). Nuk mund të shprehet konfigurimi më i shpeshtë në PDF: në të njëjtin modul, një hapësirë me varëse dhe pranë saj kullë me rafte/sirtarë. | Duhet struktura moduli → hapësira vertikale (bays) me gjerësi → zona të stivuara (§4); shih 11, 13, 15, 24 |
| N-03 | Lartë | Kutia e sipërme është një numër (`topBoxCm`) brenda modulit; në PDF është rresht i veçantë, me ndarje dhe gjerësi të ndryshme nga dyert poshtë, ndonjëherë në dy shtresa (18, 36). Pyetja e hapur te \[W1\] §12 ka përgjigje: topbox-i është i ndarë. | Rresht i sipërm i pavarur (`toprows`) |
| N-04 | Lartë | `doorStyle` (Flat, Shaker, Glass, Slatted, Mirror) dhe `HANDLE_METAS` (J-Pull, Gola, shufër, pa dorezë) nuk mbulojnë: dyer me hark (2, 4, 13, 30), brinjë të pjesshme (2, 4), xham me kornizë të zezë ose të plotë (9, 11, 38), dy ngjyra (6, 18, 35), frezim/inlay (34, 36), pulla rrethore, gjysmëhënë, fluture, pulla të gjata vertikale (shumica) | Taksonomi e re e fronteve dhe dorezave (§5.4) |
| N-05 | Lartë | Materiali është vetëm melaminë 18 mm. Shumë fronte në PDF janë MDF i lyer, veneer ose me kontur (hark), që kërkojnë BOM sipas sipërfaqes (m²) dhe kodit të konturit; kanti në skaj të lakuar nuk është kant i zakonshëm. | Fusha `finishType` dhe `shape` te pjesa; rregulla të veçanta të kantit (§7) |
| N-06 | Mesme | Shpina: 4 mm HDF në kanal 4×8 mm (formula + 12 mm). Core i kuzhinës \[C\] përdor 3 mm pa kanal, flush në pjesën e pasme \[S\]. Të dyja nuk mund të jenë të vërteta. Dokumenti pretendon se është i përafruar me konventat e kuzhinës v4.2, pra Core duhet korrigjuar (D-W01). Pozicioni i kanalit (distanca nga skaji i pasëm) nuk është dhënë. | Një rule pack i përbashkët; shto distancën e kanalit (10–20 mm \[S\]) |
| N-07 | Mesme | Plinthi: `(W − 4) × lartësia` pa tërheqje nga fronti. Nuk dihet nëse anët shkojnë deri në dysheme apo ndalojnë mbi plint (`Hc`). Core i kuzhinës ka anët deri në dysheme. | Vendim i vetëm për të gjitha familjet (D-W02) |
| N-08 | Mesme | Dyert rrëshqitëse: thellësia minimale 45 cm është e njëjtë për çdo numër kanatash dhe nuk merr parasysh varëset (duhen rreth 50 cm të lira brenda). Me 3–4 shina kërkohet më shumë. | Formulë e varur nga numri i shinave dhe nga prania e varëses (§8, W-V03) |
| N-09 | Mesme | Zonat e brendshme: nuk thuhet nëse lartësia e zonës përfshin pllakat 18 mm midis tyre; tolerancë 1 mm. Rregullat e varëses (≥ 100/150 cm) varen nga pozicioni i shufrës brenda zonës, që nuk përcaktohet. | Formulë: Σ lartësi zonash + (zona − 1) × 18 mm = lartësia e brendshme; shufra 5 cm nën tavanin e zonës \[S\] |
| N-10 | Mesme | `Drawers` nuk dallon sirtarin me front të jashtëm, në rrafsh me dyert (shumica në PDF), nga ai pas dyerve. Lartësia e frontit 18–25 cm pa hapësirën 2–3 mm. Udhëzuesit 40/45/50/55 duhet të kufizohen nga thellësia (≤ D − 5 cm \[S\]). | Fusha `frontType: external ose internal` |
| N-11 | Mesme | Gjerësia e kanatës ≤ 60 cm dhe 1–4 kanata: rregulli duhet të jetë `doorCount ≥ ceil(W / 60)`, jo vetëm interval. | Validim W-V02 |
| N-12 | Mesme | `BUILD_WARDROBE` krijon rrugë të dytë paralele me `BUILD_KITCHEN`; emërtimi `WRD_...` nuk zëvendëson pronësinë me GUID dhe ACK-në e kontratës v2 \[K §5\]. | Një zarf, një dispatcher, `kind` në skemë (§6) |
| N-13 | Mesme | Jashtë shtrirjes: shtretër me dollap të integruar. Por PDF ka ura mbi shtrat (17–21, 26), sirtarë shtrati (17, 26), komodinë të integruar (27), tavolinë pune (10, 12, 29, 31, 40, 42, 43) dhe tavolinë tualeti (16, 35, 36, 37, 41). | Vendim për përfshirje si përbërje (composites, §5.5) |
| N-14 | Ulët | Kolona e re «Kanto 0.4mm» në CSV: Core ka tashmë buzë L1/L2/W1/W2 në mm me përmbledhje sipas trashësisë. | Mbyllet supozimi te \[W1\] §12: përdoret formati i Core |
| N-15 | Ulët | Kanata me menteshë `W/n − 3 mm`, ndërsa kuzhina përdor 2 mm midis dyerve dhe 1 mm në skaj. \[W1\] thotë 2–3 mm. | Formula e përbashkët: (W − (n − 1) × g − 2 × r) / n me g = 2 mm, r = 1 mm \[S\] |
| N-16 | Ulët | Katalogu ka «I përzier (Mixed)» dhe «Qoshe», që nuk janë `WardrobeInteriorKind`: janë preseta të moduleve. | Ndaje `typeId` të modulit nga `kind` i zonës |
| N-17 | Ulët | `hasLedStrip` + `ledSensor` si dy booleanë; PDF ka katër lloje LED: brenda varëses, buzë rafti, profil vertikal anash, nën ura/nikë (10, 12, 26, 29, 30, 34, 37) | LED si listë zonash (§5.6) |
| N-18 | Ulët | Anti-përmbysja (mbi 180 cm, 2 kllapa për modul) nuk përmend kullat e hapura, urat mbi shtrat dhe modulet e lidhura në seri. | Rregull për lidhje me murin (W-V09) |

## 2. Çfarë kërkon PDF-ja: katalogu i veçorive

| ID | Veçoria në PDF | Pamjet | Shpeshtësia | Kërkon (shih §5) |
| --- | --- | --- | --- | --- |
| G-01 | Dollap i lartë me dyer me menteshë deri në tavan, me ose pa topbox | 13, 14, 23, 25, 27, 32 | ●●● | M1, T1 |
| G-02 | Pulla të gjata vertikale (shufër) | 9, 11, 13, 25, 27, 31, 32, 35, 39 | ●●● | H1 |
| G-03 | Pulla dekorative: rrethore, gjysmëhënë, fluture, knob | 1, 2, 4, 6, 14, 19, 21, 36 | ●● | H2 |
| G-04 | Kullë e hapur me rafte dhe LED, anash dollapit | 3, 5, 6, 7, 23, 25, 34, 35, 37, 39, 43 | ●●● | M2, L1 |
| G-05 | Dyer xhami me kornizë të zezë, brenda varëse ose rafte me LED | 9, 11, 13, 35, 39 | ●● | D4, L1 |
| G-06 | Vitrinë me xham të plotë, sirtarë poshtë, skaje të rrumbullakosura | 8, 16, 38 | ● | M3, D5 |
| G-07 | Sirtarë me front të jashtëm, në rrafsh me dyert (2–4) | 11, 13, 14, 15, 18, 25, 27, 38, 39 | ●●● | Z-Drawers (frontType) |
| G-08 | Hapësirë e hapur (pa dyer): varëse, rafte, kuti, sirtarë | 15, 24, 28, 16 | ●● | M1 Open, Z |
| G-09 | Kutia e sipërme në një ose dy rreshta, me ndarje të pavarura | 3, 12, 13, 14, 18, 23, 36, 41 | ●●● | T1 |
| G-10 | Urë mbi shtrat me kabinete, rafte dhe LED | 17, 18, 19, 20, 21, 26 | ●● | C1 |
| G-11 | Dollap rreth shtratit: nikë kokë shtrati, kolona anash, bankë | 6, 7, 17, 18, 19, 22 | ●● | C1, M2 |
| G-12 | Tavolinë pune e integruar me rafte, sirtarë, kabinete sipër | 10, 12, 26, 29, 31, 40, 42, 43 | ●● | C2 |
| G-13 | Tavolinë tualeti me pasqyrë (LED, e rrumbullakët ose drejtkëndëshe) dhe stol | 16, 35, 36, 37, 41 | ●● | C3, S4 |
| G-14 | Dyer rrëshqitëse (me brinjë, shirit druri, pasqyrë) | 28, 29, 37 | ● | D2 |
| G-15 | Fronte me hark ose kontur | 2, 4, 13, 30 | ● | D6 |
| G-16 | Fronte me brinjë (fluted), të plota ose vetëm në bazë | 2, 4, 19, 33, 34, 37, 39 | ●● | D7 |
| G-17 | Dy ngjyra ose materiale në të njëjtin dollap | 6, 18, 35, 39 | ●● | D8 |
| G-18 | Frezim dhe inlay metalik (vija ari, kurba) | 33, 34, 36 | ● | D9 |
| G-19 | Qoshe/L dhe dollap rreth qoshes; walk-in me xham | 16, 22, 33 | ● | M4 |
| G-20 | Skaj i rrumbullakosur ose kornizë e lakuar | 30, 38, 39 | ● | S3 |
| G-21 | Panel i tapicuar (pjesëtues dhome) | 40 | ● | S5 |
| G-22 | Ndriçim LED: brenda, buzë rafti, profil vertikal, nën ura, tavan | 5, 7, 10, 12, 16, 26, 29, 34, 37 | ●●● | L1–L4 |
| G-23 | Kullë TV midis dy dollapëve, me sirtarë dhe kornishë klasike | 1 | ● | C4 |
| G-24 | Komodinë e integruar dhe sirtarë shtrati | 17, 26, 27 | ●● | C5 |
| G-25 | Dollap në nikë ose deri në tavan me mbyllje (scribe) | 13, 14, 23, 32, 42 | ●●● | M5 |
| G-26 | Pasqyra: në derë, në nikë, e rrumbullakët | 29, 36, 37, 41 | ●● | S4 |
| G-27 | Rafte lundruese dhe tavolina lundruese | 10, 26, 30, 31 | ●● | C2, Z |
| G-28 | Lartësi të ndryshme në të njëjtin rresht (stepa, ura më të ulëta) | 10, 12, 41 | ● | M1 (lartësi për modul) |

### 2.1 Skenarët referencë (për testim, shih §9)

| ID | Skenari | Pamjet |
| --- | --- | --- |
| WS01 | Dollap me 4–5 kanata me topbox, pulla vertikale, deri në tavan | 14, 13, 32 |
| WS02 | Dollap + kullë e hapur me LED + sirtarë anash | 25, 23, 5 |
| WS03 | Dollap me hapësirë xhami + varëse + sirtarë | 11, 13, 9 |
| WS04 | Dhomë fëmijësh: dyer me hark, brinjë poshtë, pulla rrethore | 2, 4, 21, 19 |
| WS05 | Urë mbi shtrat: dy dollapë + kullë qendrore e hapur | 17, 18, 20, 21 |
| WS06 | Dollap + tavolinë pune + rafte + kabinete sipër | 10, 12, 31, 43, 42 |
| WS07 | Dollap + tavolinë tualeti me pasqyrë LED | 36, 41, 35, 37 |
| WS08 | Dollap rrëshqitës me brinjë dhe shirit druri + kullë anësore | 37, 28 |
| WS09 | Walk-in L me xham dhe vitrinë | 16, 38, 22 |
| WS10 | Klasike: kullë TV me dy dollapë dhe kornishë | 1 |

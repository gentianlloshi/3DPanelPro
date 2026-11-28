# 06. BOM dhe Lista e Prerjes

Data: 2026-11-21 | Versioni: `v2.7.0` | Burimi: `src/services/bomCalculator.ts`, `src/services/partSpecGenerator.ts`, `src/services/kitchenInteriorSpec.ts`, `src/services/linkageDoorSolver.ts`, `src/services/bomVectorPdf.ts`, `src/services/pdfExport.ts`, `src/services/panelLabelPdf.ts`, `src/services/svgVectorPdf.ts`

## Formulat e BOM dhe Pjesëve (PartSpecs)
- **Panelet (Melaminë 18mm / MDF):** Llogariten sipas dimensioneve të karkasës, dyerve, rafteve dhe sirtarëve (`partSpecGenerator.ts`, `wardrobeBom.ts`, `hallwayBom.ts`).
- **Kanti (Edge banding):** 2 mm për skajet e dukshme (frontale/top) dhe 0.4 mm për skajet e brendshme/fshehura.
- **Linkage Pocket Door (`generateLinkageBom`):** Llogarit profilet vertikale/horizontale `6063-T5` me prerje 45°, xhamin e temperuar `8mm` (`glassW × glassH`), shinën e tavanit me `N` kanale (`pitch 46mm`), amortizatorët (`2 × N`), rrotat anti-sway (`2 × N`), mekanizmin teleskopik (`N - 1`), shiritin `0-0` të dyshemesë, karkasën e xhepit dhe mekanizmin *Pivot & Slide*.
- **Paneli në kohë reale në ModuleInspector:** Shfaqet në kohë reale si tabelë me emrin e pjesës (`partName`), dimensionet në milimetra ($L \times G \times Th$), dhe sasinë (`quantity`) për modulin e selektuar.
- **Eksporti:**
  - **CSV** me mbrojtje ndaj *formula-injection* (përfshirë `exportLinkageBomToCsv`).
  - **PDF Tabelar Vektorial (BOM):** Përmes `bomVectorPdf.ts` (`jsPDF` + `jspdf-autotable` A4 Landscape me 0 rasterizim, në Kuzhinë, Dollap, Korridor & `LinkageDoor`; `html2pdf.js` është hequr plotësisht).
  - **Etiketat e Prodhimit me QR Code:** Përmes `panelLabelPdf.ts` (`QRCode.create` + `doc.rect` vektorial A4 Portrait `2 × 5 = 10` etiketa/faqe me koordinatë flete `Fleta #X · Pjesa #Y`, skemë 4-anësore kantimi dhe mbrojtje nga plani i skaduar).
  - **PDF Skematik Vektorial 2D:** Përmes `svgVectorPdf.ts` (`jsPDF` direkt në White Mode) dhe `nestingVectorPdf.ts` (A4 Landscape për fletët e prerjes).

---

## Specifikat e Përgjithësuara të Prodhimit & CNC (v2.4.0)

### 1. Qoshet e Reja, Prerjet CNC dhe Plinthi (`partSpecGenerator.ts` & `bomCalculator.ts`)
- **`BaseBlindCorner` (`90–120 cm`):** Emeton `Panel i Verbër (Blind)` (`blindWidthCm`), `Fashë Ndërmjetëse Qoshe (Filler)` (`fillerWidthCm`, default `4 cm`), `Derë Qoshe e Verbër` me gjerësi aktive $W_{\text{mm}} - \text{blindWidthMm} - \text{fillerWidthMm} - 4\text{ mm}$ (`406 mm` te `105 cm`), 1 raft dhe `Mentesha Këndore Blind 90°–95°`.
- **`BaseDiagonalCorner` (`85–100 cm`):** Emeton pllaka CNC 5-këndore (`Fund CNC Pesëkëndor 45°`, `Kornizë / Tavan CNC 45°`, `Raft CNC Pesëkëndor 45°`, `Banak`) me operacione eksplicite `cutout` (`lengthMm`/`widthMm` = $W_{\text{mm}} - D_{\text{mm}}$, `340×340 mm` te `90 cm`; rafti `322×322 mm`; banaku `302×302 mm`), `Derë Diagonale 45°` ($\text{diagSpan} = \sqrt{2}(W_{\text{mm}} - D_{\text{mm}}) - 36\text{ mm}$ = `445 mm` te `90 cm`), `Mentesha Këndore Blum 45°`, dhe `Plint 3-Pjesësh 45°` me gjatësi ballore $\sqrt{2} \cdot \max(100, W_{\text{mm}} - (D_{\text{mm}} - \text{setback}))$.
- **`BaseCornerBiFold` (`85–95 cm`):** Emeton pllaka CNC në formë L 90° (`Fund CNC Formë L 90°`, `Kornizë / Tavan CNC Formë L`, `Raft CNC Formë L 90°`, `Banak`) me prerje `W - D` (`340×340 mm` / banak `302×302 mm`), 2 `Dyer Bi-Fold L 90° (Palë)` ($W_{\text{mm}} - D_{\text{mm}} - 20\text{ mm}$ = `320 mm`), **plint 2-pjesësh në kënd 90°** (`quantity: 2`, $W_{\text{mm}} - D_{\text{mm}} + \text{setback}$ = `390 mm` me `miter_45`), `Mentesha Blum Clip-Top 165°–170°` + `Mentesha Bi-Fold 135°`, dhe **1 dorezë aktive** (`BUG-026`).
- **Gjerësia e Ekspozuar e Dorezave/Plinthit (`getExposedFrontWidthCm`):** `ProfileIncaso` (J-Pull) dhe `GolaProfile` llogariten mbi gjatësinë e ekspozuar të kanateve (`BaseBlindCorner`: `40.6 cm`; `BaseDiagonalCorner`: `48.1 cm`; `BaseCornerBiFold`: `2 × 32 cm = 64 cm`), ndërsa `plinthTotalCm` përdor gjatësinë reale të ekspozuar të plinthit për qoshet.

### 2. Tërheqësit Specialë, Sirtarët Asimetrikë & Lavamani
- **`BaseSpiceCabinet` (`15–30 cm`):** 0 rafte druri, 0 mentesha, `Front Erëzuesi Tërheqës`, plus `Shportë Metalike Erëzuesi (3 Kate)` dhe `Shina Teleskopike me Amortizim (Erëzues)`.
- **`DustbinCabinet` (`40 | 45 | 50 | 60 cm`):** 0 rafte, 0 mentesha, `Front Koshi Tërheqës` (`40kg`, `2× 16L | 20L`), plus `Mekanizëm Teleskopik Koshash (40kg Soft-Close)` dhe `2× Kosh Plastik Riciklimi (16L/20L)`.
- **`DrawerPack` (`BUG-024`):** Ndjek `getDrawerFrontLayouts` duke gjeneruar grupe të ndara prerjeje: `1+2` (`1 × 136 mm` sirtar i cekët + `2 × 286 mm` të thellë) dhe `1+1+2` (`2 × 136 mm` + `2 × 286 mm`).
- **`SinkUnit` (`BUG-025`):** Pa tavan të mbyllur (vetëm 2 traversa `100 mm`), fund melaminë me veshje `Pllakë Alumini Për Fund Lavamani`, dhe `Shpindë e Shkurtuar Hidraulike HDF 3mm` (`200 mm`) me prerje për sifon.

---

## Hierarkia e Përbërësve dhe Llogaritja për `CooktopUnit` (Varianti "Furrë + sirtar" / `oven_drawer`)

Për të ndihmuar zhvilluesit dhe arkitektët të kuptojnë strukturën e komponentëve dhe formulat e prodhimit për modulin e vatrës së gatimit me furrë të integruar, hierarkia paraqitet si më poshtë:

```text
CooktopUnit (Moduli Bazë - lartësia e paracaktuar 82 cm, plinthi 10 cm)
├── 1. Karkasa (Carcass & Base)
│   ├── Anësoret (Left / Right Panels): Lartësia e modulit (82 cm), Thellësia (56 cm), Trashësia (1.8 cm)
│   ├── Plinthi: Lartësia (10 cm), Mbështetje me thellësi 5 cm
│   └── Fundi i Karkasës: Trashësia 1.8 cm
├── 2. Nishë për Furrë (Oven Niche - 59.5 cm / ovenOpeningHeightCm)
│   ├── Paneli Mbështetës i Furrës (Oven Support Shelf): Me prerje ventilimi, i vendosur në ovenShelfBottomCm
│   └── Pajisja e Jashtme (Oven Appliance OVEN60 + Pllakë HOB): Lartësia nishë 59.5 cm, pa mentesha, jo prodhim
├── 3. Sirtari i Poshtëm (Shallow Drawer)
│   ├── Kaviteti i Brendshëm (drawerCavityHeightCm): ~8.9 cm (në lartësi totale 82 cm)
│   ├── Ballë Sirtari (Drawer Front): Lartësia e linjëzuar (~11.9 cm standard / ~10.3 cm Gola)
│   └── Shina Sirtari me Ventilim (Vented Drawer Slides): 1 palë, pa mentesha
└── 4. Doreza & Profili Gola
    └── Profil Gola U-Channel (nëse handle == 'GolaProfile') ose doreza standarde vetëm për sirtar
```

### Formulat Matematikore të Llogaritjes (`calculateCooktopOvenDrawerDimensions`)
- **Nisha e Furrës (`ovenOpeningHeightCm`):** Konstant prodhimi prej `59.5 cm`.
- **Panelet Mbështetëse & Karkasa (`enclosingPanelsThicknessCm`):** `1.8 cm × 2 = 3.6 cm` (Fundi i karkasës + Paneli mbështetës i furrës).
- **Lartësia Min. e Modulit (`minRequiredHeightCm`):** `plinthHeightCm + 59.5 + 3.6 + 6` (minimale 79.1 cm për plinth 10 cm).
- **Lartësia e Brendshme e Sirtarit (`internalDrawerHeightCm`):**
  $$\text{totalModuleHeightCm} - \text{plinthHeightCm} - 59.5 - 3.6$$
- **Lartësia e Ballit të Sirtarit (`drawerFrontHeightCm`):**
  $$\text{drawerFrontTopCm} - \text{drawerFrontBottomCm}$$
  *(Ku `drawerFrontTopCm` llogaritet nga `ovenNicheBottomCm` minus hapësirën e dorezës: `0.4 cm` për doreza standarde, `2.0 cm` për profil Gola).*


# 19. Pyetjet e Shpeshta (FAQ)

Data: 2026-11-16 | Commit Hash: `local-HEAD` | Burimi: `src/services/kitchenInteriorSpec.ts`, `src/App.tsx`, `src/services/partSpecGenerator.ts`

Ky dokument përmbledh pyetjet e shpeshta rreth konfigurimit të modulit të vatrës së gatimit (`CooktopUnit`), varianteve të tij dhe llogaritjeve të materialeve dhe prerjeve.

---

### Pyetja 1: Si llogaritet lartësia e nishës për furrën te moduli `CooktopUnit` me variantin "Furrë + sirtar"?
**Përgjigjje:** Nisha e furrës ka një lartësi standarde fikse prej **`59.5 cm`** (`KITCHEN_PRODUCTION_STANDARDS.ovenOpeningHeightCm`), e cila është e dizajnuar për të akomoduar të gjitha furrat standarde të integruara 60 cm.

### Pyetja 2: Si llogaritet lartësia e sirtarit të poshtëm dhe e ballit të tij?
**Përgjigjje:** Lartësia e brendshme e sirtarit llogaritet automatikisht përmes formulës:
$$\text{Lartësia e Brendshme} = \text{Lartësia e Modulit} - \text{Plinthi} - 59.5\text{ cm (Nisha)} - 3.6\text{ cm (Panelet Mbështetëse)}$$
Në një modul standard 82 cm me plinth 10 cm, kaviteti i sirtarit është rreth **`8.9 cm`**. Balli i sirtarit llogaritet për t'u linjëzuar saktë nën nishë, duke lënë hapësirën e nevojshme sipas llojit të dorezës (`0.4 cm` për doreza standarde ose `2.0 cm` për profil Gola).

### Pyetja 3: Çfarë ndodh me projektet e vjetra apo ruajtjet ekzistuese që nuk kanë pronësi të variantit të vatrës?
**Përgjigjje:** Për të mbrojtur BOM-in dhe prerjet e projekteve ekzistuese nga ndryshimet e papritura, çdo modul `CooktopUnit` pa variant të përcaktuar merr automatikisht vlerën **`"2 sirtarë"`** (`two_drawers`). Modulet e reja që shtohen nga përdoruesi marrin si parazgjedhje variantin **`"Furrë + sirtar"`** (`oven_drawer`).

### Pyetja 4: A përfshin BOM-i mentesha ose dyer për modulin "Furrë + sirtar"?
**Përgjigjje:** Jo. Ky variant ka:
- `0` dyer me mentesha (dhe `0` mentesha në listën e hardware).
- `1` sirtar të cekët poshtë (`1` palë shina sirtari me ventilim).
- `1` panel mbështetës furre me prerje ventilimi.
- Furrën e listuar si pajisje e jashtme (`OVEN60`) dhe pllakën (`HOB`).

### Pyetja 5: Si ndikon lloji i dorezës (`GolaProfile` vs dorezat e jashtme) te lartësia e ballit të sirtarit?
**Përgjigjje:** Kur përdoret profili Gola (`GolaProfile`), sistemi llogarit një hapësirë prej `2.0 cm` poshtë nishës për profilin U-channel (balli i sirtarit bëhet `10.3 cm`), kurse për dorezat lineare/bar hapësira është `0.4 cm` (balli bëhet `11.9 cm`), duke siguruar që asnjë pjesë të mos përplaset dhe pamja 3D të jetë plotësisht e saktë.

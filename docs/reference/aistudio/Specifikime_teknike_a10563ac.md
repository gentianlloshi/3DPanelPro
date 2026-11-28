# Specifikime teknike
## ML Cabinets për 3ds Max

**Stack i propozuar:** React + Vite + TypeScript + Three.js, C# host/bridge, MaxScript për ekzekutimin dhe manipulimin e skenës në 3ds Max.

**Qëllimi:** të ndërtohet një plugin parametrik për projektimin, vizualizimin, specifikimin, kostimin dhe përgatitjen e kabineteve modulare brenda 3ds Max.

---

## 1. Objektivi i produktit

Plugin-i duhet t’i lejojë përdoruesit të:

- krijojë kabinete parametrike pa modeluar manualisht çdo panel;
- ndryshojë dimensionet dhe konfigurimin pa humbur materialet dhe aksesorët;
- shohë konfigurimin në një preview interaktiv 3D;
- vendosë kabinetin në skenën e 3ds Max;
- modifikojë kabinetet ekzistuese në vend;
- ruajë dhe ripërdorë preset-e;
- përcaktojë materiale, fronte, doreza, këmbë, profile, hardware dhe edge banding;
- llogarisë materiale, sasi, kosto, çmime shitjeje dhe fitim;
- gjenerojë schedule, kuotacione dhe fatura;
- eksportojë të dhënat në Excel dhe HTML të printueshëm;
- përgatisë pjesë të mbështetura për cutlist dhe prodhim.

**Parim themelor:** konfigurimi parametrik ruhet si metadata e kabinetit. Gjeometria në 3ds Max gjenerohet nga ky konfigurim dhe mund të rindërtohet në çdo moment.

---

## 2. Arkitektura e sistemit

```text
+--------------------------------------------------------------+
|  3ds Max                                                     |
|                                                              |
|  +------------------+       +------------------------------+ |
|  | C# Plugin Host   | <---> | MaxScript Runtime            | |
|  | Dockable Panel   |       | Scene / Geometry Operations  | |
|  +---------+--------+       +------------------------------+ |
|            | WebView2/CEF bridge                              |
+------------|-------------------------------------------------+
             v
+--------------------------------------------------------------+
| React + Vite + TypeScript                                   |
|                                                              |
|  Cabinet Editor | Asset Library | Preview | Cost | Schedule  |
+-------------------------+------------------------------------+
                          |
                          v
                 Three.js Preview Renderer
```

### 2.1 React/Vite/TypeScript

Përdoret për:

- ndërfaqen e përdoruesit;
- dialogun New/Edit Cabinet;
- asset library;
- konfigurimin e dimensioneve dhe layout-it;
- preview-n 3D me Three.js;
- tabela e kostove dhe schedule-it;
- validimin e input-eve;
- import/export të JSON-it të konfigurimit.

Build-i prodhon skedarë statikë që paketohen me plugin-in. Nuk duhet të varet nga një server lokal gjatë përdorimit normal.

### 2.2 Three.js

Three.js përdoret si preview renderer për:

- kabinetin aktual;
- dyert dhe sirtarët e hapur/mbyllur;
- materialet dhe drejtimin e teksturave;
- edge banding;
- ndarjet dhe raftet;
- profilet Gola;
- zgjedhjen e elementeve në preview;
- orbit, zoom dhe pamje nën kabinet.

Three.js nuk është burimi kryesor i gjeometrisë. Ai shfaq një representation të konfigurimit parametrik. Gjeometria finale në 3ds Max krijohet nga C#/MaxScript.

### 2.3 C# plugin host

C# duhet të jetë shtresa e kontrollit midis UI-së dhe 3ds Max. Përgjegjësitë:

- krijimi i panelit dockable;
- hapja dhe menaxhimi i WebView2 ose host-it ekuivalent të disponueshëm në versionin e synuar të 3ds Max;
- komunikimi JSON me React;
- validimi i komandave hyrëse;
- menaxhimi i undo/redo transaction-eve;
- thirrja e MaxScript;
- marrja e rezultateve dhe gabimeve nga 3ds Max;
- menaxhimi i skedarëve të plugin-it, preset-eve dhe asset-eve personale;
- logging dhe diagnostikimi.

Duhet të përdoret një `IHostAdapter` i versionuar për të izoluar ndryshimet mes versioneve të 3ds Max.

### 2.4 MaxScript

MaxScript duhet të jetë shtresa që kryen veprimet brenda skenës:

- krijon dhe fshin objekte;
- krijon hierarkinë e kabinetit;
- gjeneron box/panel/shelf/door/drawer components;
- cakton materiale;
- vendos modifiers dhe custom attributes;
- hap dhe mbyll dyer e sirtarë;
- vendos objekte në koordinata të 3ds Max;
- krijon layers dhe naming conventions;
- përgatit pjesët e prodhimit;
- mbështet undo blocks.

MaxScript nuk duhet të përmbajë rregullat kryesore të biznesit. Formula, schema dhe validimi duhet të jenë të përbashkëta ose të kontrolluara nga C#/TypeScript, në mënyrë që preview dhe skena të mos dalin jashtë sinkronizimit.

---

## 3. Organizimi i projektit

```text
ml-cabinets-3dsmax/
├── apps/
│   ├── ui/                         # React + Vite
│   └── preview/                    # Three.js modules, nëse ndahet nga UI
├── packages/
│   ├── domain/                     # Types, schemas, formulas, validation
│   ├── protocol/                   # JSON messages between UI/C#/MaxScript
│   ├── pricing/                    # Costing engine
│   └── assets/                     # Asset metadata and loaders
├── plugin/
│   ├── CSharpHost/                 # Dockable panel and bridge
│   ├── MaxAdapter/                 # Version-specific 3ds Max integration
│   └── MaxScript/                  # Scene commands and geometry builders
├── assets/
│   ├── presets/
│   ├── materials/
│   ├── hardware/
│   ├── profiles/
│   └── icons/
├── docs/
├── tests/
└── build/
```

---

## 4. Modulet kryesore të produktit

### 4.1 Cabinet Editor

Dialogu duhet të ketë tab-et e mëposhtme:

1. **General** – emri, ID, tipi dhe dimensionet.
2. **Construction** – trashësitë, back panel, overlay/inset, clearance, grooves.
3. **Configuration** – layout horizontal/vertical, dyer, sirtarë, rafte dhe opening.
4. **Doors** – lloji, drejtimi, fronti, doreza dhe grain direction.
5. **Drawers** – fronti, sistemi i sirtarit, slide dhe override individual.
6. **Panels** – end panel, decorative panel dhe panel shape.
7. **Materials** – carcass, door, drawer, panel dhe handle materials.
8. **Hardware** – hinges, mounting plates, lifts, stays dhe drawer slides.
9. **Cost** – sasitë, çmimet, waste, puna, transporti dhe fitimi.

Çdo ndryshim duhet të:

- validohet në kohë reale;
- përditësojë preview-n;
- shfaqë dimensionet e vlefshme dhe gabimet;
- ruajë gjendjen në një `CabinetDefinition`;
- mund të aplikohet në 3ds Max me `Apply` ose `Create`.

### 4.2 Cabinet archetypes

MVP duhet të mbështesë:

- Base cabinet;
- Wall cabinet;
- Tall cabinet;
- High cabinet;
- Filler cabinet;
- Standard corner cabinet;
- Blind corner cabinet;
- Angled corner cabinet me front 45°.

### 4.3 Layout items

Layout-i duhet të mbështesë:

- Open Space;
- Shelf;
- Fixed Panel;
- Separator;
- Vertical Divider;
- Left Hinged Door;
- Right Hinged Door;
- Double Door;
- Sliding Door;
- Bi-Fold Door;
- Lift Door;
- Regular Drawer;
- Inner Drawer;
- Appliance Opening;
- Horizontal Group;
- Vertical Group.

Çdo item duhet të ketë `id`, `type`, `height`, `width`, `depth`, `sizingMode`, `children` dhe parametra specifikë për llojin.

### 4.4 Nested Groups

Për kabinete drejtkëndore duhet të jetë e mundur të kombinohen Horizontal dhe Vertical Groups brenda të njëjtit carcass.

Shembull:

```text
Cabinet
└── HorizontalGroup
    ├── VerticalGroup
    │   ├── Drawer
    │   ├── Drawer
    │   └── Drawer
    └── VerticalGroup
        ├── Opening
        └── Shelf
```

Duhet të mbështeten:

- drag-and-drop i item-eve;
- insert below selected item;
- fixed ose Auto width/height;
- Equal Finished Fronts;
- Equal Clear Openings;
- validim që dimensionet e fëmijëve të mos kalojnë dimensionet e grupit.

### 4.5 Corner Cabinets

Duhet të mbështeten:

- L-shaped corner;
- blind corner;
- angled 45° corner;
- dimension diagonal front;
- wall run majtas dhe djathtas;
- mentesha majtas/djathtas;
- door overlay dhe partial overlay clearance;
- shaped shelves për këndet e përshtatshme.

Kufizime të UI-së duhet të shfaqen qartë. Për shembull, inner drawers dhe partitions nuk janë të disponueshme në çdo lloj këndi.

### 4.6 Gola profiles

Versioni i parë duhet të mbështesë:

- Legacy Gola;
- Fitted Gola;
- GLA L 6;
- GLA U 6;
- horizontal runs në kabinete drejtkëndore;
- left/right end caps;
- Through dhe Stop Inside;
- cutter geometry;
- përditësim të edge banding dhe quantities.

Gola duhet të modelihet si asset me tre pjesë:

```text
GolaAsset
├── profileMesh
├── cutterMesh
└── endCapMesh
```

---

## 5. Modeli i të dhënave

### 5.1 CabinetDefinition

```ts
export interface CabinetDefinition {
  schemaVersion: string;
  id: string;
  name: string;
  category: CabinetCategory;
  version: number;
  dimensions: {
    width: number;
    height: number;
    depth: number;
  };
  units: 'mm' | 'cm' | 'm' | 'in' | 'ft';
  construction: ConstructionConfig;
  layout: LayoutGroup;
  materials: MaterialAssignments;
  hardware: HardwareAssignments;
  edgeBanding: EdgeBandingConfig;
  legs?: LegConfig;
  skirting?: SkirtingConfig;
  gola?: GolaConfig;
  pricing: PricingConfig;
  metadata: {
    manufacturer?: string;
    productCode?: string;
    description?: string;
    tags?: string[];
  };
}
```

### 5.2 PanelPart

```ts
export interface PanelPart {
  id: string;
  role: 'side' | 'top' | 'bottom' | 'shelf' | 'back' |
        'door' | 'drawerFront' | 'divider' | 'separator' |
        'endPanel' | 'stretcher' | 'gola';
  width: number;
  height: number;
  depth: number;
  materialId: string;
  grainDirection: 'horizontal' | 'vertical' | 'none';
  edgeBanding: EdgeBandAssignment;
  quantity: number;
}
```

### 5.3 Custom attributes në 3ds Max

Çdo root cabinet node duhet të ketë custom attributes me:

- `mlCabinetId`;
- `schemaVersion`;
- `definitionJson` ose referencë te definition file;
- `pluginVersion`;
- `isParametric`;
- `lastGeneratedAt`;
- `sourcePresetId`;
- `manufacturingState`.

Objektet e fëmijëve duhet të kenë:

- `partId`;
- `partRole`;
- `parentCabinetId`;
- `materialId`;
- `editable`;
- `generatedByPlugin`.

---

## 6. Komunikimi React ↔ C# ↔ MaxScript

### 6.1 Envelope standard

```ts
export interface PluginMessage {
  id: string;
  type: string;
  timestamp: string;
  payload: unknown;
  requestId?: string;
}

export interface PluginResponse {
  requestId: string;
  success: boolean;
  payload?: unknown;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}
```

### 6.2 Komanda minimale

```text
plugin.ready
cabinet.preview.update
cabinet.create
cabinet.update
cabinet.delete
cabinet.readFromScene
cabinet.duplicate
cabinet.bulkEdit
cabinet.openClose
cabinet.swapDoor
cabinet.swapGrain
cabinet.applyStyle
asset.list
asset.create
asset.update
asset.delete
scene.select
scene.focus
manufacturing.prepare
schedule.generate
cost.calculate
export.xlsx
export.html
settings.get
settings.update
```

### 6.3 Shembull `cabinet.create`

```json
{
  "id": "req-1001",
  "type": "cabinet.create",
  "payload": {
    "definition": {
      "schemaVersion": "1.0",
      "name": "Base Cabinet 600",
      "category": "base",
      "dimensions": {
        "width": 600,
        "height": 720,
        "depth": 560
      },
      "units": "mm"
    },
    "placement": {
      "position": [0, 0, 0],
      "rotation": [0, 0, 0]
    }
  }
}
```

### 6.4 Rregulla të bridge-it

- React nuk thërret MaxScript drejtpërdrejt.
- C# kontrollon schema-n dhe lejon vetëm komanda të regjistruara.
- MaxScript kthen gjithmonë rezultat të strukturuar JSON.
- Çdo `create`, `update`, `delete` dhe `bulkEdit` duhet të ketë undo transaction.
- Gabimet duhet të kthehen me code të qëndrueshëm, jo vetëm me tekst.

---

## 7. Gjenerimi i gjeometrisë në 3ds Max

### 7.1 Rrjedha e krijimit

1. React krijon ose ndryshon `CabinetDefinition`.
2. Preview engine llogarit dimensionet dhe shfaq modelin Three.js.
3. Përdoruesi zgjedh `Create` ose `Apply`.
4. C# validon definition-in.
5. C# hap një undo transaction në 3ds Max.
6. MaxScript krijon root node dhe komponentët.
7. MaxScript vendos materialet, modifiers, custom attributes dhe layers.
8. C# kthen IDs dhe statusin e objekteve të krijuara.
9. React përditëson selection dhe statusin e sinkronizimit.

### 7.2 Naming convention

```text
MLC_{cabinetId}_ROOT
MLC_{cabinetId}_CARCASS_SIDE_L
MLC_{cabinetId}_CARCASS_SIDE_R
MLC_{cabinetId}_DOOR_01
MLC_{cabinetId}_DRAWER_01
MLC_{cabinetId}_SHELF_01
MLC_{cabinetId}_GOLA_01
```

### 7.3 Hierarkia

```text
MLC_<id>_ROOT
├── Carcass
├── Doors
├── Drawers
├── Shelves
├── Panels
├── Hardware
├── Gola
└── Metadata
```

Root-i duhet të jetë i vetmi entry point për editim, transformim dhe delete të kabinetit.

### 7.4 Parametrizimi

Për MVP rekomandohet:

- ruajtja e definition-it si JSON në custom attributes;
- rindërtimi deterministik i gjeometrisë me `rebuildCabinet(definition)`;
- ruajtja e transformimit të root-it;
- ruajtja e material assignments;
- rebuild jo-destruktiv kur është e mundur;
- fallback në rebuild të plotë kur layout-i ndryshon rrënjësisht.

---

## 8. Materialet dhe asset-et

Asset library duhet të ketë kategoritë:

- Cabinets;
- Door Panels;
- Drawer Fronts;
- Handles;
- Drawer Systems;
- Hardware;
- Panels;
- Legs;
- Materials;
- Appliances;
- Profiles;
- Edge Bands;
- Gola Profiles.

Çdo asset duhet të ketë:

```ts
interface AssetDefinition {
  id: string;
  type: AssetType;
  name: string;
  manufacturer?: string;
  productCode?: string;
  description?: string;
  thumbnail?: string;
  source: 'bundled' | 'user';
  price?: number;
  currency?: string;
  dimensions?: Record<string, number>;
  geometryRef?: string;
  materialRef?: string;
  technicalData?: Record<string, string | number | boolean>;
}
```

Asetet personale duhet të ruhen jashtë folder-it të instalimit të plugin-it, në mënyrë që të mos humbasin gjatë update-it.

---

## 9. Costing, schedule dhe eksportet

### 9.1 Cost engine

Formula bazë:

```text
estimatedCost =
  materialCost
  + hardwareCost
  + drawerSystemCost
  + edgeBandCost
  + laborCost
  + shippingCost
  + additionalCosts
  + wasteCost
```

Çmimi i shitjes duhet të jetë i ndarë nga kostoja e vlerësuar.

```text
profit = sellingPrice - estimatedCost
marginPercent = profit / sellingPrice * 100
```

Duhet të ketë:

- currency të përbashkët;
- rates sipas furnitorit;
- çmime bosh për asetet e paplotësuara;
- status `complete`, `incomplete` ose `needsReview`;
- ruajtje të rate-ve të pranuara deri në një rishikim të ri.

### 9.2 Schedule

Schedule duhet të përmbajë të paktën:

- numër rreshti;
- thumbnail;
- emër;
- ID;
- kategori;
- sasi;
- unit price;
- subtotal;
- width, height, depth;
- door count;
- drawer count;
- shelf count;
- unit cost;
- total cost;
- cost status.

### 9.3 Eksporti

MVP duhet të eksportojë:

- XLSX për schedule, cost sheet, quotation dhe invoice;
- HTML të printueshëm me logo, të dhëna klienti, thumbnail, totals dhe datë;
- JSON për backup dhe transferim të konfigurimeve.

---

## 10. Prepare for Manufacturing

Workflow-i duhet të ketë dy mënyra:

### Editable mode

- ruan root parametrik;
- objektet mbeten të editueshme;
- përdoret kur priten ndryshime të mëtejshme.

### Manufacturing mode

- konverton pjesët e mbështetura në komponentë të thjeshtuar;
- aplikon prerjet e Gola dhe edge banding;
- heq lidhjen parametrike vetëm pas konfirmimit;
- ruan një kopje të konfigurimit origjinal;
- vendos `manufacturingState = baked`.

Asnjë veprim destruktiv nuk duhet të bëhet pa një dialog konfirmimi dhe pa backup të definition-it.

---

## 11. UX dhe workflow kryesor

### New Cabinet

1. Përdoruesi zgjedh preset ose `Blank Cabinet`.
2. Vendos dimensionet.
3. Zgjedh carcass, layout dhe frontet.
4. Cakton materialet dhe hardware.
5. Preview përditësohet menjëherë.
6. Përdoruesi zgjedh `Create`.
7. Kabineti vendoset në 3ds Max me wireframe placement.
8. Klikimi final e vendos kabinetin në skenë.

### Edit Cabinet

1. Përdoruesi zgjedh root-in ose një pjesë të kabinetit.
2. Plugin-i lexon `definitionJson`.
3. UI hapet me konfigurimin ekzistues.
4. Përdoruesi ndryshon vlerat.
5. Preview dhe model updated sinkronizohen.
6. `Apply` përditëson kabinetin brenda një undo transaction.

### Style Picker

Duhet të mundësojë transferim selektiv të:

- materialeve;
- hardware;
- drawer systems;
- edge banding;
- skirting;
- profileve;
- fronteve;
- dorezave.

Dimensionet dhe layout-i nuk duhet të kopjohen nëse nuk zgjidhen shprehimisht.

---

## 12. Validimet kryesore

Duhet të bllokohen:

- dimensione zero ose negative;
- layout që del jashtë carcass-it;
- hapje më e vogël se clearance i hardware-it;
- sirtar më i thellë se kabineti i vlefshëm;
- partitions në një konfigurim të pambështetur;
- inner drawers në tipe dyersh të pambështetura;
- Gola vertical ose corner configuration kur scope-i e ndalon;
- mungesë e materialit të kërkuar për një pjesë;
- preset i dëmtuar ose me schema version të panjohur;
- ndryshim i definition-it në një kabinet që është në manufacturing mode pa riaktivizim të parametrizimit.

Gabimet duhet të paraqiten pranë fushës përkatëse dhe në një summary panel.

---

## 13. Performanca

Objektivat e MVP-së:

- preview i një kabineti standard të rifreskohet brenda 100 ms në një pajisje moderne;
- `Apply` për një kabinet standard të përfundojë brenda 1 sekonde kur nuk ka ngarkesë të madhe në skenë;
- update i 20 kabineteve standarde të përfundojë brenda 5 sekondave si objektiv fillestar;
- asset library të përdorë thumbnails lazy-loaded;
- Three.js të përdorë instancing për hardware dhe elemente të përsëritura;
- React të përdorë memoization për komponentët e preview-së;
- operacionet e rënda në C# të mos bllokojnë UI-në;
- log-et e debug-ut të çaktivizohen ose të kufizohen në production.

---

## 14. Siguria dhe qëndrueshmëria

- Mos ekzekuto tekst MaxScript të pakontrolluar nga input-i i përdoruesit.
- Përdor command registry me whitelist.
- Valido të gjitha payload-et në C#.
- Ruaj backup para `Prepare for Manufacturing`.
- Përdor schema migrations për ndryshimet e `CabinetDefinition`.
- Raporto versionin e plugin-it, host-it dhe schema-s në çdo log.
- Nëse React humbet lidhjen me host-in, mos ndrysho skenën pjesërisht.
- Çdo command duhet të jetë idempotent ose të ketë rollback të qartë.

---

## 15. Faza e zhvillimit

### Faza 1 — Foundation

- C# dockable panel;
- React/Vite build i paketuar;
- komunikim JSON React ↔ C#;
- command bridge C# ↔ MaxScript;
- një cabinet definition minimal;
- krijim i një box cabinet parametrik;
- undo/redo dhe logging.

### Faza 2 — MVP Cabinet Editor

- Base, Wall dhe Tall cabinets;
- doors, drawers, shelves dhe openings;
- materials dhe basic hardware;
- edit existing cabinet;
- Three.js preview;
- placement tool;
- save/load JSON.

### Faza 3 — Professional Features

- nested groups;
- corner cabinets;
- inner drawers;
- partitions;
- edge banding;
- Style Picker;
- Bulk Edit;
- Library dhe personal assets.

### Faza 4 — Commercial Workflow

- costing engine;
- Schedule Manager;
- quotation;
- invoice;
- Excel dhe HTML export;
- client information;
- currency/company settings.

### Faza 5 — Manufacturing

- Gola profiles;
- prepare for manufacturing;
- cutlist preparation;
- manufacturing mode;
- backup dhe version history.

---

## 16. Kriteret e pranimit për MVP

MVP konsiderohet i përfunduar kur:

1. përdoruesi mund të krijojë një base cabinet parametrik nga React UI;
2. preview Three.js shfaq të njëjtin layout, dimensione dhe materiale si modeli në 3ds Max;
3. ndryshimi i width, height ose depth përditëson të gjitha pjesët përkatëse;
4. kabineti mund të vendoset në skenë dhe të rihapet për editim;
5. doors dhe drawers mund të hapen/mbyllen;
6. modeli i vendosur ka root node dhe custom attributes të vlefshme;
7. Create, Update dhe Delete funksionojnë me undo/redo;
8. një gabim validimi nuk krijon geometri të pjesshme;
9. konfigurimi mund të ruhet dhe ngarkohet si JSON;
10. plugin-i funksionon pa server të jashtëm pas instalimit;
11. të gjitha operacionet kryesore prodhojnë log dhe rezultat të strukturuar;
12. UI dhe modeli në 3ds Max nuk dalin jashtë sinkronizimit pas një cikli Create → Edit → Apply → Save → Reopen.

---

## 17. Rreziqe teknike që duhen adresuar herët

- Kompatibiliteti i host-it web me versionet e ndryshme të 3ds Max.
- Menaxhimi i thread-it kryesor të 3ds Max dhe kufizimet e thirrjeve nga C#.
- Sinkronizimi i preview-it Three.js me gjeometrinë reale.
- Performanca e rebuild-it në skena të mëdha.
- Menaxhimi i materialeve dhe teksturave lokale.
- Ruajtja e definition-it kur përdoruesi kopjon ose importon objekte.
- Versionimi i schema-s dhe migrimi i preset-eve të vjetra.
- Undo/redo për operacione të kombinuara C# + MaxScript.
- Paketimi i WebView2/CEF dhe asset-eve pa varësi online.
- Dallimet në API dhe sjellje midis versioneve të 3ds Max.

---

## 18. Vendim i rekomanduar për implementim

Arkitektura më e qëndrueshme është:

- **React + Vite + TypeScript** për UI dhe state management;
- **Three.js** vetëm për preview dhe interaction të shpejtë;
- **C#** për dockable host, bridge, schema validation, persistence dhe command orchestration;
- **MaxScript** për scene operations, node creation, material assignment, transforms dhe manufacturing preparation;
- **JSON schema** si kontratë e vetme midis të gjitha shtresave;
- **3ds Max scene** si burimi final i modelit të vendosur;
- **CabinetDefinition** si burimi parametrik për editim dhe rindërtim.

Kjo e ndan qartë UI-në nga logjika e skenës dhe e bën të mundur që i njëjti konfigurim të përdoret për preview, modelim, costing, schedule dhe prodhim.
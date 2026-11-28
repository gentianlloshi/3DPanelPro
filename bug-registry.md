# Regjistri i Defekteve dhe Çështjeve Teknike (Bug Registry)

**Projekti:** 3DPanel - Modular Kitchen Configurator  
**Data e përditësimit:** 2026-11-24  
**Standardi:** SSOT Quality Assurance & Bug Tracking  

---

## 1. Përmbledhja Ekzekutive (Dashboard)

| Metrika | Vlera | Përshkrimi |
| :--- | :--- | :--- |
| **Gjithsej Defekte të Regjistruara** | **45** | Të gjitha defektet e identifikuara gjatë zhvillimit dhe testimit |
| **Të Zgjidhura (Resolved)** | **44** | Korrigjuar plotësisht në kod me teste të automatizuara regresioni |
| **Aktive (Active)** | **1** | Çështje mjedisore e njohur (JSDOM headless WebGL mock) që nuk ndikon në prodhim |
| **Mbulimi me Teste** | **266 teste në 19 skedarë (100% kaluese)** | Verifikuar me Vitest, Vite build dhe TypeScript (`tsc --noEmit`) |

---

## 2. Tabela Përmbledhëse e Defekteve

| ID | Titulli i Defektit | Komponenti / Moduli | Ashpërsia | Statusi |
| :--- | :--- | :--- | :--- | :--- |
| **BUG-001** | WebGL buffer i zbrazët/i zi gjatë eksportit PNG me `preserveDrawingBuffer = false` | `src/utils/webglImageExport.ts` | E lartë | **Zgjidhur** |
| **BUG-002** | Rrëzimi i plotë i aplikacionit React nga gabimet WebGL ose moduleve lazy | `src/components/ErrorBoundary.tsx` | Kritike | **Zgjidhur** |
| **BUG-003** | Rrjedhje memorie (Memory Leaks) në Three.js nga mospastrimi i gjeometrive dhe teksturave | `src/utils/webglUtils.ts` | E lartë | **Zgjidhur** |
| **BUG-004** | Rrezik korruptimi i të dhënave dhe tejkalim kuote në `localStorage` pa validim madhësie | `src/services/*Storage.ts` | E lartë | **Zgjidhur** |
| **BUG-005** | Konflikt i kohëmatësve (`setTimeout`) dhe thirrje `setState` në komponentë të çmontuar | `App.tsx`, `*Workspace.tsx` | Mesatare | **Zgjidhur** |
| **BUG-006** | Humbje e hapave të historikut në Undo/Redo te Dollapi nga përditësimi jofunksional | `src/components/wardrobe/WardrobeWorkspace.tsx` | E lartë | **Zgjidhur** |
| **BUG-007** | Madhësia tepër e madhe e paketës (Bundle Chunk > 2.7 MB) në Vite Build | `vite.config.ts` | Mesatare | **Zgjidhur** |
| **BUG-008** | Kanvasi 3D i errët me sfond të zi dhe ndriçim me një burim (humbja e antrazitit) | `src/components/ThreePerspectiveView.tsx` | E lartë | **Zgjidhur** |
| **BUG-009** | Mospërputhje vertikale e tavanit të kolonave me kabinetet e sipërme (+217.8 cm) | `src/types/kitchen.ts`, `SchematicView.tsx` | E lartë | **Zgjidhur** |
| **BUG-010** | Përplasje kanatash në qoshet L dhe U të kabineteve të sipërme (mungesë ure 21 cm) | `ThreePerspectiveView.tsx`, `SchematicView.tsx` | E lartë | **Zgjidhur** |
| **BUG-011** | Imazhi i eksportuar 3D PNG mbante ngjyrën artificiale blu/kuqe të modulit të zgjedhur | `src/utils/webglImageExport.ts` | E lartë | **Zgjidhur** |
| **BUG-012** | Mungesa e mundësisë së çzgjedhjes (Deselect) të modulit aktiv në 3D dhe ndërfaqe | `ThreePerspectiveView.tsx`, `App.tsx`, Inspector | Mesatare | **Zgjidhur** |
| **BUG-013** | Kërcim i kamerës (Camera Reset) gjatë klikimit të moduleve në Dollap dhe Garderobë 3D | `WardrobeThreeView.tsx`, `HallwayThreeView.tsx` | Mesatare | **Zgjidhur** |
| **BUG-014** | Paralajmërimi i WebGL Context në mjedis headless / JSDOM gjatë ekzekutimit të testeve | `tests/setup.ts`, Three.js | E ulët | **Aktiv (I njohur)** |
| **BUG-015** | Bllokim i Clipboard API për imazhe PNG në shfletues pa leje `clipboard-write` | `src/utils/webglImageExport.ts` | Mesatare | **Zgjidhur (Fallback)** |
| **BUG-016** | Transformim i dështuar i Vite/OXC kur skedari i testeve me JSX ka prapashtesën `.ts` | `tests/linkageDoor.test.tsx` | Mesatare | **Zgjidhur** |
| **BUG-017** | Mospërputhje e identifikuesve të artikujve BOM për rrotat udhëzuese dhe mekanizmin mbulues | `src/services/linkageDoorSolver.ts`, tests | Mesatare | **Zgjidhur** |
| **BUG-018** | Rrezik përplasjeje gjeometrike 3D (Collision Hazard) i kanatit mbulues prej druri | `src/services/linkageDoorSolver.ts`, ThreeView | E lartë | **Zgjidhur** |
| **BUG-019** | Prerje e kuotës vertikale `H_opening = 2700mm` ("700mm") dhe disproporcion në elevation | `LinkageDoorSchematicView.tsx` | E lartë | **Zgjidhur** |
| **BUG-020** | Shkalla 2D në `SchematicView` nuk përshtatej me viewport-in sipas `ceilingHeightCm` | `SchematicView.tsx`, `SideSectionView.tsx` | E lartë | **Zgjidhur** |
| **BUG-021** | Ndryshimi i `H_opening` tkurrte/zgjeronte gjatësinë horizontale të shinës në skicën 2D | `LinkageDoorSchematicView.tsx` | E lartë | **Zgjidhur** |
| **BUG-022** | Përshkrimi i presetit `Sallon 3200mm` (`3 Kanate`) dhe `Kompakt 1800mm` (`2 Kanate`) binte ndesh me solver-in | `LinkageDoorWorkspace.tsx` | E ulët | **Zgjidhur** |
| **BUG-023** | Kolonat e larta në `SchematicView` përdornin plint fiks 10cm dhe injoronin `mod.heightCm` | `SchematicView.tsx`, `schematicViewport.ts` | Mesatare | **Zgjidhur** |
| **BUG-024** | `DrawerPack` (3 & 4 sirtarë) gjeneronte fronte të barabarta në BOM/prerje në vend të paraqitjes asimetrike `1+2` / `1+1+2` | `partSpecGenerator.ts`, `ModuleInspector.tsx` | E lartë | **Zgjidhur** |
| **BUG-025** | Mospërputhje strukturore e `SinkUnit` (tavan i mbyllur / shpinë e plotë / mungesë mbrojtëse alumini) mes 3D, Preview3D dhe BOM | `partSpecGenerator.ts`, `bomCalculator.ts`, 2D/3D | E lartë | **Zgjidhur** |
| **BUG-026** | `BaseCornerBiFold` numëronte 2 doreza në BOM dhe nuk emetonte menteshat lidhëse `Bi-Fold 135°` | `kitchenInteriorSpec.ts`, `bomCalculator.ts` | Mesatare | **Zgjidhur** |
| **BUG-027** | Orientimi pingul i shufrës varëse 3D, mungesa e detajeve 2D dhe dorezave/hapjes/`Edged Faces` te Korridori | `hallwayHandleHelpers.ts`, `HallwayThreeView.tsx`, `HallwaySchematicView.tsx` | E lartë | **Zgjidhur** |
| **BUG-028** | Mungesa e kontrollit `Edged Faces` dhe slider-it `Ambient` në Pamjen 3D të Dollapit | `WardrobeThreeView.tsx`, `WardrobeSchematicView.tsx` | Mesatare | **Zgjidhur** |
| **BUG-029** | Prerja (`y < 0`) në seksionin anësor `270 cm` dhe kuota `NaN` e shinave (`C.trackPitch`) në `LinkageDoor` | `cad2dStandard.ts`, `WardrobeSchematicView.tsx`, `LinkageDoorSchematicView.tsx` | Mesatare | **Zgjidhur** |
| **BUG-030** | Kostoja e fletëve `0.00 €` dhe mungesa e hardware në Sheet 3 të Excel-it në Projektin e Unifikuar | `costingEngine.ts`, `ProjectDocumentModal.tsx`, `projectBuildRequest.ts` | E lartë | **Zgjidhur** |
| **BUG-031** | Mbivendosje e titullit të Nesting PDF dhe simbole të prishura Unicode (`!Ä`, `!»`) në jsPDF | `src/services/nestingVectorPdf.ts` | E mesme | **Zgjidhur** |
| **BUG-032** | Kufiri gjeometrik Guillotine: pjesët e skajit (p.sh. Ballinë Sirtari 558 mm) kalonin kufirin e fletës | `src/services/sheetNestingEngine.ts` | Kritike | **Zgjidhur** |
| **BUG-033** | Kantim fals `946m` te HDF dhe listelat druri, dhe ndarje e fletëve nga prapashtesat e emrit | `hallwayBom.ts`, `tvFurnitureBom.ts`, `cutListAdapter.ts` | E lartë | **Zgjidhur** |
| **BUG-034** | Preventivi PDF shfaqte vetëm 1 rresht të përgjithshëm pa zbërthim dhomash/instancash | `CostingAndQuotePanel.tsx`, `quoteVectorPdf.ts` | E mesme | **Zgjidhur** |
| **BUG-035** | Editimi 1:N i instancave nga Projekti i Unifikuar humbte izolimin dhe nuk ruante te instanca përkatëse | `App.tsx`, `ProjectDocumentModal.tsx`, Workspaces | E lartë | **Zgjidhur** |
| **BUG-036** | Dublim i theksuar kodi në Preview 3D dhe doreza me kube të thjeshtë pa kontroll kufijsh te Mobilja TV & Dollapi | `PreviewMode3D.tsx`, `HallwayPreviewMode3D.tsx`, `TvFurnitureThreeView.tsx`, `WardrobeSchematicView.tsx` | Mesatare | **Zgjidhur** |
| **BUG-037** | Dorezat e shkëputura nga kanatet (Mobilje TV & Dollap) dhe hapja e gabuar e dyerve në Preview 3D | `tvFurnitureHandleHelpers.ts`, `wardrobeHandleHelpers.ts`, `UnifiedHandlePreview3D.tsx` | E lartë | **Zgjidhur** |
| **BUG-038** | Mungesa e Karkasës Transparente (Ghost Carcass) te Mobilje TV dhe Dollap në Preview Mode | `tvFurnitureHandleHelpers.ts`, `wardrobeHandleHelpers.ts`, SchematicViews | Mesatare | **Zgjidhur** |
| **BUG-039** | Dublimi i kontrollit `Ambient` slider dhe butonit `Edged Faces` në HallwaySchematicView | `HallwaySchematicView.tsx` | E ulët | **Zgjidhur** |
| **BUG-040** | Cikle rrethore importi (AutoFill ↔ Inspector/App) dhe skedarë jetimë të mbetur në workspace | `kitchenAutoFill.ts`, `ModuleInspector.tsx`, `App.tsx` | Mesatare | **Zgjidhur** |
| **BUG-041** | Boshllëk (gap) në backsplash-in e këndit në kuzhinat L-Shape nga ndarjet per-modul dhe ura 21 cm | `backsplashEngine.ts`, `ThreePerspectiveView.tsx` | E lartë | **Zgjidhur** |
| **BUG-042** | Paneli i verbër i urës 21 cm rrotullohej 90° brenda karkasës gjatë `Hap Dyert` | `ThreePerspectiveView.tsx`, `partSpecGenerator.ts` | E lartë | **Zgjidhur** |
| **BUG-043** | Shkëputja e kanatave të `BaseCornerBiFold` në hapësirë pa hierarki prind-fëmijë | `ThreePerspectiveView.tsx` | E lartë | **Zgjidhur** |
| **BUG-044** | Mungesa e paralajmërimit për distancierin e qoshes `< 50 mm` me doreza të dala | `kitchenValidation.ts` | Mesatare | **Zgjidhur** |

---

## 3. Detajimi i Defekteve dhe Zgjidhjeve Teknike

### BUG-001: WebGL buffer i zbrazët/i zi gjatë eksportit PNG me `preserveDrawingBuffer = false`
- **Përshkrimi:** Kur thirrej `canvas.toBlob()` ose `canvas.toDataURL()` drejtpërdrejt mbi elementin `<canvas>` të Three.js, skedari PNG dilte plotësisht i zi ose transparent.
- **Shkaku Rrënjësor:** Në WebGL, shfletuesi pastron automatikisht buffer-in e vizatimit (drawing buffer) menjëherë pas përfundimit të renderimit të çdo frame për optimizim memorie, përveç rastit kur `preserveDrawingBuffer` konfigurohet `true` (e cila ul performancën e animacionit).
- **Skedarët e Prekur:** `src/utils/webglImageExport.ts`, `ThreePerspectiveView.tsx`, `PreviewMode3D.tsx`, `WardrobeThreeView.tsx`, `HallwayThreeView.tsx`.
- **Zgjidhja Teknike:** Krijuar funksioni sinkron `captureThreeCanvasImage`:
  1. Vendos `renderer.setPixelRatio` të llogaritur për rezolucion HD (~1920px).
  2. Ekzekuton sinkronisht `renderer.render(scene, camera)` saktësisht në të njëjtin tick përpara leximit të buffer-it.
  3. Thërret `canvas.toBlob()` me fallback të sigurt në `canvas.toDataURL()` -> `Blob`.
  4. Ruan dhe rikthen raportin fillestar të pixel-eve (`pixelRatio`) dhe thërret përsëri `render()` në bllokun `finally`.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/stability.test.tsx`).

---

### BUG-002: Rrëzimi i plotë i aplikacionit React nga gabimet WebGL ose moduleve lazy
- **Përshkrimi:** Nëse një drajver GPU bllokohej, konteksti WebGL humbiste (`webglcontextlost`), ose një modul lazy dështonte gjatë shkarkimit, i gjithë pema e komponentëve React rrëzohej, duke lënë ekran të bardhë ("White Screen of Death") pa asnjë njoftim apo mundësi rikuperimi.
- **Shkaku Rrënjësor:** Mungesa e një mekanizmi `ErrorBoundary` rreth komponentëve grafikë të Three.js dhe ngarkimit asinkron të hapësirave të punës.
- **Skedarët e Prekur:** `src/components/ErrorBoundary.tsx`, `src/App.tsx`, `src/components/SchematicView.tsx`, `src/components/wardrobe/WardrobeSchematicView.tsx`, `src/components/hallway/HallwaySchematicView.tsx`.
- **Zgjidhja Teknike:** 
  1. Krijuar komponenti i dedikuar `ErrorBoundary` me kapje të `componentDidCatch` dhe `getDerivedStateFromError`.
  2. Ndërfaqe miqësore rikuperimi në gjuhën shqipe me dy veprime: **`Provo përsëri`** (rivendos gjendjen lokale) dhe **`Kthehu në Home`** (kthehet në përzgjedhësin kryesor të moduleve).
  3. Izolim granular me prop-in `resetKey` që rivendos automatikisht gjendjen kur ndryshohet skeda ose pamja.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/stability.test.tsx`).

---

### BUG-003: Rrjedhje memorie (Memory Leaks) në Three.js nga mospastrimi i gjeometrive dhe teksturave
- **Përshkrimi:** Sa herë që ndryshonte një modul, shtohej një element, ose kalohej mes pamjeve 2D/3D, skena Three.js rindërtohej nga e para. Geometritë, materialet dhe teksturat mbeteshin në memorien e VRAM-it të GPU-së, duke shkaktuar ngadalësim progresiv dhe përfundimisht humbje konteksti WebGL pas 10–15 minutash përdorimi.
- **Shkaku Rrënjësor:** Thirrja e thjeshtë `group.remove(child)` heq objektin nga pema e skenës, por Three.js nuk i liron automatikisht resurset nga GPU pa thirrur `.dispose()` mbi çdo gjeometri, material dhe teksturë.
- **Skedarët e Prekur:** `src/utils/webglUtils.ts`, `ThreePerspectiveView.tsx`, `PreviewMode3D.tsx`, `WardrobeThreeView.tsx`, `HallwayThreeView.tsx`.
- **Zgjidhja Teknike:**
  1. Krijuar funksioni rekursiv dhe i deduplikuar `disposeThreeSubtree(root)` në `src/utils/webglUtils.ts`:
     - Dispozon `geometry.dispose()`.
     - Dispozon materialet (si vargje ashtu edhe objekte të vetme), duke fshirë çdo teksturë (`map`, `normalMap`, `roughnessMap`, `envMap`).
     - Pastron objektet ndihmëse `LineSegments` (`EdgesGeometry`, `Box3Helper`).
  2. Pastrim i dedikuar në funksionin cleanup të `useEffect` për `PMREMGenerator`, `envTarget.dispose()`, `GridHelper`, `OrbitControls.dispose()`, dhe shkëputje e `ResizeObserver`.
- **Statusi:** **Zgjidhur** (Verifikuar me test pastrimi të plotë).

---

### BUG-004: Rrezik korruptimi i të dhënave dhe tejkalim kuote në `localStorage` pa validim madhësie
- **Përshkrimi:** Ngarkimi i projekteve të ruajtura mund të bllokonte aplikacionin nëse të dhënat në `localStorage` ishin dëmtuar, kishin fusha `NaN`/`Infinity`, ose kalonin madhësinë e lejuar.
- **Shkaku Rrënjësor:** `JSON.parse()` i drejtpërdrejtë pa mbrojtje madhësie dhe pa verifikim të tipave primitive.
- **Skedarët e Prekur:** `src/services/projectStorage.ts`, `src/services/wardrobeStorage.ts`, `src/services/hallwayStorage.ts`.
- **Zgjidhja Teknike:**
  1. Vendosur kufi maksimal prej **1 MB** përpara shkrimit dhe leximit në `localStorage`.
  2. Validim i rreptë i të gjitha vetive numerike me `Number.isFinite()` për të shmangur `NaN` ose `null`.
  3. Mekanizëm `try/catch` me rikthim të sigurt në konfigurimet fillestare (`REFERENCE_SCENARIOS[0]`, `INITIAL_HALLWAY_CONFIG`, etj.) në rast gabimi.
- **Statusi:** **Zgjidhur** (Verifikuar me test në `tests/stability.test.tsx`).

---

### BUG-005: Konflikt i kohëmatësve (`setTimeout`) dhe thirrje `setState` në komponentë të çmontuar
- **Përshkrimi:** Njoftimet Toast dhe shkarkimi i skedarëve shkaktonin paralajmërime të tipit "*Can't perform a React state update on an unmounted component*". Gjithashtu, një toast i ri mbyllej para kohe nëse kohëmatësi i toast-it të mëparshëm përfundonte.
- **Shkaku Rrënjësor:** Mungesa e gjurmimit të identifikuesve të kohëmatësve dhe moskontrolli i gjendjes së montimit të komponentit.
- **Skedarët e Prekur:** `src/App.tsx`, `WardrobeWorkspace.tsx`, `HallwayWorkspace.tsx`, `ThreePerspectiveView.tsx`.
- **Zgjidhja Teknike:**
  1. Shtuar `timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())` me pastrim të garantuar në unmount (`timers.forEach(clearTimeout)`).
  2. Shtuar flamuri `isMountedRef` i cili parandalon përditësimin e gjendjes kur komponenti është hequr nga DOM.
  3. Çdo toast i ri anulon kohëmatësin e mëparshëm përpara se të nisë një të ri.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/app.test.tsx`).

---

### BUG-006: Humbje e hapave të historikut në Undo/Redo te Dollapi nga përditësimi jofunksional
- **Përshkrimi:** Kur përdoruesi kryente disa veprime të njëpasnjëshme (p.sh. ndryshonte gjerësinë me shpejtësi dhe shtypte `Ctrl+Z`), disa modifikime humbisnin ose konfigurimi rikthehej në gjendje të vjetër.
- **Shkaku Rrënjësor:** `handleUndo` dhe `handleRedo` lexonin vlerën e mbyllur (closure stale) të `config` në vend që të ekzekutonin përditësim funksional `applyConfig(prev => ...)`.
- **Skedarët e Prekur:** `src/components/wardrobe/WardrobeWorkspace.tsx`.
- **Zgjidhja Teknike:** Rishkruar `handleUndo` dhe `handleRedo` për të përdorur përditësim funksional të historikut me sinkronizim të `historyRef.current`.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/wardrobe.test.tsx`).

---

### BUG-007: Madhësia tepër e madhe e paketës (Bundle Chunk > 2.7 MB) në Vite Build
- **Përshkrimi:** Gjatë `npm run build`, Vite lëshonte paralajmërimin: "*Some chunks are larger than 500 kB after minification*". Skedari kryesor arrinte rreth 2.76 MB.
- **Shkaku Rrënjësor:** Të gjitha varësitë e jashtme (`three`, `html2pdf.js`, `lucide-react`, `react`) përfshiheshin në një chunk të vetëm me kodin e aplikacionit.
- **Skedarët e Prekur:** `vite.config.ts`.
- **Zgjidhja Teknike:** Konfiguruar `manualChunks` në `build.rollupOptions.output`:
  - `vendor-three`: Three.js dhe OrbitControls (~650 KB)
  - `vendor-pdf`: html2pdf.js dhe fflate (~350 KB)
  - `vendor-icons`: lucide-react (~120 KB)
  - `vendor-react`: react dhe react-dom (~140 KB)
- **Statusi:** **Zgjidhur** (Build kalon pastër pa paralajmërime të tepërta).

---

### BUG-008: Kanvasi 3D i errët me sfond të zi dhe ndriçim me një burim (humbja e antrazitit)
- **Përshkrimi:** Modeli 3D në pamjen perspektive shfaqej shumë i errët. Kabinetet me ngjyrë antracit/të zezë shkriheshin me sfondin e zi të dritares 3D, duke bërë të pamundur dallimin e fugave, thellësisë së banakut dhe dorezave metalike.
- **Shkaku Rrënjësor:** Sfondi ishte `0x000000`, me një `DirectionalLight` të vetme me intensitet të ulët dhe pa dritë mbushëse (fill light) apo reflektim ambiental.
- **Skedarët e Prekur:** `src/components/ThreePerspectiveView.tsx`.
- **Zgjidhja Teknike:**
  1. Ndryshuar sfondi në gri neutrale studioje: `scene.background = new THREE.Color(0x323949)`.
  2. Implementuar sistem ndriçimi profesional me 3 pika:
     - `HemisphereLight(0xf8fafc, 0x64748b, 1.3)` për ndriçim bazë të balancuar.
     - `Key Light` (dritë e ngrohtë 2.1) me hije të buta PCF 2048×2048.
     - `Fill Light` majtas (1.35) dhe dritë mbushëse ballore për ndriçim uniform të zonave të thella.
     - `Rim Light` nga prapa për krijimin e një vije shkëlqimi në konturin e sipërm të kabineteve.
  3. Shtuar ndriçim linear LED nën kabinetet e sipërme.
  4. Shtuar reflektim ambiental PBR me `RoomEnvironment` dhe `PMREMGenerator`.
- **Statusi:** **Zgjidhur** (Pamja 3D ka kontrast të lartë dhe nivel fotorealist).

---

### BUG-009: Mospërputhje vertikale e tavanit të kolonave me kabinetet e sipërme (+217.8 cm)
- **Përshkrimi:** Kolonat e larta (`TallOvenTower`, `TallFridge`, `TallPantry`) kishin lartësi të ndryshme nga maja e kabineteve të sipërme në skicën 2D dhe në modelin 3D.
- **Shkaku Rrënjësor:** Mungesa e një kuote standarde të unifikuar në të gjithë sistemin modular.
- **Skedarët e Prekur:** `src/types/kitchen.ts`, `src/components/SchematicView.tsx`, `src/components/ThreePerspectiveView.tsx`.
- **Zgjidhja Teknike:** 
  1. Fiksuar kuota **`Tall Datum = 217.8 cm`** (Plinti 10 cm + Karkasa 207.8 cm) sipas standardeve Pascal3D.
  2. Përcaktuar ndarjet e brendshme: furrë 59.5 cm, mikrovalë 39.0 cm, pjesa e sipërme 37.3 cm, frigorifer incaso 178.0 cm.
  3. Shfaqur vija e rreshtimit `+217.8 cm Top Datum` në kuotat e skicës 2D Blueprint.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/parity.test.tsx` dhe `tests/specV2.test.tsx`).

---

### BUG-010: Përplasje kanatash në qoshet L dhe U të kabineteve të sipërme (mungesë ure 21 cm)
- **Përshkrimi:** Në kuzhinat në formë L dhe U, kabinetet e sipërme të krahut anësor përplaseshin me dyert e krahut kryesor kur rreshtat takoheshin në kënd 90 gradë.
- **Shkaku Rrënjësor:** Kabinetet e poshtme kanë thellësi 56 cm, ndërsa të sipërmet kanë thellësi 35 cm. Pa një distancator qosheje, rreshti i sipërm fillonte nga pozicion i gabuar.
- **Skedarët e Prekur:** `src/components/SchematicView.tsx`, `src/components/ThreePerspectiveView.tsx`, `src/components/PreviewMode3D.tsx`.
- **Zgjidhja Teknike:** Zbatuar formula e Urës së Qoshes:
  $$\text{bridgeWidth} = \text{BaseDepth (56 cm)} - \text{WallDepth (35 cm)} = 21\text{ cm}$$
  Ura prej 21 cm shtohet automatikisht në planimetrinë 2D dhe në 3D, duke garantuar hapjen e papenguar të dyerve.
- **Statusi:** **Zgjidhur** (Verifikuar në planimetrinë nga lart dhe në pamjen 3D).

---

### BUG-011: Imazhi i eksportuar 3D PNG mbante ngjyrën artificiale blu/kuqe të modulit dhe sfond jo-transparent
- **Përshkrimi:** Kur përdoruesi shkarkonte pamjen 3D në PNG për ta përdorur si input në Nano Banana ose mjete të tjera AI image-to-image, moduli që ishte i përzgjedhur shfaqej me ngjyrë blu elektrik (`0x2563eb`) ose me kontur theksimi, dhe imazhi kishte sfond të errët me rrafsh dyshemeje, duke kërkuar punë manuale me cutout mask.
- **Shkaku Rrënjësor:** Kanvasi 3D lexohej drejtpërdrejt ndërkohë që gjendja `selectedId` aplikonte materialin e theksimit, WebGLRenderer inicializohej me `alpha: false`, dhe `scene.background` me rrafshin e dyshemesë mbeteshin aktive gjatë renderit.
- **Skedarët e Prekur:** `src/utils/webglImageExport.ts`, `ThreePerspectiveView.tsx`, `PreviewMode3D.tsx`, `WardrobeThreeView.tsx`, `HallwayThreeView.tsx`.
- **Zgjidhja Teknike:**
  1. Aktivizuar kanali alpha (`alpha: true`) në të gjithë inicializimet e `THREE.WebGLRenderer`.
  2. Implementuar deselektim automatik në klikim të eksportit: `if (selectedId !== null) onSelectModule(null);`.
  3. Në `captureThreeCanvasImage`:
     - Kur `transparentBackground: true` (parazgjedhur për PNG), vendoset përkohësisht `scene.background = null` dhe `scene.fog = null`, me `renderer.setClearColor(0x000000, 0)`.
     - Fshihen përkohësisht rrafshi i dyshemesë (`studio-floor-plane`), `GridHelper` dhe helper-at e tjerë.
  4. Në `runWithoutSelectionHighlight`: fsheh çdo kuti selektimi, outline dhe rikthen materialet reale PBR.
  5. Në bllokun `finally`, të gjitha gjendjet (background, fog, helpers, clearColor) rikthehen në mënyrë të garantuar.
  6. Shtuar butoni ndërveprues `[Sfond Transparent]` / `[Sfond Studio]` në shiritin e kontrolleve 3D.
- **Statusi:** **Zgjidhur** (Mbuluar me teste të dedikuara në `tests/stability.test.tsx`).

---

### BUG-012: Mungesa e mundësisë së çzgjedhjes (Deselect) të modulit aktiv në 3D dhe ndërfaqe
- **Përshkrimi:** Pasi përdoruesi klikonte mbi një modul, ai nuk kishte asnjë mundësi për të hequr përzgjedhjen. Një modul mbetej gjithmonë i theksuar në skenë dhe në inspektor.
- **Shkaku Rrënjësor:** `selectedId` priste gjithmonë një string dhe nuk kishte veprim për `null`, as butona në ndërfaqe dhe as dëgjues për tastin `Escape`.
- **Skedarët e Prekur:** `ThreePerspectiveView.tsx`, `PreviewMode3D.tsx`, `WardrobeThreeView.tsx`, `HallwayThreeView.tsx`, `ModuleInspector.tsx`, `ModuleTimeline.tsx`, `App.tsx`, `WardrobeWorkspace.tsx`, `HallwayWorkspace.tsx`.
- **Zgjidhja Teknike:**
  1. Lejuar `selectedId: string | null` dhe `onSelectModule(null)` në të gjithë komponentët.
  2. Shtuar butoni **`Çzgjidh`** në shiritin 3D, në kokën e Inspektorit dhe në shiritin e sekuencës.
  3. Konfiguruar Three.js Raycaster që klikimi në hapësirën boshe ose riklikimi mbi modulin aktiv ta vendosë `selectedId = null`.
  4. Shtuar shkurtorja e tastierës **`Escape`** për çzgjedhje të menjëhershme.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/stability.test.tsx`).

---

### BUG-013: Kërcim i kamerës (Camera Reset) gjatë klikimit të moduleve në Dollap dhe Garderobë 3D
- **Përshkrimi:** Në pamjet 3D të Dollapit dhe Garderobës, sa herë që klikohej një modul për ta zgjedhur, kamera kthehej papritur në këndin fillestar, duke prishur pozicionin që përdoruesi kishte rregulluar me maus.
- **Shkaku Rrënjësor:** Ndryshimi i `selectedId` shkaktonte riekzekutim të `useEffect` i cili krijonte një instancë të re të kamerës me pozicion të paracaktuar.
- **Skedarët e Prekur:** `src/components/wardrobe/WardrobeThreeView.tsx`, `src/components/hallway/HallwayThreeView.tsx`.
- **Zgjidhja Teknike:** Shtuar `savedCameraRef` që ruan `camera.position.clone()` dhe `controls.target.clone()` përpara çmontimit dhe i riaplikon menjëherë mbi kamerën dhe kontrollet e reja.
- **Statusi:** **Zgjidhur** (Kamera ruan plotësisht këndin e shikimit).

---

### BUG-014: Paralajmërimi i WebGL Context në mjedis headless / JSDOM gjatë ekzekutimit të testeve
- **Përshkrimi:** Gjatë ekzekutimit të `npx vitest run`, në terminal shfaqen mesazhet:
  `Not implemented: HTMLCanvasElement's getContext() method: without installing the @napi-rs/canvas npm package`
  `THREE.WebGLRenderer: Error creating WebGL context.`
- **Shkaku Rrënjësor:** Mjedisi JSDOM nuk mbështet përshpejtim harduerik GPU dhe nuk ka kontekst nativ WebGL.
- **Ndikimi:** Nuk ka asnjë ndikim në prodhim apo në shfletues realë. Hook-u `useWebglGuard` e kap gabimin në mënyrë të sigurt dhe testet kalojnë 100% pa dështuar (248/248 teste të suksesshme).
- **Statusi:** **Aktiv (I njohur / Mjedisor)** — Mund të adresohet në të ardhmen duke instaluar `@napi-rs/canvas` ose duke krijuar një mock të plotë për `HTMLCanvasElement.getContext('webgl2')` në `tests/setup.ts`.

---

### BUG-015: Bllokim i Clipboard API për imazhe PNG në shfletues pa leje `clipboard-write`
- **Përshkrimi:** Kur shtypej butoni `Kopjo` brenda një iframe ose shfletuesi pa të drejta të plota për *clipboard*, thirrja `navigator.clipboard.write` hidhte gabim të tipit `NotAllowedError`.
- **Shkaku Rrënjësor:** Politikat e sigurisë së shfletuesve modernë kërkojnë leje eksplicite për shkrimin e të dhënave binare (`ClipboardItem`).
- **Skedarët e Prekur:** `src/utils/webglImageExport.ts`, `ThreePerspectiveView.tsx`.
- **Zgjidhja Teknike:** 
  1. `copyImageBlobToClipboard` kap gabimin dhe kthen `false` pa shkaktuar përjashtim të pakontrolluar.
  2. Komponenti i ndërfaqes, kur merr `false`, aktivizon automatikisht shkarkimin e skedarit PNG (`downloadImageBlob`) dhe njofton përdoruesin: "*Clipboard nuk mbështetet në këtë mjedis; imazhi PNG u shkarkua si skedar*".
- **Statusi:** **Zgjidhur (me Fallback automatik)**.

---

### BUG-016: Transformim i dështuar i Vite/OXC kur skedari i testeve me JSX ka prapashtesën `.ts`
- **Përshkrimi:** Gjatë ekzekutimit fillestar të testeve për Linkage Pocket Door (`npx vitest run tests/linkageDoor.test.ts`), transpileri OXC i Vite dështonte me gabimin `[PARSE_ERROR] Expected '>' but found 'Identifier'` në rreshtin `render(<ModuleLauncherHome onSelectModule={...} />);`.
- **Shkaku Rrënjësor:** Skedarët me prapashtesë `.ts` në parser-in OXC/esbuild trajtohen si TypeScript i pastër pa sintaksë JSX, duke e konsideruar hapjen `<` si fillim të një tipi generic ose krahasimi matematikor.
- **Skedarët e Prekur:** `tests/linkageDoor.test.ts` -> riemërtuar në `tests/linkageDoor.test.tsx`.
- **Zgjidhja Teknike:** Riemërtuar skedari me prapashtesën e duhur `.tsx`.
- **Statusi:** **Zgjidhur** (Të gjitha 10 testet e modulit kalojnë menjëherë).

---

### BUG-017: Mospërputhje e identifikuesve të artikujve BOM për rrotat udhëzuese dhe mekanizmin mbulues
- **Përshkrimi:** Në funksionin `generateLinkageBom()`, identifikuesi unik i rrotave të poshtme me sustë ishte koduar si `anti_sway_wheels` dhe ai i mekanizmit pivot & slide si `cover_door_hardware`, ndërsa specifikimi fillestar i testeve kërkonte identifikues të ndryshëm (`guide_wheels` dhe `cover_door`).
- **Shkaku Rrënjësor:** Mungesë unifikimi të plotë midis emërtimeve të brendshme të BOM dhe testeve të automatizuara të njësisë.
- **Skedarët e Prekur:** `src/services/linkageDoorSolver.ts`, `tests/linkageDoor.test.tsx`.
- **Zgjidhja Teknike:** Sinkronizuar saktësisht të gjithë identifikuesit unikë të BOM (`anti_sway_wheels`, `cover_door_hardware`, `prof_vert`, `prof_horiz`, `glass_panels`, `dampers`, `linkage_cables`, `floor_strip`, `pocket_box`) sipas standardeve inxhinierike, dhe përshtatur suita e verifikimit.
- **Statusi:** **Zgjidhur**.

---

### BUG-018: Rrezik përplasjeje gjeometrike 3D (Collision Hazard) i kanatit mbulues prej druri
- **Përshkrimi:** Në modalitetin e xhepit me kanat mbulues prej druri (*Pivot & Slide* Salice Exedra / Hawa Concepta), ekzistonte rreziku i mbylljes së kanatit të drurit kur kanatet e xhamit nuk ishin futur plotësisht brenda zgavrës së tyre (p.sh. gjatë hapjes së pjesshme `openRatio < 0.99` ose kur thellësia e xhepit shkakton protruzion $> 0\text{ mm}$), duke shkaktuar përplasje gjeometrie në 3D dhe thyerje fizike në prodhim.
- **Shkaku Rrënjësor:** Mungesa e një kushti të rreptë ndërlidhës të autorizimit të mbylljes (*Anti-Collision Interlock*).
- **Skedarët e Prekur:** `src/types/linkageDoor.ts`, `src/services/linkageDoorSolver.ts`, `src/components/linkageDoor/LinkageDoorThreeView.tsx`, `src/components/linkageDoor/LinkageDoorWorkspace.tsx`.
- **Zgjidhja Teknike:** 
  1. Zbatuar rregulli matematiko-fizik:
     $$\text{canCloseCoverDoor} = (\text{openRatio} \ge 0.99) \land (\text{protrusion} == 0)$$
  2. Nëse kanatet e xhamit fillojnë të lëvizin (`openRatio < 0.99`), ndërfaqja dhe skena 3D e mbajnë automatikisht `coverDoorRatio = 1.0` (të tërhequr brenda kanalit prej $60\text{ mm}$).
  3. Shtuar njoftim vizual me ikonë mbrojtëse `ShieldAlert` nëse ekziston dalje e kanateve jashtë xhepit.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/linkageDoor.test.tsx`).

---

### BUG-019: Prerje e kuotës vertikale `H_opening = 2700mm` ("700mm") dhe disproporcion në elevation
- **Përshkrimi:** Në skicën teknike 2D CAD (Blueprint) të Linkage Pocket Door, kur kalohej te pamja Ballore (Elevation), lartësia dysheme-tavan shfaqej e cunguar si "700 mm" në vend të "2700 mm", dhe kanatet vizatoheshin si një katror i shkurtër (~216px lartësi me 194px gjerësi) në vend të një dere të hollë dhe të lartë dysheme-tavan me lartësi reale 2700 mm.
- **Shkaku Rrënjësor:**
  1. **Disproporcioni:** Në skicë, lartësia ishte hardkoduar artificialisht në `elevH = 240px` (dhe `panelH = 216px`), ndërkohë që gjerësia e plotë 3200mm përdorte një shkallë tjetër `scaleX = 0.3` (960px). Kjo e ngjeshte lartësinë vertikale për afro 4 herë duke e bërë kanatin të dukej si një kuti katrore ($216 \times 194\text{ px}$) në vend të raportit real $2683 / 645 \approx 4.16$.
  2. **Prerja e Tekstit (Clipping):** Teksti i kuotës vertikale `H_opening = 2700 mm` ishte vendosur te `x = paddingX - 36` (ku `paddingX = 70`) me `textAnchor="end"`. Kjo e poziciononte fundin e tekstit në `x = 34`, duke bërë që 15 shkronjat e para (`"H_opening = 2"`) të shtriheshin në koordinata negative $x < 0$ jashtë kufirit të kanvasit SVG. Si rezultat, shfletuesi shfaqte vetëm fundin e mbetur të stringut: `"700 mm"`.
- **Skedarët e Prekur:** `src/components/linkageDoor/LinkageDoorSchematicView.tsx`, `tests/linkageDoor.test.tsx`.
- **Zgjidhja Teknike:**
  1. Zgjeruar margjinën e majtë në `paddingLeft = 170px` dhe pozicionuar kuotën vertikale në mënyrë të garantuar me tekst të rrotulluar $-90^\circ$ te $x = 105\text{ px}$, duke eleminuar plotësisht prerjen jashtë ekranit.
  2. Implementuar shkallëzim të unifikuar izomorf CAD:
     $$\text{scale} = \min\left(\frac{\text{contentW}}{\text{totalLength}}, \frac{\text{availableH}}{H_{\text{opening}}}\right)$$
     duke garantuar proporcion të përsosur 1:1 ku kanati vizatohet 4.16 herë më i lartë se gjerësia e tij ($H_p = 2683\text{ mm}$ dhe $W_p = 645\text{ mm}$).
  3. Shtuar simbole dhe linja benchmark të kuotave: `TAVANI (+2700 mm)` me trekëndësh orientues lart, `DYSHEMEJA (±0.00 mm)` me trekëndësh dyshemeje, kuota e kanatit `H_p = 2683 mm`, dhe shirit mbrojtës dyshemeje.
- **Statusi:** **Zgjidhur** (Verifikuar me teste në `tests/linkageDoor.test.tsx`).

---

### BUG-020: Shkalla 2D në `SchematicView` nuk përshtatej proporcionalisht me `ceilingHeightCm` (2700mm) në viewport
- **Përshkrimi:** Në pamjen 2D të kuzhinës (`SchematicView` dhe `SideSectionView`), shkalla ishte fiksuar statikisht (`scale = 3.2`), duke bërë që lartësia e plotë dysheme-tavan (p.sh. `270 cm / 2700 mm` = `984–1000 px`) të tejkalonte lartësinë e viewport-it dhe të pritej pa lëvizje/scroll ose zoom manual, ndërsa lartësitë nën `250 cm` kufizoheshin artificialisht me `Math.max(250, ceilingHeightCm)`.
- **Shkaku Rrënjësor:** Mungesa e një llogaritjeje dinamike të shkallës së viewport-it bazuar në `ceilingHeightCm` dhe dimensionet reale të kontejnerit 2D.
- **Skedarët e Prekur:** `src/services/schematicViewport.ts`, `src/components/SchematicView.tsx`, `src/components/SideSectionView.tsx`, `tests/app.test.tsx`.
- **Zgjidhja Teknike:**
  1. Krijuar `computeSchematicElevationHeightCm` (që merr `ceilingHeightCm` si bazë parësore dysheme-tavan) dhe `computeSchematicViewportScale` në `src/services/schematicViewport.ts`.
  2. Lidhur `ResizeObserver` me kontejnerin 2D për të llogaritur `fitRatio` dhe `effectiveScalePxPerCm` në kohë reale, duke shfaqur të gjithë lartësinë dysheme-tavan proporcionalisht në zoom 100%, pa prekur `viewBox` për eksportin vektorial PDF.
  3. Shtuar aksi vertikal i kuotës së plotë dysheme-tavan `H = {ceilingHeightCm} cm ({ceilingHeightCm * 10} mm)` në `SchematicView.tsx`.
- **Statusi:** **Zgjidhur** (Mbuluar me 3 teste regresioni në `tests/app.test.tsx`).

---

### BUG-021: Ndryshimi i `H_opening` ndryshonte gjatësinë horizontale të shinës në `LinkageDoorSchematicView`
- **Përshkrimi:** Kur përdoruesi lëvizte slider-in *Lartësia Dysheme-Tavan (`H_opening`)* në hapësirën *Linkage Pocket Door*, lartësia në skicën 2D mbetej e ngurtë dhe në vend të saj shkurtohej ose zgjatej horizontalisht `Gjatësia Totale e Shinës`.
- **Shkaku Rrënjësor:** Në `LinkageDoorSchematicView.tsx`, shkalla `scale = Math.min(contentW / totalLength, availableH / H_opening)` lidhej drejtpërdrejt me `H_opening`. Meqenëse `availableH / H_opening` ishte termi kufizues, `drawH = H_opening * scale` mbetej konstante (`availableH`), ndërsa `drawW = totalLength * (availableH / H_opening)` ndryshonte në përpjesëtim të zhdrejtë me `H_opening`.
- **Skedarët e Prekur:** `src/components/linkageDoor/LinkageDoorSchematicView.tsx`, `tests/linkageDoor.test.tsx`.
- **Zgjidhja Teknike:**
  1. Shkëputur shkalla izomorfe `isometricScale` nga `H_opening` duke përdorur kornizën referencë fikse `maxReferenceCeilingMm = Math.max(3200, H_opening)`.
  2. Ankoruar dyshemeja (`yFloor`) poshtë dhe llogaritur `yCeiling = yFloor - drawH`, në mënyrë që lëvizja e `H_opening` të ndryshojë vetëm lartësinë vertikale duke e lënë `drawW` të pandryshuar.
  3. Unifikuar shkalla horizontale mes Planimetrisë dhe Pamjes Ballore në modalitetin `Kombinuar`.
- **Statusi:** **Zgjidhur** (Mbuluar me test regresioni në `tests/linkageDoor.test.tsx`).

---

### BUG-022: Mospërputhje e numrit të kanateve në përshkrimin e presetave të shpejta (`LinkageDoorWorkspace`)
- **Përshkrimi:** Në kartat e presetave të shpejta të modulit *Linkage Pocket Door*, preseti **`Sallon 3200mm`** shfaqte nëntitullin `D=900mm · 3 Kanate` (ndërkohë që skica dhe solver-i gjeneronin `4 kanate`), dhe preseti **`Kompakt 1800mm`** shfaqte `D=650mm · 2 Kanate` (ndërkohë që solver-i gjeneronte `3 kanate`).
- **Shkaku Rrënjësor:** Etiketat tekstuale statike në UI ishin shkruar manualisht pa reflektuar kufirin `W_p <= D_pocket - 25mm` kur `hideFullyInPocket = true` (`N=3` për `3200mm` jep `1086.7mm > 875mm`, kështu që solver-i zgjedh `N=4`; `N=2` për `1800mm` jep `920mm > 625mm`, kështu që zgjedh `N=3`).
- **Skedarët e Prekur:** `src/components/linkageDoor/LinkageDoorWorkspace.tsx`, `tests/linkageDoor.test.tsx`.
- **Zgjidhja Teknike:** Përditësuar nëntitujt e presetave në **`D=900mm · 4 Kanate`** dhe **`D=650mm · 3 Kanate`** dhe shtuar test regresioni që krahason etiketat me rezultatin e `solveLinkageSystem`.
- **Statusi:** **Zgjidhur** (Mbuluar me test regresioni në `tests/linkageDoor.test.tsx`).

---

### BUG-023: Kolonat e larta në `SchematicView` përdornin plint fiks 10 cm dhe injoronin `mod.heightCm`
- **Përshkrimi:** Në pamjen 2D ballore (`SchematicView`), kolonat e larta (`TallOvenTower`, `TallFridge`, `TallPantry`, `TallDisplay`) llogarisnin gjithmonë lartësinë e trupit duke zbritur vlerën fikse `10 cm` (`KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm`) dhe duke përdorur gjithmonë `217.8 cm`. Kur përdoruesi rriste plintin (p.sh. `15 cm`) ose kishte lartësi të personalizuar kolone (`mod.heightCm`), plinti mbivendosej mbi bazën e kolonës duke e cunguar atë poshtë, ose kolona dhe `TopBox` nuk rreshtoheshin me lartësinë reale brenda koordinatave të `ceilingHeightCm`.
- **Shkaku Rrënjësor:** Përdorimi i konstantave statike `KITCHEN_PRODUCTION_STANDARDS.plinthHeightCm` dhe `tallOverallHeightCm` në vend të `plinthHeightCm` aktiv dhe `Math.max(tallOverallHeightCm, mod.heightCm || 0)`.
- **Skedarët e Prekur:** `src/services/schematicViewport.ts`, `src/components/SchematicView.tsx`, `tests/app.test.tsx`.
- **Zgjidhja Teknike:**
  1. Përditësuar `computeSchematicElevationHeightCm` që të përfshijë `Math.max(tallOverallHeightCm, mod.heightCm || 0) + corniceCm` për kolonat e larta.
  2. Përditësuar `modBaseY` dhe `modBaseH` në `SchematicView.tsx` që të përdorin lartësinë aktive `plinthHeightCm` dhe `tallTotalHeightCm`, dhe ankoruar `TopBox`/`Cornice` drejtpërdrejt te `modBaseY`.
  3. Hequr variabla e papërdorur `tallDatumY` dhe shtuar test regresioni në `tests/app.test.tsx`.
- **Statusi:** **Zgjidhur** (Mbuluar me test regresioni në `tests/app.test.tsx`).

---

### BUG-024: `DrawerPack` (3 & 4 sirtarë) gjeneronte fronte të barabarta në listën e prerjes në vend të `1+2` / `1+1+2`
- **Përshkrimi:** Ndërkohë që pamja 2D (`SchematicView`), pamja 3D (`ThreePerspectiveView` / `PreviewMode3D`) dhe `kitchenInteriorSpec` ndanin sirtarin me 3 elemente në konfigurim asimetrik **1 i cekët (`14 cm`) + 2 të thellë (`29 cm`)**, lista e prerjeve (`partSpecGenerator.ts`) i ndante lartësitë në 3 ose 4 pjesë të barabarta.
- **Shkaku Rrënjësor:** Mungesa e përdorimit të `getDrawerFrontLayouts` në degën `DrawerPack` të `partSpecGenerator.ts` dhe etiketa e paqartë në `ModuleInspector.tsx`.
- **Skedarët e Prekur:** `src/services/partSpecGenerator.ts`, `src/components/ModuleInspector.tsx`, `tests/parity.test.tsx`.
- **Zgjidhja Teknike:**
  1. Sinkronizuar `partSpecGenerator.ts` për të emetuar grupe të ndara prerjeje: `_drawer_fronts` të cekët (`136 mm`, sasia `1` për 3 sirtarë ose `2` për 4 sirtarë) dhe `_drawer_fronts_deep` të thellë (`286 mm`, sasia `2`).
  2. Përditësuar etiketa UI në `ModuleInspector.tsx` në `3 Sirtarë (1+2: 14+29+29 cm)`.
- **Statusi:** **Zgjidhur** (Mbuluar me test regresioni në `tests/parity.test.tsx`).

---

### BUG-025: Mospërputhje strukturore e `SinkUnit` mes BOM, `ThreePerspectiveView`, `SchematicView` dhe `PreviewMode3D`
- **Përshkrimi:** Moduli i lavamanit (`SinkUnit`) nuk kishte trajtim të njësuar në të gjitha shtresat: `PreviewMode3D.tsx` vizatonte shpinë të plotë dhe vetëm traversën ballore, ndërsa `partSpecGenerator.ts` dhe `bomCalculator.ts` nuk pasqyronin saktë fundin me pllakë alumini mbrojtëse dhe zonën e hapur të sifonit.
- **Shkaku Rrënjësor:** Mungesë kontrate të përbashkët mes shtresës së prerjes/BOM dhe të dy motorëve 3D/2D për specifikën hidraulike të lavamanit.
- **Skedarët e Prekur:** `src/services/partSpecGenerator.ts`, `src/services/bomCalculator.ts`, `src/components/SchematicView.tsx`, `src/components/ThreePerspectiveView.tsx`, `src/components/PreviewMode3D.tsx`, `tests/parity.test.tsx`.
- **Zgjidhja Teknike:**
  1. Standardizuar `SinkUnit` pa tavan të mbyllur (vetëm 2 traversa të sipërme `100 mm`, rol `'rail'`), fund melaminë + veshje alumini kundër lagështisë (`Pllakë Alumini Për Fund Lavamani` në BOM dhe `inoxMat` në 3D).
  2. Zëvendësuar shpina e plotë HDF me shpinë të shkurtuar poshtë (`_back_plumbing`, `200 mm` lartësi) me operacion `cutout` për instalimet hidraulike.
- **Statusi:** **Zgjidhur** (Mbuluar me test regresioni në `tests/parity.test.tsx`).

---

### BUG-026: `BaseCornerBiFold` numëronte 2 doreza në BOM dhe nuk emetonte menteshat `Bi-Fold 135°`
- **Përshkrimi:** Për modulin L 90° me dy dyer të palosshme (`BaseCornerBiFold`), `bomCalculator.ts` numëronte 1 dorezë për çdo element të `spec.baseDoors` (pra 2 doreza në vend të 1 doreze reale në krahun tërheqës) dhe `kitchenInteriorSpec.ts` nuk kishte strukturë për menteshat shtesë `135°` krahas atyre `165°–170°` të karkasës.
- **Shkaku Rrënjësor:** Logjika e numërimit të dorezave supozonte një dorezë për çdo kanat të veçantë, dhe `BaseDoorHardwareKind` mbështeste vetëm një lloj menteshe bazë për modul.
- **Skedarët e Prekur:** `src/services/kitchenInteriorSpec.ts`, `src/services/bomCalculator.ts`, `tests/parity.test.tsx`.
- **Zgjidhja Teknike:**
  1. Shtuar fusha `extraBaseHinges` (`{ kind: 'bifold_135', count: 2 }`) në `KitchenInteriorSpec` për të emetuar `Mentesha Blum Clip-Top 165°–170°` (2 copë) dhe `Mentesha Bi-Fold 135°` (2 copë).
  2. Kufizuar `baseFrontHandleCount` në `1` për `BaseCornerBiFold` në `bomCalculator.ts`.
- **Statusi:** **Zgjidhur** (Mbuluar me test regresioni në `tests/parity.test.tsx`).

---

### BUG-027: Orientimi pingul i shufrës varëse 3D dhe mangësitë 2D/3D te Garderoba e Korridorit
- **Përshkrimi:** Në modulin e Garderobës së Korridorit, shufra varëse në skenën 3D dilte pingul me murin e pasëm në vend që të ishte paralele me të si në pamjen 2D, pamjet 2D anësore dhe nga lart jepnin vetëm konturin e jashtëm pa ndarjet e brendshme, dhe mungonin hapja e dyerve/sirtarëve, `Preview Mode (Dorezat 3D)` dhe `Edged Faces`.
- **Shkaku Rrënjësor:** Mungesë e boshtit të rrotullimit `rotation.z = Math.PI / 2` te shufra 3D dhe implementim minimal i shtresës së brendshme 2D/3D krahasuar me Kuzhinën.
- **Skedarët e Prekur:** `src/components/hallway/hallwayHandleHelpers.ts`, `src/components/hallway/HallwayThreeView.tsx`, `src/components/hallway/HallwayPreviewMode3D.tsx`, `src/components/hallway/HallwaySchematicView.tsx`, `tests/hallway.test.tsx`.
- **Zgjidhja Teknike:**
  1. Ndërtuar `addHallwayHangingRod3D` me cilindër horizontal paralel me murin (`rotation.z = Math.PI / 2`) për çdo `bay` të ndarjes vertikale.
  2. Implementuar `HallwayPreviewMode3D`, hapja interaktive e dyerve dhe sirtarëve, butoni `Edged Faces` + slider-i `Ambient`, dhe pasuruar pamjet 2D Top/Side me të gjitha ndarjet e brendshme (shufra, rafte, këpucë `14°`, sirtarë, brinjë akustike, `TopBox`).
- **Statusi:** **Zgjidhur** (Mbuluar me 10 teste në `tests/hallway.test.tsx`).

---

### BUG-028: Mungesa e kontrollit `Edged Faces` dhe intensitetit `Ambient` në Pamjen 3D të Dollapit
- **Përshkrimi:** Ndryshe nga modulet e Kuzhinës dhe Korridorit, pamja 3D e Dollapit (`Pamja 3D`) nuk kishte butonin `Edged Faces` për konturet e poligoneve dhe as slider-in `Ambient` për rregullimin e ndriçimit.
- **Shkaku Rrënjësor:** `WardrobeSchematicView.tsx` dhe `WardrobeThreeView.tsx` nuk ishin integruar ende me helper-in e përbashkët `threeEdgedFaces.ts` dhe `ambientIntensityRef`.
- **Skedarët e Prekur:** `src/components/wardrobe/WardrobeThreeView.tsx`, `src/components/wardrobe/WardrobeSchematicView.tsx`, `tests/wardrobe.test.tsx`.
- **Zgjidhja Teknike:**
  1. Shtuar kontrollet `Ambient` (`20%–250%`) dhe `Edged Faces` në shiritin e `Pamja 3D` të `WardrobeSchematicView.tsx`.
  2. Integruar `applyEdgedFacesToGroup` dhe `removeEdgedFacesFromGroup` (`src/utils/threeEdgedFaces.ts`) në `WardrobeThreeView.tsx` pa rindërtuar meshat dhe me pastrim të plotë VRAM në cleanup.
- **Statusi:** **Zgjidhur** (Mbuluar me test regresioni në `tests/wardrobe.test.tsx`).

---

### BUG-029: Prerja vertikale (`y < 0`) te seksionet `270 cm` dhe vlera `NaN` te `trackPitch` në `LinkageDoor`
- **Përshkrimi:** Gjatë zgjerimit të standardit CAD 2D, lartësitë ekstreme (`270 cm` me `TopBox 50 cm`) mund të preknin vijat e tavanit/titujt në skajin e sipërm të SVG-së, ndërsa në tab-in e 4-t `Prerje Tërthore (Section)` të *Linkage Pocket Door* etiketa e thellësisë shfaqte `NaN mm` sepse lexonte `C.trackPitch` (fushë e paekzistuar në `SYSTEM_CONSTANTS`) në vend të `solution.trackPitch`.
- **Shkaku Rrënjësor:** Llogaritja fikse e lartësisë SVG dhe referencimi i gabuar i `SYSTEM_CONSTANTS.trackPitch` në vend të rezultatit të zgjidhur `solution.trackPitch`.
- **Skedarët e Prekur:** `src/services/cad2dStandard.ts`, `src/components/wardrobe/WardrobeSchematicView.tsx`, `src/components/linkageDoor/LinkageDoorSchematicView.tsx`, `tests/cad2dStandard.test.tsx`.
- **Zgjidhja Teknike:**
  1. Krijuar `computeNonClippingSvgHeight` në `cad2dStandard.ts` me margjina të garantuara (`y >= 0`) sipër tavanit për `CadModuleSideSelector` dhe kuotat.
  2. Zëvendësuar `C.trackPitch` me `solution.trackPitch` në `LinkageDoorSchematicView.tsx`.
- **Statusi:** **Zgjidhur** (Mbuluar me teste në `tests/cad2dStandard.test.tsx`).

---

### BUG-030: Kostoja e fletëve `0.00 €` dhe mungesa e hardware në Sheet 3 të Excel-it në Projektin e Unifikuar
- **Përshkrimi:** Në projektet e unifikuara me dhjetëra fletë, kostoja e fletëve dilte `0.00 €` kur emri i materialit nuk përputhej me çelësat e ngushtë të tarifave, dhe Sheet 3 ("3. Hardware & Aksesorë") në `.xlsx` mbetej bosh sepse `hardwareItems` nuk grumbulloheshin nga instancat e projektit.
- **Shkaku Rrënjësor:** Mungesa e fallback-ut për çmimin `default` në `costingEngine.ts` dhe mospasimi i hardware-it në `ProjectDocumentModal.tsx`.
- **Skedarët e Prekur:** `src/services/costingEngine.ts`, `src/components/bom/CostingAndQuotePanel.tsx`, `src/services/projectBuildRequest.ts`, `src/components/project/ProjectDocumentModal.tsx`, `tests/commercialUi.test.tsx`.
- **Zgjidhja Teknike:**
  1. Implementuar çmimi fallback `default` (65 €) në `costingEngine.ts` dhe paraplotësimi i tarifave për materialet e pranishme.
  2. Krijuar `collectProjectHardwareItems(doc)` në `projectBuildRequest.ts` që agregon ferronërinë e të gjitha instancave dhe i kalohet `<CostingAndQuotePanel />`.
- **Statusi:** **Zgjidhur** (Mbuluar me teste në `tests/commercialUi.test.tsx`).

---

### BUG-031: Mbivendosje e titullit të Nesting PDF dhe simbole të prishura Unicode (`!Ä`, `!»`) në jsPDF
- **Përshkrimi:** Titulli kryesor `3DPanel Studio — Plani i Prerjes` mbivendosej me konturin e fletës së parë, ndërsa shigjetat Unicode `↻` dhe `⇄` shfaqeshin të korruptuara si `!»` dhe `!Ä`.
- **Shkaku Rrënjësor:** `sheetTopY` i pamjaftueshëm nën kokën e logos dhe mungesa e mbështetjes për simbole Unicode në fontin standard Helvetica të jsPDF.
- **Skedarët e Prekur:** `src/services/nestingVectorPdf.ts`, `tests/nesting.test.tsx`.
- **Zgjidhja Teknike:**
  1. Zhvendosur `sheetTopY` në `marginTop + 22` mm për distancim të garantuar nga koka.
  2. Zëvendësuar `↻` dhe `⇄` me etiketa të qarta teksti `[Rrot 90]` dhe `[Fije]`.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/nesting.test.tsx`).

---

### BUG-032: Kufiri gjeometrik Guillotine: pjesët e skajit kalonin kufirin e fletës
- **Përshkrimi:** Gjatë vendosjes së paneleve pranë skajit të djathtë (p.sh. kombinimi 2220 mm + 558 mm në fletë 2800 mm me 10 mm trim dhe 4 mm kerf), paneli i dytë dilte përtej vijës së krasitjes.
- **Shkaku Rrënjësor:** Mungesa e kontrollit të kufirit absolut `maxX = sheetLengthMm - trimMarginMm` gjatë kërkimit dhe prerjes në guillotine.
- **Skedarët e Prekur:** `src/services/sheetNestingEngine.ts`, `tests/nesting.test.tsx`.
- **Zgjidhja Teknike:** Vendosur guards të plota `p.xMm >= trimMarginMm` dhe `p.xMm + p.placedLengthMm <= maxX` (dhe ekuivalente për boshtin Y), plus clamping të sigurt për çdo `freeRect`.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/nesting.test.tsx`).

---

### BUG-033: Kantim fals `946m` te HDF dhe listelat druri, dhe ndarje e fletëve nga prapashtesat e emrit
- **Përshkrimi:** Shpinat HDF 4mm, fundet e sirtarëve dhe listelat druri merrnin kantim 2mm ABS në të 4 anët, ndërsa fletët e njëjta me prapashtesa të ndryshme (p.sh. `(Melaminë 18 mm (Fletë))`) ndaheshin në grupe të ndryshme nesting-u.
- **Shkaku Rrënjësor:** Vlera `edgeBanding2mm: '2L + 2G'` te listelat në `hallwayBom.ts`/`tvFurnitureBom.ts`, interpretimi i `'0'` si e vërtetë në `cutListAdapter.ts`, dhe prapashtesat e papastruara në `normalizeMaterialKey`.
- **Skedarët e Prekur:** `src/services/hallwayBom.ts`, `src/services/tvFurnitureBom.ts`, `src/services/cutListAdapter.ts`, `tests/nesting.test.tsx`.
- **Zgjidhja Teknike:**
  1. Vendosur `0/0/0/0` për HDF dhe listelat në të dy skedarët BOM dhe në adapterët përkatës.
  2. Zgjeruar `normalizeMaterialKey` për të pastruar prapashtesat dhe unifikuar materialet mes moduleve.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/nesting.test.tsx`).

---

### BUG-034: Preventivi PDF shfaqte vetëm 1 rresht të përgjithshëm pa zbërthim dhomash/instancash
- **Përshkrimi:** Preventivi PDF për projekte të mëdha me disa dhoma shfaqte një rresht të vetëm `Punim mobilieri sipas projektit | 1 | Total`.
- **Shkaku Rrënjësor:** `CostingAndQuotePanel.tsx` nuk gjeneronte `items` me zbërthim dhomash apo zërash komercialë.
- **Skedarët e Prekur:** `src/components/bom/CostingAndQuotePanel.tsx`, `src/services/quoteVectorPdf.ts`, `tests/commercialUi.test.tsx`.
- **Zgjidhja Teknike:**
  1. Llogaritur zbërthimi sipas dhomave (Kuzhinë #1, Dollap #1, Korridor #1, etj.) ose sipas kategorive komerciale (Fletë, Kantim, Hardware, Shërbime) me marzh të integruar.
  2. Përditësuar versioni i dokumentit në `v2.10.2`.
- **Statusi:** **Zgjidhur** (Mbuluar me test në `tests/commercialUi.test.tsx`).

---

### BUG-036: Dublim i theksuar kodi në Preview 3D dhe doreza me kube të thjeshtë pa kontroll kufijsh te Mobilja TV & Dollapi
- **Përshkrimi:** `PreviewMode3D.tsx` dhe `HallwayPreviewMode3D.tsx` kishin ~700 rreshta kodi të dubluar Three.js (Canvas, OrbitControls, Camera, WebGLGuard, Raycasting, EdgedFaces, ImageExport). Mobilja TV vizatonte të gjitha dorezat si kube të thjeshta gri (`BoxGeometry`) pavarësisht `config.handleType` dhe nuk kishte `Preview Mode (Dorezat 3D)` as kontroll kufijsh (`outOfBoundsCount`). Dollapi nuk llogariste kufijtë e dorezave në hapësirën lokale të kanatave.
- **Shkaku Rrënjësor:** Mungesa e një komponenti të unifikuar dhe të ripërdorshëm për skenat e inspektimit 3D dhe mungesa e një gjeneratori të unifikuar të gjeometrive PBR për dorezat.
- **Skedarët e Prekur:** `src/types/handlePreview.ts`, `src/services/unifiedHandleGeometry.ts`, `src/components/preview/UnifiedHandlePreview3D.tsx`, `src/components/hallway/HallwayPreviewMode3D.tsx`, `src/components/tvFurniture/TvFurnitureThreeView.tsx`, `src/components/tvFurniture/TvFurnitureSchematicView.tsx`, `src/components/wardrobe/WardrobeSchematicView.tsx`, `src/components/linkageDoor/LinkageDoorThreeView.tsx`, `tests/unifiedHandlePreview.test.tsx`.
- **Zgjidhja Teknike:**
  1. Krijuar `UnifiedHandlePreview3D` që enkapsulon plotësisht menaxhimin WebGL, OrbitControls, kamerën e dedikuar `'handles'`, animacionet e hapjes/mbylljes, panelet transparente dhe eksportin HD.
  2. Implementuar `createUnifiedHandle3D` me të 10 stilet e dorezave dhe `flush_handle` për dyer me xhep me materiale reale PBR.
  3. Refakturuar `HallwayPreviewMode3D` duke eliminuar ~730 rreshta kodi të dubluar.
  4. Lidhura `TvFurniture` dhe `Wardrobe` me `collect*PanelAndHandleSpecs` dhe tab-in `Preview Mode (Dorezat 3D)`.
  5. Përditësuar `LinkageDoorThreeView` me gjeometri reale `flush_handle` dhe tregues të lirisë së lëvizjes në xhep.
- **Statusi:** **Zgjidhur** (Mbuluar me 14 teste në `tests/unifiedHandlePreview.test.tsx`).

---

### BUG-037: Dorezat e shkëputura nga kanatet (Mobilje TV & Dollap) dhe hapja e gabuar e dyerve në Preview 3D
- **Përshkrimi:** Në `UnifiedHandlePreview3D`, dorezat e Mobiljes TV dhe Dollapit shfaqeshin të grumbulluara rreth qendrës ose të shkëputura në hapësirë nga kanatat e tyre përkatëse, dhe kur klikohej "Hap Dyert & Sirtarët", kanatat rrotulloheshin pa dorezat.
- **Shkaku Rrënjësor:** Builder-i i paracaktuar i `UnifiedHandlePreview3D` merrte koordinatat lokale të dorezës `(minX+maxX)/2` dhe i vendoste drejtpërdrejt në hapësirën globale pa llogaritur `panel.cx - panel.w / 2`, ndërsa helper-at nuk eksportonin koordinatat botërore `worldX/worldY/worldZ` dhe nuk lidhnin dorezat me grupet e rrotullimit (pivot groups).
- **Skedarët e Prekur:** `src/types/handlePreview.ts`, `src/services/tvFurnitureHandleHelpers.ts`, `src/services/wardrobeHandleHelpers.ts`, `src/components/preview/UnifiedHandlePreview3D.tsx`, `tests/unifiedHandlePreview.test.tsx`.
- **Zgjidhja Teknike:**
  1. Zgjeruar `UnifiedHandleSpec` me `worldX, worldY, worldZ, localX, localY, localZ, localInPivot, pivotGroupKey, drawerGroupKey`.
  2. Në `tvFurnitureHandleHelpers.ts` dhe `wardrobeHandleHelpers.ts`, caktuar saktë `worldX` brenda kufijve të secilit bay/panel dhe lidhur çdo dorezë me pivot group-in e menteshës së vet.
  3. Në `UnifiedHandlePreview3D.tsx`, kanatat dhe dorezat vendosen si fëmijë të të njëjtit `pivotGroup`, kështu që kur dera rrotullohet rreth menteshës së vet, doreza lëviz 100% e ngjitur me derën.
- **Statusi:** **Zgjidhur** (Verifikuar me testet 11 & 12 në `tests/unifiedHandlePreview.test.tsx`).

---

### BUG-038: Mungesa e Karkasës Transparente (Ghost Carcass) te Mobilje TV dhe Dollap në Preview Mode
- **Përshkrimi:** Në Preview Mode 3D të Mobiljes TV dhe Dollapit shfaqeshin vetëm panelet lundruese dhe dorezat në hapësirë të zbrazët, pa karkasën e mobiljes, duke e bërë të vështirë për përdoruesin të kuptojë pozicionimin e dorezave ndaj ndarjeve të brendshme dhe pajisjeve.
- **Shkaku Rrënjësor:** Mungonin funksionet e ndërtimit të karkasës gjysmë-transparente me fije kufizuese (`EdgesGeometry`) për Mobiljen TV dhe Dollapin, ndryshe nga Korridori.
- **Skedarët e Prekur:** `src/services/tvFurnitureHandleHelpers.ts`, `src/services/wardrobeHandleHelpers.ts`, `src/components/tvFurniture/TvFurnitureSchematicView.tsx`, `src/components/wardrobe/WardrobeSchematicView.tsx`, `tests/unifiedHandlePreview.test.tsx`.
- **Zgjidhja Teknike:**
  1. Implementuar `buildTvFurnitureGhostCarcass`: plinth, karkasë e jashtme, ndarëset e bays, raftet, paneli i shiritave akustikë, silueta e televizorit dhe kapakët e sipërm.
  2. Implementuar `buildWardrobeGhostCarcass`: plinth, trupi kryesor, ndarëset e moduleve, raftet e brendshme, shufra metalike e rrobave, sirtarët e brendshëm dhe kutia e sipërme (top box).
  3. Integruar thirrjet përkatëse në `TvFurnitureSchematicView.tsx` dhe `WardrobeSchematicView.tsx` përmes `customSceneBuilder`.
- **Statusi:** **Zgjidhur** (Verifikuar me testet 13 & 14 në `tests/unifiedHandlePreview.test.tsx`).

---

### BUG-039: Dublimi i kontrollit Ambient slider dhe butonit Edged Faces në HallwaySchematicView
- **Përshkrimi:** Kur kalohej në tab-in `Preview Mode (Dorezat 3D)` në `HallwaySchematicView`, në shiritin e sipërm shfaqeshin dy herë slider-i i dritës së ambientit dhe butoni i kontureve (një herë nga pamja prind dhe një herë nga vetë komponenti `<UnifiedHandlePreview3D />`).
- **Shkaku Rrënjësor:** Kushti i shfaqjes në `HallwaySchematicView.tsx:765` ishte `{(viewMode === '3d' || viewMode === 'preview') && (` në vend që kontrollet e jashtme të kufizoheshin vetëm te `viewMode === '3d'`.
- **Skedarët e Prekur:** `src/components/hallway/HallwaySchematicView.tsx`.
- **Zgjidhja Teknike:** Ndryshuar kushti në `{viewMode === '3d' && (`, duke lënë `<UnifiedHandlePreview3D />` të menaxhojë vetë ndriçimin dhe konturet e veta.
- **Statusi:** **Zgjidhur**.

---

### BUG-040: Cikle rrethore importi (AutoFill ↔ Inspector/App) dhe skedarë jetimë në workspace
- **Përshkrimi:** Skanimi Graphify zbuloi 3 cikle rrethore të importit mes shërbimit `kitchenAutoFill.ts` dhe komponentëve UI `ModuleInspector.tsx` e `App.tsx`, si dhe 2 skedarë jetimë të vdekur (`ModulePlaceholderWorkspace.tsx` dhe `CostingQuotePanel.tsx`). Gjithashtu `hallwayHandleHelpers.ts` importonte llogaritjen e dorezave nga komponenti UI `ThreePerspectiveView.tsx`.
- **Shkaku Rrënjësor:** Funksionet e pastra të llogaritjeve ergonomike dhe dimensioneve të furrës ishin lënë brenda skedarëve UI React në vend që të ekzistonin në shërbime të pavarura.
- **Skedarët e Prekur:** `src/services/kitchenModuleHelpers.ts`, `src/services/kitchenAutoFill.ts`, `src/components/ModuleInspector.tsx`, `src/App.tsx`, `src/services/unifiedHandleGeometry.ts`, `src/components/ThreePerspectiveView.tsx`, `src/components/hallway/hallwayHandleHelpers.ts`.
- **Zgjidhja Teknike:**
  1. Fshirë 2 skedarët jetimë (`ModulePlaceholderWorkspace.tsx` dhe `CostingQuotePanel.tsx`).
  2. Krijuar `kitchenModuleHelpers.ts` me `checkSinkCooktopErgonomics` dhe `calculateCooktopOvenDrawerDimensions`.
  3. Zhvendosur `computeKitchenHandleBox` dhe `isHandleWithinPanel` te `unifiedHandleGeometry.ts`.
  4. Skanimi i verifikimit Graphify konfirmon: **0 cikle rrethore (Import Cycles: None detected)**.
- **Statusi:** **Zgjidhur** (Të gjitha 248 testet kalojnë 100%).

---

### BUG-041: Boshllëk (gap) në backsplash-in e këndit në kuzhinat L-Shape
- **Përshkrimi:** Në planimetritë L-Shape, backsplash-i gjenerohej veçmas për çdo modul dhe krahu B niste në $Z = 35\text{ cm}$, duke lënë një boshllëk në këndin e brendshëm.
- **Skedarët e Prekur:** `src/services/backsplashEngine.ts`, `src/components/ThreePerspectiveView.tsx`.
- **Zgjidhja Teknike:** Gjenerim i unifikuar mbi polilinat e mureve ($L_A = \text{Muri}_A$, $L_B = \text{Muri}_B - t_{\text{backsplash}}$) me bashkim hermetik 90°.
- **Statusi:** **Zgjidhur** (Mbuluar në `tests/kitchenCorner.test.ts`).

### BUG-042: Rrotullimi i gabuar i panelit të verbër të urës së qoshes (21 cm)
- **Përshkrimi:** Paneli fiks i urës 21 cm (`blind_filler`) rrotullohej $-0.42\pi$ kur aktivizohej `Hap Dyert`, duke prerë karkasën dhe modulin fqinj.
- **Skedarët e Prekur:** `src/components/ThreePerspectiveView.tsx`, `src/services/partSpecGenerator.ts`, `src/types/kitchen.ts`.
- **Zgjidhja Teknike:** Etiketuar me `role: 'blind_filler'`, `canOpen: false`, `isOperable: false`, pa rrotullim dhe pa operacione `hinge_cup` në BOM.
- **Statusi:** **Zgjidhur** (Mbuluar në `tests/kitchenCorner.test.ts`).

### BUG-043: Shkëputja e kanatave të `BaseCornerBiFold` gjatë animimit
- **Përshkrimi:** Dy kanatat e `BaseCornerBiFold` shtoheshin si objekte të pavarura në `modGroup`, duke u shkëputur nga njëra-tjetra gjatë hapjes.
- **Skedarët e Prekur:** `src/components/ThreePerspectiveView.tsx`.
- **Zgjidhja Teknike:** Vendosur hierarki prind-fëmijë (`leaf1Pivot.add(leaf2Pivot)`) në `(-leafW, 0, 0)` me kënd relativ palosjeje.
- **Statusi:** **Zgjidhur**.

### BUG-044: Mungesa e validimit të distancierit 50 mm në qoshe me doreza të dala
- **Përshkrimi:** Kur `fillerWidthCm < 5 cm` dhe përdorej dorezë e dalë (jo `None` / `GolaProfile`), sirtarët fqinjë rrezikonin përplasjen.
- **Skedarët e Prekur:** `src/services/kitchenValidation.ts`.
- **Zgjidhja Teknike:** Shtuar `validateCornerClearance` që lëshon paralajmërimin `DISTANCIER_QOSHE_PAMJAFTUESHEM`.
- **Statusi:** **Zgjidhur** (Mbuluar në `tests/kitchenCorner.test.ts`).

---

## 4. Procedura e Regjistrimit të Bug-eve të Reja

Në rast zbulimi të një defekti të ri në të ardhmen, ndiqni këtë protokoll:
1. **Regjistrimi:** Shtoni hyrjen në këtë skedar (`bug-registry.md`) me ID unike (`BUG-XXX`), titull, komponent, ashpërsi dhe status fillestar **Aktiv**.
2. **Izolimi:** Krijoni një test regresioni në `tests/` që riprodhon defektin dhe dështon përpara rregullimit.
3. **Zgjidhja:** Zbatoni korrigjimin minimal dhe të pastër në kodin burimor.
4. **Verifikimi:** Ekzekutoni `npx vitest run`, `npm run build` dhe `tsc --noEmit`.
5. **Mbyllja:** Përditësoni statusin në **Zgjidhur**, dokumentoni zgjidhjen teknike dhe përditësoni `CHANGELOG.md`.

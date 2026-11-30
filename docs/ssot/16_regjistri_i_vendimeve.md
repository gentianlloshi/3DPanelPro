# 16. Regjistri i Vendimeve (ADR)

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/`

## ADR-01: Struktura `bays`, `topRows` dhe `composite` për Dollapë
- **Konteksti:** Fleksibilitet në ndarjen e brendshme të dollapëve dhe moduleve kompozite.
- **Vendimi:** Përdorimi i strukturave të pavarura `bays[]`, `topRows[]`, dhe `composite` unike.
- **Arsyeja:** Lejon konfigurim të detajuar sipas specifikimeve të prodhimit.

## ADR-02: `rules.json` si Burim Konstantesh
- **Konteksti:** Nevoja për standarde të unifikuara prodhimi.
- **Vendimi:** Përdorimi i `rules.json` si skeda referencë për trashësitë, lartësitë dhe kufijtë.
- **Arsyeja:** Konsistencë midis validimit, BOM dhe vizualizimit.

## ADR-03: Ura v2 me Envelope dhe `requestId`
- **Konteksti:** Komunikim i besueshëm me 3ds Max përmes WebView2.
- **Vendimi:** Përdorimi i envelope-ave me skema v2, `requestId`, dhe kontroll idempotent.
- **Arsyeja:** Siguri në transmetimin e të dhënave dhe parandalim të dyfishimit të kërkesave.

## ADR-04: Ruajtja në `localStorage`
- **Konteksti:** Ruajtja e gjendjes së projektit midis seancave.
- **Vendimi:** Përdorimi i `projectStorage.ts`, `wardrobeStorage.ts` dhe `hallwayStorage.ts` me kufi 1 MB për ruajtjen lokale.
- **Arsyeja:** Përvojë e vazhdueshme pa humbje të të dhënave.

## ADR-05: Katër Module Të Ndara (Home Launcher)
- **Konteksti:** Mbështetje për Kuzhina, Dollapë, Garderoba Korridori dhe Dyer me Xhep (`Linkage Pocket Door`).
- **Vendimi:** Ndarja në 4 module kryesore të aksesueshme nga ekrani Home (`ModuleLauncherHome.tsx`).
- **Arsyeja:** Organizim i pastër i domain-eve të prodhimit dhe izolim i llogaritjeve mekanike `mm` të dyerve teleskopike.

## ADR-06: Varianti "Furrë + sirtar" për CooktopUnit dhe Nishë 59.5 cm
- **Konteksti:** Nevoja për standardizimin e modulit të vatrës së gatimit me furrë të integruar dhe sirtar poshtë.
- **Vendimi:** Shtohet varianti `oven_drawer` (parazgjedhje për modulet e reja) me nishë furre 59.5 cm (`ovenOpeningHeightCm`), panel ventilimi, trup furre 3D (`ovenPlaceholder3D.ts`), dhe llogaritje të saktë të brendësisë së sirtarit, duke ruajtur variantin `two_drawers` për përputhshmëri prapa.
- **Arsyeja:** Përputhje e saktë me specifikimet kanonike të prodhimit dhe skicën 2D/3D.

## ADR-07: `SolvedLinkageSpec` (`3dpanel.linkage.spec.v1`) si Burim i Vetëm për C#/.NET
- **Konteksti:** Gjenerimi i mëparshëm i kodit C# (`generateCSharpModelCode`) dublonte konstantet dhe formulën `Solve()` nga `linkageDoorSolver.ts`, duke rrezikuar drift matematikor.
- **Vendimi:** Solver-i TypeScript mbetet burimi i vetëm autoritativ i matematikës dhe prodhon kontratën `SolvedLinkageSpec` JSON (`units: 'mm'`), ndërsa C# (`LinkageDoorSpecLoader.FromJson`) vetëm deserializon dhe validon zgjidhjen.
- **Arsyeja:** Eliminon dublimin e logjikës së prodhimit mes dy gjuhëve.

## ADR-08: Eksport Vektorial 2D PDF me `jsPDF` (White Mode)
- **Konteksti:** Rasterizimi me `html2canvas` krijonte PDF të rënda dhe prekej nga ngjyrat `oklch` të Tailwind CSS v4.
- **Vendimi:** Shtimi i `svgVectorPdf.ts` mbi `jsPDF` (deklaruar eksplicit në `package.json`) për të kthyer elementët SVG të skicave 2D drejtpërdrejt në primitivat vektoriale PDF mbi sfond të bardhë.
- **Arsyeja:** Printime CAD të mprehta në çdo shkallë zmadhimi në të gjitha 4 modulet.

## ADR-09: Katalogu 18-Module, Prerjet Eksplicite CNC & Gjerësia e Ekspozuar e Profilit (`v2.4.0`)
- **Konteksti:** Shtimi i 5 moduleve speciale të kuzhinës (`BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`, `BaseSpiceCabinet`, `DustbinCabinet`) kërkonte që prerjet CNC (`W - D`), plintet L/45°, menteshat speciale dhe metrat e profilit Gola/J-Pull të përputheshin ekzaktësisht mes `PartSpec`, BOM, 2D dhe 3D.
- **Vendimi:** Kodifikimi i gjeometrive CNC me operacione eksplicite `cutout` (`lengthMm`/`widthMm`), plint 2-pjesësh L 90° (`miter_45`) për Bi-Fold, llogaritja e profileve Gola/J-Pull mbi gjerësinë aktive të dukshme (`getExposedFrontWidthCm`), dhe verifikimi automatik i paritetit 18×5 në `tests/parity.test.tsx`.
- **Arsyeja:** Eliminon mospërputhjet e listës së prerjes dhe harxhimet e gabuara të aluminit/menteshave në prodhim.

## ADR-10: Skena e Unifikuar `ProjectDocument` (`1:N`) mbi IndexedDB & `BUILD_PROJECT` (`v2.9.0`)
- **Konteksti:** Projektet reale të arkitekturës kërkojnë ruajtjen e disa instancave të çdo vertikali (p.sh. 2 kuzhina + 3 dollapë + 1 mobilje TV + 2 dyer xhepi) brenda një projekti të vetëm, pa thyer skemat `localStorage` të moduleve ekzistuese dhe me transformim të saktë koordinatash drejt 3ds Max.
- **Vendimi:** Implementimi i `ProjectDocument` (`3dpanel.project.v3`) me ruajtje parësore në **IndexedDB (`3dpanel_projects_db`, kufi 5 MB)** + fallback `localStorage`, migrim `importActiveWorkspacesToProjectDocument`, adaptori `projectBuildRequest.ts` (`cm → mm`, `(Max.X, Max.Y, Max.Z) = (xMm, -zMm, yMm)`, $\det = +1$), veprimi `BUILD_PROJECT` në `maxBridge.ts`, dhe menaxheri `ProjectDocumentModal.tsx` i hapur nga `ModuleLauncherHome`.
- **Arsyeja:** Lejon menaxhimin `1:N`, Nesting/QR të kombinuar për gjithë apartamentin/vilën dhe eksportin në bllok drejt 3ds Max duke ruajtur 100% përputhshmërinë prapa të `localStorage` për punën ditore në secilin workspace.

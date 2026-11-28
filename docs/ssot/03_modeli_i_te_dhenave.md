# 03. Modeli i të Dhënave

Data: 2026-11-22 | Versioni: `v2.9.0` | Burimi: `src/types/kitchen.ts`, `src/types/wardrobe.ts`, `src/types/hallway.ts`, `src/types/tvFurniture.ts`, `src/types/linkageDoor.ts`, `src/types/projectDocument.ts`, `src/config/catalog.json`

## 1. Moduli i Kuzhinës (`ModularItem`)
| Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Unik | UUID ose string unikal | `src/types/kitchen.ts` |
| `baseType` | `BaseModuleType` | 18 tipe (`StandardDoors`, `DrawerPack`, `SinkUnit`, `CooktopUnit`, `BaseBlindCorner`, `BaseDiagonalCorner`, `BaseCornerBiFold`, `BaseSpiceCabinet`, `DustbinCabinet`, etj.) | Katalogu `3dpanel.catalog.v2` (`2026.11.1`) | `src/types/kitchen.ts`, `catalog.json` |
| `wallType` | `WallModuleType` | Enum (`StandardDoor`, `GlassCabinet`, etj.) | Llojet e vlefshme të murit | `src/types/kitchen.ts` |
| `widthCm` | `number` | `cm` | 15 – 160 cm (sipas tipit: p.sh. `BaseSpiceCabinet` 15–30, `DustbinCabinet` 40/45/50/60, `BaseDiagonalCorner` 85–100, `BaseCornerBiFold` 85–95, `BaseBlindCorner` 90–120) | `src/types/kitchen.ts` |
| `depthCm` | `number` | `cm` | 35 – 75 cm | `src/types/kitchen.ts` |
| `heightCm` | `number` | `cm` | 70 – 280 cm (kolonat respektojnë `mod.heightCm`) | `src/types/kitchen.ts` |
| `blindSide` | `'left' \| 'right'` | Opsional (`BaseBlindCorner`) | Orientimi i zonës së verbër të qoshes (default `'left'`) | `src/types/kitchen.ts` |
| `blindWidthCm` | `number` | `cm` (`BaseBlindCorner`) | `59.8 – 100 cm` (default `60 cm`), kanati aktiv `>= 25 cm` | `src/types/kitchen.ts` |
| `fillerWidthCm` | `number` | `cm` (`BaseBlindCorner`) | `0 – 20 cm` (default `4 cm`) | `src/types/kitchen.ts` |
| `material` | `CabinetMaterial` | Enum (materialet e karkasës/frontit) | Katalogu i materialeve | `src/types/kitchen.ts` |
| `hasLedStrip` | `boolean` | true / false | Ndriçimi LED nën kabinet | `src/types/kitchen.ts` |
| `widthMode` | `'Fixed' \| 'Auto'` | Opsional (`'Fixed'` by default prapa) | Kontrollon pjesëmarrjen në `stretchKitchenRun` (`getEffectiveWidthMode`) | `src/types/kitchen.ts`, `kitchenAutoFill.ts` |

## 2. Moduli i Dollapit (`WardrobeModule`)
| Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Unik | UUID | `src/types/wardrobe.ts` |
| `widthCm` | `number` | `cm` | 45 – 160 cm | `src/types/wardrobe.ts` |
| `heightCm` | `number` | `cm` | 200 – 280 cm | `src/types/wardrobe.ts` |
| `depthCm` | `number` | `cm` | 35 – 75 cm | `src/types/wardrobe.ts` |
| `bays` | `WardrobeBay[]` | Seksionet e brendshme | Llogaritja e ndarjeve | `src/types/wardrobe.ts` |
| `topRows` | `WardrobeTopRow[]` | Rreshtat e sipërm (TopBox) | Lartësia e topbox | `src/types/wardrobe.ts` |
| `composite` | `WardrobeCompositeSpec` | Specifikime kompozite | BedBridge, Desk, etj. | `src/types/wardrobe.ts` |
| `interior` | `WardrobeInteriorZone[]` | Zonat e brendshme | Varëse, rafte, sirtarë | `src/types/wardrobe.ts` |

## 3. Moduli i Korridorit (`HallwayModule`)
| Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` | Unik | UUID | `src/types/hallway.ts` |
| `widthCm` | `number` | `cm` | 60 – 200 cm | `src/types/hallway.ts` |
| `heightCm` | `number` | `cm` | 200 – 280 cm | `src/types/hallway.ts` |
| `depthCm` | `number` | `cm` | 35 – 60 cm | `src/types/hallway.ts` |
| `benchHeightCm` | `number` | `cm` | 40 – 55 cm | `src/types/hallway.ts` |

## 4. Moduli Dyer me Xhep (`LinkageDoorInput`, `LinkageDoorSolution`, `SolvedLinkageSpec`)
> **Shënim mbi njësitë:** Ndryshe nga modulet 1–3 që përdorin `cm` në UI/model, moduli *Linkage Pocket Door* operon natively në **`mm`**.

| Struktura / Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `LinkageDoorInput.L_clear` | `number` | `mm` | 1200 – 4500 mm | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.H_opening` | `number` | `mm` | 2000 – 3200 mm | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.D_pocket` | `number` | `mm` | 500 – 1200 mm (kur `isPocketMode = true`) | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.panelCountMode` | `'AUTO' \| 2 \| 3 \| 4` | Enum / numër kanatesh | `AUTO` zgjedh `N` minimal brenda xhepit | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.openRatio` | `number` | `0.0 – 1.0` | Raporti i hapjes së kanateve të xhamit | `src/types/linkageDoor.ts` |
| `LinkageDoorInput.coverDoorRatio` | `number` | `0.0 – 1.0` | Raporti i derës mbuluese Pivot & Slide | `src/types/linkageDoor.ts` |
| `LinkageDoorSolution` | Objekt | `N`, `panelWidth`, `panelHeight`, `glassW`, `glassH`, `kinematics[]`, `canCloseCoverDoor` | `550 <= panelWidth <= 1050` në `AUTO` | `src/services/linkageDoorSolver.ts` |
| `SolvedLinkageSpec` | Kontratë JSON | `schema: '3dpanel.linkage.spec.v1'`, `units: 'mm'`, `constants`, `input`, `solution`, `bom` | Burim i vetëpërmbajtur për C#/.NET | `src/types/linkageDoor.ts` |

## 5. Moduli Mobilje TV (`TvFurnitureConfig`, `TvBayItem`, `TvUpperBayItem`)
| Fusha | Tipi | Njësia / Vlerat e Lejuara | Kufijtë / Invariantet | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `kind` | `'tvFurniture'` | Diskriminator | Gjithmonë `'tvFurniture'` | `src/types/tvFurniture.ts` |
| `widthCm` | `number` | `cm` | `160 – 400 cm` (dhe `>= screenW + 20 cm`) | `src/types/tvFurniture.ts` |
| `heightCm` | `number` | `cm` | `200 – 300 cm` | `src/types/tvFurniture.ts` |
| `depthCm` | `number` | `cm` | `35 – 55 cm` (lowboard) | `src/types/tvFurniture.ts` |
| `lowboardHeightCm` | `number` | `cm` | `30 – 65 cm` (HDF `0.4 cm`, plint `0–15 cm`) | `src/types/tvFurniture.ts` |
| `tvScreenSizeInch` | `55 \| 65 \| 75` | `inch` | `123×71`, `145×83`, `168×96 cm` | `src/types/tvFurniture.ts` |
| `tvMountCenterYCm` | `number` | `cm` | Ergonomik `90–130 cm`; hapësirë minimalisht `+10 cm` mbi lowboard dhe `+8 cm` nën dollapët e sipërm | `src/services/tvFurnitureValidation.ts` |
| `lowboardBays` | `TvBayItem[]` | `Drawers`, `DropDownDoor`, `HingedDoors`, `OpenMediaShelf` | Shuma e gjerësive `=== widthCm` | `src/types/tvFurniture.ts` |
| `upperBays` | `TvUpperBayItem[]` | `ClosedCabinet`, `GlassVitrine`, `OpenShelf` | Aktive kur `hasUpperCabinets === true`, thellësia `25–45 cm` | `src/types/tvFurniture.ts` |

## 6. Skema e Unifikuar `ProjectDocument` (`1:N`) `[IMPLEMENTED v2.9.0]`
- **Statusi:** Implementuar plotësisht në `src/types/projectDocument.ts` (`3dpanel.project.v3`, `3dpanel.project.build.v1`), `src/services/projectDocumentStorage.ts` (IndexedDB `3dpanel_projects_db` me fallback `localStorage` dhe migrim `importActiveWorkspacesToProjectDocument`), dhe `src/services/projectBuildRequest.ts` (`cm → mm`, `(xMm, -zMm, yMm)`, $\det = +1$), duke ruajtur 100% përputhshmërinë prapa të `localStorage` për secilin vertikal.
- **Strukturat Kryesore:** `ProjectScenePlacement` (`xMm`, `yMm`, `zMm`, `rotationDeg`), `MaxCoordinatesMm` (`determinant: 1`), `PlacedModule<T>`, `ProjectDocument` (`kitchens`, `wardrobes`, `hallways`, `tvFurnitures`, `linkageDoors`), `BuildProjectPayload`.

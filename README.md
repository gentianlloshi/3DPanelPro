# 3DPanel — Konfigurator Modular 2D/3D (Kuzhina, Dollapë, Korridor, Mobilje TV & Dyer me Xhep)

Aplikacion React + TypeScript + Vite me vizualizim 2D (SVG + eksport vektorial PDF), 3D (Three.js + eksport PNG transparent), llogaritje të listës së prerjeve/komponentëve (BOM CSV/PDF), validim prodhimi dhe integrim me 3ds Max 2024 përmes urës WebView2 (`3dpanel.msg.v2`), MAXScript-it dhe kontratës `SolvedLinkageSpec` (`3dpanel.linkage.spec.v1`).

## Menaxheri i Paketave

Projekti përdor **Bun** (`bun.lock` është lockfile-i zyrtar i repos), dhe mban përputhshmëri të pastër edhe me `npm install`.

## Komandat Kryesore

```bash
# Instalimi i varësive
bun install

# Nisja e serverit të zhvillimit (porti 3000)
npm run dev

# Verifikimi i tipeve (TypeScript)
npm run typecheck

# Ekzekutimi i testeve (Vitest + JSDOM)
npm test

# Ndërtimi për prodhim (Vite build)
npm run build

# Pastrimi i direktorisë së ndërtimit
npm run clean
```

## Struktura e Projektit

- `src/config/` — Konstantet fizike (`rules.json`) dhe katalogu modular `3dpanel.catalog.v2` (`catalog.json`, `2026.11.1`, 18 `BaseModuleType` përfshirë qoshet CNC dhe tërheqësit).
- `src/types/` — Tipet, konstantet e prodhimit dhe modelet e të dhënave për kuzhinën, dollapët, garderobën e korridorit, `tvFurniture.ts` (`Mobilje TV`), `linkageDoor.ts` (`SolvedLinkageSpec`), `projectDocument.ts` (`ProjectDocument 1:N` & `BUILD_PROJECT`), `cutList.ts` dhe `nesting.ts`.
- `src/services/` — Validimi, gjenerimi i pjesëve CNC/prerjeve (`partSpecGenerator`, `tvFurnitureBom`), `kitchenAutoFill.ts`, `sheetNestingEngine.ts`, `panelLabelPdf.ts`, `bomVectorPdf.ts`, `linkageDoorSolver.ts`, `schematicViewport.ts`, ruajtja e unifikuar IndexedDB (`projectDocumentStorage.ts`), adapteri `cm→mm`/`Y-up→Z-up` (`projectBuildRequest.ts`), eksportet vektoriale PDF dhe ura `maxBridge.ts` (`BUILD_PROJECT`).
- `src/components/` — Komponentët e ndërfaqes, pamjet 2D/3D (`SchematicView`, `ThreePerspectiveView`, `PreviewMode3D`), `bom/NestingViewer.tsx`, `project/ProjectDocumentModal.tsx`, si dhe hapësirat e punës (`wardrobe/`, `hallway/`, `tvFurniture/`, `linkageDoor/`).
- `src/hooks/` & `src/utils/` — Hooks React (historia, ruajtja, ura, WebGL guard) dhe ndihmësit WebGL (`webglUtils.ts`, `webglImageExport.ts`, `threeEdgedFaces.ts`).
- `tests/` — Testet e integrimit, paritetit, stabilitetit, `nesting`, `labelsAndPdf`, `autoFill`, `tvFurniture`, `projectDocument`, `linkageDoor`, `kitchenCorner`, `uiComponents` dhe kontratës së urës (`vitest`, **266 teste në 19 skedarë**).
- `docs/reference/` & `docs/archive/` — Asete referuese dhe dokumente historike të arkivuara.

## Dokumentacioni Zyrtar (SSOT · v2.13.0)

Burimi i vetëm i së vërtetës për arkitekturën, standardet e prodhimit, protokollin e urës dhe historikun e ndryshimeve gjendet në:
- [Indeksi i Kapitujve SSOT (`docs/ssot/README.md`)](./docs/ssot/README.md)
- [Dokumentacioni i Unifikuar SSOT (`docs/SSOT_UNIFIED.md`, gjeneruar me `npm run build:docs`)](./docs/SSOT_UNIFIED.md)
- [Regjistri i Ndryshimeve (`CHANGELOG.md`)](./CHANGELOG.md)
- [Regjistri i Defekteve (`bug-registry.md`)](./bug-registry.md)
- [Udhëzimet për Agjentët (`AGENTS.md`)](./AGENTS.md)
- [Regjistri Kryesor i Ndryshimeve (CHANGELOG)](./CHANGELOG.md)
- [Regjistri i Defekteve (Bug Registry)](./bug-registry.md)

# 04. Standardet dhe Konstantet e Prodhimit

Data: 2026-11-20 | Versioni: `v2.5.1` | Burimi: `src/config/rules.json`, `src/types/kitchen.ts`, `src/types/wardrobe.ts`, `src/types/hallway.ts`, `src/types/linkageDoor.ts`, `src/services/cad2dStandard.ts`

## Tabela e Plotë e Konstanteve nga `rules.json` dhe Konventat e Prodhimit

| Koncepte / Fusha | Vlera | Njësia | Burimi | Statusi |
| :--- | :--- | :--- | :--- | :--- |
| `schema` | `3dpanel.rules.v2` | string | `rules.json` | E konfirmuar |
| `catalogVersion` | `2026.11.1` | string | `rules.json` | E konfirmuar |
| `units` | `cm` | string | `rules.json` | E konfirmuar |
| `bomUnits` | `mm` | string | `rules.json` | E konfirmuar |
| `carcassThicknessCm` | 1.8 | cm | `rules.json` | E konfirmuar |
| `backThicknessCm` | 0.3 | cm | `rules.json` (Kuzhina = `3 mm`; Dollapi & Korridori = `4 mm` / `0.4 cm` në `wardrobe.ts`/`hallway.ts`; unifikuar me `getCadHdfThicknessCm`) | E konfirmuar |
| `doorThicknessCm` | 1.8 | cm | `rules.json` | E konfirmuar |
| `doorGapCm` | 0.2 | cm | `rules.json` | E konfirmuar |
| `baseDepthCm` | 56 | cm | `rules.json` | E konfirmuar |
| `wallDepthCm` | 35 | cm | `rules.json` | E konfirmuar |
| `tallDepthOptionsCm` | [56, 58] | cm[] | `rules.json` | E konfirmuar |
| `defaultTallDepthCm` | 58 | cm | `rules.json` | E konfirmuar |
| `tallOverallHeightCm` | 217.8 | cm | `rules.json` | E konfirmuar |
| `tallCarcassHeightCm` | 207.8 | cm | `rules.json` | E konfirmuar |
| `baseHeightCm` | 82 | cm | `rules.json` | E konfirmuar |
| `wallClearanceCm` | 60 | cm | `rules.json` | E konfirmuar |
| `ceiling.defaultHeightCm` | 260 | cm | `rules.json` | E konfirmuar |
| `ceiling.minHeightCm` | 220 | cm | `rules.json` | E konfirmuar |
| `ceiling.maxHeightCm` | 360 | cm | `rules.json` | E konfirmuar |
| `ceiling.topBoxGapCm` | 0.3 | cm | `rules.json` | E konfirmuar |
| `ceiling.minTopBoxHeightCm` | 20 | cm | `rules.json` | E konfirmuar |
| `plinth.defaultHeightCm` | 10 | cm | `rules.json` | E konfirmuar |
| `plinth.minHeightCm` | 0 | cm | `rules.json` | E konfirmuar |
| `plinth.maxHeightCm` | 30 | cm | `rules.json` | E konfirmuar |
| `plinth.setbackCm` | 5 | cm | `rules.json` | E konfirmuar |
| `worktop.frontOverhangCm` | 2 | cm | `rules.json` | E konfirmuar |
| `worktop.canonicalDepthCm` | 59.8 | cm | `rules.json` | E konfirmuar |
| `worktop.thicknessesCm` | [1.2, 2, 3.8, 6, 12] | cm[] | `rules.json` | E konfirmuar |
| `worktop.defaultThicknessCm` | 3.8 | cm | `rules.json` | E konfirmuar |
| `worktop.maxSlabLengthCm` | 360 | cm | `rules.json` | E konfirmuar |
| `worktop.seatingOverhangMinCm` | 25 | cm | `rules.json` | E konfirmuar |
| `worktop.seatingOverhangMaxCm` | 35 | cm | `rules.json` | E konfirmuar |
| `worktop.cutoutCornerRadiusMm` | 8 | mm | `rules.json` | E konfirmuar |
| `backsplash.defaultHeightCm` | 60 | cm | `rules.json` | E konfirmuar |
| `backsplash.minThicknessCm` | 1.2 | cm | `rules.json` | E konfirmuar |
| `backsplash.maxThicknessCm` | 2.0 | cm | `rules.json` | E konfirmuar |
| `backsplash.defaultThicknessCm` | 1.6 | cm | `rules.json` | E konfirmuar |
| `island.minLengthCm` | 120 | cm | `rules.json` | E konfirmuar |
| `island.maxLengthCm` | 360 | cm | `rules.json` | E konfirmuar |
| `island.minDepthCm` | 60 | cm | `rules.json` | E konfirmuar |
| `island.maxDepthCm` | 120 | cm | `rules.json` | E konfirmuar |
| `island.defaultDepthCm` | 100 | cm | `rules.json` | E konfirmuar |
| `island.walkwayWarningCm` | 90 | cm | `rules.json` | E konfirmuar |
| `island.walkwayErrorCm` | 75 | cm | `rules.json` | E konfirmuar |
| `cornice.minHeightCm` | 8 | cm | `rules.json` | E konfirmuar |
| `cornice.maxHeightCm` | 12 | cm | `rules.json` | E konfirmuar |
| `cornice.defaultHeightCm` | 10 | cm | `rules.json` | E konfirmuar |
| `edgeBandingMm.visible` | 2 | mm | `rules.json` | E konfirmuar |
| `edgeBandingMm.internal` | 0.4 | mm | `rules.json` | E konfirmuar |
| `edgeBandingMm.none` | 0 | mm | `rules.json` | E konfirmuar |
| `limits.maxModules` | 60 | numër | `rules.json` | E konfirmuar |
| `limits.maxIslands` | 8 | numër | `rules.json` | E konfirmuar |
| `limits.maxPayloadBytes` | 1048576 | bytes | `rules.json` | E konfirmuar |
| `limits.bridgeTimeoutMs` | 30000 | ms | `rules.json` | E konfirmuar |

## 2. Konstantet Fizike të Sistemit `Linkage Pocket Door` (`SYSTEM_CONSTANTS`)

| Konstantja | Vlera | Njësia | Përshkrimi | Burimi |
| :--- | :--- | :--- | :--- | :--- |
| `frameFaceWidth` | 20 | mm | Gjerësia ballore e profilit alumin 6063-T5 | `src/types/linkageDoor.ts` |
| `frameDepth` | 40 | mm | Trashësia e kanatit të aluminit | `src/types/linkageDoor.ts` |
| `interPanelGap` | 6 | mm | Hapësira mes kanateve (`trackPitch = 46 mm`) | `src/types/linkageDoor.ts` |
| `sidePocketClearance` | 10 | mm | Toleranca anësore majtas/djathtas brenda xhepit | `src/types/linkageDoor.ts` |
| `overlap` | 20 | mm | Mbivendosja mes kanateve të mbyllura | `src/types/linkageDoor.ts` |
| `pocketTuckClosed` | 30 | mm | Futja e kanatit të fundit brenda grykës së xhepit | `src/types/linkageDoor.ts` |
| `closingJambGap` | 10 | mm | Toleranca te kolona/muri pritës | `src/types/linkageDoor.ts` |
| `pocketBackBuffer` | 25 | mm | Hapësira në fund të xhepit për amortizator/gomë | `src/types/linkageDoor.ts` |
| `topTrackRecess` | 50 | mm | Lartësia e shinës së fshehur në tavan | `src/types/linkageDoor.ts` |
| `bottomWheelGap` | 12 | mm | Hapësira poshtë kanatit për rrotën anti-sway | `src/types/linkageDoor.ts` |
| `glassThickness` | 8 | mm | Xham i temperuar 8 mm | `src/types/linkageDoor.ts` |
| `minPanelWidth` / `maxPanelWidth` | 550 / 1050 | mm | Kufijtë strukturorë të kanatit | `src/types/linkageDoor.ts` |
| `coverDoorMinWidth` / `coverPocketWidth` / `dividerThickness` | 300 / 60 / 18 | mm | Parametrat e kanalit Pivot & Slide (Salice/Hawa) | `src/types/linkageDoor.ts` |

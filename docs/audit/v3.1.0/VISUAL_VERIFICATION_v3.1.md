# Verifikimi vizual v3.1.0

| Skenari | React | Autodesk 3ds Max 2024 |
|---|---|---|
| 1 · LRGX, çati e sheshtë dhe shkallë U | **PASS** — [Pamja React](./01_react_lrgx_ustair_roof2.png); 1000×800 cm, dy kate, mure transparente. | **PASS** — [Pamja Max](./01_3dsmax_lrgx_ustair_roof2.png); 31 objekte, 720 trekëndësha, `LRGX_TopSlab`, landing-et, shkallët dhe parmakët e pranishëm. |
| 2 · Kuzhina, OpenShelfBase LED, sirtarët 1+1+2 dhe RingPull | **PASS** — [Pamja React](./02_react_kitchen_v31_details.png); dyert e hapura dhe `PreviewMode3D`. | **PASS** — [Pamja Max](./02_3dsmax_kitchen_v31_details.png); 60 nyje gjithsej (root + 59 pjesë), LED niche 1, 6 doreza RingPull torus dhe tërheqje `[22, 18, 14, 10]` cm. Ndërtuar me `KitchenBuilder` nga `ThreeDPanel.Core.dll`. |
| 3 · Dollapi, kanata Arched/Shaker, VanityTable dhe LED raftesh | **PASS** — [Pamja React](./03_react_wardrobe_v31_details.png); kanata dekorative, sirtarë dhe rafte me LED. | **PASS** — [Pamja Max](./03_3dsmax_wardrobe_v31_details.png); 76 nyje (root + 75 pjesë) nga 4 module; 2 mesh-e `arched_frame`, 10 nënobjekte Shaker (8 elemente kornize + 2 panele), 2 doreza sirtarësh VanityTable dhe 5 LED skajesh rafti në qendrat `45.045/83.445/121.845/160.245/198.645 cm`. BBox-et reale të 24 pjesëve të karkasës/rafteve: `Z=0–240 cm`, 0 jashtë kufirit; doreza e kanatës ndjek të njëjtin pivot dhe kënd si kanata. Ndërtuar me `WardrobeBuilder` dhe `MaxScriptEmitter` nga `ThreeDPanel.Core.dll`. |
| 4 · Korridori, raftet e pjerrëta të këpucëve | **PASS** — [Pamja React](./04_react_hallway_tilted_shelves.png); 4 rafte dhe dyer të hapura. | **PASS** — [Pamja Max](./04_3dsmax_hallway_tilted_shelves.png); 22 nyje (root + 21 pjesë), 4 rafte `HRW_*RaftKepucesh_*`; transformi real jep `+13.751°` në boshtin X (`rotationXRad=0.24`), verifikuar nga matrica. Ndërtuar me `HallwayBuilder` nga `ThreeDPanel.Core.dll`. |

## Metoda dhe kufizime

- Të tetë pamjet janë ruajtur në këtë dosje. Pamjet React janë kapjet e konfigurimeve me `capture_viewport`; pamjet Max 2–4 janë kapur pas ndërtimit në Autodesk 3ds Max 2024 nga payload-et JSON të serializer-ëve TypeScript.
- Ndërtimet 2–4 thirrën `KitchenBuilder`, `WardrobeBuilder` dhe `HallwayBuilder`, pastaj `MaxScriptEmitter`, nga DLL-ja e rindërtuar `ThreeDPanel.Core.dll`. Verifikimet lexuan nyjet, emrat dhe transformet e skenës Max; nuk pretendohet sinkronizim përmes hostit WebView2.
- Për Wardrobe, koordinata Z e primitives `box` është baza e panelit; `WardrobeBuilder` ruan `z` si bazë dhe përdor qendrën vetëm për mesh-et Arched me kulme lokale të përqendruara. Verifikimi në Max konfirmoi `Plinth Z=0`, kapakun e sipërm deri në `Z=240 cm` dhe asnjë pjesë karkase/rafti jashtë këtij intervali.
- RingPull-et verifikohen si gjeometri torus dhe raftet LED si pjesë skene. `MaxScriptEmitter` cakton `StandardMaterial`; këto prova nuk certifikojnë shader PBR fizik ose emetim/renderim fotometrik.
- Skenari 4 verifikon shenjën dhe madhësinë nga matrica e transformimit (`row2.y=0.971338`, `row2.z=0.237703`); leximi Euler i Max mund ta shfaqë këndin me shenjë të kundërt, ndaj raporti përdor këndin e nxjerrë nga matrica.

## Verifikimet e projektit

- `npm run build:docs` — PASS (20 kapituj).
- `npx tsc --noEmit` — PASS.
- `npx vitest run` — PASS, 32 files / 413 tests.
- `npm run build` — PASS; Vite shfaqi paralajmërimet ekzistuese për `__dirname` dhe madhësinë e bundle-it.

# Verifikimi vizual v3.1.0

> **Statusi i ndryshimeve `f751a5b` (2026-12-02): NOT VERIFIED në 3ds Max.** Në këtë sesion, `3dsmax-mcp-list_max_instances` ktheu zero instanca dhe `get_selected_max_instance` raportoi `available=false`; `select_max_instance(pid=3520)` gjithashtu raportoi se PID-ja nuk ishte e disponueshme. Procesi `3dsmax.exe` me PID `3520` ekziston dhe dëgjuesi TCP `127.0.0.1:47635` (PID `25428`, `node.exe`) është aktiv, por mjetet e zbuluara në këtë sesion nuk arritën ta lidhin Max-in përmes atij dëgjuesi. `get_bridge_status` dhe `query_scene(action="overview")` dështuan me `BRIDGE_DOWN` për `127.0.0.1:8765`; portat `8765`/`8766` nuk po dëgjonin. Prandaj nuk u morën të dhëna të skenës dhe nuk u kapën pamje të reja. `03_3dsmax_wardrobe_v31_details.png` është skedar ekzistues nga auditimi i mëparshëm, jo provë për `f751a5b`; `05_bridge_connected_build_button.png` nuk u krijua. Rezultatet historike më poshtë nuk certifikojnë commit-in e ri.

| Skenari | React | Autodesk 3ds Max 2024 |
|---|---|---|
| 1 · LRGX, çati e sheshtë dhe shkallë U | **PASS** — [Pamja React](./01_react_lrgx_ustair_roof2.png); 1000×800 cm, dy kate, mure transparente. | **PASS** — [Pamja Max](./01_3dsmax_lrgx_ustair_roof2.png); 31 objekte, 720 trekëndësha, `LRGX_TopSlab`, landing-et, shkallët dhe parmakët e pranishëm. |
| 2 · Kuzhina, OpenShelfBase LED, sirtarët 1+1+2 dhe RingPull | **PASS** — [Pamja React](./02_react_kitchen_v31_details.png); dyert e hapura dhe `PreviewMode3D`. | **PASS** — [Pamja Max](./02_3dsmax_kitchen_v31_details.png); 60 nyje gjithsej (root + 59 pjesë), LED niche 1, 6 doreza RingPull torus dhe tërheqje `[22, 18, 14, 10]` cm. Ndërtuar me `KitchenBuilder` nga `ThreeDPanel.Core.dll`. |
| 3 · Dollapi, kanata Arched/Shaker, VanityTable dhe LED raftesh | **Historike, jo e verifikuar për `f751a5b`** — [Pamja React](./03_react_wardrobe_v31_details.png) është nga auditimi i mëparshëm. | **NOT VERIFIED për `f751a5b`** — [Pamja ekzistuese](./03_3dsmax_wardrobe_v31_details.png) dhe rezultatet e mëparshme më poshtë nuk janë kapur/konfirmuar kundrejt ndryshimeve të reja. Nuk u mor kapje live; pamja e re e kërkuar nuk u krijua. |
| 4 · Korridori, raftet e pjerrëta të këpucëve | **PASS** — [Pamja React](./04_react_hallway_tilted_shelves.png); 4 rafte dhe dyer të hapura. | **PASS** — [Pamja Max](./04_3dsmax_hallway_tilted_shelves.png); 22 nyje (root + 21 pjesë), 4 rafte `HRW_*RaftKepucesh_*`; transformi real jep `+13.751°` në boshtin X (`rotationXRad=0.24`), verifikuar nga matrica. Ndërtuar me `HallwayBuilder` nga `ThreeDPanel.Core.dll`. |

## Metoda dhe kufizime të auditimit të mëparshëm

- Tetë pamjet ekzistuese në këtë dosje janë artefakte të auditimit të mëparshëm. Pamjet React janë kapjet e konfigurimeve me `capture_viewport`; pamjet Max 2–4 janë kapur pas ndërtimit në Autodesk 3ds Max 2024 nga payload-et JSON të serializer-ëve TypeScript. Ato nuk janë prova të ndryshimeve në `f751a5b`.
- Ndërtimet 2–4 thirrën `KitchenBuilder`, `WardrobeBuilder` dhe `HallwayBuilder`, pastaj `MaxScriptEmitter`, nga DLL-ja e rindërtuar `ThreeDPanel.Core.dll`. Verifikimet lexuan nyjet, emrat dhe transformet e skenës Max; nuk pretendohet sinkronizim përmes hostit WebView2.
- Për Wardrobe, koordinata Z e primitives `box` është baza e panelit; `WardrobeBuilder` ruan `z` si bazë dhe përdor qendrën vetëm për mesh-et Arched me kulme lokale të përqendruara. Verifikimi në Max konfirmoi `Plinth Z=0`, kapakun e sipërm deri në `Z=240 cm` dhe asnjë pjesë karkase/rafti jashtë këtij intervali.
- RingPull-et verifikohen si gjeometri torus dhe raftet LED si pjesë skene. `MaxScriptEmitter` cakton `StandardMaterial`; këto prova nuk certifikojnë shader PBR fizik ose emetim/renderim fotometrik.
- Skenari 4 verifikon shenjën dhe madhësinë nga matrica e transformimit (`row2.y=0.971338`, `row2.z=0.237703`); leximi Euler i Max mund ta shfaqë këndin me shenjë të kundërt, ndaj raporti përdor këndin e nxjerrë nga matrica.

## Verifikimet e projektit

Rezultatet e mëposhtme janë nga auditimi i mëparshëm; nuk u përsëritën për `f751a5b`.

- `npm run build:docs` — PASS (20 kapituj).
- `npx tsc --noEmit` — PASS.
- `npx vitest run` — PASS, 32 files / 413 tests.
- `npm run build` — PASS; Vite shfaqi paralajmërimet ekzistuese për `__dirname` dhe madhësinë e bundle-it.

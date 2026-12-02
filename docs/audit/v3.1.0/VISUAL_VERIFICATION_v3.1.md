# Verifikimi vizual v3.1.0

> **Statusi i ndryshimeve `f751a5b` (2026-12-02): VERIFIED në Autodesk 3ds Max 2024.1.** Verifikimi live u krye me Max Ultra MCP 1.6.0 në portën `47635`, në instancën aktive të `3dsmax.exe`. `ThreeDPanel.Core.dll` u ngarkua nga build-i `Release` me MVID `59080ef5-52f2-45c4-b6a9-ceb81ff8507a`; skena u rindërtua nga `03_wardrobe_payload.json`, u mat në Max dhe u ruajt te `03_wardrobe_v31.max`. Pamja e re është `03_3dsmax_wardrobe_v31_details.png`.

| Skenari | React | Autodesk 3ds Max 2024 |
|---|---|---|
| 1 · LRGX, çati e sheshtë dhe shkallë U | **PASS** — [Pamja React](./01_react_lrgx_ustair_roof2.png); 1000×800 cm, dy kate, mure transparente. | **PASS** — [Pamja Max](./01_3dsmax_lrgx_ustair_roof2.png); 31 objekte, 720 trekëndësha, `LRGX_TopSlab`, landing-et, shkallët dhe parmakët e pranishëm. |
| 2 · Kuzhina, OpenShelfBase LED, sirtarët 1+1+2 dhe RingPull | **PASS** — [Pamja React](./02_react_kitchen_v31_details.png); dyert e hapura dhe `PreviewMode3D`. | **PASS** — [Pamja Max](./02_3dsmax_kitchen_v31_details.png); 60 nyje gjithsej (root + 59 pjesë), LED niche 1, 6 doreza RingPull torus dhe tërheqje `[22, 18, 14, 10]` cm. Ndërtuar me `KitchenBuilder` nga `ThreeDPanel.Core.dll`. |
| 3 · Dollapi, kanata Arched/Shaker, VanityTable dhe LED raftesh | **PASS** — [Pamja React](./03_react_wardrobe_v31_details.png). | **PASS LIVE** — [Pamja Max](./03_3dsmax_wardrobe_v31_details.png) dhe [skena Max](./03_wardrobe_v31.max). Dy korniza `WRD_A_1_Kanata_*_KornizeArched`, secila `Editable_Poly` me 108 kulme, 108 faqe katërkëndore, `0` open edges dhe `0` faqe jo-quad; këndet e kanatave/kornizave janë `−75.6°` dhe `+75.6°`, me reliev ballor `0.5 cm`. Të 8 dorezat e kanatave të hapura kanë të njëjtin orientim me kanatën (`axisAlignment=1.0`) dhe ndodhen në faqen e jashtme. Pasqyra është `Cylinder` me unazë `Torus`; stoli ka sedilje cilindrike dhe 4 këmbë cilindrike. Strukturat dhe raftet janë brenda `Z=0–240 cm`, pa pjesë jashtë intervalit. |
| 4 · Korridori, raftet e pjerrëta të këpucëve | **PASS** — [Pamja React](./04_react_hallway_tilted_shelves.png); 4 rafte dhe dyer të hapura. | **PASS** — [Pamja Max](./04_3dsmax_hallway_tilted_shelves.png); 22 nyje (root + 21 pjesë), 4 rafte `HRW_*RaftKepucesh_*`; transformi real jep `+13.751°` në boshtin X (`rotationXRad=0.24`), verifikuar nga matrica. Ndërtuar me `HallwayBuilder` nga `ThreeDPanel.Core.dll`. |

## Verifikimi live i dollapit

- Max Ultra MCP gjeti dhe përzgjodhi në mënyrë eksplicite instancën e vetme të Autodesk 3ds Max 2024.1; health-check konfirmoi ekzekutim në main thread.
- Procesi kishte fillimisht një assembly të vjetër `Debug`. Build-i aktual `Release` u ngarkua nga bytes dhe MVID-i `59080ef5-52f2-45c4-b6a9-ceb81ff8507a` u lexua brenda Max-it para rindërtimit.
- `WardrobeReader`, `WardrobeBuilder` dhe `MaxScriptEmitter` përpunuan payload-in e auditimit. Emitter-i zëvendësoi vetëm objektet me të njëjtin `3DP_ProjectId`; rezultati ishte root + 80 pjesë (`81` objekte gjithsej).
- Kornizat Arched janë volume perimetrale të mbyllura: `108` quads, `0` open edges, `0` trekëndësha/faqe jo-quad. Qendra është `1.15 cm` përpara panelit dhe faqja e jashtme krijon reliev `0.5 cm`; kjo i vendos kornizat në faqen e jashtme, jo në shpinën e kanatave të hapura.
- Të 8 dorezat kanë transform të njëjtë me kanatat përkatëse (`axisAlignment=1.0`) dhe offset ballor të matur `1.9 cm` ose `2.4 cm`, sipas tipit të panelit.
- Pasqyra është disk `Cylinder` dhe rrethohet nga `Torus`; stoli përbëhet nga një sedilje `Cylinder` dhe katër këmbë `Cylinder`.
- Bounding-box-et botërore të karkasës, ndarëseve dhe rafteve japin saktësisht `Zmin=0 cm` dhe `Zmax=240 cm`; numri i pjesëve jashtë intervalit është `0`.

## Verifikimi i urës dhe butonit “Ndërto në 3ds Max”

- Pas restart-it të kontrolluar të Max-it, hosti u ngarkua me `ThreeDPanel.Host` MVID `e5c2c85a-078d-436b-9dd8-0d2b2c4eccf2` dhe `ThreeDPanel.Core` MVID `59080ef5-52f2-45c4-b6a9-ceb81ff8507a`. `WebViewHost.BuildId` raportoi të njëjtin çift MVID-esh.
- Max Ultra MCP 1.6.0 ishte aktiv në portën `47635`; hosti hapi urën lokale WebSocket `ws://127.0.0.1:8766/bridge` për klientin browser/WebView2.
- **VERIFIED — test manual i përdoruesit:** në dritaren WebView2 `3DPanel — Kuzhina Modulare · Max 2024`, banner-i `DEMO` u zhduk dhe butoni u shfaq si `Ndërto në 3ds Max Ctrl+↵`. Klikimi i butonit ndërtoi realisht kuzhinën me ishull në skenën aktive të Autodesk 3ds Max 2024.
- `05_bridge_connected_build_button.png` **nuk u krijua**. Raporti nuk pretendon provë screenshot-i për testin e UI-së; statusi i UI-së bazohet në konfirmimin manual të përdoruesit dhe dallohet qartë nga matjet e marra automatikisht në skenën Max.

## Metoda dhe kufizime

- Pamjet dhe skenat e auditimit janë artefakte kontrolli; matjet numerike të dollapit më sipër u lexuan nga skena live e rindërtuar, jo nga rasteri.
- Koordinata Z e primitives `box` është baza e panelit. `WardrobeBuilder` përdor qendrën vetëm për mesh-et Arched me kulme lokale të qendruara.
- `MaxScriptEmitter` cakton `StandardMaterial`; provat e gjeometrisë nuk certifikojnë shader PBR fizik ose emetim/renderim fotometrik.
- Verifikimi i UI-së është test manual i konfirmuar nga përdoruesi. Nuk u fabrikua dhe nuk u zëvendësua me screenshot një provë që nuk ekziston.

## Verifikimet e projektit

Rezultatet finale të këtij turi:

- `npm run build:docs` — **PASS**; `docs/SSOT_UNIFIED.md` u rigjenerua nga 20 kapituj.
- `npx tsc --noEmit` — **PASS**, 0 gabime.
- `npx vitest run` — **PASS**, 32 skedarë / 414 teste.
- `npm run build` — **PASS**; Vite shfaqi vetëm paralajmërimet ekzistuese për `__dirname` dhe madhësinë e bundle-it.
- `dotnet test integrations/3dsmax/tests/ThreeDPanel.Core.Tests/ThreeDPanel.Core.Tests.csproj -c Release -m:1` — **PASS**, 177/177 teste.
- Transporti lokal i Max-it çaktivizohet kur `import.meta.env.MODE === 'test'`, që testet JSDOM të mos hapin lidhje reale WebSocket me portën live `8766`.
- `KitchenParityTests` krahason përmbledhjen strukturore fushë-për-fushë, jo rendin jo-determinist të fushave në JSON.

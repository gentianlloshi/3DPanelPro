# Udhëzues Teknik — Ndryshimet e Sotme (React/Vite) dhe Integrimi C# + MAXScript për 3ds Max 2024

Ky dokument përmbledh në detaje:
1. **Të gjitha ndryshimet e realizuara në Frontend (React + Vite + TypeScript + Three.js)** për të tre modulet (**Kuzhina**, **Dollap Dhome Gjumi**, **Garderobë Korridori**).
2. **Çfarë duhet implementuar/përditësuar në Host-in C# (WebView2)** dhe në **MAXScript (3ds Max 2024)** për të transferuar, validuar dhe ndërtuar saktë në 3D të gjitha modulet, materialet, ndriçimin, stilet e kanatave, dorezat dhe konfigurimet në Formë `L`/`U`.

> **Shënim mbi skop-in:** Ky repository përmban kodin frontend React/Vite. Kodi C# i host-it WebView2 dhe skriptet `.ms` të 3ds Max 2024 ndodhen në projektin tuaj të 3ds Max Plugin dhe duhen përditësuar sipas specifikimit më poshtë.

---

## PJESA 1: Ndryshimet e Sotme në Frontend (React + Vite + TypeScript)

### 1.1. Ekrani Kryesor (Home Launcher) & Navigimi
- **Skedari:** `/src/components/ModuleLauncherHome.tsx` & `/src/App.tsx`
- **Çfarë u ndërtua:**
  - Kur hapet aplikacioni, shfaqet ekrani fillestar (**Home**) me **3 karta/butona kryesorë** me skema SVG dhe gjendje aktive:
    1. **Kuzhina** (`id: 'kitchen'` — Specifikimi v2)
    2. **Dollap** (`id: 'wardrobe'` — Specifikimi v1)
    3. **Garderobë Korridori** (`id: 'hallway'` — Specifikimi v1)
  - Secili modul ka butonin **Home** në krye të Header-it për t'u rikthyer në ekranin e zgjedhjes pa humbur punën (ruajtje automatike në `localStorage`).

---

### 1.2. Moduli 1: Kuzhina (`kitchen`)
- **Kontrolli Ergonomik në `ModuleInspector.tsx`:**
  - Paralajmërim ergonomik kur distanca midis lavamanit (`SinkUnit`) dhe pjatës së gatimit (`CooktopUnit`) është `< 60 cm`.
- **Ndriçimi i Kabineteve (`Cabinet Lighting` / `hasLedStrip`):**
  - Shtuar kontroll toggle në `/src/components/ModuleInspector.tsx` që përditëson pronën `hasLedStrip` të modulit të zgjedhur dhe shfaq statusin aktiv (`LED aktiv`) si në UI ashtu edhe në BOM (`FixtureSpec` me `typeId: 'LED'`).
- **Udhëzuesi i Montimit (`Assembly Instructions`):**
  - Shtuar butoni/skeda **`Assembly Instructions`** në `/src/components/BomModal.tsx` dhe komponenti `/src/components/AssemblyPreview3D.tsx`, i cili gjeneron një pamje vizuale 3D SVG interaktive se si bashkohen pjesët e modulit të zgjedhur.
- **Pamjet 2D Ballore & Anësore për L / U:**
  - Përmirësime në `/src/components/SchematicView.tsx` dhe `/src/components/SideSectionView.tsx` për të shfaqur të gjithë krahët (`A`, `B`, `C`) me përmasat e sakta.
- **Stilet e Kanatave & Dorezat:**
  - Mbështetje e plotë 2D/3D për `DoorStyle` (`Flat`, `Shaker`, `Slatted`, `Classic`, `FramedGlass`, `Fluted`) dhe `HandleType` (`None`, `LinearBar`, `ProfileIncaso`, `GolaProfile`, `Knob`, `FingerPull`).
- **Preset-et & Preset-et Custom (`K01–K08` + Custom):**
  - `/src/components/Header.tsx`, `/src/services/projectStorage.ts`, `/src/App.tsx`:
    - Tregues vizual **`Zgjedhur`** (`✓`) dhe `aria-pressed="true"` për preset-in aktiv.
    - Ruajtje, ngarkim dhe fshirje e **Preset-eve Custom** nga përdoruesi (`KITCHEN_CUSTOM_PRESETS_KEY = '3dpanel.kitchen.customPresets.v1'`).

---

### 1.3. Moduli 2: Dollap Dhome Gjumi (`Wardrobe v1`)
- **Skedarët kryesorë:**
  - Tipet & standardet: `/src/types/wardrobe.ts` (`WARDROBE_PRODUCTION_STANDARDS`, `WARDROBE_MODULE_METAS`)
  - Preset-et: `/src/config/wardrobePresets.ts`
  - Validimi & Auto-Fix: `/src/services/wardrobeValidation.ts`
  - BOM & Assembly: `/src/services/wardrobeBom.ts`
  - Ruajtja & Custom Presets: `/src/services/wardrobeStorage.ts` (`WARDROBE_STORAGE_KEY = '3dpanel.wardrobe.v1'`, `WARDROBE_CUSTOM_PRESETS_KEY = '3dpanel.wardrobe.customPresets.v1'`)
  - Ngarkesa e Bridge: `/src/services/wardrobePayload.ts` (`schema: '3dpanel.wardrobe.v1'`)
  - UI & Pamjet 2D/3D: `/src/components/wardrobe/*` (`WardrobeWorkspace.tsx`, `WardrobeHeader.tsx`, `WardrobeThreeView.tsx`, `WardrobeSchematicView.tsx`, `WardrobeInspector.tsx`, `WardrobeBomModal.tsx`, `WardrobeTimeline.tsx`)
- **Veçoritë & rregullimet kryesore:**
  - Sistemet e dyerve: `Hinged` (me mentesha), `Sliding` (rrëshqitëse me mbivendosje `3 cm` dhe 2 shina), `Open` (pa dyer).
  - Të 5 stilet e kanatave në 2D & 3D: `Flat`, `Shaker`, `Slatted`, `Glass`, `Mirror` (`Mirror_Reflective`).
  - Të 6 llojet e dorezave në 2D & 3D: `LinearBar`, `ProfileIncaso`, `GolaProfile`, `Knob`, `FingerPull`, `None`.
  - Redaktor i zonave të brendshme (`HangLong`, `HangShort`, `HangDouble`, `Shelves`, `Drawers`, `ShoeRack`, `Empty`), ndarës vertikalë, `TopBox` (`20–60 cm`), `hasLedStrip` + `ledSensor`.
  - Llogaritja e BOM-it me **Kanto 2mm** (për brinjët e dukshme) dhe **Kanto 0.4mm** (për brinjët e brendshme), shpinë HDF `4mm` me kanal `4×8mm` dhe mekanizma (System 32).
  - **Butoni `Fix` në Validim/Ergonomi:** Kur lartësia e shufrës së varëses tejkalon `190 cm` (ose thellësia e dyerve rrëshqitëse është `< 45 cm`, ose ka konflikt tjetër), shfaqet butoni me një klikim **`Fix: ...`** që e ul/rregullon automatikisht vlerën.
  - **Preset-et & Custom Presets:** Highlight `Zgjedhur` + ruajtje/ngarkim/fshirje e preset-eve të përdoruesit në `localStorage`.

---

### 1.4. Moduli 3: Garderobë Korridori (`Hallway v1`)
- **Skedarët kryesorë:**
  - Tipet & standardet: `/src/types/hallway.ts` (`HALLWAY_PRODUCTION_STANDARDS`, `HALLWAY_MODULE_METAS`)
  - Preset-et: `/src/config/hallwayPresets.ts`
  - Validimi & Auto-Fix: `/src/services/hallwayValidation.ts`
  - BOM: `/src/services/hallwayBom.ts`
  - Ruajtja & Custom Presets: `/src/services/hallwayStorage.ts` (`HALLWAY_STORAGE_KEY = '3dpanel.hallway.v1'`, `HALLWAY_CUSTOM_PRESETS_KEY = '3dpanel.hallway.customPresets.v1'`)
  - Ngarkesa e Bridge: `/src/services/hallwayPayload.ts` (`schema: '3dpanel.hallway.v1'`)
  - UI & Pamjet 2D/3D: `/src/components/hallway/*` (`HallwayWorkspace.tsx`, `HallwayHeader.tsx`, `HallwayThreeView.tsx`, `HallwaySchematicView.tsx`, `HallwayInspector.tsx`, `HallwayBomModal.tsx`, `HallwayTimeline.tsx`)
- **Veçoritë & rregullimet kryesore:**
  - 7 tipe modulesh: `TallCloset`, `BenchWithCoatRack`, `ShoeCabinet`, `MirrorPanel`, `SlattedCoatPanel`, `OpenNiche`, `TopBridge`.
  - Elementet specifike të korridorit: stol ergonomik `40–50 cm` me jastëk (`AnthraciteFabric`, `WarmBeigeLinen`, `CognacLeather`, `SageVelvet`), panel me brinjë (`slatWidthCm: 2.5`, `slatGapCm: 2.5`), grepa metalikë (`hookCount`), rafte të pjerrëta këpucësh (`shoeShelfCount`), sirtar çelësash (`drawerCount`), pasqyrë e plotë (`hasMirror`), shufër varëse (`hasHangingRod`, automatikisht tërthore/pull-out kur `depthCm < 48`), `TopBox` dhe `hasLedStrip`.
  - **Rregullimet vizuale 2D & 3D të verifikuara:**
    - Korniza e selektimit në 3D (`Box3Helper`) u korrigjua me kufij lokalë rreth grupit të modulit (pa dalë në koordinata të tjera).
    - `MirrorPanel` ka parazgjedhur `shelfCount: 0` (pa rafte që presin pasqyrën).
    - **Forma `L` (`LShape`) pa shkëputje:** Krahu B pozicionohet fiks në kënd (`xStart = -totalWidth/2`, `zCornerStart = zBack + maxDepthA`) dhe rrotullohet `+90°` (`+Math.PI / 2`), si në skenën 3D ashtu edhe në *Pamja nga Lart (2D)*.
  - **Butoni `Fix` & lista e plotë e paralajmërimeve (`+N të tjera`):** Klikimi mbi shiritin e gabimeve/paralajmërimeve hap të gjitha njoftimet me butona **`Fix`** (p.sh. ndryshimi i thellësisë në `48 cm` për shufër gjatësore, rregullimi i lartësisë së murit/dhomës/stolit, ose `TopBox`).
  - **Preset-et & Custom Presets:** Highlight `Zgjedhur` + ruajtje/ngarkim/fshirje në `localStorage`.

---

## PJESA 2: Çfarë Duhet Bërë në C# (WebView2 Host për 3ds Max 2024)

Protokolli i komunikimit midis WebApp-it dhe 3ds Max 2024 përdor **WebView2** (`window.chrome.webview.postMessage`) me skemën **`3dpanel.msg.v2`** (kërkesë) dhe **`3dpanel.res.v2`** (përgjigje), të përcaktuar në `/src/services/maxBridge.ts`.

### 2.1. Kontrata e Mesazheve (Envelope v2)
Çdo mesazh që vjen nga React ka këtë format JSON:
```json
{
  "schema": "3dpanel.msg.v2",
  "requestId": "uuid-v4",
  "action": "BUILD_KITCHEN | BUILD_WARDROBE | BUILD_HALLWAY | VALIDATE_KITCHEN | EXPORT_BOM | HELLO | CANCEL",
  "sentAt": "2026-11-14T10:00:00.000Z",
  "origin": "3dpanel.local",
  "payload": { ... }
}
```

Host-i C# **duhet** të kthejë përgjigje me këtë strukturë:
```json
{
  "schema": "3dpanel.res.v2",
  "requestId": "same-requestId",
  "state": "RECEIVED | ACCEPTED | BUILDING | DONE | FAILED | REJECTED",
  "progress": 100,
  "result": {
    "rootGuid": "projectId",
    "moduleCount": 3,
    "partCount": 42
  }
}
```

### 2.2. Pikat Kritike që Duhen Implementuar në C#

1. **Verifikimi i Origjinës, Skemës dhe Idempotencës:**
   - Refuzo mesazhet nëse `schema != "3dpanel.msg.v2"` (`REJECTED` / `SCHEMA_MISMATCH`).
   - Nëse vjen `origin` dhe nuk është `"3dpanel.local"`, refuzo me `ORIGIN_REJECTED`.
   - Ruaj një `ConcurrentDictionary<string, BridgeResponse>` me `requestId`: nëse vjen i njëjti `requestId` përsëri, kthe përgjigjen e ruajtur pa e rindërtuar skenën dy herë.

2. **Mbështetja për të gjitha Action-et (`Dispatcher`):**
   - `HELLO`: Kthen `hostVersion`, `catalogVersion: "2026.11.1"`, `units: "cm"`, `maxVersion: "3ds Max 2024"`.
   - `VALIDATE_KITCHEN`: Validon pa ndërtuar skenë.
   - `EXPORT_BOM`: **Kurrë mos ndërto skenë 3D!** Vetëm eksporto CSV/XLSX dhe kthe `{ "sceneBuilt": false }`.
   - `BUILD_KITCHEN`: Ndërton kuzhinën (përfshirë `hasLedStrip`, stilet e reja, ishujt, `TopBox`, kornishat).
   - `BUILD_WARDROBE` **(E RE)**: Pranon `WardrobeBuildPayload` (`schema: "3dpanel.wardrobe.v1"`).
   - `BUILD_HALLWAY` **(E RE)**: Pranon `HallwayBuildPayload` (`schema: "3dpanel.hallway.v1"`).
   - `CANCEL`: Ndërpret ndërtimin aktiv.

3. **Kujdes me `result.partCount` për Dollapin dhe Garderobën!**
   - Në frontend (`WardrobeWorkspace.tsx` dhe `HallwayWorkspace.tsx`), pas ndërtimit kontrollohet që `result.partCount === payload.bomTotalPieceCount`.
   - Prandaj C# duhet të kthejë `partCount = payload.bomTotalPieceCount` (ose numrin real të pjesëve të krijuara që përputhet me BOM) dhe `moduleCount = config.modulesA.Length + config.modulesB.Length (+ modulesC.Length)`.

4. **Folder i Përhershëm për `localStorage` (Preset-et Custom të mos humbasin!):**
   - Të gjitha **Preset-et Custom** (`3dpanel.kitchen.customPresets.v1`, `3dpanel.wardrobe.customPresets.v1`, `3dpanel.hallway.customPresets.v1`) dhe ruajtja automatike përdorin `window.localStorage` të WebView2.
   - Në C#, kur inicializoni WebView2, **duhet** të përcaktoni një `userDataFolder` të përhershëm:
     ```csharp
     string userDataDir = Path.Combine(
         Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
         "3DPanel",
         "WebView2Cache"
     );
     var env = await CoreWebView2Environment.CreateAsync(null, userDataDir);
     await webView.EnsureCoreWebView2Async(env);
     ```
   - Po ashtu, maponi një hostname virtual lokal `3dpanel.local` drejt folder-it `dist/` të build-it Vite, në mënyrë që origjina të jetë gjithmonë `https://3dpanel.local` (përputhet me `EXPECTED_ORIGIN` dhe mban `localStorage` të pandryshuar):
     ```csharp
     webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
         "3dpanel.local",
         distFolderPath,
         CoreWebView2HostResourceAccessKind.Allow
     );
     ```

5. **Ekzekutimi i MAXScript në Main UI Thread të 3ds Max 2024:**
   - Mesazhet nga WebView2 vijnë në UI thread të WPF/WinForms, por gjithmonë sigurohuni që thirrja e 3ds Max SDK të bëhet sinkron në Main Thread të Max-it:
     ```csharp
     // Përmes Autodesk.Max / ManagedServices
     string escapedJson = jsonPayload.Replace("\\", "\\\\").Replace("\"", "\\\"");
     string msCmd = $"fileIn @\"{scriptPath}\" ; ::Panel3D_BuildFromJson \"{escapedJson}\"";
     ManagedServices.MaxscriptSDK.ExecuteMaxscriptCommand(msCmd);
     ```
   - **Rekomandim praktik (për payload > 32 KB):** Ruajeni payload-in JSON në një skedar të përkohshëm UTF-8 (`%TEMP%\3dpanel_payload_{requestId}.json`) dhe kalojini MAXScript-it vetëm shtegun e skedarit:
     ```csharp
     string tempJsonPath = Path.Combine(Path.GetTempPath(), $"3dpanel_{requestId}.json");
     File.WriteAllText(tempJsonPath, payloadJson, Encoding.UTF8);
     ManagedServices.MaxscriptSDK.ExecuteMaxscriptCommand(
         $"::Panel3D_Dispatch \"{action}\" @\"{tempJsonPath}\""
     );
     ```
     Kjo shmang kufizimet e gjatësisë së string-ut në parser-in e MAXScript.

---

### 2.3. Shembull i Strukturës C# (`BridgeDispatcher.cs`)

```csharp
using System;
using System.Collections.Concurrent;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using ManagedServices;
using Microsoft.Web.WebView2.Core;

public sealed class BridgeDispatcher
{
    private readonly CoreWebView2 _webView;
    private readonly ConcurrentDictionary<string, string> _seenResponses = new();
    private readonly string _scriptsDir;

    public BridgeDispatcher(CoreWebView2 webView, string scriptsDir)
    {
        _webView = webView;
        _scriptsDir = scriptsDir;
    }

    public async Task HandleWebMessageAsync(string rawJson)
    {
        using var doc = JsonDocument.Parse(rawJson);
        var root = doc.RootElement;

        string requestId = root.TryGetProperty("requestId", out var rid) ? rid.GetString() ?? Guid.NewGuid().ToString() : Guid.NewGuid().ToString();
        string schema = root.TryGetProperty("schema", out var sch) ? sch.GetString() ?? "" : "";
        string action = root.TryGetProperty("action", out var act) ? act.GetString() ?? "" : "";

        if (schema != "3dpanel.msg.v2")
        {
            PostError(requestId, "REJECTED", "SCHEMA_MISMATCH", "Skema duhet të jetë 3dpanel.msg.v2");
            return;
        }

        if (_seenResponses.TryGetValue(requestId, out var cached))
        {
            _webView.PostWebMessageAsJson(cached);
            return;
        }

        if (!root.TryGetProperty("payload", out var payloadEl))
        {
            PostError(requestId, "FAILED", "SCHEMA_MISMATCH", "Mungon payload.");
            return;
        }

        PostState(requestId, "ACCEPTED", 15);

        try
        {
            string resJson = action switch
            {
                "HELLO" => BuildHelloResponse(requestId),
                "EXPORT_BOM" => BuildExportBomResponse(requestId, payloadEl),
                "VALIDATE_KITCHEN" => BuildValidateResponse(requestId),
                "BUILD_KITCHEN" => ExecuteMaxBuild(requestId, "BUILD_KITCHEN", payloadEl),
                "BUILD_WARDROBE" => ExecuteMaxBuild(requestId, "BUILD_WARDROBE", payloadEl),
                "BUILD_HALLWAY" => ExecuteMaxBuild(requestId, "BUILD_HALLWAY", payloadEl),
                "CANCEL" => BuildErrorJson(requestId, "FAILED", "CANCELLED", "Ndërprerë nga përdoruesi."),
                _ => BuildErrorJson(requestId, "REJECTED", "UNKNOWN_ACTION", $"Veprimi {action} nuk njihet.")
            };

            _seenResponses[requestId] = resJson;
            _webView.PostWebMessageAsJson(resJson);
        }
        catch (Exception ex)
        {
            PostError(requestId, "FAILED", "MAXSCRIPT_ERROR", ex.Message);
        }
    }

    private string ExecuteMaxBuild(string requestId, string action, JsonElement payloadEl)
    {
        PostState(requestId, "BUILDING", 50);

        string tempFile = Path.Combine(Path.GetTempPath(), $"3dpanel_{requestId}.json");
        File.WriteAllText(tempFile, payloadEl.GetRawText(), Encoding.UTF8);

        string entryScript = Path.Combine(_scriptsDir, "Panel3D_Router.ms");
        MaxscriptSDK.ExecuteMaxscriptCommand($"fileIn @\"{entryScript}\"");
        MaxscriptSDK.ExecuteMaxscriptCommand($"::Panel3D_BuildFromFile \"{action}\" @\"{tempFile}\"");

        int moduleCount = 0;
        int partCount = 0;
        string projectId = payloadEl.TryGetProperty("projectId", out var pid) ? pid.GetString() ?? requestId : requestId;

        if (payloadEl.TryGetProperty("bomTotalPieceCount", out var bomCount) && bomCount.TryGetInt32(out int bc))
            partCount = bc;
        if (payloadEl.TryGetProperty("config", out var cfg) && cfg.TryGetProperty("modulesA", out var modsA))
        {
            moduleCount += modsA.GetArrayLength();
            if (cfg.TryGetProperty("modulesB", out var modsB)) moduleCount += modsB.GetArrayLength();
            if (cfg.TryGetProperty("modulesC", out var modsC)) moduleCount += modsC.GetArrayLength();
        }

        return JsonSerializer.Serialize(new
        {
            schema = "3dpanel.res.v2",
            requestId,
            state = "DONE",
            progress = 100,
            result = new
            {
                rootGuid = projectId,
                moduleCount,
                partCount
            }
        });
    }

    private void PostState(string requestId, string state, int progress)
    {
        var json = JsonSerializer.Serialize(new { schema = "3dpanel.res.v2", requestId, state, progress });
        _webView.PostWebMessageAsJson(json);
    }

    private void PostError(string requestId, string state, string code, string message)
    {
        _webView.PostWebMessageAsJson(BuildErrorJson(requestId, state, code, message));
    }

    private static string BuildErrorJson(string requestId, string state, string code, string message) =>
        JsonSerializer.Serialize(new
        {
            schema = "3dpanel.res.v2",
            requestId,
            state,
            error = new { code, message }
        });

    private static string BuildHelloResponse(string requestId) =>
        JsonSerializer.Serialize(new
        {
            schema = "3dpanel.res.v2",
            requestId,
            state = "DONE",
            progress = 100,
            result = new
            {
                hostVersion = "2.1.0",
                catalogVersion = "2026.11.1",
                units = "cm",
                maxVersion = "3ds Max 2024"
            }
        });

    private static string BuildExportBomResponse(string requestId, JsonElement payloadEl) =>
        JsonSerializer.Serialize(new
        {
            schema = "3dpanel.res.v2",
            requestId,
            state = "DONE",
            progress = 100,
            result = new { sceneBuilt = false, exportFormat = "CSV/XLSX" }
        });

    private static string BuildValidateResponse(string requestId) =>
        JsonSerializer.Serialize(new
        {
            schema = "3dpanel.res.v2",
            requestId,
            state = "DONE",
            progress = 100,
            result = new { warnings = Array.Empty<string>() }
        });
}
```

---

## PJESA 3: Çfarë Duhet Bërë në MAXScript (3ds Max 2024)

### 3.1. Njësitë dhe Sistemi i Koordinatave
3ds Max përdor **Z lart (Z-Up)**, ndërsa në Three.js (React) boshti vertikal është Y.
Payload-et `BUILD_WARDROBE` (`objects[]`) dhe `BUILD_HALLWAY` (`objects[]`) janë dizenjuar posaçërisht me **Z lart në centimetra (`units: "cm"`)**:
- `boundsCm.x` → X në 3ds Max (majtas → djathtas)
- `boundsCm.y` → Y në 3ds Max (përpara → mbrapa, mur)
- `boundsCm.z` → Z në 3ds Max (poshtë → lart, dyshemeja `Z = 0`)
- `boundsCm.w` → Gjerësia (`width` në X)
- `boundsCm.d` → Thellësia (`length` në Y)
- `boundsCm.h` → Lartësia (`height` në Z)

> **E RËNDËSISHME në MAXScript:**
> 1. Vendosni njësitë e sistemit në centimetra:
>    ```maxscript
>    units.DisplayType = #metric
>    units.MetricType = #centimeters
>    units.SystemType = #centimeters
>    ```
> 2. Kujdes që **`Box` në MAXScript ka pivot-in në qendër të bazës (`[w/2, d/2, 0]`)!**
>    Prandaj kur vendosni një Box nga `boundsCm`, pozicioni në 3ds Max është:
>    `pos = [b.x + b.w / 2.0, b.y + b.d / 2.0, b.z]`

---

### 3.2. Gjërat e Reja që Duhen Shtuar në Ndërtuesin e Kuzhinës (`BUILD_KITCHEN`)

1. **Ndriçimi LED (`hasLedStrip`):**
   - Çdo modul ka tani `hasLedStrip: true | false` (në `runA/B/C[i].hasLedStrip` dhe në `fixtures[]` me `typeId: "LED"`).
   - Në MAXScript:
     - Nën kabinetet e murit (në `z = wallBottomZ - 0.5`), krijoni një profil alumini `Box` të hollë (`w - 4 cm`, `d = 1.5 cm`, `h = 0.8 cm`) + një burim drite:
       - Për **V-Ray**: `VRayLight type:#plane on:true width:(w - 6) length:1.2 color:(color 255 214 170) multiplier:15 invisible:true` (3000K Warm White).
       - Për **Arnold / Standard (3ds Max 2024 default)**: `Arnold_Light shapeType:#quad quadSizeX:(w - 6) quadSizeY:1.2 kelvin:3000` ose `PhysicalMaterial` me `emission = 1.0`.
     - Për `TallDisplay` / `OpenShelfBase` me `hasLedStrip: true`, shtoni dy shirita vertikalë LED në anët e brendshme të vitrinës/nikës.

2. **Të gjitha Stilet e Kanatave (`doorStyle`) & Dorezat (`handle`):**
   - Për çdo derë/sirtar, mos ndërtoni vetëm një kuti të thjeshtë (`Flat`):
     - `Flat`: Panel i sheshtë `1.8 cm`.
     - `Shaker`: Kornizë perimetrale `6 cm` e gjerë (`1.8 cm` e trashë) + panel i brendshëm i futur `0.6 cm`.
     - `Slatted` / `Fluted`: Panel bazë `1.0 cm` + brinjë vertikale `1.8 cm` gjerësi × `0.8 cm` thellësi me hap `1.0 cm`.
     - `Classic`: Kornizë me profil/bevel (`Chamfer` `0.4 cm` + kornizë e brendshme).
     - `FramedGlass`: Kornizë alumini `alu_black` / `alu_bronze` + xham (`clear`, `fluted`, `smoked`).
   - Dorezat:
     - `LinearBar`: Shufër lineare metalike + 2 këmbë (`Z = 0` ose vertikale).
     - `ProfileIncaso`: Kanal i frezuar J-profile në buzë të kanatës (`ProBoolean` ose gjeometri 2-pjesëshe).
     - `GolaProfile`: Profil L/C alumini i vazhdueshëm në karkasë midis sirtarëve/nën banak.
     - `Knob`: Dorezë buton cilindrike (`Cylinder` `r=1.6 cm`, `h=2.5 cm`).
     - `FingerPull`: Profil i hollë L sipër buzës së kanatës.
     - `None`: Push-to-open (pa dorezë të jashtme).

---

### 3.3. Përkthimi i `BUILD_WARDROBE` në 3ds Max 2024

Ngarkesa `3dpanel.wardrobe.v1` ka dy pjesë shumë të rëndësishme:
1. **`objects[]`** (gjeometria bazë: `AnaMajtas`, `AnaDjathtas`, `Poshte`, `Lart`, `Plinth`, `ShpinaHDF`, `NdaresVert`, `NdaresHoriz`, `Shufer`, `Sirtar`, `Kanata`, `KanataRreshq`, e organizuar në shtresa `karkasë`, `dyer`, `brendësi`, `hardware`).
2. **`config`** (`modulesA`, `modulesB`, `modulesC`, `layoutShape`, `globalDoorStyle`, `globalHandle`, `globalDoorSystem`, `globalMaterial`).

#### ⚠️ RREGULL I DETYRUESHËM PËR MAXSCRIPT (Krahët `L`/`U`, `TopBox`, `DoorStyle`, `Handle`, `LED`):
Në `/src/services/wardrobePayload.ts` (rreshtat 246–320):
- `objects[]` për `Krahu B` dhe `Krahu C` janë vendosur përkohësisht me `rotationDeg` të injoruar (`yOffset = cursorB + 65`) dhe **nuk përfshijnë** detajet e `topBoxCm`, `hasLedStrip`, stileve të kanatave (`Shaker`/`Slatted`/`Glass`) apo dorezave (`handle`).
- **Ndërtuesi në MAXScript 2024 duhet të ndërtojë direkt nga `config.modulesA`, `config.modulesB`, `config.modulesC`** (duke përdorur `objects[]` si referencë emërtimi dhe shtresash), ose të zbatojë rregullat e mëposhtme:

1. **Pozicionimi i Krahëve `Straight` / `LShape` / `UShape` në `cm`:**
   - **Krahu A:** Nis në `[0, 0, 0]`, shtrihet përgjatë `+X` (`angle = 0°`). Çdo modul ecën me `cursorX += mod.widthCm`.
   - **Krahu B (`LShape` dhe `UShape`):** Nis fiks te këndi i majtë-përpara i Krahut A:
     - `pivotB = [0, maxDepthA, 0]` (ose `y = depthA` mbrapa/përpara varësisht nga drejtimi i murit; në React krahu B rrotullohet **`+90°`** rreth këndit majtas përpara që fronti i Krahut B të shikojë nga `+X` drejt qendrës së dhomës!).
     - Krijo një `Dummy` prind në pikën e këndit dhe rrotulloje `rotate parentDummy (angleaxis 90 [0,0,1])` që të mos ketë asnjë shkëputje `0 cm`.
   - **Krahu C (`UShape`):** Nis në fund të djathtë të Krahut A (`[sumWidthA, maxDepthA, 0]`), rrotulluar **`-90°`** që fronti i tij të shikojë nga `-X` drejt qendrës së dhomës.

2. **Dyer & Pika e Rrotullimit (Pivot):**
   - Për dyer `Hinged`: Vendos pivot-in e `Box`/`Kanata` fiks te koordinatat e menteshave (`hingePivotCm` — majtas për `i` çift, djathtas për `i` tek) në mënyrë që animatori/arkitekti të mund t'i hapë dyert në 3ds Max me Rotate Z (`0°..105°`).
   - Për dyer `Sliding`: Vendos shina alumini poshtë & lart (`slidingRailDepthCm: 4.5 cm`), `Kanata 1` në shinën e përparme (`track 1`), `Kanata 2` në shinën e pasme (`track 2`), me mbivendosje `3 cm` (`slidingOverlapCm: 3`).
   - Për `doorStyle == "Mirror"`: Apliko material pasqyre `Mirror_Reflective` (`isReflectiveMirror: true`).

3. **`TopBox`, `Shelves`, `ShoeRack`, `Handles`, `LED`:**
   - Kur `mod.topBoxCm > 0`: Ndërto kutinë e sipërme mbi `heightCm - topBoxCm` me dyert e saj dhe doreza të shkurtra.
   - Kur `zone.kind == "Shelves"` ose `"ShoeRack"`: Ndërto `zone.shelfCount` rafte horizontale (ose të pjerrëta `-15°` për `ShoeRack`).
   - Kur `mod.hasLedStrip == true`: Shto dritë LED (`VRayLight`/`Arnold`) brenda karkasës nën tavan ose anash.
   - Shto dorezat e zgjedhura (`mod.handle`) mbi kanatat (`Kanata_*`).

---

### 3.4. Përkthimi i `BUILD_HALLWAY` në 3ds Max 2024

Ngarkesa `3dpanel.hallway.v1` përfshin specifikat e Garderobës së Korridorit (`config.modulesA` dhe `config.modulesB`).

#### ⚠️ RREGULL I DETYRUESHËM PËR MAXSCRIPT (L-Shape, Brinjë, Jastëk, Pull-out, Rafte Këpucësh):
Ashtu si te Dollapi, në `/src/services/hallwayPayload.ts` (rreshtat 250–266), `objects[]` i Krahut B ka offset të thjeshtë (`cursorB + 45`). Për një skenë 100% të saktë në 3ds Max 2024 (të njëjtë me pamjen 3D në aplikacion):

1. **Lidhja e Formës `L` (`LShape`) pa Shkëputje (`0 cm`):**
   - Gjej `maxDepthA = max(mod.depthCm for mod in config.modulesA)`.
   - Krahu A vendoset nga `x = 0` përgjatë `+X` me kënd `0°`.
   - Krahu B fillon në këndin `[0, maxDepthA, 0]` dhe rrotullohet **`+90°`** rreth boshtit Z, në mënyrë që murin prapa ta ketë në `X = 0` dhe frontin e moduleve të Krahut B ta ketë drejt `+X`.

2. **Elementet Specifike të Korridorit (`HallwayModule`):**
   - **Brinjët (`hasSlattedBack == true`):** Krijoni panelin mbështetës + brinjët vertikale (`slatWidthCm = 2.5`, hap `slatGapCm = 2.5`) nga `benchHeightCm` deri te `heightCm - topBoxCm`.
   - **Stoli & Jastëku (`hasBenchCushion == true`):**
     - Trupi i poshtëm me lartësi `benchHeightCm` (`40–50 cm`).
     - Jastëk tapicerie sipër stolit me trashësi `5 cm` (`cushionThicknessCm`), skaje të rrumbullakosura (`ChamferBox` me Fillet `1.2 cm`) dhe ngjyrë sipas `cushionColor`:
       - `AnthraciteFabric`: `#333842` (Pëlhurë e trashë, `roughness: 0.85`)
       - `WarmBeigeLinen`: `#d6cbb8` (Lino bezhë, `roughness: 0.88`)
       - `CognacLeather`: `#8f4f28` (Lëkurë konjak, `roughness: 0.42`)
       - `SageVelvet`: `#627868` (Kadife jeshile, `roughness: 0.75`)
   - **Pasqyra (`hasMirror == true`):** Panel xhami + shtresë pasqyre `Mirror_Reflective` (`Roughness: 0.01`, `Metalness: 1.0`, `Reflect: 255`) mbi `benchHeightCm + 2 cm`.
   - **Grepat (`hookCount > 0`):** Krijoni `hookCount` grepa metalikë të shpërndarë njëtrajtësisht në lartësinë `Z = 162 cm` (`Metal_Hook`).
   - **Raftet e Këpucëve (`shoeShelfCount > 0`):** Rafte të pjerrëta `-14°` brenda dollapit ose poshtë stolit.
   - **Shufra e Varëses (`hasHangingRod == true`):**
     - Nëse `depthCm >= 48`: Shufër ovale alumini **gjatësore** (përgjatë boshtit X).
     - Nëse `depthCm < 48`: Shufër **tërthore e nxjerrshme (pull-out)** e montuar nën raftin e sipërm (përgjatë boshtit Y, `depthCm - 6 cm`).
   - **`drawerCount`, `shelfCount`, `topBoxCm`, `hasLedStrip`:** Gjenerohen sirtarët, raftet e brendshme, kutia `TopBox` dhe ndriçimi LED sipas vlerave në `config.modulesA[i]` / `modulesB[i]`.

---

### 3.5. Harta e Materialeve (`materialId` → 3ds Max 2024 `PhysicalMaterial` / `VRayMtl`)

Të tre modulet ndajnë të njëjtën hartë materialesh në `CABINET_MATERIALS` (`/src/types/kitchen.ts`) plus materialet speciale të karkasës/hardware-it:

| `materialId` | Emri | Ngjyra HEX | RGB (0–255) | Roughness | Metalness | Clearcoat / Shënim |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| `MatteAnthracite` | Antracit Mat | `#2b2d35` | `43, 45, 53` | `0.35` | `0.05` | Super-matte |
| `OakWood` | Lisi Natyral (Oak) | `#b48a56` | `180, 138, 86` | `0.55` | `0.02` | Teksturë lisi + Bump |
| `GlossWhite` | E Bardhë me Shkëlqim | `#f8fafc` | `248, 250, 252` | `0.08` | `0.04` | Clearcoat `0.8` (High Gloss) |
| `WalnutWood` | Arre Canaletto | `#5c4033` | `92, 64, 51` | `0.50` | `0.02` | Teksturë arre + Bump |
| `CashmereBeige` | Kashmir / Bezhë Mat | `#cfc6b8` | `207, 198, 184` | `0.38` | `0.04` | Bezhë mat |
| `ForestGreen` | Jeshile Pylli Mat | `#1e382b` | `30, 56, 43` | `0.35` | `0.05` | Jeshile arkitekturore |
| `Mirror_Reflective` | Pasqyrë Reflektuese | `#cbd5e1` | `203, 213, 225` | `0.01` | `1.00` | Pasqyrë e pastër (`IOR 25`) |
| `HDF_4mm` | Shpinë HDF 4mm | `#d6d3cd` | `214, 211, 205` | `0.65` | `0.00` | Panel i hollë shpine |
| `Alu_Rod` | Shufër / Profil Alumini | `#c4c9d4` | `196, 201, 212` | `0.25` | `0.90` | Alumin i krehur |
| `Metal_Hook` | Grep / Dorezë Metalike | `#26282e` | `38, 40, 46` | `0.30` | `0.85` | Metal i zi / antracit |

---

### 3.6. Skelet Referencë MAXScript 2024 (`Panel3D_Router.ms`)

> **Shënim:** 3ds Max 2024 ka Python 3 të integruar (`python.Execute`), i cili është shumë më i pastër dhe i shpejtë për të parsuar JSON sesa MAXScript-i i vjetër, dhe mund të thërrasë `pymxs.runtime` ose të konvertojë JSON në MaxScript Structs. Më poshtë është shablloni hibrid MAXScript + `dotNet` / `Python`:

```maxscript
-- Panel3D_Router.ms (3ds Max 2024 - Units: cm)
global Panel3D_MatCache = undefined

fn Panel3D_HexToColor hexStr = (
    local clean = substituteString hexStr "#" ""
    local r = bit.hexAsInt (substring clean 1 2)
    local g = bit.hexAsInt (substring clean 3 2)
    local b = bit.hexAsInt (substring clean 5 2)
    color r g b
)

fn Panel3D_GetMaterial matId = (
    local m = undefined
    local found = for mat in sceneMaterials where mat.name == ("3DP_" + matId) do exit with mat
    if found != undefined do return found

    m = PhysicalMaterial name:("3DP_" + matId)
    case matId of (
        "MatteAnthracite": ( m.base_color = Panel3D_HexToColor "#2b2d35"; m.roughness = 0.35; m.metalness = 0.05 )
        "OakWood":         ( m.base_color = Panel3D_HexToColor "#b48a56"; m.roughness = 0.55; m.metalness = 0.02 )
        "GlossWhite":      ( m.base_color = Panel3D_HexToColor "#f8fafc"; m.roughness = 0.08; m.metalness = 0.04; m.coating = 0.8 )
        "WalnutWood":      ( m.base_color = Panel3D_HexToColor "#5c4033"; m.roughness = 0.50; m.metalness = 0.02 )
        "CashmereBeige":   ( m.base_color = Panel3D_HexToColor "#cfc6b8"; m.roughness = 0.38; m.metalness = 0.04 )
        "ForestGreen":     ( m.base_color = Panel3D_HexToColor "#1e382b"; m.roughness = 0.35; m.metalness = 0.05 )
        "Mirror_Reflective": ( m.base_color = color 230 235 240; m.roughness = 0.01; m.metalness = 1.0 )
        "HDF_4mm":         ( m.base_color = Panel3D_HexToColor "#d6d3cd"; m.roughness = 0.65; m.metalness = 0.0 )
        "Alu_Rod":         ( m.base_color = Panel3D_HexToColor "#c4c9d4"; m.roughness = 0.25; m.metalness = 0.90 )
        "Metal_Hook":      ( m.base_color = Panel3D_HexToColor "#26282e"; m.roughness = 0.30; m.metalness = 0.85 )
        default:           ( m.base_color = color 180 180 180; m.roughness = 0.45 )
    )
    m
)

fn Panel3D_EnsureLayer layerName = (
    local lyr = LayerManager.getLayerFromName layerName
    if lyr == undefined do lyr = LayerManager.newLayerFromName layerName
    lyr
)

fn Panel3D_CreateBoxFromBounds objName layerName matId bx by bz bw bd bh parentNode:undefined = (
    local bNode = Box name:objName width:bw length:bd height:bh pos:[bx + bw / 2.0, by + bd / 2.0, bz]
    bNode.material = Panel3D_GetMaterial matId
    if parentNode != undefined do bNode.parent = parentNode
    local lyr = Panel3D_EnsureLayer layerName
    lyr.addNode bNode
    bNode
)

fn Panel3D_BuildFromFile actionStr jsonPath = (
    units.DisplayType = #metric
    units.MetricType = #centimeters
    units.SystemType = #centimeters

    -- Përdor Python 3 (built-in në 3ds Max 2024) për lexim të shpejtë JSON dhe ndërtim
    local pyCmd = "
import json, pymxs
rt = pymxs.runtime

with open(r'" + jsonPath + "', 'r', encoding='utf-8') as f:
    data = json.load(f)

action = '" + actionStr + "'
if action == 'BUILD_KITCHEN':
    # Ndërto krahët A/B/C, islands, doorStyle, handle, hasLedStrip
    pass
elif action in ('BUILD_WARDROBE', 'BUILD_HALLWAY'):
    cfg = data.get('config', {})
    # 1. Krijo objektet bazë ose ndërto direkt sipas krahëve A / B / C me rrotullim te këndi L/U
    # 2. Shto TopBox, Stilet e Kanatave (Flat/Shaker/Slatted/Glass/Mirror), Dorezat, LED & Cushions
    for spec in data.get('objects', []):
        b = spec['boundsCm']
        rt.Panel3D_CreateBoxFromBounds(
            spec['name'],
            spec['layer'],
            spec['materialId'],
            float(b['x']), float(b['y']), float(b['z']),
            float(b['w']), float(b['d']), float(b['h'])
        )
"
    python.Execute pyCmd
)
```

---

## PJESA 4: Lista Përmbledhëse e Kontrollit (Checklist për Transferimin në 3ds Max 2024)

- [ ] **WebView2 Cache:** Vendos `CoreWebView2Environment` me folder të përhershëm në `%LocalAppData%\3DPanel\WebView2Cache` që `Preset-et Custom` të ruhen mes sesioneve.
- [ ] **Dispatcher C#:** Shto `case "BUILD_WARDROBE"` dhe `case "BUILD_HALLWAY"` duke kthyer `partCount = bomTotalPieceCount`.
- [ ] **Units `cm`:** Siguro që skena në 3ds Max 2024 përdor `units.SystemType = #centimeters`.
- [ ] **Kuzhina:** Shto gjenerimin e `VRayLight`/`Arnold` për `hasLedStrip`, format gjeometrike për të 6 `DoorStyle` dhe 6 `HandleType`.
- [ ] **Dollapi:** Zbato rrotullimin `+90°` / `-90°` për krahët `B` dhe `C` në `LShape`/`UShape`, pivot-in `hingePivotCm` për dyer me mentesha, 2 shina për `Sliding`, `TopBox`, `Mirror_Reflective` dhe `LED`.
- [ ] **Garderoba e Korridorit:** Zbato rrotullimin `+90°` te këndi `[0, maxDepthA, 0]` për `LShape` (0 cm shkëputje), brinjët vertikale `2.5 cm`, jastëkun `ChamferBox` me 4 ngjyrat e stofit/lëkurës, grepat, raftet e pjerrëta të këpucëve, pasqyrën dhe shufrën `pull-out` kur `depthCm < 48`.

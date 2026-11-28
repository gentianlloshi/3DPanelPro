# 05. Rregullat e Biznesit dhe Validimi

Data: 2026-11-24 | Versioni: `v2.13.0` | Burimi: `src/services/kitchenValidation.ts`, `src/services/backsplashEngine.ts`, `src/services/wardrobeValidation.ts`, `src/services/hallwayValidation.ts`, `src/services/linkageDoorSolver.ts`

## Përmbledhja e Rregullave të Validimit
1. **Kuzhina (`kitchenValidation.ts` - V-01..V-14):**
   - V-02: Llojet e panjohura (`layout`, `handle`, `doorStyle`, `blindSide` jashtë `'left' | 'right'`) refuzohen pa default të heshtur. Mesazhi: `"Forma e kuzhinës është e pavlefshme."`, `"Doreza globale është e panjohur."`, etj.
   - V-03 / V-04: Kufijtë e parametrave globalë (`plinth`, `worktop`, `wallLength`, `ceilingHeight`) dhe moduleve speciale të mbrojtur me `isFiniteInRange` kundër vlerave `NaN`/negative:
     - `BaseBlindCorner`: gjerësia `90–120 cm`, `blindWidthCm` në `59.8–100 cm` (thellësia `56` + dera `1.8` + tolerancë `2.0`), `fillerWidthCm` në `0–20 cm`, kanati aktiv `widthCm - blindWidthCm - fillerWidthCm >= 25 cm`.
     - `BaseDiagonalCorner`: `85–100 cm` (`V-04`), plus paralajmërim `V-08` me `GolaProfile`.
     - `BaseCornerBiFold`: `85–95 cm` (`V-04`).
     - `BaseSpiceCabinet`: `15–30 cm` (`V-04`).
     - `DustbinCabinet`: vetëm `40 | 45 | 50 | 60 cm` (`V-04`).
   - V-06: Kufiri i madhësisë së payload-it (maksimum 1 MB). Mesazhi: `"Madhësia e payload-it kalon kufirin 1 MB."`
   - V-12: Pronësia e projektit (`projectId`). Mesazhi: `"Ky projectId nuk i përket sesionit aktiv."`
   - Ergonomia: Distanca midis lavamanit dhe pllakës së gatimit $\ge 60$ cm (`checkSinkCooktopErgonomics`). Përfshin butonin 'Fix'.
   - **Backsplash në L-Shape / U-Shape (`backsplashEngine.ts`):** Gjatësia e pllakës së murit nuk varet më nga karkasat e sipërme apo ura 21 cm, por llogaritet direkt nga Wall Datum Polylines ($L_A = \text{Muri}_A$, $L_B = \text{Muri}_B - t_{\text{backsplash}}$), duke krijuar bashkim hermetik 90° pa boshllëk. Lartësia mbulon saktësisht hapësirën nga banaku (`85.8 cm`) te kabinetet e sipërme (`145.8 cm`) ose deri në tavan.
   - **Kinematika e Kanatave të Qoshes & Distancieri (`validateCornerClearance`):**
     - Elementet fikse me `role: 'blind_filler' | 'corner_post'` kanë `canOpen: false`, `isOperable: false`, `openAngle = 0` dhe asnjë operacion `hinge_cup` në BOM.
     - `BaseCornerBiFold` përdor hierarki prind-fëmijë (`leaf1Pivot.add(leaf2Pivot)`).
     - Kur doreza nuk është `None` ose `GolaProfile`, distancieri minimal është `fillerWidthCm >= 5` (`50 mm`), përndryshe lëshohet paralajmërimi `DISTANCIER_QOSHE_PAMJAFTUESHEM`.

2. **Dollapi (`wardrobeValidation.ts`):**
   - Ergonomia e varëses: $\le 190$ cm. Mbështet `issue.applyFix` dhe `issue.fixLabel` për rregullimin me 1 klikim.
   - Kufijtë e gjerësisë, thellësisë, lartësisë, plinthit, topbox, dhe numrit të kanatave.

3. **Korridori (`hallwayValidation.ts`):**
   - Validimi i lartësisë së stolit (benchHeightCm 40–55 cm), lartësisë së varëses ($\le 190$ cm), dhe thellësisë së varëses. Mbështet `issue.applyFix` dhe `issue.fixLabel`.

4. **Linkage Pocket Door (`linkageDoorSolver.ts`):**
   - **Kufijtë strukturorë & të xhepit:** Në modalitetin `AUTO`, zgjidhet numri minimal i kanateve $N \in \{2, 3, 4\}$ që plotëson $550 \le W_p \le 1050\text{ mm}$ dhe (kur `hideFullyInPocket = true`) $W_p \le D_{\text{pocket}} - 25\text{ mm}$.
   - **Sinjalizimi i daljes (`protrusion > 0`):** Shfaq paralajmërim inxhinierik me thellësinë e nevojshme të xhepit (`Math.ceil(W_p + 25) mm`).
   - **Siguria Anti-Collision (`canCloseCoverDoor`):** Kanati mbulues prej druri *Pivot & Slide* kyçet dhe nuk mund të mbyllet derisa $openRatio \ge 0.99$ dhe $protrusion == 0$.
   - **Integriteti `SolvedLinkageSpec`:** Ngarkuesi C# (`LinkageDoorSpecLoader.Validate`) verifikon skemën `3dpanel.linkage.spec.v1`, njësinë `mm`, dhe `Kinematics.Count == N`.

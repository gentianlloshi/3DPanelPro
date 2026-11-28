# 3DPanel Studio: Analizë tregu dhe strategji pricing

**Data:** 22 nëntor 2026  
**Qëllimi:** Të rekomandojë pozicionimin, pricing tiers, paketimin, diferencimin, menaxhimin e rrezikut të adoptimit dhe roadmap-in e 3DPanel Studio në Ballkan kundrejt Italisë, Gjermanisë dhe Mbretërisë së Bashkuar.

## 1. Përmbledhje ekzekutive

3DPanel Studio duhet të pozicionohet si **platformë web/local-first Design-to-Factory dhe Design-to-3dsMax për mobilje të personalizuara dhe sisteme dyersh**, jo si një renderer i përgjithshëm dhe jo si zëvendësim i menjëhershëm i çdo sistemi CAD/CAM profesional. Produkti ka një kombinim të pazakontë: pesë vertikale të implementuara, projekt multi-room, nesting me grain/kerf/trim/offcuts, etiketa QR vektoriale, PDF 2D, eksport transparent për AI dhe urë për 3ds Max 2024. Këto janë fakte nga brief-i i produktit, jo hipoteza. [1]

Rekomandimi kryesor është një **model hibrid**:

1. **Paketa sipas rolit** si ofertë kryesore: Designer/Architect, Workshop/Manufacturing dhe Linkage Door.
2. **Suite** si plan i rekomanduar për studio dhe punishte që përdorin të dyja anët e zinxhirit, me çmim më të favorshëm se blerja e moduleve veçmas.
3. **B2B White-label** si kanal me kontratë dhe quote-based për distributorë, fabrika prerjeje dhe marka hardware/profilesh.
4. **Çmime hyrëse transparente** për Ballkanin, por jo ulje e pakushtëzuar e vlerës; në Itali/Gjermani/UK duhet të shitet më shumë kontrolli, dokumentacioni, support-i dhe integrimi.

Çmimet e konkurrentëve janë të pabarabarta: disa janë quote-based, disa reseller pricing, disa çmime rajonale ose plane që nuk përputhen mes faqeve. Prandaj raporti nuk paraqet një çmim konkurrenti si fakt universal. [2] Çdo numër i propozuar më poshtë është **rekomandim fillestar për validim**, jo çmim i verifikuar nga tregu.

## 2. Çfarë është fakt, çfarë është rekomandim dhe çfarë është supozim

### Fakte të verifikuara nga brief-i i 3DPanel

- Aplikacioni aktual është local/client-side dhe përdor React/TypeScript, Three.js, IndexedDB/localStorage, jsPDF dhe QR code; ekziston urë C# WebView2 + MaxScript për Autodesk 3ds Max 2024. [1]
- Janë implementuar Kuzhina Modulare, Dollap Dhome Gjumi, Garderobë Korridori, Mobilje TV dhe Linkage Pocket Door.
- Motori i prodhimit përfshin PDF vektorial 2D, nesting Guillotine me dimensione fletësh, kerf, trim, grain lock, offcuts dhe invalidim pas ndryshimit të modelit; etiketa A4 kanë QR vektorial për çdo pjesë dhe skicë kantimi. [1]
- ProjectDocument mbështet shumë dhoma, planimetri me detektim përplasjesh, nesting/QR të bashkuar dhe eksport në 3ds Max.
- Për kalimin në SaaS komercial mungojnë ende shtresa cloud/auth/sync, billing/licensing, motor kostoje dhe preventivi, si dhe pastrimi i materialeve jo-drusore në nesting. [1]

### Fakte të verifikuara nga analizat e konkurrentëve

- ArchiWood lidhet me SketchUp dhe pretendon workflow parametrik SketchUp–prodhim, nesting, raporte, etiketa/QR dhe CNC; çmimi i ArchiWood nuk publikohet. Kostoja e SketchUp e cituar në analizë është kosto e veçantë e Trimble, jo çmim i ArchiWood. [2]
- PolyBoard ka model licencimi lifetime dhe çmime reseller-i të publikuara në disa tregje; çmimet ndryshojnë dhe nuk janë çmim zyrtar universal. [2]
- Cabinet Vision është modular dhe çmimi i plotë është kryesisht quote-based; një distributor publikon tarifa orientuese me mospërputhje në të njëjtën faqe. [2]
- PYTHA ofron blerje, leasing ose qira sipas FAQ-së së vet, por licenca nuk ka çmim të qartë publik; tarifat e publikuara nga një palë e tretë për support/training nuk janë çmime licence. [2]
- Coohom publikon plane web me çmime në USD dhe Enterprise quote-based, por burime të ndryshme tregojnë çmime të papërputhshme; çmimi final sipas rajonit nuk është verifikuar. [2]

### Rekomandime dhe supozime

- Çmimet e 3DPanel në këtë raport janë **hipoteza për testim**, jo të dhëna tregu.
- Supozohet se kostoja cloud për një përdorues aktiv do të jetë relativisht e ulët për shkak të ekzekutimit browser-side, por kjo nuk nënkupton që support-i, onboarding-u, storage/sync, billing dhe mirëmbajtja janë pa kosto.
- Supozohet se përdoruesit e Ballkanit janë më të ndjeshëm ndaj cash-flow dhe onboarding-ut; kjo duhet validuar me intervista dhe pilot të paguar, jo trajtuar si fakt statistikor.
- Supozohet se në Itali/Gjermani/UK ka gatishmëri më të madhe për pagesë kur produkti lidhet me standardizim, reduktim gabimesh, integrim dhe përgjegjësi të qartë support-i; edhe kjo kërkon validim me oferta reale.

## 3. Pozicionimi dhe segmentet prioritare

### Segmenti A: Arkitektë, interior designers dhe studio 3D

**Vlera:** modelim më i shpejtë i kuzhinave, garderobave, TV units dhe dyerve; eksport në 3ds Max; PDF teknik; PNG transparent për AI; një projekt për shumë dhoma.

**Mesazhi:** “Nga brief-i i interierit te skena 3ds Max dhe dokumenti teknik, pa rikrijuar të njëjtin mobilim disa herë.”

Ky segment nuk duhet detyruar të paguajë menjëherë për post-processors CNC. Për të, vlera kryesore është shpejtësia, prezantimi dhe dokumentacioni.

### Segmenti B: Mobileri dhe punishte e vogël/mesme

**Vlera:** dimensionim parametrik, cutlist, nesting, grain lock, offcuts, QR labels, kantim dhe dokumentacion i përsëritshëm pa varësi të domosdoshme nga SketchUp, PolyBoard ose 3ds Max.

**Mesazhi:** “Nga modeli në fletë prerjeje dhe etiketë të skanueshme, me më pak rikopjim manual.”

Ky është segmenti më i mirë për provë ROI, por edhe segmenti me rrezikun më të lartë: një gabim në prerje dëmton besimin menjëherë. Duhet pilot me projekte reale dhe kontroll para eksportit.

### Segmenti C: Distributorë dhe fabrika si B2B white-label

**Vlera:** klientët e distributorit projektojnë me katalogun e markës, marrin çmime/materiale të lejuara dhe dërgojnë listat e prerjes ose kërkesën për ofertë te fabrika.

**Mesazhi:** “Kthejeni katalogun tuaj të pllakave, hardware-it ose profileve në një kanal porosie të standardizuar.”

Ky segment mund të japë kontrata më të mëdha dhe retention më të lartë, por ka cikël shitjeje më të gjatë dhe kërkon katalogë versionuar, rregulla çmimi, role përdoruesish, SLA, audit trail, export/API dhe izolim të të dhënave.

## 4. Pricing tiers: Ballkan kundrejt Itali/Gjermani/UK

### Parim i përgjithshëm

Mos e vendosni produktin vetëm si “më i lirë se PolyBoard/Cabinet Vision”. Konkurrentët kanë modele të ndryshme: lifetime CAPEX, module të veçanta, reseller quotes dhe SaaS. [2] 3DPanel duhet të shesë **kohë të kursyer, gabime të shmangura dhe standardizim**, me hyrje të ulët por me monetizim të qartë të moduleve me vlerë të lartë.

### Tabelë e shkurtër krahasimi

| Zgjidhja | Modeli i tregut/pricing | Forca kryesore | Kufizimi/rreziku për 3DPanel | Implikimi strategjik |
|---|---|---|---|---|
| **3DPanel Studio** | Rekomandohet SaaS me role + Suite; white-label quote-based | Browser/local-first, multi-room, nesting/QR, 3ds Max, Linkage Door | SaaS commercial layer, costing dhe CNC post-processors ende duhen plotësuar | Të shitet si workflow i përqendruar, jo si CAD universal |
| **ArchiWood + SketchUp** | ArchiWood quote-based; SketchUp veçmas me subscription të publikuar | Ekosistem i njohur SketchUp dhe rrjedhë design-to-production | Varësi nga SketchUp, konfigurim dhe çmim total i paqartë | Diferencim me standalone/local-first dhe onboarding më të thjeshtë |
| **PolyBoard** | Lifetime/reseller; Pro dhe Pro PP të ndara | Parametrizim, hardware, quote dhe CNC/post-processors | CAPEX, konfigurim i thellë, kurbë mësimi | Tier Production/CNC dhe quote builder, pa premtuar parity të plotë |
| **Cabinet Vision** | Modular, pjesërisht quote-based; add-on-e | Design-to-manufacture, optimizer, reporting, machining | Windows, kompleksitet dhe varësi nga konfigurimi i makinës | Paketim modular: Design, Manufacturing, CNC |
| **PYTHA** | Quote-based; blerje/leasing/qira | Freeform, drawing, nesting, workshop/CAM | Desktop/dongle, kosto dhe trajnim jo-transparent | Fokus te web UX, multi-room, 3ds Max dhe vertikalet e specializuara |
| **Coohom** | Basic/Pro/Elite dhe Enterprise quote-based; burime me mospërputhje | Web, renderim, katalog, prezantim, white-label | Nuk verifikohet thellësia lokale e nesting/CNC/QR | Mos konkurroni si renderer; zotëroni Design-to-Factory |

### Paketat e rekomanduara për testim

Shifrat më poshtë janë **intervale fillestare për A/B test dhe intervista**, jo çmime finale të verifikuara.

| Tier | Për kë | Ballkan: hipotezë fillestare | Itali/Gjermani/UK: hipotezë fillestare | Përmbajtja |
|---|---|---:|---:|---|
| **Starter / Trial** | Individë, prova, punishte që po kalojnë nga Excel/manual | €0 për 14 ditë ose projekt prove | €0 për 14 ditë ose projekt prove | 1–2 projekte, demo vertikale, eksport i kufizuar, watermark ose limit projektesh; jo mbështetje e personalizuar |
| **Designer** | Arkitekt/interior designer/3ds Max | €19–29/përdorues/muaj | €39–59/përdorues/muaj | Vertikale, multi-room, PDF 2D, eksport 3ds Max/PNG transparent, prezantim dhe bibliotekë bazë |
| **Workshop** | Mobileri/punishte | €39–69/përdorues/muaj | €79–129/përdorues/muaj | Cutlist, nesting, grain/kerf/trim/offcuts, QR labels, kantim, raporte dhe templates prodhimi |
| **Suite** | Studio ose punishte që përdor të dyja rrjedhat | €69–99/përdorues/muaj ose site plan | €129–199/përdorues/muaj ose site plan | Designer + Workshop + përdorues/role të kombinuara, projektet multi-room dhe support standard |
| **Linkage Door add-on** | Specialistë, prodhues dhe instalues | €19–39/site/muaj | €39–79/site/muaj | Solver 2/3/4 kanate, pocket, Pivot & Slide, anti-collision, output C#/MaxScript sipas licencimit |
| **B2B White-label** | Distributor/fabrikë/brand | €500–1,500/muaj + onboarding | €1,500–5,000+/muaj + onboarding | Katalog i markës, rregulla çmimi, domain/brand, role, audit, export/API, SLA dhe integrim; vetëm quote-based pas discovery |

**Kujdes mbi çmimet:** intervalet nuk duhet të publikohen si “çmimi i tregut”. Ato janë hipoteza të pozicionimit. Duhet të maten me willingness-to-pay, kohë onboarding-u, numër projektesh, volum eksportesh, support tickets dhe konvertim trial→paid.

### Diferencimi rajonal i çmimit

**Ballkan/Shqipëri/Kosovë:**

- Ofroni çmim hyrës më të ulët dhe pagesë mujore/vjetore të thjeshtë, por ruani minimumin e vlerës për support.
- Përfshini onboarding të standardizuar, sample projects dhe import të katalogut të parë në planin vjetor ose si paketë me pagesë.
- Testoni faturim për site/punishte, sepse disa punishte kanë role të përbashkëta dhe nuk duan shumë tarifa individuale.
- Përdorni lokalizim gjuhësor, shembuj të materialeve europiane dhe support në orare të përshtatshme.

**Itali/Gjermani/UK:**

- Mos konkurroni vetëm me ulje çmimi; shisni auditability, dokumentacion, versionim, standarde të bibliotekës, role dhe SLA.
- Ofroni annual billing, invoice/VAT të qartë, DPA/privacy documentation, support me kohë përgjigjeje dhe onboarding të paguar.
- Për Gjermani veçanërisht, validoni kërkesat për të dhëna, hosting, dokumentacion dhe integrim me proceset e fabrikës përpara premtimeve të enterprise.
- Për UK, veçoni çmimin pa/ me VAT dhe dokumentoni qartë licencimin, eksportet dhe support-in.

## 5. Suite kundrejt role-based packages dhe white-label

### Vlerësimi

**Paketa sipas rolit** duhet të jetë oferta kryesore sepse adreson tre willingness-to-pay të ndryshme:

- Arkitekti paguan për shpejtësi vizuale, 3ds Max dhe PDF.
- Mobileri paguan për prerje, nesting, QR, kantim dhe më pak gabime.
- Prodhuesi i dyerve paguan për solver-in Linkage dhe output-in specifik.

**Suite** duhet të jetë upsell dhe plan i rekomanduar për klientët me përdorues të përzier. Një Suite e vetme si produkt i detyruar do t'i bëjë arkitektët të paguajnë për funksione prodhimi që nuk përdorin dhe do të maskojë se cili modul krijon vlerën.

**B2B white-label** nuk duhet të jetë vetëm “Suite me logo tjetër”. Ai duhet të ketë katalogë, rregulla, role, versionim, branding, domain, administrim, SLA, import/export dhe të drejta të qarta për të dhënat. Ky është produkt enterprise me onboarding dhe kontratë, jo plan self-service.

### Rekomandimi i paketimit

1. **Land-and-expand:** hyrje me Designer ose Workshop; aktivizim i modulit tjetër kur klienti ka provuar vlerën.
2. **Suite me zbritje të kontrolluar:** afërsisht 15–25% më e favorshme se blerja e dy roleve, vetëm si hipotezë për testim.
3. **Add-on Linkage Door:** i veçantë, sepse ka audiencë dhe logjikë teknike të dallueshme.
4. **CNC/post-processor:** mos e përfshini automatikisht në çdo plan. Filloni me exporte të standardizuara dhe ofroni profile të validuara si tier/add-on pas provave me makinat reale.
5. **White-label:** minimum kontraktual, setup fee dhe recurring fee; mos premtoni SLA enterprise pa kapacitet operativ.

## 6. Diferencimi kundrejt konkurrentëve

### Diferencimi që mund të mbrohet sot

1. **Një model për prezantim dhe prodhim:** 3DPanel lidh multi-room, PDF, nesting dhe QR me të njëjtin ProjectDocument. [1]
2. **Browser/local-first:** nuk kërkon domosdoshmërisht SketchUp, desktop CAD të rëndë ose instalim të plotë cloud; kjo ul fërkimin fillestar, edhe pse shtresa SaaS komerciale ende mungon. [1]
3. **3ds Max dhe AI workflow:** urë e dokumentuar për 3ds Max 2024, eksport MaxScript dhe PNG transparent; kjo duhet të promovohet te arkitektët dhe studiot që punojnë në 3ds Max. [1]
4. **Nesting i shpjegueshëm:** grain lock, kerf, trim, offcuts dhe invalidim pas ndryshimit janë mesazh më konkret se “AI design” i përgjithshëm. [1]
5. **QR dhe kantim vektorial:** etiketa për çdo pjesë fizike dhe skicë katër-anësore të kantimit mund të bëhen provë e prekshme në demo. [1]
6. **Vertikale e specializuar Linkage Pocket Door:** solver 2/3/4 kanate, pocket, Pivot & Slide dhe anti-collision janë fokus që nuk duhet t'i atribuohet pa prova konkurrentëve. [1]
7. **Rrjedhë e unifikuar për të gjithë banesën:** nesting/QR i bashkuar në nivel projekti, jo vetëm një kabinet i izoluar. [1]

### Diferencimi që duhet ndërtuar për të fituar besimin e fabrikës

- Pre-flight manufacturing check i ekspozuar: pjesë që mungojnë, shpime të pamundura, material i papajtueshëm, edge-banding, përplasje dhe rezultate të pavlefshme.
- Biblioteka të versionuara sipas fabrikës: materiale, trashësi, grain, hardware, shpime, lidhje, kantim dhe metoda montimi.
- BOM, costing dhe quote builder me çmime për fletë, kantim, hardware, punë, waste dhe marzh.
- Report builder dhe template të personalizueshme me eksport PDF/CSV.
- Profile të dokumentuara për makina/post-processors, fillimisht vetëm për 2–3 makina të validuara.
- Audit log, revision tracking dhe “what changed” për projektet e prodhimit.

### Çfarë nuk duhet premtuar

Nuk duhet premtuar se 3DPanel ka CNC/G-code universal, parity të plotë me PolyBoard/PYTHA/Cabinet Vision, kompatibilitet me çdo makinë, ose çmim më të ulët total në çdo rast. Analizat tregojnë se edhe konkurrentët me CAM varen nga post-processor-i, konfigurimi dhe testimi real. [2]

## 7. Rreziqet e adoptimit dhe mitigimi

| Rreziku | Pse ka rëndësi | Mitigimi i rekomanduar | Testi i suksesit |
|---|---|---|---|
| Besim i ulët te output-i i prerjes | Një gabim kushton material dhe dërgesë | Pilot me pjesë reale, preview, pre-flight dhe versionim | Zero gabime kritike në 3 projekte radhazi |
| Migrim nga Excel/CAD/manual | Katalogët dhe standardet janë të shpërndara | Import CSV, wizard materialesh, template fabrike, onboarding | Koha deri te projekti i parë prodhues |
| Varësi nga procesi ekzistues | Punishtja mund të ketë SketchUp/PolyBoard ose lista të veta | Eksport PDF/CSV/DXF sipas nevojës, mos kërko migrim total ditën e parë | Përdoruesi ruan procesin paralel vetëm për verifikim |
| Kurbë mësimi | Parametrat dhe nesting-u kërkojnë kuptim | 3 skenarë guided, video lokale, sample kitchen/wardrobe | Koha e trajnimit dhe numri i tickets |
| Mungesë interneti ose privatësie | Punishtet mund të duan local-first | Ruaj workflow lokal; sync cloud opsional dhe politika të qarta | Projekt i plotë pa cloud, kur lejohet |
| Scope creep i CNC-së | Shumë makina dhe kontrolle ndryshojnë | Profile të kufizuara, certifikim për makinë, add-on me kontratë | Test fizik me pjesë dhe procesverbal |
| Çmim i gabuar | Ballkani kërkon hyrje të ulët; EU kërkon support/SLA | A/B tiers, annual vs monthly, pilot i paguar | Konvertim trial, retention dhe ARPA sipas segmentit |
| Mospërputhje e katalogut | Hardware/materialet ndryshojnë sipas fabrikës | Versionim, owner i katalogut dhe release notes | Zero ndryshim i heshtur në projektet aktive |
| Dependencë nga 3ds Max | Disa klientë nuk e përdorin, disa e kërkojnë | Mbaj Workshop standalone; licenco urën si vlerë të veçantë | Aktivizim dhe përdorim sipas roleve |
| Premtime marketingu të tepërta | Konkurrentët kanë claims që kërkojnë verifikim | Matje para/pas dhe case studies të etiketuara | Çdo claim lidhet me dataset/pilot konkret |

## 8. Roadmap i rekomanduar

### Faza 0 — 0–6 javë: paketim dhe prova e vlerës

- Stabilizoni demo-n e tri rrjedhave: Architect→3ds Max, Workshop→Nesting/QR dhe Linkage Door.
- Krijoni landing pages të ndara sipas rolit dhe kalkulator të thjeshtë ROI me inpute të shënuara si supozime.
- Përgatitni dy pilotë të paguar: një punishte që përdor SketchUp/CAD dhe një punishte që nuk e përdor.
- Matni: kohë nga dimensionet në cutlist, kohë në nesting, rikonfigurime, gabime, waste, kohë mësimi dhe numër projektesh të përsëritura.
- Mos investoni ende në shumë post-processors pa të dhëna përdorimi.

### Faza 1 — 1–3 muaj: Commercial MVP

- Auth, organizata, role dhe ruajtje/sync cloud opsional.
- Billing dhe entitlement për Designer, Workshop, Suite dhe add-on.
- Motor kostoje: fletë, kantim, hardware, waste, punë, marzh; preventiv PDF me logo.
- Pre-flight manufacturing check me shpjegim të gabimit dhe invalidim të fortë.
- Audit i eksportit dhe recovery/version history.
- Pastrim i nesting-ut për stone/glass/alu/PVC dhe rregulla të qarta për materialet jo-drusore.

### Faza 2 — 3–6 muaj: Workshop trust layer

- Biblioteka të versionuara për materiale, hardware, trashësi, shpime, lidhje dhe kantim.
- Report builder, template sheet, barcode opsional dhe QR label settings.
- Import CSV/standard templates dhe migration assistant.
- Pilot CNC me 2–3 makina konkrete; dokumentoni formatet, kufijtë dhe përgjegjësinë.
- Support portal, changelog dhe matje të SLA-së.

### Faza 3 — 6–12 muaj: B2B dhe zgjerim europian

- White-label domain/brand, katalog distributorësh, price rules, user provisioning dhe audit trail.
- API/export për ERP/CRM/order intake; mos premtoni integrim pa specifikim të sistemit.
- Multi-language UI dhe dokumentacion: shqip, anglisht, italisht, gjermanisht; UK me dokumentacion të veçantë të çmimit/VAT.
- Site plans dhe volum pricing për organizata.
- Case studies të kontrolluara me metrikë para/pas, të etiketuara si rezultate të klientit dhe jo garanci universale.

### Faza 4 — pas 12 muajsh: platformë e certifikuar Design-to-Factory

- Post-processors të certifikuar sipas makinës dhe versionit.
- Simulim më i thellë, toolpaths, offcut inventory dhe optimizim multi-sheet.
- Partner program për resellerë/distributorë.
- Marketplace i bibliotekave me versionim dhe pronësi të qartë.
- SLA enterprise vetëm pasi të jenë matur uptime, incident response, backup/restore dhe kontrolli i release-ve.

## 9. Plan validimi i pricing-ut

Para publikimit të çmimeve përfundimtare:

1. Intervistoni të paktën 10 blerës të mundshëm në Ballkan dhe 10 në EU/UK, të ndarë mes arkitektëve, mobilerive dhe distributorëve.
2. Jepuni demo të njëjtë, por ofertë sipas rolit; mos pyesni vetëm “sa do paguaje?”, por kërkoni procesin aktual, koston e gabimit dhe kohën e rikonfigurimit.
3. Testoni tri ankora për Workshop dhe Designer, pa i quajtur çmime tregu.
4. Ofroni pilot të paguar 30–60 ditë me kriter daljeje: projekte reale, eksport, QR, kontroll fizik dhe review.
5. Matni willingness-to-pay sipas **site**, **user**, **projektit** dhe **volumit të fletëve**, sepse modeli optimal mund të ndryshojë sipas segmentit.
6. Publikoni çmimin vetëm kur përfshirjet, kufijtë, support-i, VAT-i, ruajtja e të dhënave dhe cancelation janë të qarta.

## 10. Përfundim dhe vendim i rekomanduar

Vendimi i rekomanduar është: **role-based packages + Suite upsell + B2B white-label quote-based**. Kjo strukturë e përshtat monetizimin me vlerën reale të secilit përdorues, lejon hyrje të ulët në Ballkan, mban ARPA më të lartë në Itali/Gjermani/UK dhe krijon një kanal enterprise pa e ngarkuar menjëherë produktin self-service me kompleksitetin e fabrikave.

3DPanel duhet të fitojë jo duke pretenduar se ka më shumë funksione se çdo konkurrent, por duke qenë më i shpejtë për t'u provuar dhe më i qartë në rrugën **brief → model → 3ds Max/PDF → nesting → QR → punishte**. Diferencimi teknik tashmë ekziston në disa pika; diferencimi tregtar do të vijë nga pre-flight, costing, biblioteka të versionuara, onboarding dhe prova të matshme në makina reale.

---

## References

**[1]** 3DPanel Studio, “Përmbledhje ekzekutive — 3DPanel Studio (v2.9.1)”, brief produkti i furnizuar për këtë analizë, `/home/ubuntu/upload/pasted_content.txt`. Përfshin gjendjen teknike, pesë vertikalet, nesting/QR, ProjectDocument, 3ds Max bridge, segmentet dhe mungesat për SaaS.

**[2]** Dossier i analizave konkurruese i furnizuar për këtë detyrë, me burime zyrtare dhe reseller për ArchiWood, SketchUp/Trimble, PolyBoard/Boole, Wood Designer, Cabinet Vision/Hexagon, PYTHA, Coohom dhe burimet përkatëse të pricing-ut. Çmimet e konkurrentëve të shënuara si quote-based, reseller, rajonale ose kontradiktore nuk trajtohen si çmime universale; për çmime aktuale duhet ofertë direkte nga furnizuesi/distributori.

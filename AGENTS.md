# Udhëzime për Agjentët dhe Zhvilluesit (AGENTS.md)

1. **Lexoni SSOT-in Paraprakisht**: Para çdo ndryshimi ose shtimi veçorie, lexoni dokumentacionin SSOT te `docs/ssot/README.md`.
2. **Kodi dhe SSOT**: Kodi është e vërteta aktuale. Nëse kodi dhe SSOT ndryshojnë, kodi ka të drejtë dhe SSOT duhet të korrigjohet në të njëjtin Pull Request / tur.
3. **Pa Hamendje**: Asnjë llogaritje apo specifikim nuk merret me hamendje. Referojuni kodeve burimore sipas simboleve dhe skedarëve.
4. **Testimi i Detyrueshëm**: Çdo veçori e re ose ndryshim duhet të shoqërohet me testet përkatëse në `tests/` dhe të kalojë `npm run build` dhe `npx vitest run` pa asnjë dështim.
5. **Regjistri i Ndryshimeve**: Përditësoni gjithmonë `docs/ssot/CHANGELOG.md` për çdo ndryshim arkitekturor ose funksional.

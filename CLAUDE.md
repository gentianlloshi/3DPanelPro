# 3DPanel Studio v3.0.0 — Agent Engineering & Architecture Guardrails

## 1. SINGLE SOURCE OF TRUTH (SSOT) & CORE DOCS
- **Primary SSOT:** `docs/ssot/` (`README.md`, `SSOT_v2.5.1.md`, `CHANGELOG.md`) + `npm run build:docs` -> `docs/SSOT_UNIFIED.md` (`v3.0.0`)
- **LRGX Building Engine Rules:** `docs/skills/lrgx_building_engine.md` & `docs/skills/lrgx_multiroom_architecture.md`
- **No Guessing & SSOT Sync:** Asnjë llogaritje apo specifikim nuk merret me hamendje (referojuni kodeve burimore). Nëse kodi dhe SSOT ndryshojnë, kodi ka të drejtë dhe kapitujt `docs/ssot/` + `npm run build:docs` duhet të përditësohen në të njëjtin tur.
- **Units & Coordinate Systems:**
  - Internal `LRGX` building geometry & Schema v3/v4 strictly use **centimeters (`cm`)**.
  - Furniture & 3ds Max bridge (`BUILD_PROJECT` / `3dpanel.project.build.v1`) convert `cm -> mm` using the strict right-handed mapping: `(Max.X, Max.Y, Max.Z) = (xMm, -zMm, yMm)`.

## 2. ARCHITECTURE & NON-REGRESSION RULES
- **Standalone Building Module:** `LRGX` building state lives in `src/context/LrgxBuildingContext.tsx` (`BuildingWorkspace`) and MUST NOT be coupled back into Kitchen-only state (`App.tsx`).
- **No CSG / Booleans:** Wall cutouts in `src/components/lrgx/buildLrgxBuilding.ts` must strictly use grid cell subdivision (`xs`/`zs` via `lrgxWallSubdivide`).
- **WebGL Resource Hygiene:** Always dispose geometries, materials, and textures with `disposeThreeSubtree()` on rebuild/unmount.

## 3. LIVE VERIFICATION WORKFLOW (`3dpanel-mcp` + `max-ultra-mcp`)
- Use `3dpanel-mcp` (`ws://127.0.0.1:3945`, open app with `?mcp=true`) instead of OS/Computer Use clicks.
- Before marking any task complete, run and verify:
  1. `npx tsc --noEmit` (0 errors)
  2. `npx vitest run` (all 405+ tests passing)
  3. `npm run build` (clean production bundle)

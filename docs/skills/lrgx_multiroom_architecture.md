# SKILL: LRGX-MULTIROOM-ARCHITECTURE (REFACTOR TO STANDALONE MODULE)

## 1. ARCHITECTURAL SEPARATION
- **Extract from Kitchen:** Move `BuildingGeneratorPanel` and `PlanEditor2D` OUT of the Kitchen-only toolbar (`App.tsx`) into a standalone top-level workspace **`BuildingWorkspace` (`activeModule === 'building'`)**, accessible via a dedicated card in `ModuleLauncherHome.tsx`.
- **Persistent Global Store (`LrgxBuildingContext`):** Store the active building recipe (`outline`, `settings`, `openings`, `interiorWalls`, `rooms`, `placements`) in a shared React context + `localStorage` / `ProjectDocument` so ALL furniture modules (`kitchen`, `wardrobe`, `hallway`, `tvFurniture`, `linkageDoor`) can read it simultaneously.

## 2. MULTI-ROOM / ZONE DEFINITION (`LrgxRoomZone`)
- Extend `LrgxSettings` with `interiorWalls?: LrgxInteriorWall[]` and `rooms?: LrgxRoomZone[]`, where each room defines `id`, `name`, `level` (1..stories), and `polygon`.
- Render `interiorWalls` in `PlanEditor2D.tsx` and `buildLrgxBuilding.ts`, and export them in `encodeLrgxRecipePayload` for 3ds Max.

## 3. TARGET ROOM & WALL SELECTOR IN ALL FURNITURE WORKSPACES
- Mount `<RoomPlacementBar moduleType="..." />` in Kitchen, Wardrobe, Hallway, TV Furniture, and Linkage Pocket Door workspaces.
- Render the surrounding `LrgxBuilding3D` room context with wall transparency toggle (`solid | transparent | hidden`).

## 4. MCP & VERIFICATION
- Add `building_manage_room` and `assign_module_to_room` to `3dpanel-mcp` (`server/mcp/protocol.ts`).
- Verify every sprint with `tsc --noEmit`, `vitest run`, `npm run build`, and `capture_viewport`.

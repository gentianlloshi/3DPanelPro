# SKILL: LRGX-BUILDING-ENGINE (PORTING Room_Generator_Next_0_5.ms)

## 1. STRICT COMPATIBILITY & NON-REGRESSION
- **Preserve Existing MCP & Kitchen Engine:** Do NOT break existing kitchen `layoutShape` (`Straight`, `LShape`, `UShape`) or any of the 344 existing unit tests. Introduce `LRGX` as a dedicated **Building / Room Generator** workspace & recipe (`schema: 3`, `units: "cm"`).
- **MCP Self-Verification:** After building any 3D geometry in Three.js, use the live `3dpanel-mcp` tool `capture_viewport` (`cameraPreset: "iso"`, `"top"`, `"inside"`) to visually inspect wall corners, window cutouts, stairs, and roof alignment before finishing a sprint.

## 2. MATHEMATICAL & TOPOLOGICAL PARITY WITH MAXSCRIPT (`LRGX`)
- **Units:** Keep all internal `LRGX` geometry and JSON Schema v3 strictly in **centimeters (`cm`)**, matching `LRGX3_Encode` in `Room_Generator_Next_0_5.ms`.
- **Centerline Outline:** `outline` knots (`{x, y, z}`) define the **wall CENTERLINE**. Compute `inner` (`+wallThickness/2`) and `outer` (`-wallThickness/2`) polygons using the exact miter-intersection math from `LRGX_Offset`.
- **Grid-Based Wall Cutouts (`LRGX5_Wall`):** Never use CSG/Booleans for `LRGX` walls. Subdivide each wall segment into `xs` and `zs` cells around openings and emit clean `BufferGeometry` faces with outward-facing normals (`reverseOrder` based on `LRGX_Area` sign).
- **Slabs & Stairwells (`LRGX_Slab`):** Extrude `outer` contour with `THREE.Shape` and subtract `stairData.hole` via `shape.holes` on intermediate floors/ceilings.

## 3. MEMORY & PERFORMANCE
- Always dispose previous `BufferGeometry` and `Material` instances on every parametric rebuild.
- Use `InstancedMesh` or merged `BufferGeometry` for repeated stair steps, risers, and trim segments.

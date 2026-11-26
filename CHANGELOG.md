# Changelog

## M0, foundation (2026-11-25)

- Project setup copied from Foliage: workspaces, TypeScript, Vite, Vitest, the studio's shell, the loop's files, the guard, the gate.
- `@crag/core`: the rock mass as a field (beds and two joint sets, irregular spacing, blocks kept and lost, rounding and opened joints), dual contouring to a closed mesh, four levels by quadric error, charts by face direction, baked colour, normal, occlusion/roughness and height maps.
- `@crag/three`: rock meshes with their maps and levels, and the stage.
- `@crag/export`: GLB with `MSFT_lod`, a baseline JPEG encoder, the `crag` command.
- Studio at port 5211 with `window.cragStudio`.
- Three rocks: `cobble`, `block`, `great-block`, one per size class.

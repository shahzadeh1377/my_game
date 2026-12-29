# Character production register and dossier rules

## Inventory target

The project production inventory is 32 character IDs:

- 18 regular enemies
- 4 bosses
- 10 defenders

The detailed character register and visual references are inside `green-defense-art-design-reference-v2.zip`. The exact implementation IDs must be cross-checked against the actual game source and the original source-pack manifest before any asset is named or integrated.

Do **not** invent IDs, silently rename IDs, or infer that a display name equals a runtime ID. Maintain an explicit mapping of:

- canonical runtime ID
- display name
- role (regular enemy / boss / defender)
- biome/world appearance
- current source file(s)
- source provenance
- rig family
- attack/ability hooks already present in code
- target animation states
- frame counts and fps
- measured root pivot, baseline and attachment sockets
- production state and verification evidence

## Defender IDs — preserve exactly

1. `dewbell`
2. `thornlance`
3. `embercup`
4. `barkshield`
5. `mosskeeper`
6. `bloomweaver`
7. `snaptrap`
8. `voltfern`
9. `sunspire`
10. `willowward`

If the game source spells an ID differently, record the discrepancy and use the current runtime ID as the integration authority. Do not mass-rename IDs.

## Skeleton family exception — four visibly distinct designs

The following IDs have historically shared one original sprite asset:

- `shield_skeleton`
- `skeleton_guard`
- `bone_raider`
- `bone_spearman`

They require distinct silhouettes, anatomy details, equipment, posture, weapon/shield design, and combat read. A palette swap or recolor alone is a rejection. Reuse a common skeleton rig only where the anatomy genuinely supports it; each variant still needs its own equipment geometry, attachment sockets and authored poses.

## Dossier template — one per canonical character ID

Each dossier must include:

1. Identity: runtime ID, role, source paths, world/biome, combat function.
2. Visual thesis: silhouette, proportions, palette, material language, distinguishing features.
3. Anatomy: head/torso/limb proportions, joints, deformation limits, asymmetry.
4. Equipment: exact weapon/shield/ornament geometry and ownership of each attachment.
5. Rig: bone hierarchy, pivot coordinates, socket coordinates, root origin, baseline.
6. Motion: required states, frame count, fps, timing curve, anticipation, contact, recovery, secondary motion.
7. Gameplay events: hit frame, projectile spawn, damage window, interruption and death semantics.
8. Technical output: transparent PNG paths, manifest entries, atlas policy and metadata.
9. QA: static silhouette, animation readability, alpha-edge, pivot stability, scale and biome contrast.
10. State: specified / designed / rendered / integrated / tested / browser verified / visually reviewed.

Do not mark a dossier complete while any required field is a guess. If data cannot be measured from the available layered source, mark it `MEASURE_FROM_SOURCE` and request/produce an isolated layered master before rigging.

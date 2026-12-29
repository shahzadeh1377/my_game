# Google AI Studio — final production handoff prompt

You are working in the existing GREEN DEFENSE game repository. This is an implementation task, not a request to invent a new game.

## Repository and source rules

- Main game repository: `shahzadeh1377/my_game`.
- This handoff package is in branch `art/animation-production-v2`.
- Read-only original art/reference source repository: `shahzadeh1377/javad1377`.
- First read `docs/ART_ANIMATION_PRODUCTION_V2/README.md`, then every file in `docs/ART_ANIMATION_PRODUCTION_V2/`, then inspect the two source ZIPs in the published Release `green-defense-animation-production-reference-bundle-v3`.
- The Release contains the original source archive and art design reference archive, preserved with checksum records. Extract them into a temporary audit folder; do not modify their contents.
- Do not claim the old 40.7 MB local advanced blueprint ZIP is included. It is not. The v3 Release is the actual published handoff package.
- Do not assume that reference/concept images are runtime-ready animation frames.

## Mission

Build a professional, production-ready character-art and animation pipeline for all existing GREEN DEFENSE characters, then execute the Shield Skeleton pilot before scaling to the remaining inventory.

The target inventory is 32 IDs: 18 regular enemies, 4 bosses and 10 defenders. Derive the exact ID/name mapping from the v2 production register, the original source manifest and the current game code. Never invent or rename runtime IDs.

The ten existing defender IDs are: `dewbell`, `thornlance`, `embercup`, `barkshield`, `mosskeeper`, `bloomweaver`, `snaptrap`, `voltfern`, `sunspire`, `willowward`.

The four existing skeleton variants — `shield_skeleton`, `skeleton_guard`, `bone_raider`, `bone_spearman` — must become four genuinely distinct designs. Recoloring one base sprite is not accepted.

## Phase 1 — repository and source audit (do first)

1. Inspect the complete repository tree, game source, renderer, current character registry, all asset references, save-data schema and the six worlds.
2. Extract the source ZIPs and inventory every file. Record SHA-256 and file counts. Identify which items are reference images, source masters, videos, contact sheets or existing runtime art.
3. Produce an exact 32-character register with runtime IDs and source paths. Resolve all discrepancies between art register and code without changing runtime IDs.
4. Trace how animation state, attack timing, projectiles, hit/death, audio, pause and simulation time work today.
5. Identify the actual original sprite files and dimensions for every character.
6. Report missing/ambiguous/layered-source issues. Do not guess pivots from flattened previews.

## Phase 2 — production design system

For every character, prepare a dossier covering visual thesis, anatomy, silhouette, palette, equipment, rig family, bone hierarchy, measured root pivot/baseline, named attachment sockets, animation states, timing, gameplay events, runtime output paths and QA.

Use shared rigs only when anatomy supports them. Create coherent rig families (biped, quadruped, creature/plant, rooted defender, boss as appropriate), but keep each character’s silhouette, body mechanics and equipment specific.

All held weapons/shields must stay attached to measured sockets throughout movement and attacks. No popping, hand swapping, accidental disappearance, shape drift, eye-color changes, foot sliding, scale pumping or disconnected joints.

## Phase 3 — Shield Skeleton pilot

Produce the Shield Skeleton first and do not start mass conversion until it passes review:

- Idle: 8 frames, loop.
- Walk: 8 frames, loop.
- Attack: 10–12 frames, one-shot with documented contact frame.
- Hit: 4 frames, one-shot.
- Death: 10 frames, one-shot.
- Entrance: 36 frames, one-shot.

These are target counts. Measure pivots and socket coordinates from the actual source master. Deliver transparent RGBA PNG frames with identical canvas dimensions, stable pivot/baseline and no clipping. Preserve skull, eye color, bone material, armor, shield and weapon exactly across the sequences.

Create a contact sheet, per-frame inspection report, manifest, dossier and browser preview. Synchronize the attack contact marker to the game's existing authoritative damage event. Do not change damage, attack cadence or balance to fit the art.

## Phase 4 — remaining character production

After Shield Skeleton approval:

1. Create four visually distinct skeleton variants.
2. Complete the four bosses, preserving their current mechanics and telegraphs.
3. Complete the remaining regular enemies.
4. Complete the ten defenders and their required appearance/upgrade levels without changing their abilities, economy or stats.

Maintain a production register with per-character state. Do not report all 32 rendered until all actual frame files exist and pass checks.

## Phase 5 — runtime integration

- Keep existing art intact.
- Stage new assets under `public/assets/art_v2/` behind the current/explicit feature flag.
- Use a manifest-driven loader and safe fallback to the original sprite.
- Reuse the current animation/combat architecture. Do not introduce duplicate damage systems or let variable render fps change simulation outcomes.
- Map authored event markers to the current event model. Avoid duplicate projectile, damage, death or sound events during pause, interruptions or state re-entry.
- Do not modify gameplay balance, economy, progression, save data, the six worlds or the offline desktop HTML behavior.
- Keep the UI English-only.

## Phase 6 — validation and evidence

Run:
`python tools/validate_art_v2_assets.py <manifest>`
`python -m unittest discover -s tests -p 'test_*.py' -v`

Also test actual game integration: missing asset fallback, deterministic event timing, attack/impact alignment, loop seams, pause/resume, low render fps, mobile viewport, offline standalone HTML and Android wrapper.

Show evidence separately for:
- Specified
- Designed
- Rendered
- Integrated
- Unit Tested
- Integration Tested
- Browser Verified
- Visually Reviewed
- Audio Verified
- Physical Device Verified

A model sheet, prompt, placeholder, contact sheet or validator pass is not a finished animation. Do not claim visual review without inspecting the actual output frames at native and gameplay scale.

## Phase 7 — Git safety and delivery

Work only on branch `art/animation-production-v2`. Keep commits scoped and understandable. Do not push incomplete runtime assets into the default branch. Open a PR only after the pilot has evidence and the feature-flagged implementation is safe.

At completion, report exact commit SHAs, changed paths, generated asset counts, tests and failures, browser/device evidence, unresolved blockers and rollback procedure. Never claim an upload, test or visual approval that did not actually occur.

# Shield Skeleton — first production pilot

## Why this pilot comes first

Shield Skeleton is the pipeline proof: it exercises biped anatomy, shield/weapon continuity, defensive posture, locomotion, attack timing, hit reaction, death and a one-shot entrance. Its quality gate must pass before scaling the same pipeline across the remaining inventory.

## Required source inspection

Locate the exact `shield_skeleton` runtime ID, every current sprite reference, original flattened source, and any available model/motion references in the v2 art design archive. Measure pivots and sockets from the actual source. Do not make up coordinates from a small contact-sheet preview.

## Target state inventory

| State | Frames | Playback | Notes |
|---|---:|---|---|
| Idle | 8 | Loop | Stable guard pose, controlled breathing/armor micro-motion |
| Walk | 8 | Loop | Clear foot plants, weight transfer and shield carried by the arm |
| Attack | 10–12 | One-shot | Wind-up, committed strike, authored contact, recoil and recovery |
| Hit | 4 | One-shot | Compact readable impact; no equipment teleport |
| Death | 10 | One-shot | Controlled collapse with persistent shield/weapon continuity |
| Entrance | 36 | One-shot | Staged arrival; keep distinct from ordinary locomotion |

These are production targets, not proof that frames already exist. The animation lead may adjust only with a written reason and approval.

## Required visual invariants

- Skull shape, eye color, bone tone, armor, shield and weapon stay identical through all frames.
- Shield and weapon remain attached to their measured sockets.
- Hands do not change grip between adjacent frames without a clearly animated transition.
- Feet contact the same ground baseline; no sliding or hovering on planted frames.
- Character scale and root pivot do not jitter.
- Shield silhouette stays legible at actual gameplay scale.
- Attack contact aligns with the existing combat hit/damage event, not merely with a visually dramatic pose.

## Acceptance gates

1. Contact sheet reviewed at native scale and at in-game scale.
2. Every individual frame inspected for silhouette, clipping, alpha fringe and equipment continuity.
3. Automated manifest and PNG checks pass.
4. Browser animation preview shows seamless idle/walk loops and clean one-shots.
5. Attack impact is frame-synchronized to the existing combat event.
6. Visual reviewer explicitly approves the pilot.
7. Integration occurs behind the v2 feature flag; original sprite path remains available for rollback.

Do not claim a finished pilot based on a model sheet, a motion reference, a procedural placeholder, or a prompt alone.

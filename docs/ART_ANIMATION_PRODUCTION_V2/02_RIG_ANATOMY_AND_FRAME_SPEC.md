# Anatomy, rigging and frame production standard

## Visual target

The art must look intentionally designed for a commercial tower-defense game: coherent anatomy, confident silhouettes, controlled line/edge quality, readable materials and coordinated body mechanics. Avoid generic AI morphing, random accessory flicker, texture drift, sliding feet, rubber limbs and disconnected weapon motion.

## Source measurement — never guess pivots

Before animation, inspect the exact source master and identify:

- canvas dimensions and visible content bounds
- ground-contact baseline
- root/character origin
- pelvis/torso/head centers
- shoulder, elbow, wrist, hip, knee and ankle pivots
- weapon hand grip and weapon hinge
- shield attachment
- eye positions and facial landmarks
- projectile muzzle / effect origin
- shadow anchor, if the renderer uses one

Store coordinates in source-pixel space and normalized 0..1 space in the dossier. State the measurement method and source image. A flattened preview can guide visual direction but cannot prove hidden joint placement.

## Rig families

Create shared rig families only when they are anatomically justified. Potential families include bipedal skeletal, quadruped, plant/creature, rooted tower/defender, and large boss. Do not force a rooted defender into a humanoid rig or force different creature silhouettes into one template.

Each rig specification must include a parent-child hierarchy, local transform, pivot, rotation/deformation limits, attachment sockets, mirroring policy, root motion policy and idle secondary-motion controls.

## Stable frame geometry

- Use transparent RGBA PNG frames for source-of-truth runtime frames.
- Keep identical canvas size, root pivot and baseline across all frames of a state.
- Keep the character fully inside every cell with no clipped weapon tips, leaves, feet or effects.
- Do not crop each frame independently.
- Do not add baked background, ground, UI, labels or contact-sheet borders to runtime frames.
- Preserve exact eye color, armor materials, weapon design and character proportions across a sequence.
- Avoid frame-to-frame scale pumping or horizontal drift.
- Keep independent layers for body parts and effects where that improves iteration, but deliver flattened runtime frames plus source masters.

## Attachment continuity

Every held weapon and shield has a named socket. The object must remain attached to the same hand/socket throughout anticipation, attack, recovery, hit and locomotion unless the action explicitly releases it. No sudden appearance/disappearance, hand swapping, shape mutation or inconsistent grip.

## Animation quality principles

Use coordinated full-body mechanics: anticipation, weight transfer, joint sequencing, contact, recoil and recovery. Feet must plant during planted phases. Root movement must be deliberate and consistent with gameplay motion. Secondary motion must follow the force and not distract from the main action.

Animation loops need seamless first/last-frame continuity. One-shot attacks/deaths must not loop. Use authored event markers rather than guessing the impact frame at runtime.

## Suggested file layout

```
public/assets/art_v2/
  characters/
    <runtime_id>/
      source/
      idle/frame_000.png
      walk/frame_000.png
      attack/frame_000.png
      hit/frame_000.png
      death/frame_000.png
      manifest.json
      dossier.md
```

Do not place unverified frames in the production path. Use a staging folder until validation and review are complete.

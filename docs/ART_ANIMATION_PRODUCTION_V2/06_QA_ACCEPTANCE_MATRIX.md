# QA gates and acceptance matrix

## Automated checks

- [ ] ZIP source archives match pinned byte sizes and SHA-256 digests.
- [ ] Both source archives pass `unzip -t`.
- [ ] Character IDs are unique and exactly match runtime IDs.
- [ ] Every production state contains frames and valid fps.
- [ ] Every frame path is relative and remains inside the asset root.
- [ ] Every PNG exists and has consistent dimensions per state.
- [ ] Every frame uses the required alpha-capable format.
- [ ] No duplicate gameplay event fires for a single action instance.
- [ ] No runtime asset references a missing file.

## Art/animation review

- [ ] Strong silhouette and role recognition at native gameplay scale.
- [ ] Stable palette, eye color, anatomy and equipment across all frames.
- [ ] Weapon/shield remain attached to their measured sockets.
- [ ] No frame pops, limb disconnections, morphing, clipping or accidental transparency.
- [ ] Feet plant and release intentionally; no sliding in planted phases.
- [ ] Body mechanics show anticipation, weight transfer, contact and recovery.
- [ ] Idle/walk loops have a clean seam.
- [ ] One-shot actions do not loop.
- [ ] Attack visual contact and gameplay resolution agree.
- [ ] Bosses remain readable against biome effects and other enemies.
- [ ] Defender silhouettes and effects remain readable when many units are on screen.

## Integration/regression review

- [ ] Existing character IDs and save-data mappings remain unchanged.
- [ ] Original art can be restored instantly by disabling the v2 feature flag.
- [ ] Six worlds and their biome mechanics remain unchanged.
- [ ] No economy, progression, targeting, damage or cooldown changes.
- [ ] Standalone desktop HTML works offline.
- [ ] English-only UI is preserved.
- [ ] Responsive mobile layout remains usable.
- [ ] Android wrapper loads the same approved assets without breaking landscape layout.

## Verification labels

Report each result independently: Unit Tested, Integration Tested, Browser Verified, Visually Reviewed, Audio Verified, Physical Device Verified. Do not collapse them into a single “all tests passed” statement.

## Release blocker rules

Any missing source file, unmeasured pivot, duplicated skeleton design, inconsistent weapon attachment, loop seam, combat event drift, gameplay regression or unreviewed visual is a blocker. Keep the asset staged and the feature flag off until resolved.

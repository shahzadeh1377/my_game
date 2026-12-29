# GREEN DEFENSE — Animation Production Reference Bundle v3

This branch is the canonical art/animation handoff for the GREEN DEFENSE project.

## What this bundle contains

The published GitHub Release is assembled by GitHub Actions from two already-published, SHA-256-pinned source archives in the read-only art-reference repository, plus the production documents and validator code in this branch:

1. `green-defense-art-source-pack.zip` — original art source material, masters, stage images, reference videos, contact sheets and source manifest.
2. `green-defense-art-design-reference-v2.zip` — individual character concepts, Shield Skeleton model/motion references, the 32-character production register, asset/runtime contract and import guidance.
3. The documents in `docs/ART_ANIMATION_PRODUCTION_V2/` — rig, anatomy, animation, event, integration and QA standards, plus the AI Studio handoff prompt.
4. `tools/validate_art_v2_assets.py` and unit tests — local, dependency-free validation for future runtime PNG frames/manifests.

The bundle is a reassembled handoff package, **not** a byte-for-byte copy of the unavailable 40.7 MB local archive previously described in conversation. See `00_SOURCE_AND_STATUS.md`.

## Release

Expected tag: `green-defense-animation-production-reference-bundle-v3`

The release is considered published only after the workflow completes successfully and the Release API shows the assets. The workflow records SHA-256 values and validates both upstream ZIP files and the assembled ZIP.

## Important production truth

The upstream art ZIPs contain source/reference material. They are **not** finished runtime animation frame sets. The new runtime frames must still be designed/rendered, integrated behind the existing `public/assets/art_v2/` feature boundary, tested, and visually reviewed. Do not mark reference images as integrated animation assets.

## Required production order

1. Audit source IDs and original runtime sprite use.
2. Prepare a complete per-character register from the v2 register and actual game source.
3. Produce the Shield Skeleton pilot to prove the pipeline.
4. Distinguish the four skeleton variants as genuinely different designs.
5. Continue through bosses, regular enemies, and defenders in approved priority order.
6. Validate frames, pivots, metadata, event timing, gameplay readability and browser rendering.
7. Promote assets only after explicit approval and regression testing.

Start with `07_GOOGLE_AI_STUDIO_HANDOFF_PROMPT.md`.

# Source audit, provenance and truthful status

## Canonical repositories

- Main game implementation: https://github.com/shahzadeh1377/my_game
- Read-only art source/reference repository: https://github.com/shahzadeh1377/javad1377

Do not confuse these repositories. Do not commit game changes into the art source repository. Do not modify the upstream source releases.

## Pinned upstream source archives

| Archive | Upstream release | Exact size | SHA-256 |
|---|---|---:|---|
| `green-defense-art-source-pack.zip` | `javad1377`, tag `new` | 25,896,671 bytes | `f5b80de56af246fc40f2d4e8bf5d9e6a00c010333eb50b3a2ca4dbaa8235b91d` |
| `green-defense-art-design-reference-v2.zip` | `javad1377`, tag `green-defense-art-design-reference-v2` | 35,825 bytes | `1d6d6cf582fe3c506573988f2d24868ab2149dc5acf4922aa87cfcaa5a64fc07` |

The release workflow downloads these exact public URLs, verifies exact byte sizes and SHA-256, runs `unzip -t`, and then packages the untouched ZIP files alongside the handoff documents.

## Previous local archive — not present in this workspace

A separate archive named `green-defense-advanced-animation-production-blueprint-v2.zip` was previously reported as 40,743,146 bytes with SHA-256 `756a0c407429d6085345d05b1d0b78aea8334d492fb54e1fe8c8cef77b193837`. It is not present in the current execution workspace and was not found among the public releases inspected. It is therefore **not** included and must not be described as uploaded, reconstructed byte-for-byte, or verified here.

This v3 handoff is a new, honest reassembly from the actual upstream source archives and the technical documents in this branch.

## Status vocabulary

Use these terms literally:

- **Specified**: requirements and acceptance criteria are written.
- **Source archived**: original source/reference archive is available and checksum-verified.
- **Designed**: a character/rig/motion design has been approved.
- **Rendered**: actual new transparent runtime frames exist.
- **Integrated**: frames are wired into the game through the intended asset path and feature gate.
- **Unit tested**: automated tests passed.
- **Integration tested**: game systems, timing and asset loading tested together.
- **Browser verified**: actual browser execution was tested.
- **Visually reviewed**: rendered frames/gameplay were inspected at native and gameplay scale.
- **Audio verified**: sound timing and mix were auditioned.
- **Device verified**: tested on a physical Android device.

A source reference is not a rendered asset. A passing validator is not visual approval. A browser test is not physical-device verification.

## Protected project constraints

Preserve all existing gameplay, economy, save data (including SaveDataV2 compatibility), six worlds, character IDs, difficulty, boss behavior, progression, offline standalone desktop HTML, and English-only UI. Do not rebalance or refactor unrelated systems as part of art integration.

Keep runtime v2 assets behind the existing `public/assets/art_v2/` feature boundary and an explicit feature flag until parity and regression gates pass. Never overwrite original shipped sprites during the pilot.

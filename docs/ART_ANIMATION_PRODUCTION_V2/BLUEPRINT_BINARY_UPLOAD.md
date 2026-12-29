# GREEN DEFENSE — Animation Blueprint v2 Binary Upload

The binary archive is supplied separately by the project owner.

## Required archive

Filename:
`green-defense-advanced-animation-production-blueprint-v2.zip`

Expected SHA-256:
`756a0c407429d6085345d05b1d0b78aea8334d492fb54e1fe8c8cef77b193837`

Verified locally by the handoff author:
- 164 ZIP entries.
- `unzip -t`: no errors.
- Archive size: 40,743,146 bytes.

## Exact upload destination

Place the owner-supplied archive in this branch at:

`artifacts/green-defense-advanced-animation-production-blueprint-v2.zip`

Do not rename or recompress the supplied archive.

## Automated Release publication

The default branch contains:

`.github/workflows/publish-animation-blueprint-v2.yml`

After the exact ZIP is committed to the path above on branch:

`art/animation-production-v2`

GitHub Actions will:
1. Verify the exact SHA-256.
2. Run `unzip -t`.
3. Publish the archive and SHA256SUMS as the release:
   `green-defense-animation-production-blueprint-v2`

Expected download URL after a successful workflow:

https://github.com/shahzadeh1377/my_game/releases/download/green-defense-animation-production-blueprint-v2/green-defense-advanced-animation-production-blueprint-v2.zip

Do not claim the archive is published until the Release asset is present and can be downloaded again.

## If the Google AI Studio workspace does not have the archive

Ask the owner to upload the ZIP directly to the AI Studio project. Do not create an empty placeholder, Git LFS pointer without the actual LFS object, or a text file with the ZIP filename as a substitute.

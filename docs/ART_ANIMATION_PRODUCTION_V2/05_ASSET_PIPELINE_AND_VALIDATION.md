# Asset pipeline, manifest and automated validation

## Pipeline stages

1. **Source audit** — identify runtime ID, original asset, dimensions and renderer path.
2. **Design** — approve silhouette, model sheet, anatomy and palette.
3. **Rig preparation** — measure pivots, joints and attachment sockets.
4. **Blocking** — approve key poses and timing before detailed rendering.
5. **Rendering** — produce transparent RGBA frames and layered source masters.
6. **Validation** — run manifest, PNG alpha, canvas, naming and continuity checks.
7. **Review** — inspect contact sheets and individual frames at gameplay scale.
8. **Integration** — wire through the v2 feature boundary without removing original assets.
9. **Regression** — verify gameplay, economy, save data, offline HTML and Android wrapper.
10. **Promotion** — enable only after explicit approval and rollback path.

## Runtime frame rules

- PNG color type must support alpha (RGBA or indexed with transparency; the current validator enforces RGBA for predictable behavior).
- All frames within a character/state must share dimensions and declared pivot.
- The visible alpha bounds must not clip anatomy or equipment.
- The renderer may atlas frames for performance, but original per-frame PNGs remain the source of truth.
- Do not upscale small sprites with generic interpolation and call the result new art.
- Preserve source masters and provenance for every rendered file.

## Manifest format

The validator expects a JSON object with `schema_version: 1` and a `characters` array. Each character requires a unique `id`, a `rig_family`, and a non-empty `states` object. Each state requires integer `fps` (1–60) and a non-empty `frames` list of relative PNG paths. Paths must remain inside the manifest root. Optional pivot metadata can be stored as `pivot: { "x": 0.5, "y": 0.9 }` using normalized coordinates.

Example:

```json
{
  "schema_version": 1,
  "characters": [
    {
      "id": "shield_skeleton",
      "rig_family": "biped_skeleton_shield",
      "states": {
        "idle": {
          "fps": 8,
          "pivot": { "x": 0.5, "y": 0.92 },
          "frames": ["characters/shield_skeleton/idle/frame_000.png"]
        }
      }
    }
  ]
}
```

The pivot in this example is illustrative only. Replace it with measured coordinates for the actual artwork. Never copy example coordinates into production without measurement.

## Validator usage

From the repository root:

```bash
python tools/validate_art_v2_assets.py path/to/manifest.json
python -m unittest discover -s tests -p 'test_*.py' -v
```

The validator checks structure, IDs, safe relative paths, frame existence, PNG dimensions and RGBA format. It cannot judge animation quality, pivot correctness, pose continuity, gameplay readability or sound. Those require separate visual/gameplay review.

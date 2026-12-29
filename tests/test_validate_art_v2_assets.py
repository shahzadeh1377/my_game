import json
import tempfile
import unittest
from pathlib import Path

from tools.validate_art_v2_assets import safe_asset_path, validate_manifest


def write_minimal_rgba_png(path: Path, width: int = 16, height: int = 16) -> None:
    """Write only the PNG signature and IHDR prefix needed by this header validator."""
    import struct
    path.parent.mkdir(parents=True, exist_ok=True)
    header = (
        b"\x89PNG\r\n\x1a\n"
        + struct.pack(">I", 13)
        + b"IHDR"
        + struct.pack(">II", width, height)
        + bytes((8, 6, 0, 0, 0))
    )
    path.write_bytes(header)


class ValidatorUnitTests(unittest.TestCase):
    def test_safe_relative_path(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.assertEqual(safe_asset_path(root, "frames/a.png"), root / "frames/a.png")

    def test_rejects_path_traversal(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                safe_asset_path(Path(tmp), "../outside.png")

    def test_rejects_duplicate_character_ids(self):
        data = {
            "schema_version": 1,
            "characters": [
                {"id": "shield_skeleton", "rig_family": "biped", "states": {"idle": {"fps": 8, "frames": ["a.png"]}}},
                {"id": "shield_skeleton", "rig_family": "biped", "states": {"idle": {"fps": 8, "frames": ["b.png"]}}},
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_minimal_rgba_png(root / "a.png")
            write_minimal_rgba_png(root / "b.png")
            errors = validate_manifest(data, root)
            self.assertTrue(any("duplicate character id" in error for error in errors))

    def test_accepts_valid_rgba_manifest_and_rejects_bad_fps(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_minimal_rgba_png(root / "frames" / "idle.png")
            valid = {
                "schema_version": 1,
                "characters": [{
                    "id": "shield_skeleton",
                    "rig_family": "biped_skeleton_shield",
                    "states": {
                        "idle": {
                            "fps": 8,
                            "pivot": {"x": 0.5, "y": 0.9},
                            "frames": ["frames/idle.png"],
                        }
                    },
                }],
            }
            self.assertEqual(validate_manifest(valid, root), [])
            invalid = json.loads(json.dumps(valid))
            invalid["characters"][0]["states"]["idle"]["fps"] = 120
            self.assertTrue(any("fps must be an integer" in e for e in validate_manifest(invalid, root)))


if __name__ == "__main__":
    unittest.main()

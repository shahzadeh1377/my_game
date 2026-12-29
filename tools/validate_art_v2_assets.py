#!/usr/bin/env python3
"""Dependency-free validator for GREEN DEFENSE art_v2 frame manifests."""
from __future__ import annotations

import argparse
import json
import re
import struct
import sys
from pathlib import Path
from typing import Any


ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]*$")


def safe_asset_path(root: Path, relative: str) -> Path:
    """Resolve a manifest path and reject absolute paths or traversal."""
    candidate = Path(relative)
    if candidate.is_absolute():
        raise ValueError(f"absolute asset path is not allowed: {relative}")
    resolved_root = root.resolve()
    resolved = (resolved_root / candidate).resolve()
    try:
        resolved.relative_to(resolved_root)
    except ValueError as exc:
        raise ValueError(f"asset path escapes manifest root: {relative}") from exc
    return resolved


def read_png_info(path: Path) -> tuple[int, int, int]:
    """Read PNG IHDR fields; returns (width, height, color_type)."""
    with path.open("rb") as stream:
        header = stream.read(26)
    if len(header) < 26 or header[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError(f"not a valid PNG header: {path}")
    if header[12:16] != b"IHDR":
        raise ValueError(f"PNG does not begin with IHDR: {path}")
    width, height = struct.unpack(">II", header[16:24])
    color_type = header[25]
    if width <= 0 or height <= 0:
        raise ValueError(f"invalid PNG dimensions: {path}")
    return width, height, color_type


def validate_manifest(data: Any, root: Path) -> list[str]:
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["manifest root must be a JSON object"]
    if data.get("schema_version") != 1:
        errors.append("schema_version must equal 1")
    characters = data.get("characters")
    if not isinstance(characters, list):
        return errors + ["characters must be an array"]

    seen_ids: set[str] = set()
    for index, character in enumerate(characters):
        label = f"characters[{index}]"
        if not isinstance(character, dict):
            errors.append(f"{label} must be an object")
            continue
        character_id = character.get("id")
        if not isinstance(character_id, str) or not ID_RE.fullmatch(character_id):
            errors.append(f"{label}.id must be a lowercase runtime-safe ID")
        elif character_id in seen_ids:
            errors.append(f"duplicate character id: {character_id}")
        else:
            seen_ids.add(character_id)

        rig_family = character.get("rig_family")
        if not isinstance(rig_family, str) or not rig_family.strip():
            errors.append(f"{label}.rig_family is required")

        states = character.get("states")
        if not isinstance(states, dict) or not states:
            errors.append(f"{label}.states must be a non-empty object")
            continue

        for state_name, state in states.items():
            state_label = f"{label}.states[{state_name!r}]"
            if not isinstance(state_name, str) or not state_name.strip():
                errors.append(f"{state_label}: state name is required")
            if not isinstance(state, dict):
                errors.append(f"{state_label} must be an object")
                continue
            fps = state.get("fps")
            if not isinstance(fps, int) or isinstance(fps, bool) or not 1 <= fps <= 60:
                errors.append(f"{state_label}.fps must be an integer from 1 to 60")
            frames = state.get("frames")
            if not isinstance(frames, list) or not frames:
                errors.append(f"{state_label}.frames must be a non-empty array")
                continue

            expected_dimensions: tuple[int, int] | None = None
            for frame_index, relative in enumerate(frames):
                frame_label = f"{state_label}.frames[{frame_index}]"
                if not isinstance(relative, str) or not relative:
                    errors.append(f"{frame_label} must be a relative path string")
                    continue
                try:
                    frame_path = safe_asset_path(root, relative)
                except ValueError as exc:
                    errors.append(f"{frame_label}: {exc}")
                    continue
                if not frame_path.is_file():
                    errors.append(f"{frame_label}: file not found: {relative}")
                    continue
                try:
                    width, height, color_type = read_png_info(frame_path)
                except (OSError, ValueError) as exc:
                    errors.append(f"{frame_label}: {exc}")
                    continue
                if color_type != 6:
                    errors.append(f"{frame_label}: PNG must be RGBA (color type 6): {relative}")
                dimensions = (width, height)
                if expected_dimensions is None:
                    expected_dimensions = dimensions
                elif dimensions != expected_dimensions:
                    errors.append(
                        f"{state_label}: inconsistent frame dimensions "
                        f"{expected_dimensions} vs {dimensions} ({relative})"
                    )

            pivot = state.get("pivot")
            if pivot is not None:
                if not isinstance(pivot, dict):
                    errors.append(f"{state_label}.pivot must be an object")
                else:
                    for axis in ("x", "y"):
                        value = pivot.get(axis)
                        if not isinstance(value, (int, float)) or isinstance(value, bool) or not 0 <= value <= 1:
                            errors.append(f"{state_label}.pivot.{axis} must be between 0 and 1")
    return errors


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, help="Path to the art_v2 JSON manifest")
    args = parser.parse_args(argv)

    manifest_path = args.manifest.resolve()
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"ERROR: cannot read manifest: {exc}", file=sys.stderr)
        return 2

    errors = validate_manifest(data, manifest_path.parent)
    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        print(f"FAILED: {len(errors)} issue(s)", file=sys.stderr)
        return 1

    print(f"PASS: validated {len(data['characters'])} character(s)")
    print("NOTE: structural validation does not replace visual/gameplay review.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

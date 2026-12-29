#!/usr/bin/env python3
"""Unit tests for 888tools automated weekly upstream updater."""

from __future__ import annotations

import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock


ROOT = Path(__file__).resolve().parents[1]
UPDATER_PATH = ROOT / "scripts/update-upstream-deps.py"


def load_updater():
    spec = importlib.util.spec_from_file_location("update_upstream_deps", UPDATER_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class Update888ToolsUpstreamTest(unittest.TestCase):
    def setUp(self) -> None:
        self.updater = load_updater()

    def test_main_updates_node_pnpm_overrides_and_changelog(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_root = Path(tmp)
            for rel in ("package.json", ".nvmrc", "Dockerfile", "CHANGELOG.md"):
                shutil.copy2(ROOT / rel, tmp_root / rel)

            pkg_data = json.loads((tmp_root / "package.json").read_text(encoding="utf-8"))
            locked = {}
            for sec in ("dependencies", "devDependencies"):
                for k, v in pkg_data.get(sec, {}).items():
                    locked[k] = v.lstrip("^~")

            def fake_versions(pkg: str) -> list[str]:
                if pkg.startswith("@tiptap/"):
                    return ["3.34.0", "3.34.1"]
                if pkg.startswith("@vueuse/"):
                    return ["15.0.0", "15.1.0"]
                if pkg.startswith("workbox-"):
                    return ["7.4.1", "7.4.2"]
                return ["1.0.0"]

            def fake_latest(pkg: str) -> str:
                if pkg == "lucide":
                    return "99.0.0"
                if pkg == "pinia":
                    return "4.2.0"
                if pkg == "dompurify":
                    return "3.5.2"
                ovr = pkg_data.get("pnpm", {}).get("overrides", {})
                if pkg in ovr:
                    return str(ovr[pkg]).lstrip("^~")
                return locked.get(pkg, "1.0.0")

            def fake_run(cmd, cwd=None, check=True, timeout=300):
                self.assertEqual(cmd, ["pnpm", "install", "--no-frozen-lockfile"])
                return mock.Mock(returncode=0)

            with (
                mock.patch.object(self.updater, "ROOT", tmp_root),
                mock.patch.object(self.updater, "PACKAGE", tmp_root / "package.json"),
                mock.patch.object(self.updater, "NVMRC", tmp_root / ".nvmrc"),
                mock.patch.object(self.updater, "DOCKERFILE", tmp_root / "Dockerfile"),
                mock.patch.object(self.updater, "CHANGELOG", tmp_root / "CHANGELOG.md"),
                mock.patch.object(self.updater, "fetch_json", return_value=[{"version": "v26.99.0"}]),
                mock.patch.object(self.updater, "docker_tag_exists", return_value=True),
                mock.patch.object(self.updater, "get_locked_versions", return_value=locked),
                mock.patch.object(self.updater, "npm_view_versions", side_effect=fake_versions),
                mock.patch.object(self.updater, "npm_view_latest", side_effect=fake_latest),
                mock.patch.object(self.updater.subprocess, "run", side_effect=fake_run),
            ):
                self.updater.os.environ.pop("GITHUB_OUTPUT", None)
                self.updater.os.environ.pop("GITHUB_STEP_SUMMARY", None)
                self.updater.main()

            self.assertEqual((tmp_root / ".nvmrc").read_text(encoding="utf-8").strip(), "26.99.0")
            self.assertIn("FROM node:26.99.0-alpine AS build-stage", (tmp_root / "Dockerfile").read_text(encoding="utf-8"))
            updated = json.loads((tmp_root / "package.json").read_text(encoding="utf-8"))
            self.assertEqual(updated["dependencies"]["pinia"], "^4.2.0")
            self.assertEqual(updated["dependencies"]["@tiptap/pm"], "3.34.1")
            self.assertEqual(updated["dependencies"]["@tiptap/starter-kit"], "3.34.1")
            self.assertEqual(updated["pnpm"]["overrides"]["dompurify"], "3.5.2")
            self.assertEqual(updated["pnpm"]["overrides"]["semver@6"], "^6.3.2")
            changelog = (tmp_root / "CHANGELOG.md").read_text(encoding="utf-8")
            self.assertIn("26.99.0", changelog)
            self.assertIn("`pinia`", changelog)


if __name__ == "__main__":
    unittest.main()

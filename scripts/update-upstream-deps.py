#!/usr/bin/env python3
"""檢查並套用 888tools 每週相容上游 Node.js (.nvmrc / Dockerfile) 與 pnpm 套件更新。"""

from __future__ import annotations

import json
import os
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "package.json"
NVMRC = ROOT / ".nvmrc"
DOCKERFILE = ROOT / "Dockerfile"
CHANGELOG = ROOT / "CHANGELOG.md"

NODE_INDEX_URL = "https://nodejs.org/dist/index.json"
DOCKER_NODE_TAG_URL = "https://hub.docker.com/v2/repositories/library/node/tags/{tag}"

ALIGNED_FAMILIES: dict[str, tuple[str, ...]] = {
    "tiptap": ("@tiptap/pm", "@tiptap/starter-kit", "@tiptap/vue-3"),
    "vueuse": ("@vueuse/core", "@vueuse/router", "@vueuse/shared"),
    "workbox": ("workbox-build", "workbox-window"),
}


def fetch_json(url: str, timeout: int = 30) -> Any:
    req = Request(url, headers={"User-Agent": "888tools-upstream-updater"})
    with urlopen(req, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def docker_tag_exists(tag: str, timeout: int = 20) -> bool:
    url = DOCKER_NODE_TAG_URL.format(tag=tag)
    req = Request(url, headers={"User-Agent": "888tools-upstream-updater"})
    try:
        with urlopen(req, timeout=timeout) as response:
            return response.status == 200
    except HTTPError as exc:
        if exc.code == 404:
            return False
        raise


def parse_semver(version: str) -> tuple[int, int, int, str] | None:
    match = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?", version.strip())
    if not match:
        return None
    return (
        int(match.group(1)),
        int(match.group(2)),
        int(match.group(3)),
        match.group(4) or "",
    )


def split_spec(spec: str) -> tuple[str, str] | None:
    stripped = spec.strip()
    if stripped.startswith(("^", "~")):
        prefix, raw = stripped[0], stripped[1:]
    else:
        prefix, raw = "", stripped
    if parse_semver(raw) is None:
        return None
    return prefix, raw


def find_latest_node_in_major(major: int, index_entries: list[dict[str, Any]]) -> str | None:
    best_tuple: tuple[int, int, int] | None = None
    best_version: str | None = None
    prefix = f"v{major}."
    for entry in index_entries:
        raw = str(entry.get("version", ""))
        if not raw.startswith(prefix):
            continue
        parsed = parse_semver(raw)
        if not parsed or parsed[3]:
            continue
        if best_tuple is None or parsed[:3] > best_tuple:
            best_tuple = parsed[:3]
            best_version = f"{parsed[0]}.{parsed[1]}.{parsed[2]}"
    return best_version


def update_node_runtime() -> tuple[str, str] | None:
    if not NVMRC.exists() or not DOCKERFILE.exists():
        return None
    current = NVMRC.read_text(encoding="utf-8").strip()
    parsed = parse_semver(current)
    if not parsed or parsed[3]:
        raise ValueError(f"Unsupported .nvmrc version: {current!r}")
    latest = find_latest_node_in_major(parsed[0], fetch_json(NODE_INDEX_URL))
    if not latest:
        return None
    parsed_latest = parse_semver(latest)
    if not parsed_latest or parsed_latest[:3] <= parsed[:3]:
        return None
    alpine_tag = f"{latest}-alpine"
    if not docker_tag_exists(alpine_tag):
        print(f"Skipping Node.js {latest}: Docker Hub tag node:{alpine_tag} not published yet")
        return None

    dockerfile = DOCKERFILE.read_text(encoding="utf-8")
    expected_from = f"FROM node:{current}-alpine AS build-stage"
    if dockerfile.count(expected_from) != 1:
        raise ValueError(f"Expected one {expected_from!r} in Dockerfile")
    DOCKERFILE.write_text(
        dockerfile.replace(expected_from, f"FROM node:{latest}-alpine AS build-stage", 1),
        encoding="utf-8",
    )
    NVMRC.write_text(f"{latest}\n", encoding="utf-8")
    return current, latest


def npm_view_latest(package_name: str) -> str:
    result = subprocess.run(
        ["npm", "view", package_name, "version"],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
        timeout=30,
    )
    return result.stdout.strip()


def npm_view_versions(package_name: str) -> list[str]:
    result = subprocess.run(
        ["npm", "view", package_name, "versions", "--json"],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
        timeout=30,
    )
    data = json.loads(result.stdout.strip() or "[]")
    return data if isinstance(data, list) else [str(data)]


def get_locked_versions() -> dict[str, str]:
    result = subprocess.run(
        ["pnpm", "list", "--depth=0", "--json"],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
        timeout=60,
    )
    data = json.loads(result.stdout or "[]")
    locked: dict[str, str] = {}
    items = data if isinstance(data, list) else [data]
    for entry in items:
        for sec in ("dependencies", "devDependencies"):
            for pkg_name, meta in (entry.get(sec) or {}).items():
                if isinstance(meta, dict) and meta.get("version"):
                    locked[pkg_name] = str(meta["version"])
    return locked


def is_compatible_update(
    prefix: str,
    current_base: str,
    locked_version: str | None,
    latest: str,
) -> tuple[bool, str | None]:
    cur = parse_semver(current_base)
    lat = parse_semver(latest)
    if not cur or not lat or lat[3]:
        return False, None

    if prefix == "~":
        if lat[:2] != cur[:2]:
            return False, f"{locked_version or current_base} -> {latest}"
    elif cur[0] == 0:
        if lat[:2] != cur[:2]:
            return False, f"{locked_version or current_base} -> {latest}"
    elif lat[0] != cur[0]:
        return False, f"{locked_version or current_base} -> {latest}"

    baseline = parse_semver(locked_version) if locked_version else cur
    if baseline and lat[:3] > baseline[:3]:
        return True, None
    return False, None


def find_common_compatible_version(
    pkg_names: tuple[str, ...],
    specs: dict[str, tuple[str, str]],
    locked: dict[str, str],
) -> tuple[str | None, list[tuple[str, str]]]:
    first_prefix, _ = specs[pkg_names[0]]
    version_sets: list[set[str]] = []
    latest_per_pkg: dict[str, str] = {}

    for pkg in pkg_names:
        prefix, base = specs[pkg]
        locked_v = locked.get(pkg)
        all_vers = npm_view_versions(pkg)
        compat: set[str] = set()
        best_v = ""
        best_t = (-1, -1, -1)
        for v in all_vers:
            p = parse_semver(v)
            if not p or p[3]:
                continue
            if p[:3] > best_t:
                best_t = p[:3]
                best_v = v
            ok, _ = is_compatible_update(prefix or first_prefix, base, locked_v, v)
            if ok:
                compat.add(v)
        latest_per_pkg[pkg] = best_v
        version_sets.append(compat)

    common = set.intersection(*version_sets) if version_sets else set()
    if common:
        best_common = max(common, key=lambda s: parse_semver(s)[:3])  # type: ignore[index]
        return best_common, []

    skipped: list[tuple[str, str]] = []
    for pkg, lat in latest_per_pkg.items():
        prefix, base = specs[pkg]
        locked_v = locked.get(pkg)
        if lat and lat != (locked_v or base):
            _, reason = is_compatible_update(prefix, base, locked_v, lat)
            if reason:
                skipped.append((pkg, reason))
    return None, skipped


def update_pnpm_packages() -> tuple[list[tuple[str, str, str, str]], list[tuple[str, str]]]:
    package = json.loads(PACKAGE.read_text(encoding="utf-8"))
    locked = get_locked_versions()
    updated: list[tuple[str, str, str, str]] = []
    skipped_majors: list[tuple[str, str]] = []
    handled: set[str] = set()

    for family_name, sec in (("tiptap", "dependencies"), ("vueuse", "dependencies"), ("workbox", "devDependencies")):
        sec_deps = package.get(sec, {})
        members = ALIGNED_FAMILIES[family_name]
        if all(m in sec_deps for m in members):
            parsed = {m: split_spec(sec_deps[m]) for m in members}
            if all(parsed.values()):
                specs = {m: parsed[m] for m in members}  # type: ignore[misc]
                handled.update(members)
                target, fam_skipped = find_common_compatible_version(members, specs, locked)  # type: ignore[arg-type]
                skipped_majors.extend(fam_skipped)
                if target:
                    for m in members:
                        prefix, base = specs[m]  # type: ignore[misc]
                        old_v = locked.get(m) or base
                        sec_deps[m] = f"{prefix}{target}"
                        updated.append((sec, m, old_v, target))

    for section in ("dependencies", "devDependencies"):
        sec_deps = package.get(section, {})
        for pkg_name, spec in list(sec_deps.items()):
            if pkg_name in handled:
                continue
            split = split_spec(spec)
            if not split:
                continue
            prefix, base = split
            locked_ver = locked.get(pkg_name)
            latest = npm_view_latest(pkg_name)
            should_update, skipped = is_compatible_update(prefix, base, locked_ver, latest)
            if skipped:
                skipped_majors.append((pkg_name, skipped))
            if should_update:
                sec_deps[pkg_name] = f"{prefix}{latest}"
                updated.append((section, pkg_name, locked_ver or base, latest))

    overrides = package.get("pnpm", {}).get("overrides", {})
    for pkg_key, spec in list(overrides.items()):
        if not isinstance(spec, str) or "@" in pkg_key.lstrip("@") or spec.startswith("npm:"):
            continue
        split = split_spec(spec)
        if not split:
            continue
        prefix, base = split
        latest = npm_view_latest(pkg_key)
        should_update, skipped = is_compatible_update(prefix, base, base, latest)
        if skipped:
            skipped_majors.append((f"override:{pkg_key}", skipped))
        if should_update:
            overrides[pkg_key] = f"{prefix}{latest}"
            updated.append(("overrides", pkg_key, base, latest))

    if updated:
        PACKAGE.write_text(json.dumps(package, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        subprocess.run(["pnpm", "install", "--no-frozen-lockfile"], cwd=ROOT, check=True, timeout=300)

    return updated, skipped_majors


def update_changelog(
    node_change: tuple[str, str] | None,
    npm_changes: list[tuple[str, str, str, str]],
) -> None:
    if (not node_change and not npm_changes) or not CHANGELOG.exists():
        return
    today = datetime.now(timezone.utc).strftime("%Y.%m.%d")
    bullets: list[str] = []
    if node_change:
        bullets.append(f"- **Node.js 執行環境 (`{node_change[0]}` → `{node_change[1]}`)**：同步更新 `.nvmrc` 與 `Dockerfile`。")
    grouped: dict[str, list[str]] = {"dependencies": [], "devDependencies": [], "overrides": []}
    for sec, pkg, old_v, new_v in npm_changes:
        grouped.setdefault(sec, []).append(f"`{pkg}` (`{old_v}` → `{new_v}`)")
    if grouped["dependencies"]:
        bullets.append(f"- **PNPM 正式相依自動更新**：{', '.join(grouped['dependencies'])}。")
    if grouped["devDependencies"]:
        bullets.append(f"- **PNPM 開發相依自動更新**：{', '.join(grouped['devDependencies'])}。")
    if grouped["overrides"]:
        bullets.append(f"- **PNPM overrides 自動更新**：{', '.join(grouped['overrides'])}。")

    changelog = CHANGELOG.read_text(encoding="utf-8")
    header = f"## Version {today}"
    body = "\n".join(bullets) + "\n"
    if header in changelog:
        idx = changelog.find(header)
        after_header = changelog.find("\n", idx) + 1
        changelog = changelog[:after_header] + "\n" + body + changelog[after_header:]
    else:
        entry = f"{header}\n\n### Dependencies\n{body}\n"
        first_section = changelog.find("\n## ")
        if first_section != -1:
            changelog = changelog[: first_section + 1] + entry + changelog[first_section + 1 :]
        else:
            changelog = changelog.rstrip() + "\n\n" + entry
    CHANGELOG.write_text(changelog, encoding="utf-8")


def write_output(name: str, value: str) -> None:
    output_path = os.environ.get("GITHUB_OUTPUT")
    if output_path:
        with open(output_path, "a", encoding="utf-8") as handle:
            handle.write(f"{name}={value}\n")


def write_summary(
    node_change: tuple[str, str] | None,
    npm_changes: list[tuple[str, str, str, str]],
    skipped_majors: list[tuple[str, str]],
) -> None:
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    lines = ["### 888tools Weekly Upstream Update Check", ""]
    lines.append(f"- **Node.js (.nvmrc/Dockerfile)**: `{node_change[0]} -> {node_change[1]}`" if node_change else "- **Node.js**: up to date within major 26")
    if npm_changes:
        lines.append(f"- **PNPM updates ({len(npm_changes)})**:")
        for sec, pkg, old_v, new_v in npm_changes:
            lines.append(f"  - `{sec}` `{pkg}`: `{old_v}` -> `{new_v}`")
    else:
        lines.append("- **PNPM updates**: none within compatible semver tracks")
    if skipped_majors:
        lines.append("")
        lines.append("#### Skipped Major / Minor-Locked Releases")
        for pkg, desc in skipped_majors:
            lines.append(f"- `{pkg}`: `{desc}`")
    text = "\n".join(lines) + "\n"
    print(text)
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as handle:
            handle.write(text)


def main() -> None:
    node_change = update_node_runtime()
    npm_changes, skipped_majors = update_pnpm_packages()
    changed = bool(node_change or npm_changes)
    if changed:
        update_changelog(node_change, npm_changes)
    write_output("changed", "true" if changed else "false")
    write_summary(node_change, npm_changes, skipped_majors)


if __name__ == "__main__":
    main()

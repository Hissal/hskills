#!/usr/bin/env python3
"""risk-floor: the lowest risk level a branch's diff allows, from its file paths.

  risk-floor.py [--base <ref>]

Run it from a worktree of the repository, with python3 (python on Windows) and
git on PATH. It diffs HEAD against its merge-base with <base> (default: the
remote's default branch, from origin/HEAD, else origin/main or origin/master)
and reads only paths, change status and line counts, so it works in a repo of
any language or layout. Prints KEY: value lines:

  base: <ref> <merge-base sha>
  files: <n>                          files changed
  lines: <n>                          lines added plus removed, lockfiles left out;
                                      context for the scorer, never a signal
  signal: <level> <name> (<paths>)    one per signal found, up to three example paths
  floor: <1-4>                        the highest signal level, 1 when none

Signals and their levels:
  3 data       migrations, schema files, .sql
  3 pipeline   CI, build, deploy and infrastructure files
  3 security   auth, permission, crypto and secret paths, .env files
  2 deps       dependency manifests and lockfiles
  2 deletes    a file is deleted
  2 untested   code outside the signals above changed and no test file changed

Docs, images and serialized assets (scenes, prefabs, materials and the like)
raise no path signal and count as neither code nor tests. Level 4 never comes from paths: only a judgement that a change is a one-way door
sets it. Exits 2 when it cannot find the base or run git.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys

DEPS = re.compile(
    r"(^|/)(package(-lock)?\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|go\.(mod|sum)"
    r"|cargo\.(toml|lock)|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|uv\.lock"
    r"|pipfile(\.lock)?|gemfile(\.lock)?|composer\.(json|lock)|[^/]+\.(cs|fs|vb)proj"
    r"|packages\.config|directory\.packages\.props|build\.gradle(\.kts)?|pom\.xml"
    r"|podfile(\.lock)?|pubspec\.(yaml|lock)|mix\.(exs|lock)|packages-lock\.json)$"
)
LOCK = re.compile(r"(lock\.json|\.lock|lock\.yaml|\.lockb|go\.sum)$")
DATA = re.compile(r"(^|/)[^/]*migrat[^/]*(/|$)|(^|/)[^/]*schema[^/]*$|\.sql$")
PIPELINE = re.compile(
    r"(^|/)(\.github/workflows|\.gitlab-ci[^/]*|\.circleci|\.buildkite|jenkinsfile"
    r"|azure-pipelines[^/]*|bitbucket-pipelines[^/]*|dockerfile[^/]*|docker-compose[^/]*"
    r"|helm|k8s|kubernetes|terraform|deploy[^/]*|infra)(/|$)|\.tf$|\.tfvars$"
)
SECURITY = re.compile(
    r"(^|[/_.-])(auth(n|z|entication|orization)?|oauth2?|security|permissions?"
    r"|crypto(graphy)?|secrets?|passwords?|credentials?|\.env)([/_.-]|$)"
)
TEST = re.compile(
    r"(^|/)(tests?|specs?|__tests__|testing)/|(^|/)test_[^/]*$|[_.-](test|tests|spec)\.[^/]+$"
    r"|tests?\.[^/.]+$"
)
DOC = re.compile(
    r"\.(md|mdx|markdown|rst|txt|adoc|png|jpe?g|gif|webp|ico)$|(^|/)(docs?|licen[cs]es?)/"
    r"|(^|/)(license|licence|notice|changelog|authors)[^/]*$"
    # serialized engine and design assets: scenes, prefabs, materials, animations
    r"|\.(unity|prefab|asset|meta|mat|anim|controller|overridecontroller|physicmaterial"
    r"|spriteatlas|uasset|umap|tscn|tres|scn|fbx|blend|psd|wav|ogg|mp3|ttf|otf)$"
)

SIGNALS = [  # (level, name, test on a lowercased path)
    (3, "data", DATA.search),
    (3, "pipeline", PIPELINE.search),
    (3, "security", SECURITY.search),
    (2, "deps", DEPS.search),
]


def git(*args: str) -> str:
    done = subprocess.run(["git", *args], capture_output=True, text=True)
    if done.returncode != 0:
        raise RuntimeError(done.stderr.strip() or f"git {' '.join(args)} failed")
    return done.stdout


def default_base() -> str:
    try:
        return git("symbolic-ref", "--short", "refs/remotes/origin/HEAD").strip()
    except RuntimeError:
        for ref in ("origin/main", "origin/master"):
            try:
                git("rev-parse", "--verify", "--quiet", ref)
                return ref
            except RuntimeError:
                pass
    raise RuntimeError("no base: pass --base <ref>")


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--base", help="the ref the branch merges into")
    args = parser.parse_args()
    try:
        base = args.base or default_base()
        merge_base = git("merge-base", base, "HEAD").strip()
        status = git("diff", "--name-status", "-M", "-z", merge_base, "HEAD").split("\0")
        numstat = git("diff", "--numstat", "-M", "-z", merge_base, "HEAD").split("\0")
    except RuntimeError as err:
        print(f"error: {err}", file=sys.stderr)
        return 2

    files: list[tuple[str, str]] = []  # (status letter, path after the change)
    i = 0
    while i < len(status) and status[i]:
        letter = status[i][0]
        step = 3 if letter in "RC" else 2
        files.append((letter, status[i + step - 1]))
        i += step

    lines = 0
    i = 0
    while i < len(numstat) and numstat[i]:
        added, removed, path = numstat[i].split("\t", 2)
        if not path:  # a rename: the old and new paths follow
            path = numstat[i + 2]
            i += 2
        if added != "-" and not LOCK.search(path.lower()):
            lines += int(added) + int(removed)
        i += 1

    found: dict[tuple[int, str], list[str]] = {}

    def hit(level: int, name: str, path: str) -> None:
        found.setdefault((level, name), []).append(path)

    code = tests = False
    for letter, path in files:
        low = path.lower()
        doc = bool(DOC.search(low))
        flagged = False
        for level, name, test in SIGNALS:
            if not doc and test(low):
                hit(level, name, path)
                flagged = True
        if letter == "D":
            hit(2, "deletes", path)
        if TEST.search(low):
            tests = True
        elif not doc and not flagged:
            code = True
    if code and not tests:
        hit(2, "untested", "no test file changed")

    print(f"base: {base} {merge_base[:12]}")
    print(f"files: {len(files)}")
    print(f"lines: {lines}")
    for (level, name), paths in sorted(found.items(), key=lambda kv: (-kv[0][0], kv[0][1])):
        more = f", +{len(paths) - 3} more" if len(paths) > 3 else ""
        print(f"signal: {level} {name} ({', '.join(paths[:3])}{more})")
    print(f"floor: {max((level for level, _ in found), default=1)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

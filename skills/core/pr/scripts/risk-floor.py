#!/usr/bin/env python3
"""risk-floor: the lowest risk level a branch's diff and floor guard allow.

  risk-floor.py [--base <ref>] [--guard-timeout <seconds>]

Run it from a worktree of the repository, with python3 (python on Windows) and
git on PATH. It diffs HEAD against its merge-base with <base> (default: the
remote's default branch, from origin/HEAD, else origin/main or origin/master)
and reads only paths and change status, so it works in a repo of any language
or layout. It runs one command: the project's floor guard, when it names one.
Prints KEY: value lines:

  base: <ref> <merge-base sha>
  files: <n>                          files changed
  signal: <level> <name> (<paths>)    one per signal found, up to three example paths
  VIOLATION: <rule> <location>        each one the floor guard printed
  FINDING: <rule> <location>          each one the floor guard printed
  floor: <1-4>                        the highest signal level, 1 when none

Signals and their levels:
  3 data       migrations, schema files, .sql
  3 pipeline   CI, build, deploy and infrastructure files
  3 security   auth, permission, crypto and secret paths, .env files
  2 deps       dependency manifests and lockfiles
  2 deletes    a file is deleted
  2 untested   no test file changed, and neither docs, media nor a path signal
               above accounts for every changed file
  3 scoring    the project's own scoring files changed, or its rules are unusable
  3 floor-guard
               the project's floor guard exited non-zero, could not start or ran
               out of time; the line says which
  project/<id> a rule the project added matched; its reason follows the paths

Docs and media (images, audio, fonts, models) raise only deps and deletes.
Every other file counts as behaviour, serialized and data files included.
No built-in signal is level 4: that takes a project rule, or a judgement that the
change is a one-way door.

A project adds rules in .agents/config/risk-floor.json:

  {"rules": [{"id": "billing", "paths": ["**/billing/**"], "level": 3,
              "reason": "moves money"}]}

  id      letters, digits, dots, dashes and underscores
  paths   git glob patterns from the repository root; ** crosses folders
  level   2, 3 or 4
  reason  one line, shown to the scorer

Rules only ever raise the floor. They are read from <base>, so a branch cannot
drop a rule that flags it, and a new rule starts to count once it is merged.
Unusable rules hold the floor at 3 until they are fixed on <base>.

The floor guard is the project's own check that flags a cheap road to green. Its
command is in the check-commands file, a Markdown file named in the
"## Agent skills" block of AGENTS.md or CLAUDE.md: the "task end" row whose "What
it checks" starts with "Floor guard". The row is read from the merge-base, so a
branch cannot drop it, else from HEAD. The command runs from the repository root,
on the working tree, for up to --guard-timeout seconds (default 60); its error
output passes through. It starts without a shell, so a row that needs shell syntax
holds the floor. With no such row, nothing runs.

Exits 2 when it cannot find the base or run git.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys

DEPS = re.compile(
    r"(^|/)(package(-lock)?\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|go\.(mod|sum)"
    r"|cargo\.(toml|lock)|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|uv\.lock"
    r"|pipfile(\.lock)?|gemfile(\.lock)?|composer\.(json|lock)|[^/]+\.(cs|fs|vb)proj"
    r"|packages\.config|directory\.packages\.props|build\.gradle(\.kts)?|pom\.xml"
    r"|podfile(\.lock)?|pubspec\.(yaml|lock)|mix\.(exs|lock)|packages-lock\.json)$"
)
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
DOC_OR_MEDIA = re.compile(
    r"\.(md|mdx|markdown|rst|txt|adoc|png|jpe?g|gif|webp|ico)$|(^|/)(docs?|licen[cs]es?)/"
    r"|(^|/)(license|licence|notice|changelog|authors)[^/]*$"
    r"|\.(fbx|blend|psd|wav|ogg|mp3|ttf|otf)$"
)

RULES = ".agents/config/risk-floor.json"
SCORING = re.compile(r"^(\.agents/config/risk-floor\.json|docs/agents/risk\.md)$")

AGENT_SKILLS = re.compile(r"^## Agent skills[ \t]*$(.*?)(?=^##? |\Z)", re.M | re.S)
LINKED_DOC = re.compile(r"[(`]([^()`\s#]+\.md)(?=[)`#])")
GUARD_EXITS = {
    0: None,
    1: "exit 1: at least one violation",
    2: "exit 2: the guard could not run",
    3: "exit 3: findings and no violation",
}

NOT_STARTED = "the guard could not start"

SIGNALS = [  # (level, name, test on a lowercased path)
    (3, "data", DATA.search),
    (3, "pipeline", PIPELINE.search),
    (3, "security", SECURITY.search),
    (2, "deps", DEPS.search),
    (3, "scoring", SCORING.search),
]
# these match even a path with a doc extension, such as requirements.txt
DOCS_TOO = {"deps", "scoring"}


def git(*args: str) -> str:
    done = subprocess.run(["git", *args], capture_output=True, encoding="utf-8",
                          errors="replace")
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


def project_rules(base: str) -> list[dict]:
    """The rules on <base>; ValueError when the file there cannot be used."""
    if not git("ls-tree", "--full-tree", "--name-only", base, "--", RULES).strip():
        return []
    data = json.loads(git("show", f"{base}:{RULES}"))
    rules = data.get("rules") if isinstance(data, dict) else None
    if not isinstance(rules, list):
        raise ValueError("no rules array")
    for n, rule in enumerate(rules, 1):
        if not isinstance(rule, dict):
            raise ValueError(f"rule {n} is not an object")
        name, paths, level, reason = (rule.get(k) for k in ("id", "paths", "level", "reason"))
        if not (isinstance(name, str) and re.fullmatch(r"[\w.-]+", name)):
            raise ValueError(f"rule {n} has no usable id")
        if not (isinstance(paths, list) and paths
                and all(isinstance(p, str) and p and not p.startswith("/") for p in paths)):
            raise ValueError(f"rule {name}: paths must be patterns from the repository root")
        if type(level) is not int or level not in (2, 3, 4):
            raise ValueError(f"rule {name}: level must be 2, 3 or 4")
        if not (isinstance(reason, str) and reason.strip() and reason.isprintable()):
            raise ValueError(f"rule {name}: reason must be one line of text")
    return rules


def show(tree: str, path: str) -> str:
    """The file's text in <tree>, empty when it is not there."""
    try:
        return git("show", f"{tree}:{path}")
    except RuntimeError:
        return ""


def guard_command(tree: str) -> str | None:
    """The command in <tree>'s floor-guard row, None when no such row exists."""
    for steering in ("AGENTS.md", "CLAUDE.md"):
        block = AGENT_SKILLS.search(show(tree, steering))
        for link in LINKED_DOC.findall(block[1]) if block else ():
            for line in show(tree, link.removeprefix("./")).splitlines():
                cells = [c.strip().replace("\\|", "|")
                         for c in re.split(r"(?<!\\)\|", line.strip())[1:-1]]
                if len(cells) >= 3 and cells[1].startswith("Floor guard") and cells[2] == "task end":
                    code = re.search(r"`([^`]*)`", cells[0])
                    return (code[1] if code else cells[0]).strip()
    return None


def stop_tree(process: subprocess.Popen) -> None:
    """Stop the process and its children, which would otherwise hold its output open."""
    if os.name == "nt":
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(process.pid)], capture_output=True)
    else:
        os.killpg(process.pid, signal.SIGKILL)


def run_guard(command: str, timeout: float) -> tuple[str | None, list[str]]:
    """What holds the floor, None when the guard is clean, and the lines it reported."""
    root = git("rev-parse", "--show-toplevel").strip()
    try:
        program, *rest = shlex.split(command)
        # which() also finds Windows wrappers such as npx.cmd
        found = os.path.join(root, program) if "/" in program else shutil.which(program)
        # its own session lets stop_tree reach every process the guard starts
        guard = subprocess.Popen([found or program, *rest], cwd=root, start_new_session=True,
                                 stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                 encoding="utf-8", errors="replace")
    except (ValueError, OSError):
        return NOT_STARTED, []
    try:
        out, _ = guard.communicate(timeout=timeout)
        code = guard.returncode
        problem = GUARD_EXITS.get(code, f"exit {code}")
    except subprocess.TimeoutExpired:
        stop_tree(guard)
        out, _ = guard.communicate()
        problem = f"the guard ran past {timeout:g} seconds and was stopped"
    if problem is None:
        return None, []
    return problem, [line for line in out.splitlines()
                     if line.startswith(("VIOLATION:", "FINDING:"))]


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--base", help="the ref the branch merges into")
    parser.add_argument("--guard-timeout", type=float, default=60, metavar="SECONDS",
                        help="how long the floor guard may run (default: 60)")
    args = parser.parse_args()
    sys.stdout.reconfigure(errors="backslashreplace")
    try:
        base = args.base or default_base()
        merge_base = git("merge-base", base, "HEAD").strip()
        status = git("diff", "--name-status", "-M", "-z", merge_base, "HEAD").split("\0")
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

    found: dict[tuple[int, str], list[str]] = {}

    def hit(level: int, name: str, path: str) -> None:
        found.setdefault((level, name), []).append(path)

    behaviour = tests = False
    for letter, path in files:
        low = path.lower()
        doc = bool(DOC_OR_MEDIA.search(low))
        flagged = False
        for level, name, test in SIGNALS:
            if (name in DOCS_TOO or not doc) and test(low):
                hit(level, name, path)
                flagged = True
        if letter == "D":
            hit(2, "deletes", path)
        if TEST.search(low):
            tests = True
        elif not doc and not flagged:
            behaviour = True
    if behaviour and not tests:
        hit(2, "untested", "no test file changed")

    reasons: dict[str, str] = {}
    try:
        for rule in project_rules(base):
            # --no-renames lists both ends of a move, so moving a file out still matches
            hits = git("diff", "--name-only", "--no-renames", "-z", merge_base, "HEAD", "--",
                       *(f":(top,glob){p}" for p in rule["paths"])).split("\0")[:-1]
            for path in hits:
                hit(rule["level"], f"project/{rule['id']}", path)
            reasons[f"project/{rule['id']}"] = f": {rule['reason']}"
    except (ValueError, RuntimeError) as err:
        problem = " ".join(str(err).split())
        hit(3, "scoring", f"{RULES} on {base} is unusable: {problem}")

    guard_lines: list[str] = []
    command = guard_command(merge_base)  # first, so a branch cannot drop its own guard
    if command is None:
        command = guard_command("HEAD")
    if command is not None:
        problem, guard_lines = run_guard(command, args.guard_timeout)
        if problem:
            hit(3, "floor-guard", problem)

    print(f"base: {base} {merge_base[:12]}")
    print(f"files: {len(files)}")
    for (level, name), paths in sorted(found.items(), key=lambda kv: (-kv[0][0], kv[0][1])):
        more = f", +{len(paths) - 3} more" if len(paths) > 3 else ""
        print(f"signal: {level} {name} ({', '.join(paths[:3])}{more}){reasons.get(name, '')}")
    for line in guard_lines:
        print(line)
    print(f"floor: {max((level for level, _ in found), default=1)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

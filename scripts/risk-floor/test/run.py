#!/usr/bin/env python3
"""Behaviour tests for the pr skill's bundled risk-floor script.

    python3 scripts/risk-floor/test/run.py

Each case commits files on a branch of a scratch repository, runs risk-floor
against main as the agent would, and checks its signals and floor.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[3] / "skills/core/pr/scripts/risk-floor.py"
ENV = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
ENV.update(GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@t", GIT_COMMITTER_NAME="t",
           GIT_COMMITTER_EMAIL="t@t")


class RiskFloor(unittest.TestCase):
    def setUp(self) -> None:
        self.dir = Path(tempfile.mkdtemp())
        self.git("init", "-q", "-b", "main")
        self.write({"src/app.py": "x = 1\n", "src/old.py": "y = 1\n", "README.md": "hi\n"})
        self.git("checkout", "-q", "-b", "work")

    def tearDown(self) -> None:
        shutil.rmtree(self.dir, ignore_errors=True)

    def git(self, *args: str) -> None:
        subprocess.run(["git", *args], cwd=self.dir, env=ENV, check=True, capture_output=True)

    def write(self, files: dict[str, str]) -> None:
        for name, text in files.items():
            path = self.dir / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text)
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "c")

    def output(self, *args: str, cwd: str = ".") -> list[str]:
        return subprocess.run([sys.executable, str(SCRIPT), "--base", "main", *args],
                              cwd=self.dir / cwd, env=ENV, check=True, capture_output=True,
                              text=True).stdout.splitlines()

    def run_floor(self) -> tuple[str, list[str]]:
        lines = self.output()
        signals = [l.split()[2] for l in lines if l.startswith("signal:")]
        return lines[-1], signals

    def test_docs_only_is_floor_one(self) -> None:
        self.write({"README.md": "more\n", "docs/authors.md": "a\n", "docs/migrations.md": "m\n"})
        self.assertEqual(self.run_floor(), ("floor: 1", []))

    def test_code_with_tests_is_floor_one(self) -> None:
        self.write({"src/app.py": "x = 2\n", "tests/test_app.py": "assert True\n"})
        self.assertEqual(self.run_floor(), ("floor: 1", []))

    def test_code_without_tests_is_untested(self) -> None:
        self.write({"src/app.py": "x = 2\n"})
        self.assertEqual(self.run_floor(), ("floor: 2", ["untested"]))

    def test_migration_and_secrets_raise_to_three(self) -> None:
        self.write({"db/migrations/001_add.sql": "alter table t;\n", "src/auth/login.ts": "x\n",
                    "src/app.test.ts": "x\n"})
        self.assertEqual(self.run_floor(), ("floor: 3", ["data", "security"]))

    def test_ci_and_deps(self) -> None:
        self.write({".github/workflows/ci.yml": "on: push\n", "package.json": "{}\n"})
        self.assertEqual(self.run_floor(), ("floor: 3", ["pipeline", "deps"]))

    def test_delete_and_rename(self) -> None:
        self.git("rm", "-q", "src/old.py")
        self.git("mv", "src/app.py", "src/main.py")
        self.write({"tests/test_main.py": "x\n"})
        self.assertEqual(self.run_floor(), ("floor: 2", ["deletes"]))

    def test_size_alone_sets_no_floor(self) -> None:
        self.write({"src/app.py": "x = 2\n" * 600, "src/app_test.py": "x\n"})
        self.assertEqual(self.run_floor(), ("floor: 1", []))

    def test_serialized_files_count_as_behaviour(self) -> None:
        self.write({"levels/main.unity": "x\n" * 900})
        self.assertEqual(self.run_floor(), ("floor: 2", ["untested"]))

    def test_media_is_floor_one(self) -> None:
        self.write({"art/hero.png": "x\n", "audio/theme.ogg": "x\n", "art/hero.fbx": "x\n"})
        self.assertEqual(self.run_floor(), ("floor: 1", []))

    def test_text_manifest_is_a_dependency(self) -> None:
        self.write({"requirements.txt": "a==1\n", "requirements-dev.txt": "b==1\n"})
        self.assertEqual(self.run_floor(), ("floor: 2", ["deps"]))

    # -- project rules, read from the base branch --

    RULES = ".agents/config/risk-floor.json"

    def rules_on_main(self, text: str) -> None:
        self.git("checkout", "-q", "main")
        self.write({self.RULES: text})
        self.git("checkout", "-q", "-B", "work")

    def rule(self, **over: object) -> str:
        rule = {"id": "billing", "paths": ["**/billing/**"], "level": 3, "reason": "moves money"}
        rule.update(over)
        return json.dumps({"rules": [rule]})

    def test_project_rule_raises_the_floor(self) -> None:
        self.rules_on_main(self.rule())
        self.write({"billing/rates.txt": "1\n", "src/billing/tax.txt": "1\n"})
        self.assertEqual(self.run_floor(), ("floor: 3", ["project/billing"]))

    def test_unmatched_project_rule_is_silent(self) -> None:
        self.rules_on_main(self.rule())
        self.write({"docs/a.md": "x\n"})
        self.assertEqual(self.run_floor(), ("floor: 1", []))

    def test_lower_project_rule_never_lowers_a_built_in(self) -> None:
        self.rules_on_main(self.rule(paths=["db/**"], level=2))
        self.write({"db/migrations/1.sql": "x\n"})
        self.assertEqual(self.run_floor(), ("floor: 3", ["data", "project/billing"]))

    def test_moving_a_file_out_of_a_rule_still_matches(self) -> None:
        self.rules_on_main(self.rule(paths=["src/old.py"]))
        self.git("mv", "src/old.py", "README.txt")
        self.write({"docs/a.md": "x\n"})
        self.assertEqual(self.run_floor(), ("floor: 3", ["project/billing"]))

    def test_branch_cannot_drop_the_rule_that_flags_it(self) -> None:
        self.rules_on_main(self.rule(level=4))
        self.git("rm", "-q", self.RULES)
        self.write({"billing/rates.txt": "1\n"})
        floor, signals = self.run_floor()
        self.assertEqual(floor, "floor: 4")
        self.assertIn("project/billing", signals)

    def test_rule_added_to_the_base_later_applies(self) -> None:
        self.write({"billing/rates.txt": "1\n"})
        self.git("checkout", "-q", "main")
        self.write({self.RULES: self.rule()})
        self.git("checkout", "-q", "work")
        self.assertEqual(self.run_floor(), ("floor: 3", ["project/billing"]))

    def test_changing_the_scoring_rules_is_three(self) -> None:
        for path in (self.RULES, "docs/agents/risk.md"):
            with self.subTest(path):
                self.git("checkout", "-q", "-B", "work", "main")
                self.write({path: "{}\n"})
                self.assertEqual(self.run_floor(), ("floor: 3", ["scoring"]))

    def test_unusable_rules_hold_the_floor_at_three(self) -> None:
        for text in ("{", "[]", '{"rules": {}}', self.rule(level=1), self.rule(level=True),
                     self.rule(paths=[]), self.rule(paths=["/billing/**"]), self.rule(paths=[""]),
                     self.rule(id="a b"), self.rule(reason="two\nlines"), self.rule(level="3")):
            with self.subTest(text):
                self.rules_on_main(text)
                self.write({"docs/a.md": text + "x\n"})
                self.assertEqual(self.run_floor(), ("floor: 3", ["scoring"]))

    # -- the project's floor guard, a stand-in command named by the check-commands file --

    COMMANDS = "docs/agents/check-commands.md"
    GUARD = f'"{sys.executable}" tools/guard.py'
    STEERING = ("# App\n\n## Agent skills\n\n### Issue tracker\n\nSee `docs/agents/issues.md`.\n\n"
                "### Check commands\n\nThe checks. See `docs/agents/check-commands.md`.\n")

    def commands(self, *rows: tuple[str, str, str]) -> str:
        return ("# Check commands\n\n| Command | What it checks | Cost tier |\n| --- | --- | --- |\n"
                + "".join(f"| `{command}` | {what} | {tier} |\n" for command, what, tier in rows))

    def guard_files(self, code: str, command: str = GUARD) -> dict[str, str]:
        """A stand-in guard that leaves a `ran` file where it runs, then does <code>."""
        return {"AGENTS.md": self.STEERING,
                self.COMMANDS: self.commands(
                    ("npm test", "The full test suite", "task end"),
                    (command, "Floor guard: flags a cheap road to green", "task end")),
                "tools/guard.py": f"import sys, time\nopen('ran', 'w').close()\n{code}\n"}

    def guard_on_main(self, code: str, command: str = GUARD) -> None:
        self.git("checkout", "-q", "main")
        self.write(self.guard_files(code, command))
        self.git("checkout", "-q", "-B", "work")
        self.write({"README.md": "more\n"})

    def after_files(self, *args: str, cwd: str = ".") -> list[str]:
        """What the script prints after its base and files lines."""
        return self.output(*args, cwd=cwd)[2:]

    def test_guard_exit_three_holds_the_floor_and_lists_findings(self) -> None:
        self.guard_on_main("print('floor-guard: 2 finding(s)')\n"
                           "print('FINDING: test-deleted tests/a.py')\n"
                           "print('FINDING: unfinished-work src/b.py:3')\nsys.exit(3)")
        self.assertEqual(self.after_files(), [
            "signal: 3 floor-guard (exit 3: findings and no violation)",
            "FINDING: test-deleted tests/a.py",
            "FINDING: unfinished-work src/b.py:3",
            "floor: 3"])

    def test_guard_exit_one_holds_the_floor_and_lists_both_tiers(self) -> None:
        self.guard_on_main("print('VIOLATION: focused-test tests/a.py:2')\n"
                           "print('FINDING: test-deleted tests/b.py')\nsys.exit(1)")
        self.assertEqual(self.after_files(), [
            "signal: 3 floor-guard (exit 1: at least one violation)",
            "VIOLATION: focused-test tests/a.py:2",
            "FINDING: test-deleted tests/b.py",
            "floor: 3"])

    def test_guard_exit_two_holds_the_floor(self) -> None:
        self.guard_on_main("sys.exit(2)")
        self.assertEqual(self.after_files(), [
            "signal: 3 floor-guard (exit 2: the guard could not run)", "floor: 3"])

    def test_guard_that_cannot_start_holds_the_floor(self) -> None:
        for command in ("no-such-floor-guard --check", "tools/missing", 'node "unclosed', " "):
            with self.subTest(command):
                self.guard_on_main("", command)
                self.assertEqual(self.after_files(), [
                    "signal: 3 floor-guard (the guard could not start)", "floor: 3"])

    def test_guard_that_times_out_holds_the_floor(self) -> None:
        # the guard's own child holds its output open, so stopping only the guard would still wait
        self.guard_on_main("import subprocess\n"
                           "print('FINDING: test-deleted tests/a.py', flush=True)\n"
                           "subprocess.run([sys.executable, '-c', 'import time; time.sleep(10)'])")
        started = time.monotonic()
        self.assertEqual(self.after_files("--guard-timeout", "2"), [
            "signal: 3 floor-guard (the guard ran past 2 seconds and was stopped)",
            "FINDING: test-deleted tests/a.py",
            "floor: 3"])
        self.assertLess(time.monotonic() - started, 8)

    def test_clean_guard_adds_nothing(self) -> None:
        self.guard_on_main("print('floor-guard: clean')")
        self.assertEqual(self.after_files(cwd="src"), ["floor: 1"])
        self.assertTrue((self.dir / "ran").exists(), "the guard ran from the repository root")

    def test_no_floor_guard_row_gives_no_signal(self) -> None:
        self.guard_on_main("sys.exit(3)")
        self.assertEqual(self.run_floor(), ("floor: 3", ["floor-guard"]))
        self.git("checkout", "-q", "main")
        self.write({self.COMMANDS: self.commands(("npm test", "The full test suite", "task end"))})
        self.git("checkout", "-q", "-B", "work")
        self.write({"README.md": "again\n"})
        self.assertEqual(self.after_files(), ["floor: 1"])

    def test_no_check_commands_file_gives_no_signal(self) -> None:
        self.guard_on_main("sys.exit(3)")
        self.assertEqual(self.run_floor(), ("floor: 3", ["floor-guard"]))
        self.git("checkout", "-q", "main")
        self.git("rm", "-q", self.COMMANDS)
        self.write({"notes.md": "n\n"})
        self.git("checkout", "-q", "-B", "work")
        self.write({"README.md": "again\n"})
        self.assertEqual(self.after_files(), ["floor: 1"])

    def test_branch_cannot_drop_the_guard_row(self) -> None:
        self.guard_on_main("sys.exit(3)")
        self.write({self.COMMANDS: self.commands()})
        self.assertEqual(self.run_floor(), ("floor: 3", ["floor-guard"]))

    def test_guard_the_branch_adds_counts(self) -> None:
        self.write({**self.guard_files("sys.exit(3)"), "tests/test_guard.py": "x\n"})
        self.assertEqual(self.run_floor(), ("floor: 3", ["floor-guard"]))

    def test_guard_row_with_escaped_pipes_behind_a_link_in_claude_md(self) -> None:
        files = self.guard_files("sys.exit(3 if sys.argv[1:] == ['a|b'] else 1)",
                                 self.GUARD + ' "a\\|b"')
        files["CLAUDE.md"] = ("## Agent skills\n\n- [Check commands](./docs/agents/check-commands.md)\n"
                              "\n## Other\n")
        del files["AGENTS.md"]
        self.write({**files, "tests/test_guard.py": "x\n"})
        self.assertEqual(self.after_files()[0],
                         "signal: 3 floor-guard (exit 3: findings and no violation)")


if __name__ == "__main__":
    unittest.main()

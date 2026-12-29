#!/usr/bin/env bash
# Finds what the shipped text gained since a project file was written from it.

usage() {
  cat <<'USAGE'
usage: updates.sh <project file> <seed> [<today's text>]
       updates.sh --log <shipped file>

Compares a project file with the text it was written from, and merges what has
changed in the shipped text since into a copy, keeping the project's edits.
The project file is only read. Needs bash and git, and clones the history of
https://github.com/Hissal/hskills into a temporary folder.

  <seed>          the file in an installed skill's folder that setup copies
  <today's text>  what setup would write now, when that differs from the seed
  --log           print each earlier change to a file in a skill's folder

Prints:
  STATUS: up-to-date  nothing to offer
          behind      the new text merges cleanly
          conflict    the new text and an edit change the same passage; the
                      merged copy holds both, between <<<<<<< project and
                      >>>>>>> shipped, with today's text around them
          unknown     no history to compare with; the diff is against today's text
  FROM:   the shipped version the file is closest to
  MERGED: the merged copy, in a temporary folder that is yours to delete
  OLD:    a line an earlier version shipped and today's text does not, which the
          merge took for an edit because the file mixes two versions
and then the diff from the project file to the merged copy.

Exit: 0 compared, 2 bad arguments, 3 unknown.
USAGE
}

fail() { echo "updates.sh: $1; see --help" >&2; exit 2; }

[ "$1" = --help ] && { usage; exit 0; }
log=
if [ "$1" = --log ]; then
  [ $# = 2 ] || fail '--log takes one file'
  log=yes seed=$2
  set -- "$2"
else
  [ $# = 2 ] || [ $# = 3 ] || fail 'expected a project file and a seed'
  file=$1 seed=$2 today=${3:-$2}
fi
for given in "$@"; do [ -f "$given" ] || fail "no file $given"; done

skill=$(cd "$(dirname "$seed")" && pwd)
while [ ! -f "$skill/SKILL.md" ]; do [ "$skill" = / ] && fail "$seed is in no skill's folder"; skill=$(dirname "$skill"); done
rest=$(cd "$(dirname "$seed")" && pwd)/$(basename "$seed")
rest=$(basename "$skill")/${rest#"$skill"/}

work=$(mktemp -d) || exit 2
git clone -q --bare --filter=blob:none https://github.com/Hissal/hskills.git "$work/history" 2>"$work/error"
shipped_git() { git -C "$work/history" "$@" 2>>"$work/error"; }
shipped=$(shipped_git ls-tree -r --name-only HEAD | awk -v end="/$rest" 'substr($0, length($0) - length(end) + 1) == end' | head -1)

changed_lines() { git diff --no-index --no-ext-diff --no-textconv --numstat "$1" "$2" | awk '{n = $1 + $2} END {print n + 0}'; }
# Reads "<commit> ..." lines and prints the commit whose text is closest to a
# file, the older one when two are as close.
closest() { while read -r commit path; do echo "$(changed_lines "$1" "$work/$commit") $commit"; done | sort -s -n -k1,1 | head -1 | cut -d' ' -f2; }

# The shipped versions as "<commit> <path>", oldest first, up to the installed
# one: a later version is not what ships here. A copy changed after its install
# counts as the version it is closest to.
tr -d '\r' <"$seed" >"$work/seed"
: >"$work/versions"
if [ -n "$shipped" ]; then
  shipped_git log --follow --name-only --format=%h -- "$shipped" | awk 'NF' | awk 'NR % 2 {c = $0; next} {line[++n] = c " " $0} END {while (n) print line[n--]}' >"$work/log"
  while read -r commit path; do
    shipped_git show "$commit:$path" >"$work/$commit" && echo "$commit $path"
  done <"$work/log" >"$work/all"
  installed=$(closest "$work/seed" <"$work/all")
  awk -v last="$installed" '{print} $1 == last {exit}' "$work/all" >"$work/versions"
fi

if [ -n "$log" ]; then
  [ -s "$work/versions" ] || { echo 'STATUS: unknown'; cat "$work/error" >&2; rm -rf "$work"; exit 3; }
  while read -r commit path; do shipped_git show -U1 --date=short --format='%n== %h %ad %s' "$commit" -- "$path" | grep -v -e '^index ' -e '^diff '; done <"$work/versions"
  rm -rf "$work"
  exit 0
fi

tr -d '\r' <"$file" >"$work/project"
tr -d '\r' <"$today" >"$work/shipped"
if [ ! -s "$work/versions" ]; then
  echo 'STATUS: unknown'
  cat "$work/error" >&2
  diff -u "$work/project" "$work/shipped" | tail -n +3
  rm -rf "$work"
  exit 3
fi

# Today's text counts as a version, for a project whose choices change the seed.
base=$({ cat "$work/versions"; echo shipped; } | closest "$work/project")
git merge-file -p "$work/project" "$work/$base" "$work/shipped" >"$work/merged"
conflicts=$?
# In a conflict, blank lines stay with the paragraph above them. Matched on their
# own, they pair an edited paragraph with the wrong one of two that replaced it.
# Each conflict then narrows to what the project edited: the paragraphs it left as
# they were, at either end, give way to as many of today's.
fold() { { cat "$1"; echo; } | awk 'NR > 1 && $0 == "" {held = held "\001"; next} NR > 1 {print held} {held = $0} END {print held}'; }
if [ "$conflicts" != 0 ]; then
  for text in project "$base" shipped; do fold "$work/$text" >"$work/$text.folded"; done
  # Markers longer than any the files hold themselves.
  marker() { printf '%60s' '' | tr ' ' "$1"; }
  git merge-file -p --diff3 --marker-size=60 -L project -L base -L shipped "$work/project.folded" "$work/$base.folded" "$work/shipped.folded" |
    awk -v open="$(marker '<') project" -v middle="$(marker '|') base" -v split_at="$(marker '=')" -v shut="$(marker '>') shipped" '
    $0 == open {side = "project"; projects = bases = ships = 0; next}
    $0 == middle {side = "base"; next}
    $0 == split_at {side = "shipped"; next}
    $0 == shut {
      top = 0
      while (top < projects && top < bases && top < ships && project[top] == base[top]) top++
      end = 0
      while (end < projects - top && end < bases - top && end < ships - top && project[projects - 1 - end] == base[bases - 1 - end]) end++
      for (i = 0; i < top; i++) print shipped[i]
      print "<<<<<<< project"
      for (i = top; i < projects - end; i++) print project[i]
      print "======="
      for (i = top; i < ships - end; i++) print shipped[i]
      print ">>>>>>> shipped"
      for (i = ships - end; i < ships; i++) print shipped[i]
      side = ""
      next
    }
    side == "project" {project[projects++] = $0; next}
    side == "base" {base[bases++] = $0; next}
    side == "shipped" {shipped[ships++] = $0; next}
    {print}' | tr '\001' '\n' | sed '${/^$/d;}' >"$work/merged"
fi

old=
if [ "$conflicts" = 0 ]; then
  find "$skill" -name '*.md' -exec cat {} + | tr -d '\r' | cat - "$work/shipped" >"$work/now"
  while read -r commit path; do cat "$work/$commit"; done <"$work/versions" >"$work/earlier"
  old=$(grep -Fxv -f "$work/now" "$work/merged" | grep -Fx -f "$work/earlier")
fi

if [ "$conflicts" != 0 ]; then echo 'STATUS: conflict'
elif [ -n "$old" ] || ! cmp -s "$work/project" "$work/merged"; then echo 'STATUS: behind'
else echo 'STATUS: up-to-date'; rm -rf "$work"; exit 0; fi
if [ "$base" = shipped ]; then echo "FROM: today's text"; else echo "FROM: $(shipped_git log -1 --date=short --format='%h of %ad' "$base")"; fi

diff -u "$work/project" "$work/merged" | tail -n +3 >"$work/changes"
out=$(mktemp -d)
# Not grep: Git Bash's drops the carriage returns it would look for.
if cmp -s "$file" "$work/project"; then cat "$work/merged"; else sed $'s/$/\r/' "$work/merged"; fi >"$out/$(basename "$file")"
echo "MERGED: $out/$(basename "$file")"
[ -z "$old" ] || printf '%s\n' "$old" | sed 's/^/OLD: /'
cat "$work/changes"
rm -rf "$work"

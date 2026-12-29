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
here=$(cd "$(dirname "$0")" && pwd)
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

# Git's history of a file runs on into the file it was copied from. Only text in
# a skill's folder shipped.
in_a_skill() {
  folder=$(dirname "$2")
  while [ "$folder" != . ]; do
    [ -n "$(shipped_git ls-tree --name-only "$1" -- "$folder/SKILL.md")" ] && return
    folder=$(dirname "$folder")
  done
  return 1
}

# The shipped versions as "<commit> <path>", oldest first, up to the installed
# one: a later version is not what ships here. A copy changed after its install
# counts as the version it is closest to.
tr -d '\r' <"$seed" >"$work/seed"
: >"$work/versions"
if [ -n "$shipped" ]; then
  shipped_git log --follow --name-only --format=%h -- "$shipped" | awk 'NF' | awk 'NR % 2 {c = $0; next} {line[++n] = c " " $0} END {while (n) print line[n--]}' >"$work/log"
  while read -r commit path; do
    in_a_skill "$commit" "$path" && shipped_git show "$commit:$path" >"$work/$commit" && echo "$commit $path"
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
LC_ALL=C awk -f "$here/merge.awk" side=project "$work/project" side=base "$work/$base" side=shipped "$work/shipped" >"$work/merged"
conflicts=$?
[ "$conflicts" = 0 ] || [ "$conflicts" = 3 ] || { echo 'updates.sh: the merge failed' >&2; rm -rf "$work"; exit 2; }
# The merge ends every line; a project file may leave its last one open.
[ -z "$(tail -c 1 "$work/project")" ] || { printf '%s' "$(cat "$work/merged")" >"$work/open" && mv "$work/open" "$work/merged"; }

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

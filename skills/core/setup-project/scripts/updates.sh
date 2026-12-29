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

# The shipped versions as "<commit> <path>", oldest first, up to the installed
# one: a later version is not what ships here.
tr -d '\r' <"$seed" >"$work/seed"
: >"$work/versions"
if [ -n "$shipped" ]; then
  shipped_git log --follow --name-only --format=%h -- "$shipped" | awk 'NF' | awk 'NR % 2 {c = $0; next} {line[++n] = c " " $0} END {while (n) print line[n--]}' >"$work/all"
  while read -r commit path; do
    shipped_git show "$commit:$path" >"$work/$commit" || continue
    echo "$commit $path" >>"$work/versions"
    cmp -s "$work/$commit" "$work/seed" && break
  done <"$work/all"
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

# The closest version, the older one when two are as close. Today's text counts
# as one, for a project whose choices change the seed.
base=$({ while read -r commit path; do echo "$(diff "$work/project" "$work/$commit" | grep -c '^[<>]') $commit"; done <"$work/versions"
  echo "$(diff "$work/project" "$work/shipped" | grep -c '^[<>]') shipped"; } | sort -s -n -k1,1 | head -1 | cut -d' ' -f2)
git merge-file -p "$work/project" "$work/$base" "$work/shipped" >"$work/merged"
conflicts=$?
# In a conflict, blank lines stay with the paragraph above them. Matched on their
# own, they pair an edited paragraph with the wrong one of two that replaced it.
# Each conflict then narrows to what the project edited: the paragraphs it left as
# they were, at either end, give way to as many of today's.
fold() { { cat "$1"; echo; } | awk 'NR > 1 && $0 == "" {held = held "\001"; next} NR > 1 {print held} {held = $0} END {print held}'; }
if [ "$conflicts" != 0 ]; then
  for text in project "$base" shipped; do fold "$work/$text" >"$work/$text.folded"; done
  git merge-file -p --diff3 -L project -L 'written from' -L shipped "$work/project.folded" "$work/$base.folded" "$work/shipped.folded" | awk '
    /^<<<<<<< project$/ {side = "p"; p = b = s = 0; next}
    /^\|\|\|\|\|\|\| written from$/ && side == "p" {side = "b"; next}
    /^=======$/ && side == "b" {side = "s"; next}
    /^>>>>>>> shipped$/ && side == "s" {
      top = 0; while (top < p && top < b && top < s && P[top] == B[top]) top++
      end = 0; while (end < p - top && end < b - top && end < s - top && P[p - 1 - end] == B[b - 1 - end]) end++
      for (i = 0; i < top; i++) print S[i]
      print "<<<<<<< project"; for (i = top; i < p - end; i++) print P[i]
      print "======="; for (i = top; i < s - end; i++) print S[i]
      print ">>>>>>> shipped"; for (i = s - end; i < s; i++) print S[i]
      side = ""; next}
    side == "p" {P[p++] = $0; next}
    side == "b" {B[b++] = $0; next}
    side == "s" {S[s++] = $0; next}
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
if grep -q $'\r' "$file"; then sed $'s/$/\r/' "$work/merged"; else cat "$work/merged"; fi >"$out/$(basename "$file")"
echo "MERGED: $out/$(basename "$file")"
[ -z "$old" ] || printf '%s\n' "$old" | sed 's/^/OLD: /'
cat "$work/changes"
rm -rf "$work"

# Merges three texts by paragraph, for updates.sh:
#   awk -f merge.awk side=project <file> side=base <file> side=shipped <file>
# Prints the project's text with what changed from base to shipped. Where both
# changed a paragraph it prints both, between <<<<<<< project and >>>>>>> shipped,
# and exits 3. Whichever side is then taken, no paragraph is there twice, or as
# the project's version beside the shipped one: a conflict grows until that holds.
#
# A unit is a paragraph, heading, list item, table row or fenced block. `text` is
# its lines and `blank` the blank lines after it.

function new_unit(side, line, sort) { units[side]++; text[side, units[side]] = line ""; kind[side, units[side]] = sort }
function add_line(side, line) { text[side, units[side]] = text[side, units[side]] "\n" line }

FNR == 1 { fence = ""; after_blank = 1 }
{
  last = units[side] + 0
  if (fence != "") {
    add_line(side, $0)
    ends = $0; sub(/^[ \t]+/, "", ends); sub(/[ \t]+$/, "", ends)
    if (substr(ends, 1, length(fence)) == fence && ends ~ /^(`+|~+)$/) fence = ""
    next
  }
  if ($0 ~ /^[ \t]*$/) {
    if (!last) { new_unit(side, "", "none"); last = 1 }
    blank[side, last] = blank[side, last] $0 "\n"
    after_blank = 1
    next
  }
  sort = "prose"
  if ($0 ~ /^#+[ \t]/) sort = "heading"
  else if ($0 ~ /^[ \t]*(```|~~~)/) sort = "fence"
  else if ($0 ~ /^[ \t]*([-*+]|[0-9]+[.)])[ \t]/) sort = "item"
  else if ($0 ~ /^[ \t]*\|/) sort = "row"
  else if ($0 ~ /^[ \t]*>/) sort = "quote"
  before = last && !after_blank ? kind[side, last] : ""
  after_blank = 0
  if (sort == "prose" && (before == "prose" || before == "item" || before == "quote") || sort == "quote" && before == "quote") { add_line(side, $0); next }
  new_unit(side, $0, sort)
  if (sort == "fence") {
    fence = $0; sub(/^[ \t]*/, "", fence)
    match(fence, substr(fence, 1, 1) == "`" ? "^`+" : "^~+")
    fence = substr(fence, 1, RLENGTH)
  }
}

function count_words(side,   i, j, n, plain, word) {
  for (i = 1; i <= units[side]; i++) {
    # The width of a table's columns is no change to a row.
    plain = text[side, i]
    if (kind[side, i] == "row") {
      gsub(/\\\|/, "\001", plain); gsub(/[ \t]*\|[ \t]*/, "|", plain)
      if (plain !~ /[^|:-]/) gsub(/-+/, "-", plain)
      if (kind[side, i - 1] != "row" || blank[side, i - 1] != "") {
        header[side, ++tables[side]] = plain
      }
      table[side, i] = tables[side]
    }
    key[side, i] = plain ""
    copies[side, plain]++
    plain = tolower(text[side, i])
    gsub(/[^a-z0-9\200-\377]+/, " ", plain)
    n = split(plain, word, " ")
    size[side, i] = n
    list[side, i] = plain
    for (j = 1; j <= n; j++) count[side, i, word[j]]++
  }
}

# A row is named by its first cell and its table. A side's table is the base's one
# that it shares the most rows and first cells with.
function name_rows(side,   i, n, k, word, common, most, at, now) {
  for (i = 1; i <= units[side]; i++) {
    if (!(n = table[side, i])) continue
    split(key[side, i], word, "|")
    gsub(/`/, "", word[2])
    if (word[2] ~ /[A-Za-z0-9]/) cell[side, i] = word[2] ""
    if (side == "base") { holds[n, key[side, i]] = 1; if (cell[side, i] != "") holds[n, cell[side, i]] = 1 }
    else for (k = 1; k <= tables["base"]; k++) common[n, k] += ((k, key[side, i]) in holds) + ((k, cell[side, i]) in holds)
  }
  for (most = 0; side != "base" && most >= 0;) {
    most = -1
    for (n = 1; n <= tables[side]; n++) for (k = 1; k <= tables["base"]; k++)
      if (!same_table[side, n] && !base_taken[side, k] && common[n, k] > most) { most = common[n, k]; at = n; now = k }
    if (most >= 0) { same_table[side, at] = now; base_taken[side, now] = 1 }
  }
  for (i = 1; i <= units[side]; i++) {
    if (cell[side, i] == "") continue
    n = table[side, i]
    k = side == "base" ? n : same_table[side, n]
    name[side, i] = (k ? k : header[side, n]) "\n" cell[side, i]
    names[side, name[side, i]]++
  }
}

function is_only_row(side, i) { return name[side, i] != "" && names[side, name[side, i]] == 1 }

# How alike two units are, from 0 to 1. Under 0.5 they are different paragraphs.
function alike(a, i, b, j,   n, k, word, seen, same, small, score) {
  if (key[a, i] == key[b, j]) return 1
  if ((kind[a, i] == "heading") != (kind[b, j] == "heading")) return 0
  if (size[a, i] < 2 || size[b, j] < 2) return 0
  if ((a, i, b, j) in known) return known[a, i, b, j]
  n = split(list[a, i], word, " ")
  split("", seen)
  for (k = 1; k <= n; k++) if (++seen[word[k]] <= count[b, j, word[k]]) same++
  score = 2 * same / (size[a, i] + size[b, j])
  # One cut down to a few sentences of the other.
  small = size[a, i] < size[b, j] ? size[a, i] : size[b, j]
  # A table has one row for a name.
  if (name[a, i] == name[b, j] && is_only_row(a, i) && is_only_row(b, j)) return known[a, i, b, j] = score > 0.75 ? score : 0.75
  if (score < 0.5 && small >= 6 && same >= 0.8 * small) score = 0.5
  if (small >= 10) shared[a, i, b, j] = same / small
  # Two words in common say little when there are only two.
  return known[a, i, b, j] = score >= (small < 3 ? 0.75 : 0.5) ? score : 0
}

# The same, for whether one may be a rewrite of the other. Too loose to pair them
# by, but enough to keep both out of one result.
function related(a, i, b, j,   score) {
  score = alike(a, i, b, j)
  return score ? score : shared[a, i, b, j] >= 0.55 ? 0.4 : 0
}

# Whether finding a unit's text elsewhere shows that it is the same unit.
function has_unique_text(side, i) { return size[side, i] && copies[side, key[side, i]] == 1 }

# Pairs the units of the base with those of a side, in order: pair[side, i] is the
# side's unit for the base's unit i, and from[side, j] the reverse.
function align(side,   i, j, best, value, weight) {
  for (i = units["base"]; i >= 1; i--) for (j = units[side]; j >= 1; j--) {
    best[i, j] = best[i + 1, j] + 0
    if (best[i, j + 1] > best[i, j]) best[i, j] = best[i, j + 1]
    value = alike("base", i, side, j)
    if (!value) continue
    weight = 1 + (size["base", i] < 10 ? size["base", i] : 10)
    worth[i, j] = value * weight * (value == 1 ? 2 : 1)
    if (worth[i, j] + best[i + 1, j + 1] > best[i, j]) best[i, j] = worth[i, j] + best[i + 1, j + 1]
  }
  i = j = 1
  while (i <= units["base"] && j <= units[side]) {
    if ((i, j) in worth && best[i, j] == worth[i, j] + best[i + 1, j + 1]) { pair[side, i] = j; from[side, j] = i; i++; j++ }
    else if (best[i, j] == best[i + 1, j] + 0) i++
    else j++
  }
  split("", worth)
}

function level(side, i) { match(text[side, i], /^#+/); return RLENGTH }

# A heading in new words is the old one when the text under it is still its own.
function align_headings(side,   j, k, i, old) {
  for (j = 1; j <= units[side]; j++) {
    if (kind[side, j] != "heading" || from[side, j]) continue
    old = 0
    for (k = j + 1; k <= units[side] && kind[side, k] != "heading"; k++) {
      if (!from[side, k]) continue
      for (i = from[side, k]; i > 0 && kind["base", i] != "heading"; i--);
      if (old && i != old) i = 0
      old = i
      if (!old) break
    }
    if (!old || pair[side, old] || level(side, j) != level("base", old)) continue
    for (k = j - 1; k > 0 && !from[side, k]; k--);
    if (k > 0 && from[side, k] > old) continue
    pair[side, old] = j; from[side, j] = old
  }
}

# source[side, j]: the base unit a side's unit is a version of, moved ones and
# parts of a split one included.
function trace(side,   i, j, value, most) {
  for (j = 1; j <= units[side]; j++) {
    source[side, j] = from[side, j] + 0
    if (source[side, j]) continue
    most = 0
    for (i = 1; i <= units["base"]; i++) {
      if (pair[side, i] && key[side, pair[side, i]] == key["base", i]) continue
      if (key["base", i] == key[side, j] && !has_unique_text("base", i)) continue
      value = related("base", i, side, j)
      if (value > most) { most = value; source[side, j] = i }
    }
  }
}

function same_text(a, a1, a2, b, b1, b2,   k) {
  if (a2 - a1 != b2 - b1) return 0
  for (k = 0; k <= a2 - a1; k++) if (key[a, a1 + k] != key[b, b1 + k]) return 0
  return 1
}

# A chunk is a run of units in each text. take: "project", "shipped" or "both".
function chunk(p1, p2, b1, b2, s1, s2) {
  if (p1 > p2 && b1 > b2 && s1 > s2) return
  chunks++
  first["project", chunks] = p1; last_of["project", chunks] = p2
  first["base", chunks] = b1; last_of["base", chunks] = b2
  first["shipped", chunks] = s1; last_of["shipped", chunks] = s2
  if (same_text("shipped", s1, s2, "base", b1, b2) || same_text("project", p1, p2, "shipped", s1, s2)) take[chunks] = "project"
  else if (same_text("project", p1, p2, "base", b1, b2)) take[chunks] = "shipped"
  else take[chunks] = "both"
}

# Whether a side still has the base's units b1 to b2 as they were.
function keeps(side, b1, b2,   i) {
  for (i = b1; i <= b2; i++) if (!pair[side, i] || key[side, pair[side, i]] != key["base", i]) return 0
  return b1 <= b2
}

# The units between two that all three texts have. Beside passages a side left as
# they were, its own units are additions, so they replace nothing.
function between(p1, p2, b1, b2, s1, s2,   top, end) {
  if (keeps("project", b1, b2)) {
    top = pair["project", b1]; end = pair["project", b2]
    chunk(p1, top - 1, b1, b1 - 1, s1, s1 - 1)
    chunk(top, end, b1, b2, s1, s2)
    chunk(end + 1, p2, b2 + 1, b2, s2 + 1, s2)
  } else if (keeps("shipped", b1, b2)) {
    top = pair["shipped", b1]; end = pair["shipped", b2]
    chunk(p1, p1 - 1, b1, b1 - 1, s1, top - 1)
    chunk(p1, p2, b1, b2, top, end)
    chunk(p2 + 1, p2, b2 + 1, b2, end + 1, s2)
  } else chunk(p1, p2, b1, b2, s1, s2)
}

# Makes one conflict of the chunks from a to b.
function join_chunks(a, b,   k, side, n) {
  for (n = 1; n <= 3; n++) {
    side = sides[n]
    last_of[side, a] = last_of[side, b]
    for (k = b + 1; k <= chunks; k++) { first[side, k - b + a] = first[side, k]; last_of[side, k - b + a] = last_of[side, k] }
  }
  take[a] = "both"
  for (k = b + 1; k <= chunks; k++) take[k - b + a] = take[k]
  chunks -= b - a
}

# Whether chunk c puts text in the result that is new in one of the sides.
function adds(c,   side, j) {
  side = take[c]
  if (side == "both") return 1
  for (j = first[side, c]; j <= last_of[side, c]; j++) if (!from[side, j]) return 1
  return 0
}

# Whether a side's new unit stands where the base's unit i was, whatever its words.
function in_place_of(side, j, i,   k) {
  for (k = j - 1; k > 0 && !from[side, k]; k--);
  if (k > 0 && from[side, k] >= i) return 0
  for (k = j + 1; k <= units[side] && !from[side, k]; k++);
  return k > units[side] || from[side, k] > i
}

# Whether a side added or changed a row that is the only one of its name in its table.
function is_own_row(side, i) { return is_only_row(side, i) && !(from[side, i] && key[side, i] == key["base", from[side, i]]) }

# Which table is which is a guess, unless the base has both and their headers differ.
function may_be_one_table(n, k) {
  return header["project", n] == header["shipped", k] || !same_table["project", n] || !same_table["shipped", k] || same_table["project", n] == same_table["shipped", k]
}

function versions_of_one(j, k) {
  if (key["project", j] == key["shipped", k]) return has_unique_text("project", j) && has_unique_text("shipped", k)
  if (is_own_row("project", j) && is_own_row("shipped", k) && cell["project", j] == cell["shipped", k] && may_be_one_table(table["project", j], table["shipped", k])) return 1
  if (source["project", j] && source["shipped", k]) return source["project", j] == source["shipped", k]
  if (source["project", j]) return in_place_of("shipped", k, source["project", j])
  if (source["shipped", k]) return in_place_of("project", j, source["shipped", k])
  return related("project", j, "shipped", k)
}

function widen(   c, d, j, k) {
  # New text right beside a conflict may be part of what replaced the passage.
  for (c = 1; c < chunks; c++) if ((take[c] == "both" || take[c + 1] == "both") && adds(c) && adds(c + 1)) { join_chunks(c, c + 1); return 1 }
  # Of two versions, the result has one: neither both, nor one that goes with the
  # side of a conflict that is not taken.
  for (c = 1; c <= chunks; c++) for (d = 1; d <= chunks; d++) if (d != c && (take[c] == "both" || take[d] == "both" || take[c] == "project" && take[d] == "shipped"))
    for (j = first["project", c]; j <= last_of["project", c]; j++) for (k = first["shipped", d]; k <= last_of["shipped", d]; k++)
      if (versions_of_one(j, k)) { if (c < d) join_chunks(c, d); else join_chunks(d, c); return 1 }
  return 0
}

# At the end of the result the last unit goes without the blank line it was given.
function print_units(side, c, at_end,   j) {
  for (j = first[side, c]; j <= last_of[side, c]; j++)
    printf "%s%s", (kind[side, j] == "none" ? "" : text[side, j] "\n"), (at_end && j == last_of[side, c] ? "" : blank[side, j])
}

END {
  split("project base shipped", sides, " ")
  # A last line without a blank one after it says nothing about blank lines.
  no_blank_at_end = blank["project", units["project"]] == ""
  for (n = 1; n <= 3; n++) if (blank[sides[n], units[sides[n]]] == "") blank[sides[n], units[sides[n]]] = "\n"
  for (n = 1; n <= 3; n++) count_words(sides[n])
  name_rows("base"); name_rows("project"); name_rows("shipped")
  align("project"); align("shipped")
  align_headings("project"); align_headings("shipped")
  trace("project"); trace("shipped")

  p = b = s = 1
  for (i = 1; i <= units["base"]; i++) {
    if (!pair["project", i] || !pair["shipped", i]) continue
    # A short line that is there more than once says nothing about its place.
    if (size["base", i] < 3 && copies["base", key["base", i]] > 1) continue
    between(p, pair["project", i] - 1, b, i - 1, s, pair["shipped", i] - 1)
    p = pair["project", i]; b = i; s = pair["shipped", i]
    chunk(p, p, b, b, s, s)
    p++; b++; s++
  }
  between(p, units["project"], b, units["base"], s, units["shipped"])
  while (widen());

  for (c = 1; c <= chunks; c++) if (take[c] == "both" || first[take[c], c] <= last_of[take[c], c]) final = c
  for (c = 1; c <= chunks; c++) {
    at_end = c == final && no_blank_at_end
    if (take[c] == "both") {
      print "<<<<<<< project"; print_units("project", c, at_end)
      print "======="; print_units("shipped", c, at_end)
      print ">>>>>>> shipped"
      conflicts = 3
      continue
    }
    p = first["project", c]; b = first["base", c]; s = first["shipped", c]
    # One unit in all three: blank lines the project left alone follow today's.
    if (p == last_of["project", c] && b == last_of["base", c] && s == last_of["shipped", c])
      blank[take[c], first[take[c], c]] = blank["project", p] == blank["base", b] ? blank["shipped", s] : blank["project", p]
    print_units(take[c], c, at_end)
  }
  exit conflicts + 0
}

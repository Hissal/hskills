'use strict';
// A pack reference opens with a "**Versions.**" line saying which versions its
// claims were run on (writing-for-agents, SKILL-MECHANICS.md, "Versioned
// claims"), so a reference written from memory fails here, not in review.
// Only references the last release tag did not carry are checked: older ones
// record their versions in other forms. Silent until the first release tag.

const NOTE = /^\*\*Versions\.\*\*\s+\S/;
const SECTION = /^#{2,6}\s/;

function hasNote(text) {
  for (const l of text.split(/\r?\n/)) {
    if (SECTION.test(l)) return false;
    if (NOTE.test(l)) return true;
  }
  return false;
}

module.exports = {
  id: 'versions-note',
  level: 'fail',
  check(c) {
    const release = c.release;
    if (!release) return [];
    const out = [];
    for (const s of c.skills) {
      if (!s.dir.startsWith('skills/packs/')) continue;
      for (const file of c.references(s)) {
        if (release.paths.has(file) || hasNote(c.text(file))) continue;
        out.push({ file, message: 'reference added since ' + release.tag + ' has no "**Versions.**" line before its first section; write one as writing-for-agents\' SKILL-MECHANICS.md ("Versioned claims") gives it, or "**Versions.** No versioned claims."' });
      }
    }
    return out;
  },
};

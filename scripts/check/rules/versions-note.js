'use strict';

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

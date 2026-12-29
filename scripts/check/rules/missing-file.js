'use strict';

const isInside = (dir, p) => p.startsWith(dir + '/');

module.exports = {
  id: 'missing-file',
  level: 'fail',
  check(c) {
    const out = [];
    for (const s of c.skills) {
      for (const file of s.files.filter((f) => f.endsWith('.md'))) {
        for (const l of [...c.links(file), ...c.ownPaths(file, s)]) {
          if (isInside(s.dir, l.path) && !c.exists(l.path)) {
            out.push({ file, line: l.line, message: 'links ' + l.target + ', which is not in the skill folder' });
          }
        }
      }
    }
    return out;
  },
};

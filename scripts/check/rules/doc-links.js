'use strict';

const DOCS = /^(?:AGENTS|CLAUDE|README)\.md$|^(?:docs|research)\/.*\.md$|^(?:hooks|scripts)\/(?:.*\/)?README\.md$/;
const FIXTURE = /(?:^|\/)fixtures?\//;
const LEAVING_WITH_HISTORY = new Set(['research/ledgers/ecc.md', 'research/steering-source-118.md']);

module.exports = {
  id: 'doc-links',
  level: 'fail',
  check(c) {
    const out = [];
    const anchors = new Map();
    const hasAnchor = (file, anchor) => {
      if (!anchors.has(file)) anchors.set(file, c.anchors(file));
      return anchors.get(file).has(anchor);
    };
    for (const file of c.files.filter((f) => DOCS.test(f) && !FIXTURE.test(f))) {
      const level = LEAVING_WITH_HISTORY.has(file) ? 'warn' : 'fail';
      for (const l of c.links(file, { inPage: true })) {
        const target = l.target ? l.path.replace(/\/$/, '') : file;
        if (target !== '.' && !c.exists(target)) out.push({ file, line: l.line, level, message: 'links ' + l.target + ', which does not exist' });
        else if (l.anchor && target.endsWith('.md') && c.files.includes(target) && !hasAnchor(target, l.anchor)) {
          out.push({ file, line: l.line, level, message: 'links #' + l.anchor + ', but ' + target + ' has no such heading' });
        }
      }
    }
    return out;
  },
};

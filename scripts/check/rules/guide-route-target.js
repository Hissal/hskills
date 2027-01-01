'use strict';

const OURS = /^hskills-/;

function routeCells(text) {
  const cells = [];
  let routes = false;
  let fence = null;
  text.split(/\r?\n/).forEach((raw, i) => {
    const f = raw.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (f) { fence = fence === f[1][0] ? null : fence || f[1][0]; routes = false; return; }
    if (fence || !/^\s*\|/.test(raw)) { routes = false; return; }
    const row = raw.split('|').map((v) => v.trim());
    if (row.some((v) => /^(recommend|invocation)$/i.test(v))) { routes = true; return; }
    if (routes) for (const cell of row) cells.push({ cell, line: i + 1 });
  });
  return cells;
}

module.exports = {
  id: 'guide-route-target',
  level: 'fail',
  check(c) {
    const names = new Set(c.skills.map((s) => s.name));
    const out = [];
    for (const s of c.skills.filter((s) => s.name.endsWith('-guide') || s.name === 'guide')) {
      for (const file of [s.skillMd, ...c.references(s)]) {
        for (const { cell, line } of routeCells(c.text(file))) {
          if (/\bown command\b/i.test(cell)) continue;
          for (const [, plugin, name] of cell.matchAll(/`[/$](?:([a-z0-9-]+):)?([a-z0-9-]+)(?=[\s`])/g)) {
            if (names.has(name) || (plugin && !OURS.test(plugin))) continue;
            out.push({ file, line, message: 'routes to ' + name + ', which no skill here is named; fix or remove the route, or, for a command of the harness or another publisher, say whose "own command" it is in the same cell' });
          }
        }
      }
    }
    return out;
  },
};

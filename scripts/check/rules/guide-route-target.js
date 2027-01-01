'use strict';

const { routeCells } = require('../guide-tables');

const pluginRoot = (plugin) => {
  const group = plugin.match(/^hskills-(.+)$/);
  return group && (group[1] === 'core' ? 'skills/core/' : 'skills/packs/' + group[1] + '/');
};

module.exports = {
  id: 'guide-route-target',
  level: 'fail',
  check(c) {
    const exists = (plugin, name) => {
      if (!plugin) return c.skills.some((s) => s.name === name);
      const root = pluginRoot(plugin);
      return !root || c.skills.some((s) => s.dir === root + name);
    };
    const out = [];
    for (const s of c.skills.filter((s) => s.name.endsWith('-guide') || s.name === 'guide')) {
      for (const file of [s.skillMd, ...c.references(s)]) {
        for (const { cell, line } of routeCells(c.text(file))) {
          if (/\bown command\b/i.test(cell)) continue;
          for (const [command, plugin, name] of cell.matchAll(/`[/$](?:([a-z0-9-]+):)?([a-z0-9-]+)(?=[\s`])/g)) {
            if (!exists(plugin, name)) out.push({ file, line, message: 'routes to ' + command.slice(1) + ', which names no skill here; fix or remove the route, or, for a command of the harness or another publisher, say whose "own command" it is in the same cell' });
          }
        }
      }
    }
    return out;
  },
};

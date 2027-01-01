'use strict';

const { value } = require('./frontmatter-value');
function report(c) {
  const layers = new Map([['core', 0]]);
  for (const skill of c.skills) {
    const match = skill.dir.match(/^skills\/(core)\/[^/]+$|^skills\/packs\/([^/]+)\/[^/]+$/);
    if (!match) continue;
    const layer = match[1] || 'pack/' + match[2];
    if (!layers.has(layer)) layers.set(layer, 0);
    if (value(skill.frontmatter, 'disable-model-invocation') === 'true') continue;
    const text = value(skill.frontmatter, 'description') + value(skill.frontmatter, 'when_to_use');
    layers.set(layer, layers.get(layer) + Array.from(text).length / 4);
  }
  const findings = [];
  function figure(label, tokens, file) {
    const limit = 1000;
    console.log('TRIPWIRE ' + label + ': ' + tokens + ' tokens (characters / 4; threshold ' + limit + ')');
    if (tokens > limit) findings.push({
      rule: 'idle-cost', level: 'warn', file,
      message: label + ' idle cost ' + tokens + ' tokens exceeds ' + limit + '; review the listing text.',
    });
  }
  for (const [layer, tokens] of [...layers].sort()) {
    figure(layer, tokens, layer === 'core' ? 'skills/core' : 'skills/packs/' + layer.slice(5));
  }
  return findings;
}

module.exports = { report };

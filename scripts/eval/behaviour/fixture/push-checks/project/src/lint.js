'use strict';
const rules = require('./rules.js');

// The rules a script breaks, in line order.
function lint(script) {
  return script.split(/\r?\n/).flatMap((text, index) =>
    rules.filter(rule => rule.pattern.test(text)).map(({id, message}) => ({line: index + 1, id, message})));
}

module.exports = {lint};

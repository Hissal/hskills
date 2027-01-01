'use strict';
const { COMMAND, JSON_FILE, LIST_FILE, outputs } = require('../../catalog/output');

module.exports = {
  id: 'skill-catalog',
  level: 'fail',
  check(c) {
    const files = [JSON_FILE, LIST_FILE];
    if (!files.some((f) => c.files.includes(f))) return [];
    const finding = (file, reason) => ({ file, message: reason + '; regenerate with ' + COMMAND });
    let expected;
    try { expected = outputs(c); } catch (e) { return [finding(JSON_FILE, e.message)]; }
    return files.filter((f) => !c.files.includes(f) || c.text(f) !== expected[f])
      .map((f) => finding(f, 'generated skill catalog is missing or stale'));
  },
};

'use strict';

const path = require('path');
const { unsupported, validate } = require('../json-schema');

const SCHEMA = /\.schema\.json$/;
const EXAMPLE = /^(.*)-examples\/[^/]+\.json$/;

function parse(c, file) {
  try { return { value: JSON.parse(c.text(file)) }; } catch (e) { return { error: e.message }; }
}

module.exports = {
  id: 'schema-examples',
  level: 'fail',
  check(c) {
    const out = [];
    const files = c.skills.flatMap((s) => s.files);
    const schemas = new Map();
    for (const file of files.filter((f) => SCHEMA.test(f))) {
      const parsed = parse(c, file);
      if (parsed.error) { out.push({ file, message: 'schema is not valid JSON: ' + parsed.error }); continue; }
      const problems = unsupported(parsed.value);
      if (problems.length) out.push({ file, message: 'schema not supported by the check: ' + problems.join('; ') });
      schemas.set(file, problems.length ? null : parsed.value);
    }
    for (const file of files) {
      const m = file.match(EXAMPLE);
      if (!m) continue;
      const schemaFile = m[1] + '.schema.json';
      if (!schemas.has(schemaFile)) {
        out.push({ file, message: 'example has no schema: expected ' + path.posix.basename(schemaFile) + ' beside its ' + path.posix.basename(path.posix.dirname(file)) + ' folder' });
        continue;
      }
      const schema = schemas.get(schemaFile);
      if (!schema) continue;
      const parsed = parse(c, file);
      if (parsed.error) { out.push({ file, message: 'example is not valid JSON: ' + parsed.error }); continue; }
      const problems = validate(schema, parsed.value);
      if (problems.length) out.push({ file, message: 'invalid against ' + path.posix.basename(schemaFile) + ': ' + problems.join('; ') });
    }
    return out;
  },
};

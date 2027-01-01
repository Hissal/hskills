'use strict';

const { value } = require('../frontmatter-value');

module.exports = {
  id: 'skill-name',
  level: 'fail',
  check(c) {
    return c.skills.filter((s) => value(s.frontmatter, 'name') !== s.name)
      .map((s) => ({ file: s.skillMd, message: 'name is ' + JSON.stringify(value(s.frontmatter, 'name')) + ', but the folder is ' + s.name + '; make them the same' }));
  },
};

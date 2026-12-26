'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createServer} = require('../src/server.js');

test('lists the catalogue', async t => {
  const server = createServer('unused');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const response = await fetch(`http://127.0.0.1:${server.address().port}/tools`);
  const names = (await response.json()).map(tool => tool.name);
  assert.deepEqual(names, ['extension ladder', 'belt sander', 'hedge trimmer', 'tile cutter']);
});

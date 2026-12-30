'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {runners} = require('../grading/runners.js');

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'eval-test-runners-')));
const write = (file, text, mode) => { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, text, {mode}); return file; };
const statuses = ({tests}) => Object.fromEntries([...tests].map(([id, {status}]) => [id, status]));
function context(name, config = {}) {
  const [tree, work] = ['tree', 'work'].map(folder => path.join(dir, name, folder));
  for (const folder of [tree, work]) fs.mkdirSync(folder, {recursive: true});
  return {tree, work, config};
}

if (process.platform === 'win32') console.log('skip: the test runners need POSIX executables');
else {
  const {PATH, PYTHONPATH} = process.env;
  try {
    const scripts = context('scripts');
    write(path.join(scripts.tree, 'tests/test_tide.py'), `import unittest
class Tide(unittest.TestCase):
    def test_high(self): self.assertEqual(1, 1)
    def test_low(self): self.assertEqual(1, 2)
    def test_none(self): raise ValueError("no tide")
    @unittest.skip("later")
    def test_later(self): pass
`);
    write(path.join(scripts.tree, 'src/boat.test.js'), `const {describe, test} = require('node:test');
const assert = require('node:assert');
describe('boat', () => { test('floats (dry)', () => {}); test('sinks', () => assert.equal(1, 2)); });
test('leaks', () => { throw new Error('hole'); });
test('sails', {skip: true}, () => {});
`);
    write(path.join(scripts.tree, 'node_modules/dep/dep.test.js'), "require('node:test').test('not ours', () => {});\n");
    assert.deepEqual(statuses(runners.scripts(scripts)), {
      'test_tide.Tide.test_high': 'pass', 'test_tide.Tide.test_low': 'fail', 'test_tide.Tide.test_none': 'error', 'test_tide.Tide.test_later': 'skip',
      'boat.test.js > boat > floats [dry)': 'pass', 'boat.test.js > boat > sinks': 'fail', 'boat.test.js > leaks': 'error', 'boat.test.js > sails': 'skip',
    });
    console.log('ok: unittest and node:test failures by assertion are told from other errors');

    write(path.join(dir, 'python/pytest.py'), `from types import SimpleNamespace as N
def main(args, plugins):
    def report(name, outcome, message=""): return N(nodeid="tests/test_a.py::" + name, when="call", outcome=outcome, longrepr=N(reprcrash=N(message=message)))
    for one in [report("test_ok[1]", "passed"), report("test_no", "failed", "assert 1 == 2"), report("test_raise", "failed", "ValueError: x"), report("test_later", "skipped")]: plugins[0].pytest_runtest_logreport(one)
    plugins[0].pytest_collectreport(N(failed=True, nodeid="tests/test_b.py", longrepr="SyntaxError"))
`);
    process.env.PYTHONPATH = path.join(dir, 'python');
    const pytest = context('pytest', {cwd: 'app'});
    fs.mkdirSync(path.join(pytest.tree, 'app'));
    assert.deepEqual(statuses(runners.pytest(pytest)), {'tests/test_a.test_ok(1]': 'pass', 'tests/test_a.test_no': 'fail', 'tests/test_a.test_raise': 'error', 'tests/test_a.test_later': 'skip', 'collect tests/test_b.py': 'error'});
    console.log('ok: pytest reports are read by outcome and message');

    const trx = `<UnitTest name="Adds(1)" id="t1"><TestMethod className="Math.Tests, Math" name="Adds" /></UnitTest>
<UnitTest name="Divides" id="t2"><TestMethod className="Math.Tests, Math" name="Divides" /></UnitTest>
<UnitTestResult testId="t1" testName="Adds(&quot;a&lt;b&quot;)" outcome="Passed" />
<UnitTestResult testId="t1" testName="Adds(2)" outcome="Failed"><Output><ErrorInfo><Message>Expected: 3</Message></ErrorInfo></Output></UnitTestResult>
<UnitTestResult testId="t2" testName="Math.Tests.Divides" outcome="Failed"><Output><ErrorInfo><Message>System.DivideByZeroException : zero</Message></ErrorInfo></Output></UnitTestResult>`;
    write(path.join(dir, 'bin/dotnet'), `#!/bin/sh
if [ "$1" = build ]; then
  [ ! -e broken ] || { echo "  $PWD/tests/Math.Tests/New.cs(3,9): error CS0103: no such name"; exit 1; }
  mkdir -p tests/Math.Tests/bin/Debug/net9.0; touch tests/Math.Tests/bin/Debug/net9.0/Math.Tests.dll; exit 0
fi
[ -e "$1" ] || exit 1
mkdir -p "$3"; cat > "$3/r.trx" <<'TRX'
${trx}
TRX
`, 0o755);
    process.env.PATH = `${path.join(dir, 'bin')}${path.delimiter}${PATH}`;
    const nunit = context('nunit', {project: 'tests/Math.Tests'});
    write(path.join(nunit.tree, 'tests/Math.Tests/Math.Tests.csproj'), '<Project />');
    assert.deepEqual(statuses(runners.nunit(nunit)), {'Math.Tests.Adds("a<b")': 'pass', 'Math.Tests.Adds(2)': 'fail', 'Math.Tests.Divides': 'error'});
    write(path.join(nunit.tree, 'broken'), '');
    assert.deepEqual(runners.nunit(nunit).broken, ['tests/Math.Tests/New.cs']);
    console.log('ok: NUnit results and the files that do not compile are read');
  } finally {
    process.env.PATH = PATH;
    if (PYTHONPATH === undefined) delete process.env.PYTHONPATH; else process.env.PYTHONPATH = PYTHONPATH;
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

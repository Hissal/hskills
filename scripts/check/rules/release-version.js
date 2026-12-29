'use strict';
// release-please writes the next version to its manifest in the release PR,
// before the tag exists:
// https://github.com/googleapis/release-please/blob/v17.11.2/docs/manifest-releaser.md

const RELEASE_MANIFEST = '.release-please-manifest.json';

const parts = (v) => (/^\d+\.\d+\.\d+$/.test(v) ? v.split('.').map(Number) : null);
function newer(a, b) {
  const x = parts(a), y = parts(b);
  if (!x || !y) return false;
  const i = x.findIndex((n, j) => n !== y[j]);
  return i >= 0 && x[i] > y[i];
}

function pendingVersion(c) {
  if (!c.exists(RELEASE_MANIFEST)) return null;
  try { return JSON.parse(c.text(RELEASE_MANIFEST))['.'] || null; } catch (e) { return null; }
}

module.exports = {
  id: 'release-version', level: 'fail',
  check(c) {
    const release = c.release;
    if (!release) return [];
    const tagged = release.tag.slice(1);
    const pending = pendingVersion(c);
    const [want, source] = newer(pending, tagged)
      ? [pending, 'pending release ' + pending + ' (' + RELEASE_MANIFEST + ')']
      : [tagged, 'release tag ' + release.tag];
    const findings = [];
    for (const file of c.files.filter((f) => /(^|\/)\.(claude|codex)-plugin\/plugin\.json$/.test(f))) {
      let version;
      try { version = JSON.parse(c.text(file)).version; } catch (e) {
        findings.push({ file, message: 'invalid plugin manifest JSON: ' + e.message });
        continue;
      }
      if (version !== want) findings.push({ file, message: 'version ' + version + ' disagrees with ' + source });
    }
    return findings;
  },
};

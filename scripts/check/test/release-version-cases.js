'use strict';

const claude = 'hooks/guard/.claude-plugin/plugin.json';
const codex = 'hooks/guard/.codex-plugin/plugin.json';
const plugin = (version, file) => ({ [file || claude]: JSON.stringify({ name: 'guard', version }) + '\n' });
const pending = (version) => ({ '.release-please-manifest.json': JSON.stringify(version ? { '.': version } : {}) + '\n' });

module.exports = [
  { name: 'a plugin version that disagrees with the release tag fails', history: [{ files: plugin('0.1.0'), tag: 'v0.1.0' }], committed: plugin('0.2.0'), expect: ['fail release-version ' + claude] },
  { name: 'plugin versions matching the release tag pass', history: [{ files: plugin('0.1.0'), tag: 'v0.1.0' }], committed: Object.assign(plugin('0.1.0'), plugin('0.1.0', codex), pending('0.1.0')), expect: [] },
  { name: 'before the first release tag the version rule is silent', history: [{ files: plugin('0.1.0'), tag: 'experiment' }], committed: Object.assign(plugin('0.2.0'), pending()), expect: [] },
  { name: 'the latest release tag sets the version', history: [{ files: plugin('0.1.0'), tag: 'v0.1.0' }, { files: plugin('0.1.1'), tag: 'v0.1.1' }], committed: plugin('0.1.0', codex), expect: ['fail release-version ' + codex] },
  { name: 'a release PR stamping its pending version passes', history: [{ files: plugin('0.1.0'), tag: 'v0.1.0' }], committed: Object.assign(plugin('0.1.1'), pending('0.1.1')), expect: [] },
  { name: 'a release PR leaving a plugin unstamped fails', history: [{ files: plugin('0.1.0'), tag: 'v0.1.0' }], committed: Object.assign(plugin('0.1.1'), plugin('0.1.0', codex), pending('0.1.1')), expect: ['fail release-version ' + codex] },
  { name: 'a release manifest behind the tag is not a pending release', history: [{ files: plugin('0.1.0'), tag: 'v0.2.0' }], committed: Object.assign(plugin('0.1.0'), pending('0.1.0')), expect: ['fail release-version ' + claude] },
  { name: 'an unreadable plugin manifest fails the version rule', history: [{ files: plugin('0.1.0'), tag: 'v0.1.0' }], committed: { [claude]: '{ not json\n' }, expect: ['fail release-version ' + claude] },
];

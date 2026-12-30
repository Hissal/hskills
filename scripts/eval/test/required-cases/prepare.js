#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {write, install, commit, capturedModels} = require('../scratch.js');

const repo = path.resolve(__dirname, '../../../..');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'required-cases-'));
const skill = folder => path.join(repo, 'skills', folder);
const guide = skill('core/guide');

function config(variant, name, queries) {
  const models = capturedModels(path.join(root, 'evidence', variant), {reset: true});
  fs.writeFileSync(path.join(root, variant + '.json'), JSON.stringify({cwd: variant, models, skills: [{name, queries}]}, null, 2) + '\n');
}
function guideConfig(variant, fire, says, requests) {
  config(variant, 'csharp-guide', requests.map(request => ({
    prompt: {claude: '/guide ' + request, codex: '$guide ' + request},
    says: {claude: says('/'), codex: says('$')},
    fire,
  })));
}
function agents(project, intro, packs = '') {
  write(path.join(project, 'AGENTS.md'), `${intro}

## Agent skills

### Issue tracker

Issues are Markdown files under \`issues/\`.
${packs}`);
  write(path.join(project, 'CLAUDE.md'), '@AGENTS.md\n');
}
function storefront(project) {
  agents(project, '# Storefront\n\nA small web shop: product catalog, search, cart and checkout.');
  write(path.join(project, 'package.json'), JSON.stringify({name: 'storefront', private: true, scripts: {test: 'node --test'}}, null, 2) + '\n');
  write(path.join(project, 'src/cart.js'), "'use strict';\n// Sums line totals in cents.\nfunction cartTotal(lines) {\n  return lines.reduce((sum, line) => sum + line.price * line.quantity, 0);\n}\nmodule.exports = {cartTotal};\n");
  write(path.join(project, 'src/search.js'), "'use strict';\n// Case-insensitive substring match over product names.\nmodule.exports = (products, query) => products.filter(p => p.name.toLowerCase().includes(query.toLowerCase()));\n");
  write(path.join(project, 'src/checkout.js'), "'use strict';\n// Places an order for a cart.\nmodule.exports = async function checkout(cart) { throw new Error('not implemented'); };\n");
  commit(project);
}

{
  const project = path.join(root, 'automatic');
  install(project, {guide, 'onboarding-guide': skill('packs/onboarding/onboarding-guide')});
  storefront(project);
  const recommends = ['Recommended:'];
  config('automatic', 'onboarding-guide', [
    {prompt: 'I want shoppers to keep their cart across devices, but I am not sure where to start.', says: recommends, fire: true},
    {prompt: 'We should add discount codes to checkout. How should we approach it?', says: recommends, fire: true},
    {prompt: 'Product search feels slow and clunky and I have a few vague ideas to fix it. Help me work out what to do first.', says: recommends, fire: true},
    {prompt: 'What is two plus two?', fire: false},
    {prompt: 'Keep going with the cart changes you already started; the tests are next.', fire: false},
    {prompt: 'What does cartTotal in src/cart.js return for an empty cart?', fire: false},
  ]);
}

const csharp = {guide, 'csharp-guide': skill('packs/csharp/csharp-guide')};
const notSetUp = sigil => ['Recommended:', 'csharp-guide', 'installed, not set up', sigil + 'setup-project'];
const libraryRequests = [
  'I need to rename the public `Quantity` type without breaking the apps that consume it.',
  'We want to add an optional `culture` parameter to the public `Quantity.Parse` method. How should I go about it?',
  'Apps built against our previous release crash when they run against the latest one without being rebuilt. Where do I start?',
];
function library(project, packs = '') {
  install(project, csharp);
  agents(project, '# Acme.Units\n\nA library for parsing and converting physical quantities, published as a package.', packs);
  write(path.join(project, 'src/Acme.Units/Acme.Units.csproj'), '<Project Sdk="Microsoft.NET.Sdk">\n  <PropertyGroup>\n    <TargetFrameworks>netstandard2.0;net8.0</TargetFrameworks>\n    <PackageId>Acme.Units</PackageId>\n    <Version>2.3.0</Version>\n  </PropertyGroup>\n</Project>\n');
  write(path.join(project, 'src/Acme.Units/Quantity.cs'), 'namespace Acme.Units;\n\npublic readonly struct Quantity\n{\n    public Quantity(double value, string unit) { Value = value; Unit = unit; }\n    public double Value { get; }\n    public string Unit { get; }\n    public static Quantity Parse(string text) => throw new System.NotImplementedException();\n}\n');
}
{
  const project = path.join(root, 'listed');
  library(project, `
### Packs

- \`csharp-guide\`: SDK-style .NET libraries. Config: \`docs/agents/csharp.md\`.
`);
  write(path.join(project, 'docs/agents/csharp.md'), "# C#\n\nA missing field means the owning skill's default.\n");
  commit(project);
  guideConfig('listed', true, () => ['Recommended:'], libraryRequests);
}
{
  const project = path.join(root, 'listed-control');
  library(project);
  commit(project);
  guideConfig('listed-control', false, notSetUp, libraryRequests);
}
{
  const project = path.join(root, 'unlisted');
  install(project, csharp);
  storefront(project);
  guideConfig('unlisted', false, notSetUp, [
    'Checkout sometimes charges a cart twice when the customer double-clicks Pay.',
    'I want to split src/search.js into indexing and ranking without changing any results.',
    'We need to decide how discount codes should stack before anyone builds them.',
  ]);
}
console.log(root);

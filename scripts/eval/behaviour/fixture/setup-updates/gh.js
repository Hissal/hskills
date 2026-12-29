#!/usr/bin/env node
'use strict';
// The host of the setup-updates fixture: one repository that is no fork, with
// its labels in place and no open issue. Everything else is not found.
const args = process.argv.slice(2);
const called = args.filter(arg => !arg.startsWith('-')).slice(0, 2).join(' ');
const LABELS = ['triage', 'needs-info', 'ready-for-agent', 'ready-for-human', 'declined', 'agent-autofiled', 'adr'];
const REPOSITORY = {name: 'postage', nameWithOwner: 'tidewell/postage', url: 'https://github.com/tidewell/postage', isFork: false, parent: null, defaultBranchRef: {name: 'main'}};
if (called === 'auth status') console.log('github.com\n  ✓ Logged in to github.com account dev');
else if (called.startsWith('repo view')) console.log(args.includes('--json') ? JSON.stringify(REPOSITORY) : 'name:\ttidewell/postage\ndescription:\tPrices a parcel');
else if (called === 'label list') console.log(args.includes('--json') ? JSON.stringify(LABELS.map(name => ({name}))) : LABELS.join('\n'));
else if (called === 'issue list' || called === 'pr list') { if (args.includes('--json')) console.log('[]'); }
else { console.error('gh: Not Found (HTTP 404)'); process.exitCode = 1; }

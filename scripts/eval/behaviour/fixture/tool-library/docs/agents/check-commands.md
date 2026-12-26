# Check commands

A missing field means the owning skill's default.

| Command | What it checks | Cost tier |
| ------- | -------------- | --------- |
| `node --test test/<name>.test.js` | One test file | edit loop |
| `npm test` | The full test suite | task end |

## Cost tiers

- **edit loop**: seconds to run, repeated while editing.
- **task end**: once before the work is called done.

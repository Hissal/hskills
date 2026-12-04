# Multi-context domain docs

In the `docs/agents/domain.md` written from the seed, put these bullets in place of the two under "Before exploring, read these", with the directory the contexts really live in for `src`:

```markdown
- **`GLOSSARY-MAP.md`** at the repo root: it points at one `GLOSSARY.md` per context. Read each one relevant to the topic.
- **`docs/adr/`**: system-wide decisions. Read ADRs that touch the area you're about to work in.
- **`src/<context>/docs/adr/`**: decisions scoped to one context. Read those of each context you're about to work in.
```

Under "Use the glossary's vocabulary", write "the context's `GLOSSARY.md`" for "`GLOSSARY.md`".

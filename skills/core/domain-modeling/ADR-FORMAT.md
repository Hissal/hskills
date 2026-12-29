# ADR Format

An ADR is `docs/adr/NNNN-slug.md`, numbered one above the highest there:

```md
# {Short title of the decision}

{What was decided, over which alternative, and why.}

Void if: {what would have to change for this decision to stop holding}
```

Everything below the title is at most 500 characters: five lines wrapped at 100, blank lines not counted. The template is the whole ADR: no frontmatter and no sections.

When an ADR supersedes another, both titles say so: `# Orders in Postgres (supersedes ADR-0007)` and `# Event-sourced orders (superseded by ADR-0012)`.

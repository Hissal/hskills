# ADR Format

An ADR is `docs/adr/NNNN-slug.md`, numbered one above the highest there:

```md
# {Short title of the decision}

{What was decided, over which alternative, and why.}

Void if: {what would have to change for this decision to stop holding}
```

The body is five lines at most, wrapped at 100 characters, blank lines not counted. The template is the whole ADR: no frontmatter and no sections.

An ADR that supersedes another says so in its title: `# Orders in Postgres (supersedes ADR-0007)`.

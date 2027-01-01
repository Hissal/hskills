# Private parts of Unity and packages

For code that relies on something Unity or a package keeps private: a member reached by reflection, a patched method, an undocumented serialized name or file format. The compiler does not notice when an update renames it or changes what it means. So each project keeps one list of these places, for whoever updates Unity or a package. A stricter project rule wins over this file.

## Using a private part

1. **Look for a public way first**, at the repo's versions. Without one you may use the private part, also when you work alone.
2. **Record the place** in [the list](#the-list), in the same change. Keep the entry true when the place later changes or moves, and remove it with the place.
3. **Name it in your report**: the place, the private part, and why no public way does the job.

## The list

`AGENTS.md` or `CLAUDE.md` says where it is. When neither does, use the list the project's docs already hold, or start one at `docs/unity-internals.md` with your entry. Then add this line to `AGENTS.md` or `CLAUDE.md`, with the list's path, because an agent that updates Unity may never load this guide:

> Before you update Unity or a package, read `docs/unity-internals.md`: the code that relies on their private parts, and how to check it.

A new list takes this shape, one entry per place. A list the project already has keeps its own, and gets the opening paragraph if it does not say what to do after an update:

```markdown
# Private parts of Unity and packages

The code below relies on something Unity or a package keeps private, which an update can change without a compile error. After an update, check every entry that names what moved; the Editor brings its built-in packages along. Where the new version has a public way, use it and remove the entry. Report the entries you checked and those that still need a person.

## <what the place does>

- **Place**: `<path>`, `<type or method>`
- **Relies on**: `<private member>` of <Unity or the package>
- **When it breaks**: <what a player or a developer sees>
- **How to notice**: <the log line, and the test that catches it>
- **Check by hand**: <what to try after an update, since a member can keep its name and change its meaning>
```

When nothing would show the break, make the code log it or add a test, so **How to notice** has an answer.

## Updating Unity or a package

Find the list as above and follow its opening paragraph, or the one in the shape above when it has none.

## Reviewing or scoring a change

Read the list as it is on the base branch: the owner has approved its places. An entry the change adds or extends points to a new or wider dependency, unless it only records code the base already had. Code that adds or widens one without an entry is a finding.

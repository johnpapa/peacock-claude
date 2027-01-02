# Contribute to Peacock for Claude

Found a bug or have an idea? Open an [issue](https://github.com/johnpapa/peacock-claude/issues). To change the code or the docs, read [AGENTS.md](AGENTS.md) first: it has the rules for branches, pull requests and the changelog, for people and agents.

Maintained with a little help from AI.

## Develop

From a clone of this repository, check the plugin:

```bash
claude plugin validate ./plugin --strict
```

Run the tests:

```bash
cp -R tests plugin/ && claude plugin test ./plugin
```

Try your copy in a session:

```bash
claude --plugin-dir ./plugin
```

The plugin is in `plugin/`. The logic is in `plugin/hooks/register.tsx`, and the automatic colors and icons are in `plugin/hooks/identity.ts`. `plugin/hooks/make-colors.js` is copied from Claude Code's mod kit; leave it as it is and copy it again when Claude Code updates.

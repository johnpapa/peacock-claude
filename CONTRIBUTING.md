# Contribute to Peacock for Claude

Found a bug or have an idea? Open an [issue](https://github.com/johnpapa/peacock-claude/issues). To change the code or the docs, read [AGENTS.md](AGENTS.md) first: it has the rules for branches, pull requests and the changelog, for people and agents.

I build this project with help from AI tools, and I review and own everything that ships.

## Develop

From a clone of this repository, check the plugin:

```bash
claude plugin validate . --strict
```

Run the tests:

```bash
claude plugin test .
```

Try your copy in a session:

```bash
claude --plugin-dir .
```

The logic is in `hooks/register.tsx`, and the automatic colors and icons are in `hooks/identity.ts`. `hooks/make-colors.js` is copied from Claude Code's mod kit; leave it as it is and copy it again when Claude Code updates.

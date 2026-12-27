---
name: writing-guidelines
description: Review docs/prose for Writing Guidelines compliance. Use when asked to "review my docs", "check writing style", "audit prose", "review docs voice and tone", or "check this page against the writing handbook".
metadata:
  author: vercel
  version: "1.0.0"
  argument-hint: <file-or-pattern>
---

# Writing Guidelines

Review files for compliance with Writing Guidelines.

## How it works

1. Read [guidelines.md](guidelines.md), Vercel's writing guidelines
2. Read the specified files, or `README.md` and `docs/*.md` if none are given
3. Check them against the rules, and report in the `file:line` format the guidelines give

## In this repository

`AGENTS.md` wins where the two differ. Skip these rules, which are for Vercel's own site:

- `meta.*` fields, `<Steps/>`, dashboard links, model names, the ACME demo account and content plans
- Curly quotes and the single-character ellipsis: this repository uses plain ones
- AI disclosure

When you write a page rather than review one, follow the same rules, then review it. Check each statement against the code: the guidelines don't do that for you.

## Source

Vercel's `writing-guidelines` skill, MIT. The original fetches its rules from the web on each run. This copy keeps them here, so they change only through a pull request. From vercel-labs/writing-guidelines at `83e2316b034cf572400513538e4e4da01c4cc742`.

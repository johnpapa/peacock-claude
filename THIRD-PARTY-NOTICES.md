# Third-party notices

Peacock is released under the MIT license in [LICENSE](LICENSE). That license covers everything in this repository except the files listed here, which come from someone else.

## Claude Code theme builder

- **Files:** `plugin/hooks/make-colors.js` and `plugin/hooks/make-colors.d.ts`
- **From:** Anthropic, as part of Claude Code's mod-authoring kit
- **Changes:** none. The files are copied as they are; the kit says to copy them into a mod's `hooks` folder and leave them unedited.
- **Terms:** these files belong to Anthropic and are not covered by this repository's MIT license. They came with no license text of their own, so Anthropic's terms for Claude Code apply to them.

Peacock uses them to build the app's accent and page colors from one project color.

## Vercel's writing guidelines

- **Files:** `.claude/skills/writing-guidelines/`
- **From:** [vercel-labs/writing-guidelines](https://github.com/vercel-labs/writing-guidelines) and [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills)
- **Changes:** `guidelines.md` is copied as it is. `SKILL.md` reads that copy instead of fetching it, and says which rules this repository skips.
- **Terms:** MIT, in [that folder's LICENSE](.claude/skills/writing-guidelines/LICENSE).

They are for people and agents who write the docs, and aren't part of the mod.

# Agent guide

Rules for anyone changing Peacock for Claude, person or agent. The code shows how it works; this file holds what it can't.

## What this is

Peacock for Claude is a Claude Code mod (plugin name `peacock`). It gives each project a color, an icon and a status.

- `hooks/register.tsx`: the hooks, commands and drawing.
- `hooks/identity.ts`: colors, icons and places.
- `hooks/make-colors.js`: Anthropic's kit. Don't edit it.
- `types/index.d.ts`: the `$.state` contract.
- `tests/peacock.test.tsx`: the tests.
- `docs/`: the guides, one page for each feature.

## Naming

Always say **Peacock for Claude** or **Peacock for VS Code**, never plain "Peacock". They are different products.

## Workflow

1. One branch per change, named for what it does. Never commit to `main`: it is protected, and a merge needs a pull request and the **Validate and test** check.
2. Before pushing, run both:

   ```bash
   claude plugin validate . --strict
   claude plugin test .
   ```

3. Add a line to `CHANGELOG.md` under **Unreleased** in the same pull request: Added, Changed, Fixed or Docs, with a link to its issue.
4. Open the pull request with the checklist from `.github/pull_request_template.md` in its description. GitHub adds it only on the website, so copy it in when you use `gh` or the API. Tick only what is done, and keep it current as you push. For an item that doesn't apply, keep it, tick it and add `N/A:` with a short reason.

   For a UI change, put pictures of it in the description: before and after, in light and dark mode. Say so when one is a mockup and not the real app, and check that none shows a private project name, path or conversation. On the website, drag them in. With `gh` or the API, commit the picture to the branch, link it by that commit's id, and remove it in the next commit; that link works only if the pull request is merged with a merge commit.
5. Wait for CI and for every item to be ticked, then merge with a merge commit and delete the branch.
6. For a contributor's pull request, always thank them in a comment on it, even if the changelog does too, and add them to Contributors in the README. Before merging, check that a commit names them as author or co-author, because GitHub lists only those people. If none does, as when an AI tool made the commits, squash and merge that one. If their work goes in through another pull request, add a `Co-authored-by` line for them to a commit there.

## Try to break it

Do this for every change, not only at the end:

- **Planning:** list how the idea could fail, and settle those cases before writing code.
- **Building:** try each case as you go. Turn every break you find into a test.
- **Before merging:** try again as someone who wants it to fail. In the pull request, write what you tried and what you found.

Places to start:

- **Input:** nothing, the wrong word, very long text, emoji, odd capitals and spaces.
- **Saved data:** missing, damaged, or written by an older version.
- **Sessions:** many at once, one that ends partway, a restart, two changes at the same moment.
- **Where it draws:** light and dark mode, a narrow window, an open side panel, reduced motion, the terminal, a thread of a Claude project.
- **Combinations:** paused, no color set, everything on, everything hidden.

## Releases

Raise the version only when the maintainer says to, each time. Then do all of it:

1. Raise `version` in `.claude-plugin/plugin.json`, on a branch.
2. Move the **Unreleased** lines in `CHANGELOG.md` under the new version.
3. Validate, test and scan for secrets; merge through a pull request once CI passes.
4. `gh release create vX.Y.Z --target main`, with notes taken from the changelog.
5. Move the item to Done on the tracking issue, #5.
6. Update the installed copy: `claude plugin marketplace update peacock-claude`, then `claude plugin update peacock@peacock-claude`.

## Product rules

- **Exact colors.** Every place uses the color the person chose. Only `headings` and `tools` may take a lighter or darker shade, and only where the exact color wouldn't be readable.
- **Off by default.** New places and options start off.
- **Ask before anything destructive.** Never wipe favorites.
- **Confirm and show.** A command says what it changed, and shows the status after a change.
- **Follow Claude's conventions.** Don't redraw the app's own controls to get a look.

## Docs and art

- The README is the front door: what it is, where it works, install and first steps. How each feature works goes in its page in `docs/`, and `docs/README.md` lists the pages. Say a thing in one place and link to it.
- Use the `writing-guidelines` skill in `.claude/skills/` when you write or change docs.
- Keep pages short, and give a feature only the words it needs: a line for one that explains itself, a page for one that doesn't. Lead with the command to type. Leave out how it is built and rare cases.
- A change to a feature updates its page in the same pull request. Check each sentence against the code, and every link.
- Keep tables plain markdown.
- When a picture shows dark and light mode, label each one **Dark** or **Light**: in the table heading above it, or in the picture itself.
- Mockups and scenes are original art. Never recreate an existing character, mascot or game.
- Keep `.vscode/settings.json`.
- Issues that were tried and parked get the `not planned` label, a status line and their findings.

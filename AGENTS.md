# Agent guide

Rules for anyone changing Peacock for Claude, person or agent. The code shows how it works; this file holds what it can't.

## What this is

Peacock for Claude is a Claude Code mod (plugin name `peacock`). It gives each project a color, an icon and a status.

- `plugin/`: the plugin itself, and all that an install gets. Nothing else belongs in it: the plugin directory reads every file there.
- `plugin/README.md`: the text on the plugin's directory page. It must name every tool the mod calls and every event it watches.
- `plugin/hooks/register.tsx`: the hooks, commands and drawing. Anything that takes `$` stays in this file, each `on(...)` stands alone with nothing chained to it, and no variable in any hooks file is named `on`, `next` or `e`: the plugin directory refuses a mod it can't read that way.
- `plugin/hooks/identity.ts`: colors, icons and places.
- `plugin/hooks/make-colors.js`: Anthropic's kit. Don't edit it.
- `plugin/types/index.d.ts`: the `$.state` contract.
- `tests/peacock.test.tsx`: the tests. They run from a copy in `plugin/tests`, which git ignores.
- `docs/`: the guides, one page for each feature.
- `media/`: what it takes to remake the videos. The videos themselves go on the release, never in the repository.

## Naming

Always say **Peacock for Claude** or **Peacock for VS Code**, never plain "Peacock". They are different products.

## Workflow

1. One branch per change, named for what it does. Never commit to `main`: it is protected, and a merge needs a pull request and the **Validate and test** check.

   Author and commit as the person you work for, never as an AI tool. Don't add a co-author line for an AI tool, even if your tool does so by default. Co-author lines for people stay. The one note about AI help is in `CONTRIBUTING.md`.

   Never link to a Claude project, thread or session anywhere on GitHub, even if your tool adds the link by default: not in commits, pull requests, issues, comments, reviews or release notes.

   Keep updates short, on GitHub and when you report back.
2. Before pushing, run both lines:

   ```bash
   claude plugin validate ./plugin --strict
   cp -R tests plugin/ && claude plugin test ./plugin
   ```

3. Add a line to `CHANGELOG.md` under **Unreleased** in the same pull request: Added, Changed, Fixed or Docs, with a link to its issue.
4. Open the pull request with the checklist from `.github/pull_request_template.md` in its description. GitHub adds it only on the website, so copy it in when you use `gh` or the API. Tick only what is done, and keep it current as you push. For an item that doesn't apply, keep it, tick it and add `N/A:` with a short reason.

   For a UI change, put pictures of it in the description: before and after, in light and dark mode. Say so when one is a mockup and not the real app, and check that none shows a private project name, path or conversation. On the website, drag them in. With `gh` or the API, commit the picture to the branch, link it by that commit's id, and remove it in the next commit. The link still works after a squash.
5. The maintainer tries visual changes on the desktop first. Wait for CI and for every item to be ticked, then squash and merge, and delete the branch.
6. For a contributor's pull request, always thank them in a comment on it, even if the changelog does too, and add them to Contributors in the README. Before merging, check that a commit names them as author or co-author, because GitHub lists only those people. If none does, as when an AI tool made the commits, add a `Co-authored-by` line for them to the squash commit. If their work goes in through another pull request, add a `Co-authored-by` line for them to a commit there.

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

1. Raise `version` in `plugin/.claude-plugin/plugin.json`, on a branch.
2. Move the **Unreleased** lines in `CHANGELOG.md` under the new version.
3. Validate, test and scan for secrets; merge through a pull request once CI passes.
4. `gh release create vX.Y.Z --target main`, with notes taken from the changelog.
5. Raise `ref` in `.claude-plugin/marketplace.json` to the new tag, in its own pull request. The first release after 0.8.0 also changes the source, because the plugin moved to `plugin/`: `{ "source": "git-subdir", "url": "johnpapa/peacock-claude", "path": "plugin", "ref": "vX.Y.Z" }`. Leave it as it is until then. People get the release only once this merges. Do it after step 4, because installs fail while `ref` names a tag that doesn't exist.
6. Update the installed copy: `claude plugin marketplace update peacock-claude`, then `claude plugin update peacock@peacock-claude`.

## Product rules

- **Exact colors, readable words.** Icons, lines and fills use the color the person chose. Words in that color take a shade for each mode that reads at 4.5:1: `linkShades` in `plugin/hooks/identity.ts` for words the theme colors, which keeps the exact color where it reads, and `shadesOf` for words the mod draws. Save only the color the person chose, never a shade.
- **The app never tells a mod the mode.** A theme carries a color for each, and the app picks. Text a mod draws takes one color, so `inColor` in `plugin/hooks/register.tsx` draws it twice in one spot, over the app's own text color. Use it for any words in a project's color.
- **Off by default.** New places and options start off.
- **Ask before anything destructive.** Never wipe favorites.
- **Confirm and show.** A command says what it changed, and shows the status after a change.
- **Follow Claude's conventions.** Don't redraw the app's own controls to get a look.

## Where the pet goes

This broke three times. Read it before changing `plugin/hooks/backdrop.ts` or `petSpot` in `plugin/hooks/register.tsx`.

- **One pet in its own place, always in view.** Large beside the message box when it fits, small in the band when it doesn't. Never both, never neither, and never behind a panel.
- **A nudge adds a second, small pet.** It never moves or hides the first, so with a nudge there are two.
- **The window's width alone says nothing.** The backdrop is as wide as the window, and the list of sessions at the left and a side panel at the right both make the window wider than the chat. Place the pet from the window's right edge, by what the app says about the chat, and allow for a side panel only when one is known to be open.
- **A column has no fixed width.** The app gives widths in columns of its own text size, which changes with zoom and fonts. Work it out from the message box each time (`columnWidth`), and never write one down.
- **The large pet can only be drawn in the backdrop.** The spot beside the message box takes boxes and text, no pictures.
- **Check every layout** before and after: the list of sessions open and closed, a side panel open and closed, both open, a narrow window, more than one text size, a nudge showing and not, and all four pets. The tests named for the pet's place and for two pets with a nudge cover them; add a case there for any new layout.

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

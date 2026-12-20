# Save a project's color in the project so it follows the repo

**Status:** proposal, not scheduled.

## Problem

Peacock saves each project's color and icon on your own machine, under `~/.claude/plugins/store`. The color doesn't follow you to another computer, and teammates who clone the repo don't get it. Many Claude Code feature requests ask for a per-project color saved in settings.

## Proposal

An opt-in color and icon saved inside the project, committed with the repo.

- **Where:** a small file of Peacock's own, such as `.claude/peacock.json`, rather than Claude Code's `settings.json`, so Peacock never edits a file Claude Code owns.
- **Commands:** `/peacock save project` writes the current color and icon there, and `/peacock unsave project` removes it.
- **Order of precedence:** your local pick, then the project's saved color, then the automatic color if that's on, then none.
- **Status:** `/peacock status` says where the color came from, local, project or automatic.
- **Default:** off. Nothing changes until someone saves a project color.

## Caveats

- **Per project, not per session:** every session in that repo gets the same color, so it won't tell two sessions in one repo apart.
- **More than one repo in a session:** Peacock uses the repo or folder the session started in. A repo added with `/add-dir` doesn't bring its color in.
- **Worktrees:** each worktree checks out the same file, so they share the color unless a branch changes it. A local pick per worktree should still win, so parallel worktrees can look different.
- **Monorepos:** one color covers the whole repo. Per-folder colors could come later.

## Safety

The file comes from whoever wrote the repo, so Peacock reads only a color and an icon from it, checks both like any saved value, and ignores anything else.

## Done when

- Saving, removing and precedence each have tests.
- A fresh clone on a second machine shows the saved color with no setup.
- The README explains project colors and the caveats.

## Out of scope

Per-session colors, per-folder colors in monorepos, and syncing local picks between machines.

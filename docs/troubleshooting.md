# Troubleshooting

Find what you see below, and try the fixes in order. The last section lists what Peacock for Claude can't do.

## `/peacock` is not recognized

Peacock for Claude isn't loaded in that session. Try these in order:

1. Type `/reload-plugins`, or start a new session.
2. Run `claude --version` in a shell. You need 2.1.333 or later: see [how to update](../README.md#requirements).
3. Run `claude plugin list` in a shell and look for `peacock@peacock-claude`. If it's missing, [install it](../README.md#install). If it's disabled, run `claude plugin enable peacock@peacock-claude`.
4. Check that mods are allowed. They don't load with `--safe-mode` or `--bare`, with `disableAllHooks` on in your settings, or if your organization blocks them.

Still stuck? See Claude Code's [mod troubleshooting page](https://code.claude.com/docs/en/plugins/mods/troubleshoot), or open an [issue](https://github.com/johnpapa/peacock-claude/issues).

## You changed something and nothing shows

Check these three:

- **The project has no color,** as after `/peacock clear`. Until it does, only an icon or a pet shows. Type `/peacock green`.
- **Peacock for Claude is paused.** Type `/peacock resume`.
- **The app doesn't draw it.** See [where it works](../README.md#where-it-works).

For the board and nudges, see [If a session or its activity is missing](board.md#if-a-session-or-its-activity-is-missing) and [If no nudge shows](nudges.md#if-no-nudge-shows).

## Your colors are gone after a restart

You may have two copies: one installed from GitHub and one added to your Claude account. Each saves its own choices. The desktop app can switch between them when it restarts.

Keep both copies installed, update Peacock for Claude, and start a new session. The first time a copy starts, it brings over what the other one saved. After that, a color you set in one doesn't change the other.

## A project shows another project's color

In the desktop app, a Claude project or its threads can take the color of a session you had open before, even where Peacock for Claude isn't loaded. To remove it:

1. Open **Settings** from the Code tab.
2. Search for `code appearance` and open the result.
3. Select **Remove colors**.

Your saved colors stay. The color can come back after you open a session that uses one, because the app keeps it, not Peacock for Claude ([#189](https://github.com/johnpapa/peacock-claude/issues/189)).

## What it can't do

Claude Code limits what a mod can reach or draw:

- **Color the app's own session list, title bar, message box, or permission prompts.** A mod has no way to reach them.
- **Draw in a session you open through Remote Control,** such as one on another computer. Commands run there, but nothing shows, not even the board. Start a Local session in the desktop app, or use a terminal ([#222](https://github.com/johnpapa/peacock-claude/issues/222)).
- **Draw in the mobile app.** Commands run there, but no colors show ([#8](https://github.com/johnpapa/peacock-claude/issues/8)).
- **Show the band or take a typed `/peacock` in a thread of a Claude project.** [Ask in plain words](commands.md#ask-in-plain-words) instead. A cloud thread starts with no color, because your choices are saved on your own computer ([#66](https://github.com/johnpapa/peacock-claude/issues/66)).
- **Color messages from a voice call.** They keep the app's own look, and the `footer` hides during the call.

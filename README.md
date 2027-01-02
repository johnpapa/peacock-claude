<img src="plugin/.claude-plugin/icon.png" alt="Peacock for Claude icon: a fan of colored feathers" width="96" align="right">

# Peacock for Claude

Tell your Claude sessions apart. Peacock for Claude is a [mod](https://code.claude.com/docs/en/plugins/mods/overview) for Claude Code. It gives every project a color and an icon you can spot at a glance, and shows what each session is doing.

| Dark | Light |
| --- | --- |
| ![Five Claude sessions in dark mode, each with its own Peacock for Claude color and icon: cyan, red, green, brown, and purple. A pet in the same color sits beside each message box](docs/screenshots/hero-dark.png) | ![The same five sessions and pets in light mode](docs/screenshots/hero-light.png) |

**Install it.** In a terminal, type this at the Claude Code prompt:

```text
/plugin install peacock --marketplace johnpapa/peacock-claude
```

You need Claude Code 2.1.333 or later: [check your version](#requirements). In the desktop app, [install it from the menus](#option-3-in-the-desktop-app).

**See which session needs you.** [The board](docs/board.md) lists every open session, with the ones that need you first. Type `/peacock board` to open it:

<img src="docs/screenshots/board.png" alt="Drawing of the board in dark and light mode, with each session's model beside its project. Needs you holds one session that asks which snack you want. Working holds one on step 2 of 4, Idle holds four, and In Terminal is open and holds one" width="560">

**Add a [pet](docs/backdrops-and-pets.md).** Pick a cat, a dog, a penguin chick, or a red panda, and it keeps you company beside the message box in the desktop app, in your project's color:

[![The four pets, moving: a pink kitten flicking its tail, an orange Cavapoo puppy lifting its head, a cyan penguin chick waddling, and a purple red panda waking from a nap](docs/screenshots/pets-moving.svg)](docs/backdrops-and-pets.md)

```text
/peacock pet penguin
```

## Why Peacock for Claude

Run a few Claude Code sessions at once and they all look the same. You flip between windows trying to remember which one is the API, which is the docs site, and which one stopped ten minutes ago to ask you something.

Peacock for Claude gives each project its own color and icon. It says whether each session is working, idle, or waiting on you, and lists them all on one board with the ones that need you first.

Peacock for VS Code does this for editor windows and has more than 4.5 million installs. Claude Code users have asked for it [in the sidebar](https://github.com/anthropics/claude-code/issues/96710), [on tabs](https://github.com/anthropics/claude-code/issues/90987), [in pop-out windows](https://github.com/anthropics/claude-code/issues/109302), and [across sessions](https://github.com/anthropics/claude-code/issues/66642).

> **Peacock for Claude is not Peacock for VS Code.** Both are by John Papa, and neither needs the other: [Peacock for VS Code](https://marketplace.visualstudio.com/items?itemName=johnpapa.vscode-peacock) colors your editor windows, and this one colors your Claude sessions. This is an independent project, not affiliated with or endorsed by Anthropic.

## What it does

Start with the first two. Each part also has its own page in the docs:

| | |
| --- | --- |
| **[Every command](docs/commands.md)** | One list of everything you can type |
| **[What's on by default](docs/defaults.md)** | What is on or off when you install it |
| **[Colors](docs/colors.md)** | A color and an icon for each project, remembered in every session |
| **[The board](docs/board.md)** | Every open session in one list, with the ones that need you first |
| **[Nudges](docs/nudges.md)** | A line above the message box when another session needs you |
| **[Pets and backdrops](docs/backdrops-and-pets.md)** | A cat, dog, penguin chick, or red panda beside the message box, and a scene behind the chat |
| **[Plain words](docs/commands.md#ask-in-plain-words)** | Say "make Peacock teal with a rocket icon" and Claude does it |

## Where it works

The desktop app shows everything. Other places show less:

| Where you run Claude Code | What you get |
| --- | --- |
| Desktop app | Everything |
| Terminal | Every command, the band and its border, a bar beside your messages, the board, and nudges |
| VS Code extension | Every command, the band and its border, the board, and nudges |
| A session you open through Remote Control | Nothing. Commands run, but nothing shows. Use a Local session or a terminal ([#222](https://github.com/johnpapa/peacock-claude/issues/222)) |
| Mobile app | Nothing yet. Commands run, but no colors show ([#8](https://github.com/johnpapa/peacock-claude/issues/8)) |
| Threads in a Claude project, in the desktop app | Your color, the backdrop, and the board. No band or nudges, and you can't type `/peacock`: [ask in plain words](docs/commands.md#ask-in-plain-words) ([#66](https://github.com/johnpapa/peacock-claude/issues/66)) |

These show in the desktop app only: pets, backdrops, clicking a session to open it, and your color on links, buttons, headings, tool rows, and message borders.

![Claude Code in the terminal with a green Peacock for Claude color: a green bar beside your message, a nudge from another session, and the band with its green border](docs/screenshots/terminal.png)

See also [what it can't do](docs/troubleshooting.md#what-it-cant-do).

## Requirements

**You need Claude Code 2.1.333 or later.** On an older version the install can succeed, but Peacock for Claude doesn't load. To check, run `claude --version` in a shell. To update, run the one that matches how you installed Claude Code:

| Installed with | Update with |
| --- | --- |
| Claude's own installer or npm | `claude update` |
| Homebrew | `brew upgrade claude-code`, or `brew upgrade claude-code@latest` if you installed that one |

The desktop app has its own copy of Claude Code. Type `/status` in a local session in the Code tab to see its version, and update the app itself to update it.

## Install

Peacock for Claude isn't listed in Claude's plugin directory ([#31](https://github.com/johnpapa/peacock-claude/issues/31)), so install it from this repository, which is its own marketplace.

**Pick one of these three options.** They all install the same thing.

### Option 1: In a terminal session

Type this at the Claude Code prompt:

```text
/plugin install peacock --marketplace johnpapa/peacock-claude
```

### Option 2: From a shell

Run this:

```bash
claude plugin install peacock --marketplace johnpapa/peacock-claude
```

### Option 3: In the desktop app

Use the menus:

1. Open a local session in the Code tab.
2. Click **+** next to the prompt box, then **Plugins**, then **Manage plugins**.
3. On the Plugins page, click **Add**, then **Add marketplace**, then **Add from a repository**.
4. Enter `johnpapa/peacock-claude`.
5. Add the `peacock` plugin from that marketplace.

### If Claude Code warns about a hook

Claude Code may warn that a hook "may approve or rewrite every tool call". It says that for any mod it can't check ahead of time. Peacock for Claude touches only calls to its own `peacock` tool. [See everything it runs](docs/privacy.md#what-it-runs).

## First steps

Each project gets a color automatically. To choose one yourself, open a session in the project and type:

```text
/peacock orange
```

Or type `/peacock pick` to click a color.

Most of the rest is off until you turn it on: see [what's on by default](docs/defaults.md).

Five commands have a one-letter shortcut:

| Type | To |
| --- | --- |
| `/peacock b` | Open the board |
| `/peacock s` | See your status |
| `/peacock c blue` | Set a color, or type `/peacock c` to pick one from a list |
| `/peacock h` | List every command |
| `/peacock f` | List your favorite colors |

For the rest, see [the list of every command](docs/commands.md), or type `/peacock help`.

**Next: [Get started](docs/getting-started.md)** sets up two projects, the board, and nudges in four steps.

## Docs

[The docs](docs/README.md) have a page for each feature, and one that lists every command. If something isn't working, see [Troubleshooting](docs/troubleshooting.md).

## Update

It doesn't update by itself. Run these two from a shell, in this order:

```bash
claude plugin marketplace update peacock-claude
```

```bash
claude plugin update peacock@peacock-claude
```

Then restart Claude Code, or type `/reload-plugins` in each open session. `/peacock status` shows the version you have.

## Uninstall

To delete your saved colors too, type `/peacock clear all` first. Then, from a shell:

```bash
claude plugin uninstall peacock@peacock-claude
```

## Privacy

Peacock for Claude sends nothing anywhere, runs no programs, and reads no keys. It saves your choices, and a line about each open session, in a file on your computer. That line says what the session is doing and its model. [See exactly what it saves and runs](docs/privacy.md).

## Feedback and what's new

Everything happens on GitHub:

- **A bug or an idea:** open an [issue](https://github.com/johnpapa/peacock-claude/issues).
- **What changed in each version:** see [Releases](https://github.com/johnpapa/peacock-claude/releases).
- **Changing the code:** see [Contributing](CONTRIBUTING.md).

## Contributors

Thank you to everyone who helps build Peacock for Claude:

- [@softchris](https://github.com/softchris): asking Claude to run the commands in plain words ([#61](https://github.com/johnpapa/peacock-claude/pull/61))

## License

[MIT](LICENSE), except the files from Anthropic and Vercel listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

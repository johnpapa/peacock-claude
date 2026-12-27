<img src=".claude-plugin/icon.png" alt="Peacock for Claude icon: a fan of colored feathers" width="96" align="right">

# Peacock for Claude

Tell your Claude sessions apart. Peacock for Claude is a [mod](https://code.claude.com/docs/en/plugins/mods/overview) for Claude Code that gives every project a color, an icon and a name you can spot at a glance, and shows what each session is doing.

| Dark | Light |
| --- | --- |
| ![Five Claude sessions in dark mode, each with its own Peacock for Claude color and icon: cyan, red, green, brown and purple. A pet in the same color sits beside each message box](docs/screenshots/hero-dark.png) | ![The same five sessions and pets in light mode](docs/screenshots/hero-light.png) |

**Now with [pets](#pet).** Pick a cat, a dog, a penguin chick or a red panda, and it keeps you company beside the message box in the desktop app, in your project's color:

[![The four pets, moving: a pink kitten flicking its tail, an orange Cavapoo puppy lifting its head, a cyan penguin chick waddling, and a purple red panda waking from a nap](docs/screenshots/pets-moving.svg)](#pet)

```text
/peacock pet penguin
```

## Why Peacock for Claude

Run a few Claude Code sessions at once and they all look the same. You flip between windows trying to remember which one is the API, which is the docs site, and which one stopped ten minutes ago to ask you something.

Peacock for Claude fixes that with color. Each project gets its own color and icon, and the band above the prompt says whether that session is working, idle or waiting on you. So you glance over, see the red session needs an answer while the green one is still busy, and go straight to the right one. The board does the same for every open session in one list.

The idea is proven. Peacock for VS Code does this for editor windows and has more than 4.5 million installs, because developers want to tell their workspaces apart at a glance. Claude Code users are asking for the same thing:

- [Color-code sessions by project in the desktop app sidebar](https://github.com/anthropics/claude-code/issues/96710)
- [Tab color to tell concurrent sessions apart](https://github.com/anthropics/claude-code/issues/90987)
- [Per-session color for pop-out windows](https://github.com/anthropics/claude-code/issues/109302)
- [Keep a session's color across sessions](https://github.com/anthropics/claude-code/issues/66642)

> **Peacock for Claude is not Peacock for VS Code.** They are separate products by the same author, John Papa, built on the same idea: [Peacock for VS Code](https://marketplace.visualstudio.com/items?itemName=johnpapa.vscode-peacock) colors your editor windows, and this one colors your Claude sessions. Neither needs the other.
>
> Peacock for Claude is an independent project. It is not affiliated with or endorsed by Anthropic.

## What it does

- **A band above the prompt** with the project's icon, its name, whether the session is working, idle, or needs you (and what for), and for how long.
- **An accent color per project**, once you set one, so every session in the same project matches. A project you haven't set looks as Claude always does. Surfaces and text stay the app's own.
- **Automatic colors, if you want them** (`/peacock auto on`): every project gets a color and icon worked out from its folder path, with nothing to set up. Off to begin with.
- **A board** (`/peacock board`) listing every Claude Code session open on your computer, in three groups: **Needs you**, **Working** and **Idle**. The session that has waited on you longest is at the top. Sessions in other apps have a part of their own at the bottom.
- **Ask in plain words**: say "make Peacock teal with a rocket icon" and Claude runs the `/peacock` commands for you. On to begin with; `/peacock ask off` turns it off. [See how](#ask-claude)
- **Your own choices**, remembered per project across sessions.

## Where it works

| Where you run Claude Code | What you get |
| --- | --- |
| Desktop app | Everything: colors, band, board, backdrop and pet |
| Terminal and VS Code | Some: the band with its colored outline, and the color in headings, the color dot and the icon. In the terminal, also a colored bar beside your messages, and the `beside` marker |
| Mobile app | Nothing yet. Commands run, and their replies show as plain text ([#8](https://github.com/johnpapa/peacock-claude/issues/8)) |
| Threads in a Claude project, in the desktop app | Some: your color on links and your messages, the backdrop with its sides cut off, the board and the color list. No band or `beside` marker, and you can't type `/peacock` ([#66](https://github.com/johnpapa/peacock-claude/issues/66)). [Ask Claude](#ask-claude) instead |

![Claude Code in the terminal with a purple Peacock for Claude color: the status title, a purple bar beside your message, the band with its purple outline, and the project's icon and name beside the prompt](docs/screenshots/terminal.png)

See [Limits](#limits) for the details.

## Requirements

**You need Claude Code 2.1.333 or later.** On an older version the install can succeed, but Peacock for Claude doesn't load. To check, run `claude --version` in a shell. To update, run the one that matches how you installed Claude Code:

| Installed with | Update with |
| --- | --- |
| Claude's own installer or npm | `claude update` |
| Homebrew | `brew upgrade claude-code`, or `brew upgrade claude-code@latest` if you installed that one |

The desktop app has its own copy of Claude Code. Type `/status` in a local session in the Code tab to see its version, and update the app itself to update it.

## Install

Peacock for Claude isn't listed in Claude's plugin directory ([#31](https://github.com/johnpapa/peacock-claude/issues/31)), so install it from this repository, which is its own marketplace.

**Pick one of these three options.** They all install the same thing, so you need only one. The two commands add the marketplace for you. In the desktop app, you add it yourself.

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

### If you see a warning

While installing, Claude Code may warn that a hook "may approve or rewrite every tool call". It shows that for any mod it can't check ahead of time. Peacock for Claude hooks only calls to its own `peacock` tool, which Claude uses to run `/peacock` when you ask. It doesn't see, approve or change any other tool call. [What Peacock for Claude runs](#what-peacock-for-claude-runs) lists everything it does, and the code is in [`hooks/register.tsx`](hooks/register.tsx).

## First steps

Nothing changes when you install Peacock for Claude: a project has no color until you give it one. In any session, pick one of these:

| To | Type |
| --- | --- |
| Set this project's color by name | `/peacock blue` |
| Choose from a list of every color | `/peacock pick` |
| Give every project a color and icon without asking | `/peacock auto on` |

Then `/peacock` lists everything else.

Until the project has a color, only an icon or a pet you pick shows. Other changes, such as `/peacock show messages`, are saved but wait for a color, and a line at the top of each reply says so.

## Update

Peacock for Claude does not update by itself. To get the latest version, run these two from a shell. The first fetches the newest list of versions; without it, the second can say you are already up to date when you are not.

```bash
claude plugin marketplace update peacock-claude
```

```bash
claude plugin update peacock@peacock-claude
```

Then restart Claude Code, or run `/reload-plugins` in a session that is already open.

An update arrives only when Peacock for Claude's version number goes up, so if the command says Peacock for Claude is already at the latest version, there is nothing new to get. To see which version you have:

```bash
claude plugin list
```

## Uninstall

From a shell:

```bash
claude plugin uninstall peacock@peacock-claude
```

Claude then looks as it did before. To also delete the colors and favorites Peacock for Claude saved, run `/peacock clear all` before you uninstall.

## Troubleshooting

### `/peacock` is not recognized

If Claude Code says `/peacock` is an unknown command, or doesn't suggest it as you type, Peacock for Claude isn't loaded in that session. Try these in order:

1. **Reload.** A session that was open when you installed doesn't have it yet. Run `/reload-plugins`, or start a new session.
2. **Check your Claude Code version.** It must be 2.1.333 or later. See [Requirements](#requirements) for how to check and update, then restart Claude Code.
3. **Check that it is installed and enabled.** Run `claude plugin list` in a shell and look for `peacock@peacock-claude`. If it is missing, [install it](#install). If it is disabled, run `claude plugin enable peacock@peacock-claude`.
4. **Check that mods are allowed.** Claude Code won't load it if you started with `--safe-mode` or `--bare`, if `disableAllHooks` is on in your settings, or if your organization blocks mods.

Still stuck? Claude Code's [mod troubleshooting page](https://code.claude.com/docs/en/plugins/mods/troubleshoot) shows how to find the reason in the debug log, or open an [issue](https://github.com/johnpapa/peacock-claude/issues).

### Your colors are gone after a restart

They are probably still saved. If you installed Peacock for Claude from GitHub and also added it to your Claude account, your computer can have two copies, and each saves its own choices. The desktop app can switch to the account copy when it restarts. `claude plugin list` may show only the copy from GitHub.

The first time a copy starts, it brings over the choices the other copy saved, and replaces nothing you already set. If your colors are missing, keep both copies installed, update Peacock for Claude, and start a new session.

After that first time, the two copies are separate: a color you set in one doesn't change the other.

## Commands

Every command starts with `/peacock`. `/preen` is a shorter name for the same command, so `/preen blue` and `/peacock blue` do the same thing.

A command that changes something says what it did and then shows the status, the same block `/peacock status` gives.

| Command | What it does |
| --- | --- |
| **See what is set** | |
| `/peacock` | Shows this project's icon and color, then every command |
| `/peacock help` | Lists every command |
| `/peacock status` | Shows what is set right now: this project's color and icon, whether Peacock for Claude is paused, and which places are on. [See it](#status) |
| **Color** | |
| `/peacock color <name or #hex>` | Sets the color to a [built-in color](#colors) by name, or to any six-digit hex: `/peacock color blue`, `/peacock color #b5179e` |
| `/peacock <name or #hex>` | The same, shorter: `/peacock blue` |
| `/peacock pick` | Opens a list of every color, and your favorites, to click instead of type. [See it](#colors) |
| `/peacock surprise` | Picks a random color, different from the current one. Run it again for another |
| `/peacock auto on` | Gives every project a color and icon without asking, worked out from its folder path. Off to begin with |
| `/peacock auto off` | Only the projects you set have a color |
| **Favorites** | |
| `/peacock favorite save <name>` | Saves the current color under a name, for use in any project. Asks before replacing a saved color |
| `/peacock favorite <name>` | Uses a saved color in this project |
| `/peacock favorite remove <name>` | Deletes a saved color |
| `/peacock favorites` | Lists your saved colors. `favorite` and `favorites` do the same, so `/peacock favorites save <name>` works too |
| **Places** | |
| `/peacock show` | Lists the places and which are on |
| `/peacock show <place>` | Turns a place on, such as `/peacock show messages` |
| `/peacock hide <place>` | Turns a place off, such as `/peacock hide band` |
| `/peacock hide all` | Turns every place off, in every project. Your colors are kept, and the reply gives the command that turns back on what was on |
| `/peacock show all` | Turns every place on |
| **Backdrop** | |
| `/peacock backdrop` | Says whether the backdrop is on, its scene and strength, and the choices |
| `/peacock backdrop <scene>` | Picks the scene and turns the backdrop on: `bubbles`, `firefly` or `snowflakes`. [See them](#backdrop) |
| `/peacock backdrop strength <level>` | How strong it draws: `soft`, `medium` or `bold`. `soft` to begin with |
| `/peacock backdrop <scene> <level>` | Both at once, such as `/peacock backdrop bubbles bold` |
| `/peacock backdrop off` | Turns the backdrop off, the same as `/peacock hide backdrop` |
| **Pet** | |
| `/peacock pet` | Says which pet the project has, whether it shows, and the choices |
| `/peacock pet <pet>` | Picks a pet and shows it, on any backdrop or none: `cat`, `dog`, `penguin` or `redpanda`. [See them](#pet) |
| `/peacock pet strength <level>` | How strong it draws, apart from the backdrop: `soft`, `medium` or `bold`. `bold` to begin with |
| `/peacock pet <pet> <level>` | Both at once, such as `/peacock pet dog bold` |
| `/peacock hide pet` | Hides the pet. `/peacock show pet` brings it back |
| **Icon** | |
| `/peacock icon <character>` | Sets the icon to one character, such as `/peacock icon ★`. A shape takes the project's color; an emoji keeps its own, so a dot in the color sits beside it. In a project with no color, the icon shows in the app's own text color and no color is turned on |
| `/peacock icon reset` | Drops the icon you chose and keeps the color |
| **Board** | |
| `/peacock board` | Opens the board of sessions, grouped by which need you, which are working and which are idle. [See it](#the-board) |
| `/peacock show details` | On the board, says what each working session is doing and what each waiting one asks. Off to begin with. `detail` works too. [See how](#what-each-session-is-doing) |
| `/peacock hide details` | Turns that off, and deletes what was saved for it |
| **Ask Claude** | |
| `/peacock ask on` | Lets Claude run Peacock for Claude for you when you ask in plain words. On to begin with. [See how](#ask-claude) |
| `/peacock ask off` | Claude can't run Peacock for Claude unless you say yes to turning it back on. Your colors and choices are kept |
| `/peacock ask` | Says whether Claude can run Peacock for Claude |
| **Turn off and undo** | |
| `/peacock pause` | No colors from Peacock for Claude anywhere: Claude looks as it did before Peacock for Claude, in every project. Your choices are kept |
| `/peacock resume` | Brings the colors back |
| `/peacock clear` | Forgets everything you set for this project: its color, icon, backdrop and pet. The project has no color again, or its automatic one if `/peacock auto` is on. Asks first |
| `/peacock clear all` | Deletes everything Peacock for Claude has saved, in every project, and leaves Peacock for Claude paused. Asks first |

### Status

`/peacock status` shows what is set for the project: its color, its icon, which places are on, and its pet or backdrop if it has one. The version you are running is beside the title, such as **Peacock status** · 0.6.0. Include it when you report a bug.

![A Claude session in cyan with the reply to /peacock status: the version, the color and icon, which places are on and off, and the pet. A cyan red panda naps beside the message box](docs/screenshots/dark-status.png)

### The board

`/peacock board` opens a list of every Claude Code session open on your computer in the side panel, under **Needs you**, **Working** and **Idle**, each with a count.

In the desktop app, press a row with an **→** to open its session in a pane on the right, beside this one. The app may ask you first. It takes Claude Code 2.1.358 or later. Opening the session is the same as clicking it in the sidebar, so a reply that was cut off there may carry on. To close the pane, click in it and press `Cmd+Ctrl+W`, or `Ctrl+Alt+W` on Windows: the session keeps running.

- **A row** leads with the session's title, the one Claude Code gives it or the one you set with `/rename`. The project's icon is at its left and the project's name below it. A session with no title yet, or one that only repeats the project's name, leads with the project's name. Two of those in one project also show when they started.
- **The session you are in** has its title in bold and the words **(this session)** beside its project's name.
- **A project with no color** is listed too, with a small dot in place of its icon. With icons hidden, a mark for the session's status is there instead, and the project's name takes the color.
- **The order:** under **Needs you**, the session that has waited longest is at the top. Under **Idle**, the last to finish is. Five idle sessions show, always with the one you are in, and **Show more** shows the rest.
- **Folding:** click **Working** or **Idle** to fold that group, and again to open it. **Needs you** doesn't fold, so a new question is never out of sight. Each session's board remembers its own until the session ends.
- **A badge** starts the last line of a row that needs you: **? Question**, **! Permission** or **? Needs input**. It is there to read, not to press.
- **Sessions that don't run Peacock for Claude**, such as one you opened before installing it, are listed too. They show their title, project, status and time, but not [what they are doing](#what-each-session-is-doing).
- **In other apps**, at the bottom, holds the sessions that run anywhere else than the app you are in, because they can't be opened from there. It starts folded, with a count, and says when one of them needs you. Each row in it says where to find the session: **Terminal**, **VS Code**, **Background**, or **Another app** when Claude Code gives a name this version doesn't know. On a board in a terminal, the desktop app's sessions are the ones at the bottom. A terminal inside another app, such as the one in JetBrains, counts as a terminal.
- **Not listed:** cloud sessions, cloud threads and a Claude project's own chat. They run on other computers, and Claude Code gives a mod no way to list them. A project's thread that runs on your computer is listed, and looks like any other session.

At the right of each row is how long the session has been working, idle or waiting on you. The band above the prompt shows the same time for its own session. It starts over when the status changes, and shows one unit, rounded down: `now` for under a minute (`just now` on the band), then `2m`, `1h` or `3d`. The status words and times have no colors of their own, so the only colors on the board are your projects'.

<img src="docs/screenshots/dark-board.png" alt="The Peacock for Claude board in the side panel, listing five sessions under Peacock on: the first needs input, the second is working and three are idle" width="406">

#### What each session is doing

Press **Show details** at the top of the board. In a terminal, click it, or press Tab and Enter while the board has the focus. The row of each session that is working or waiting on you then says what is happening in it right now, at the end of a thin line down from its icon:

| The session is | Its row says, for example |
| --- | --- |
| waiting for an answer | `? Question: Which database should the app use?` |
| waiting for your permission | `! Permission to run a command: publish the package to npm` |
| working through a list of steps | `Step 4 of 7: Fixing the login tests` |
| working without a list | `Editing notes.md`, `Running a command: build the app` or `Thinking` |
| waiting for its agents | `Waiting on 3 agents` |

An idle session has nothing to add, so its row stays as it is. A session that was open before you updated Peacock for Claude shows nothing new until you type `/reload-plugins` in it. A note below the sessions names them while there are any. Steps show when Claude keeps a task list, which it doesn't do in every session. A question's possible answers are not on the board, because they can be long: answer in the session itself. Or answer from a [nudge](#nudges).

It is off to begin with because it saves more than the board does without it: see [Privacy](#privacy). One press covers every session, and their lines come in within a few seconds.

The board asks only once: after you press **Show details**, the button is gone for good. `/peacock hide details` turns details off and deletes what was saved, and the button doesn't come back. `/peacock show details` turns them on again.

### Nudges

A nudge is one line above the message box that tells you another session needs you, so you don't have to go and look. It stays one line however many sessions wait. The asking project's pet sits in it, and a bar down its left edge is that project's color, so it doesn't read as the band below it. Nudges are on to begin with, and quiet until the board's [details](#what-each-session-is-doing) are on, because a card is made from what the other session saves about its question. So nothing more is saved until you ask. Either of these brings the cards: the board's **Show details** button, or

```
/peacock show nudges
```

That command turns the board's details on too and says so. `/peacock hide details` turns them off again and deletes what was saved. `/peacock hide nudges` turns the cards off, and they stay off.

When a card first shows, its pet bobs twice and a small bubble says "psst!" for a few seconds. Then it rests. If you asked your computer for less motion, nothing moves.

| The other session | The card says | What you can do |
| --- | --- | --- |
| asks a question with choices | `asks` | Press the arrow at its left to see the question, then press an answer. Claude carries on in that session |
| waits for permission | `needs your permission` | Press the arrow to see what for, then open it. Permission is never given from another session |
| finished and waits for your reply | `is ready for your reply`, for half an hour | Press its line to open it |

A nudge is laid out like a row of the board: the session's title and how long it has waited, and under that, quietly, its project and what it needs. In the desktop app, press the line to show that session in a pane on the right. The **✕** at its right hides the nudge here; the session keeps waiting, and the nudge comes back only when it waits for something new.

Several waiting sessions are still one line, and it says only how many need you, with an **✕** that hides them all, so long names can't crowd it. The arrow at its left opens it: the same card grows, with two short lines inside it for each session, a thin line between them, a bar in that project's color and its own **✕**. A session's own arrow shows its question or puts it away, one at a time. Past five sessions, the rest are a count. Nothing wraps in a narrow window: a long title is cut, and the arrow and the **✕** keep their places.

A question that takes more than one answer, or that has more questions after it, shows its possible answers as plain text: answer it in its own session. A session you haven't sent a message in yet shows no card.

### Ask Claude

Name Peacock in your request, and Claude runs the command for you:

| You say | Claude runs |
| --- | --- |
| "make Peacock teal with a rocket icon" | `/peacock color teal`, then `/peacock icon 🚀` |
| "use the bubbles backdrop in Peacock" | `/peacock backdrop bubbles` |
| "give me a Peacock dog" | `/peacock pet dog` |
| "give me a Peacock red panda" | `/peacock pet redpanda` |
| "what is set in Peacock right now?" | `/peacock status` |

Claude is told to leave requests that don't name Peacock alone: "make this teal" could mean your own code.

It's on to begin with. After `/peacock ask off`, a request like these asks whether to turn it back on. Only you can run `/peacock ask` and `/peacock clear all`.

## When a change shows

In the session where you type a command, the change shows right away. Every other open session in the same project picks it up within 15 seconds, and so do other projects after `/peacock pause`, `/peacock resume` or a change of places.

## Undo

Three ways back:

| You want | Type | What is kept |
| --- | --- | --- |
| Claude's own look in every project | `/peacock pause` | Everything. `/peacock resume` brings it back |
| This project as if you had set nothing for it: no color, icon, backdrop or pet of its own | `/peacock clear` | Your places and favorites, and every other project |
| A clean slate, as if Peacock for Claude had never been used | `/peacock clear all` | Only whether you turned [asking Claude](#ask-claude) off |

`/peacock pause` and `/peacock resume` are the switch for every project. `/peacock clear` is for this project only, and leaves Peacock for Claude running.

Peacock for Claude asks "are you sure?" before anything is deleted or replaced: `/peacock clear`, `/peacock clear all`, `/peacock favorite remove <name>`, and `/peacock favorite save <name>` when that name already has another color.

## Colors

Peacock for Claude has eleven colors built in. Each one is easy to see in both light mode and dark mode. Type its name, such as `/peacock teal`.

You can also type any six-digit hex color, such as `/peacock #b5179e`, and you get that exact color. Some colors are hard to see in one mode, such as bright yellow on the white page in light mode. Peacock for Claude still uses your color, but darkens or lightens colored words so they can be read. See [How your color shows](#how-your-color-shows).

Or run `/peacock pick` and click one in the side panel:

![Mockup of the Peacock for Claude color list in the side panel: the eleven built-in colors, with cyan ticked](docs/screenshots/dark-pick.png)

These are the eleven colors you can choose from, with the command to type for each and its exact value:

| | Color | Type | Value |
| --- | --- | --- | --- |
| ![red](docs/swatches/red.svg) | Red | `/peacock red` | `#d02a38` |
| ![orange](docs/swatches/orange.svg) | Orange | `/peacock orange` | `#e8620c` |
| ![brown](docs/swatches/brown.svg) | Brown | `/peacock brown` | `#a0622d` |
| ![green](docs/swatches/green.svg) | Green | `/peacock green` | `#1f8a4c` |
| ![teal](docs/swatches/teal.svg) | Teal | `/peacock teal` | `#0a7c74` |
| ![cyan](docs/swatches/cyan.svg) | Cyan | `/peacock cyan` | `#0097b2` |
| ![blue](docs/swatches/blue.svg) | Blue | `/peacock blue` | `#2f6fd0` |
| ![indigo](docs/swatches/indigo.svg) | Indigo | `/peacock indigo` | `#6257e0` |
| ![purple](docs/swatches/purple.svg) | Purple | `/peacock purple` | `#9a45cf` |
| ![pink](docs/swatches/pink.svg) | Pink | `/peacock pink` | `#e0529c` |
| ![olive](docs/swatches/olive.svg) | Olive | `/peacock olive` | `#808000` |

Each name matches how the color looks, so a few changed: `amber` is now `brown`, and `scarlet` is gone. Typing `amber` still gives you brown. A color you saved before the change, for a project or as a favorite, stays exactly as it was; pick its name again to get the new shade.

With `/peacock auto on`, a project with no color chosen gets one of these automatically, worked out from its folder path. A test checks that every built-in color stays easy to see in both modes.

## Places

A place is a part of the app where Peacock for Claude can show the project's color. `/peacock show <place>` turns one on and `/peacock hide <place>` turns it off. Name several in one command to change them together: `/peacock show messages page`. A place works in the singular or the plural, so `message` is `messages` and `icons` is `icon`. `/peacock hide all` and `/peacock show all` change every place at once.

| Place | What gets the color | Default |
| --- | --- | --- |
| `accent` | Links, slash commands, switches and buttons | On |
| `band` | The row above the message box: icon, project name, status and the color's hex value | On |
| `icon` | The project's icon, wherever it shows: the band, the board, the `beside` marker and replies. When it is off, the project's name moves over and takes the color. On the board, a mark for the session's status takes its place. The icon you chose is kept | On |
| `outline` | A border around the band, the row above the message box. It needs `band` on | Off |
| `messages` | Your own message bubbles in the chat. In the terminal, a bar in the color down the left of each message you send | Off |
| `border` | A border around your own message bubbles | Off |
| `page` | The background behind the conversation, lightly tinted | Off |
| `headings` | Headings inside Claude's replies: your color where it can be read, and a lighter or darker shade of it where it can't | Off |
| `tools` | The rows for tool calls, such as reading a file or running a command: your color where it can be read, and a lighter or darker shade of it where it can't | Off |
| `backdrop` | A scene behind the conversation in the project's color, in the desktop app. [See below](#backdrop) | Off |
| `pet` | A pet beside the message box, on any backdrop or none, in the desktop app. [See below](#pet) | Off |
| `beside` | A small marker beside the message box: the project's icon and its name in its color, the name where there is room. It stays in view with `band` off. In the desktop app's Code tab and the terminal | Off |
| `nudges` | Not a color: a card above the message box when another session needs you, with its project's pet and a bar in its color. [See below](#nudges) | On, and quiet until the board's details are on |

Your choice of places is the same in every project.

To begin with, `accent`, `band`, `icon` and `nudges` are on. Nudges take no color, so three things do:

- **The icon** in the new row above the message box. The project name and status next to it stay the app's own colors. With `icon` off, the name takes the color.
- **The slash command** in the chat (`/peacock`).
- **The app's accent**: switches, links and highlighted buttons.

The page, the message bubbles and the text stay as they were, unless you turn those places on.

Here is one session with every place on except `page`, in dark mode and light mode. The color shows on the message, the heading and the tool row too:

| Dark | Light |
| --- | --- |
| ![A Claude session in dark mode with a cyan Peacock for Claude color](docs/screenshots/dark-hyrox-predictor.png) | ![The same session in light mode](docs/screenshots/light-hyrox-predictor.png) |

### Backdrop

The `backdrop` place draws a scene behind the conversation in the project's color. The messages and the message box sit on frosted panels over it, so the text stays easy to read. It shows in the desktop app only: the terminal and VS Code have no backdrop, and the mobile app draws none of Peacock for Claude yet ([#8](https://github.com/johnpapa/peacock-claude/issues/8)).

It is off to begin with, and a project shows none until you pick one for it. If you use `/peacock show backdrop` first, the reply names the choices. Pick a scene to turn it on:

| Scene | What it is |
| --- | --- |
| `bubbles` | Bubbles floating up, most of them beside the text |
| `firefly` | A few fireflies with glowing tails, the boldest |
| `snowflakes` | Snowflakes drifting down, most of them beside the text |

![Mockups of the Claude desktop app with two of the backdrops, the cat and the dog, in teal at bold, light mode on the left and dark mode on the right: bubbles, firefly, a kitten sitting beside the message box, and a Cavapoo puppy lying beside it](docs/screenshots/backdrop-scenes.png)

![Mockups of the Claude desktop app with the snowflakes backdrop in teal at bold: light mode on the left, dark mode on the right](docs/screenshots/backdrop-snowflakes.png)

`/peacock backdrop strength` sets how strong any scene draws: `soft` (the default), `medium` or `bold`. Each project keeps its own scene and strength. Every scene works in light mode and dark mode, and moves slowly; with reduced motion turned on, it stands still.

A backdrop replaces any theme's own backdrop for the session, the same way Peacock for Claude's colors replace a theme's colors.

**`page` or `backdrop`?** Both sit behind the conversation, and they work together:

- `page` is a light tint of the app's own background color: still, and in the project's color only faintly.
- `backdrop` is a scene drawn over that background, with shapes and motion, in the desktop app only.

With both on, the backdrop covers the page's tint behind the conversation. Pick `page` for a calm hint of the color, and `backdrop` when you want the project to be obvious at a glance.

### Pet

The `pet` place puts a small animal beside the message box, in the project's color. It sits on any backdrop, or shows without one, and has its own strength. Like the backdrop, it shows in the desktop app only and is off to begin with. A pet draws at `bold` unless you give it another strength. Pick one to turn it on:

| Pet | What it is |
| --- | --- |
| `cat` | A kitten sitting up, flicking its tail, blinking slowly and twitching an ear |
| `dog` | A Cavapoo puppy lying down, lifting its head and wagging its tail |
| `penguin` | A penguin chick, waddling from foot to foot, flapping its wings and tipping its head |
| `redpanda` | A red panda napping under its striped tail, waking to look around and nodding off again. `/peacock pet red panda` works too |

![Mockup of the four pets at bold, each in its own color, on a light page above and a dark page below: a pink kitten, an orange Cavapoo puppy, a cyan penguin chick and a purple red panda](docs/screenshots/pets.png)

![A Claude session in dark mode with the dog in cyan at bold: a Cavapoo puppy lying beside the message box, under the reply to /peacock status](docs/screenshots/dark-backdrop-dog.png)

With room beside the message box, the pet sits there. Without room, because of a side panel or a small window, a small one sits in the band, or on top of the message box when the band is off.

A pet needs no color. In a project without one, the pet shows by itself in cyan, and everything else stays as Claude has it. Once you set a color, the pet takes it, and the band and the accent come on with it.

One pet shows at a time, and each project keeps its own. `/peacock hide pet` hides it in every project, and `/peacock show pet` brings it back. A project you never gave a pet has none.

The `cat` and `dog` used to be backdrops. A project that used one has it as its pet now, and `/peacock backdrop cat` still works: it turns on the cat and leaves the backdrop alone.

## How your color shows

Peacock for Claude uses the color you chose, exactly, everywhere it can. The one exception is colored words that would be hard to read.

**Why words can change.** Claude Code checks that every colored word stands out enough from the page behind it. If any word is too faint, Claude Code throws out the whole color scheme, and you get no color at all. So when your color is too pale or too dark for the page, such as a light yellow on a white page, Peacock for Claude makes just those words a little darker or lighter, and keeps the rest exact.

- **Always exact:** the icon above the message box, and the accent's fill on switches and buttons.
- **Exact unless too hard to read:** links and slash commands, the project's name when `icon` is off, plus headings, tool rows and the **Peacock status** title when `headings` and `tools` are on.

Light mode and dark mode are checked apart, so a color can be exact in one and adjusted in the other.

## Limits

- Colored words, such as links, headings and tool rows, take a lighter or darker shade of your color where it would be hard to read. See [How your color shows](#how-your-color-shows).
- Everything draws in the desktop app. The terminal and VS Code draw a smaller set: the band with its colored outline, and the project's color in headings, the color dot and the icon. The terminal also draws the `messages` bar beside your messages, and `beside`. The backdrop, the pet and most other places show only in the desktop app.
- The mobile app shows none of it yet: no band and no colors. Commands still run there, and their replies show as plain text.
- In a thread of a Claude project, the band and the `beside` marker don't show, and Claude Code refuses a typed `/peacock`. Ask Claude in plain words instead, such as "make Peacock teal". The app draws the backdrop bigger than the thread and cuts off its sides. There, `firefly`, `bubbles`, `snowflakes` and the pets sit further in than in an ordinary session, so they stay in view. In a narrow thread, your text can pass in front of the pet. Messages forwarded from the project chat keep the app's own look. A cloud thread also starts with no color, because your choices are saved on the machine each session runs on. ([#66](https://github.com/johnpapa/peacock-claude/issues/66))
- Permission prompts keep the app's own look.
- The desktop app frosts its sidebar and the conversation, so a backdrop shows clearly only in the open space beside them. When the window has no room beside the conversation, the scene shows as a soft blur behind it. That matters most for `firefly`, `bubbles` and `snowflakes`, whose shapes sit mostly beside the text; closing the sidebar or widening the window brings them back. A pet doesn't blur: without room beside the message box it moves to the band, or on top of the message box when the band is off. A pet with no backdrop leaves the page as the app draws it, with no tint. `medium` and `bold` frost the panels less than the app does, so the scene shows through more; `soft` keeps the app's own frost, for the most readable text.
- An open side panel, such as the one `/peacock board` uses, covers the right side of the window. The pet sits next to the message box while there is room for it there. With no room, because of a panel or a small window, a small one sits at the end of the band, or by itself on top of the message box when the band is off. `beside` may show only the icon until you close the panel.
- The desktop app hides the `beside` marker while a voice call is on. It comes back when the call ends.
- Messages sent through a voice call keep the app's own look: the `messages` and `outline` places color only what you type at the prompt.
- The board lists the sessions open on your computer, and none in the cloud. It is updated every 15 seconds, so another session's status and time can be that far behind. Sessions that a script runs, such as `claude -p`, are left out. A session that crashed can stay on the board until you next start Claude Code, which clears it.
- Peacock for Claude can't color the app's own session list, the session name in the title bar, the message box or the row under it: Claude Code gives a mod no way to reach them. The `outline` place is the nearest thing to a colored message box.
- The board can open another session beside the one you are in, only in the desktop app. It can't switch you over to it, and a session running in a terminal has no **→** and can't be pressed.

## Develop

```bash
claude plugin validate . --strict
```

```bash
claude plugin test .
```

```bash
claude --plugin-dir .
```

The logic is in `hooks/register.tsx`, and the automatic colors and icons are in `hooks/identity.ts`. `hooks/make-colors.js` is copied from Claude Code's mod kit; leave it as it is and copy it again when Claude Code updates.

## Feedback and what's new

- **A bug or an idea:** open an [issue](https://github.com/johnpapa/peacock-claude/issues).
- **What changed in each version:** see [Releases](https://github.com/johnpapa/peacock-claude/releases).

## Contributors

Thank you to everyone who helps build Peacock for Claude:

- [@softchris](https://github.com/softchris): asking Claude to run the commands in plain words ([#61](https://github.com/johnpapa/peacock-claude/pull/61))

## What Peacock for Claude runs

Peacock for Claude is a mod: its code runs inside Claude Code, in `hooks/register.tsx`. It reads no keys or tokens, runs no programs, downloads nothing and sends nothing anywhere. It does these things, and nothing else:

- **Its own command.** It adds `/peacock`, and `/preen` as a shorter name, and answers both itself.
- **A tool for Claude.** It lists a tool named `peacock` that runs the same code as the `/peacock` command, except `clear all` and `ask`. After `/peacock ask off`, the tool stays listed with a one-line description, and does nothing until you say yes to turning it back on.
- **The app's look.** It sets the session's theme colors, draws the band above the prompt and its side panels, and colors the reply to its own command.
- **Hints as you type.** It suggests the next word after `/peacock` and `/preen`, and leaves every other command's hints as they are.
- **Session events.** When a session starts, changes state or ends, it updates that session's line on the board.
- **Its own saved files.** The first time a copy starts, it looks in `~/.claude/plugins/store` for choices saved by another copy of Peacock for Claude, and brings them over. It reads only files whose names start with `peacock_`, and never changes them.
- **What a session is doing.** Each session notes in memory when Claude starts and ends a turn or a tool call, asks a question or asks for permission. Only with the board's details on, it saves one line made from that. It never changes or blocks a call, and it answers only the one below.
- **Claude's question, from another session.** Only with the board's details on, and only for a question Claude asked with one pick: while it waits, the session also looks for an answer you pressed on a nudge in another session, and gives Claude that answer. It takes only one of the answers Claude offered. It never answers a permission prompt.
- **Session titles for nudges.** While a nudge shows, it reads the same small files as the board, for the asking session's title.
- **Open sessions.** While the board is open, it reads the small files Claude Code keeps in `~/.claude/sessions`, one for each open session: its folder, title, start time, status, what it waits for and where it runs. That is how the board lists sessions that don't run Peacock for Claude. To find a session's project, it checks which folder above it has a `.git`. It never changes those files and saves none of what it reads.
- **Its own version.** At start it reads its `plugin.json`, to show the version in the status.
- **Opening a session.** When you press a row on the board, and only then, it asks the desktop app to show that session, through the app's own tool for it. The app's id for the session comes from the same small files as its title.

## Privacy

Peacock for Claude sends nothing anywhere. Everything it saves stays in a file on your machine, under `~/.claude/plugins/store`, one file for each installed copy:

- **Your choices:** each project's folder path with the color, icon, backdrop and pet you chose for it, your places, your favorites, whether the board's details are on, whether Peacock for Claude is paused, and whether Claude can run it (`/peacock ask`). While another copy's file can't be read, it also keeps a list of the choices it has already settled, including the folder path of a project you cleared, so they don't come back.
- **The board:** while a session is open, one line with its project name, folder path, status, what it is waiting for, when that status started, and a mark that its version can show details. The line is removed when the session ends.
- **What each session is doing:** only if you turn on the board's details. The session's line then also holds what it is doing now: Claude's question and its possible answers, the name of the step, file or tool it is working with, the site it is reading, or Claude's short description of a command or an agent. It never holds the command itself, a file's folder or contents, or your messages. It is replaced as the session goes on, and removed when the session ends or you turn it off.
- **An answer on its way:** when you press an answer on a nudge, the label you pressed and the id of the question, until the asking session takes it, usually within a second. It is deleted then, when that session ends, and when you turn the board's details off. Nudges save nothing else.

`/peacock clear all` deletes all of this except whether Claude can run it. It clears only the copy in use.

To report a security problem, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE), except two files that belong to Anthropic and are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

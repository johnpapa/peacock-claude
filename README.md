# Peacock

Tell your Claude sessions apart. Peacock is a mod for Claude Code that gives every project a color, an icon and a name you can spot at a glance, and shows what each session is doing.

<p align="center">
  <img src="docs/screenshots/hero-dark.png" alt="Five Claude sessions in dark mode, each with its own Peacock color and icon: cyan, red, green, amber and purple" width="49%">
  <img src="docs/screenshots/hero-light.png" alt="The same five sessions in light mode" width="49%">
</p>

> **Peacock for Claude is not Peacock for VS Code.** They are separate products by the same author, John Papa, built on the same idea: [Peacock for VS Code](https://marketplace.visualstudio.com/items?itemName=johnpapa.vscode-peacock) colors your editor windows, and this one colors your Claude sessions. Neither needs the other.
>
> Peacock is an independent project. It is not affiliated with or endorsed by Anthropic.

## What it looks like

The same session in dark mode and light mode:

| Dark | Light |
| --- | --- |
| ![A Claude session in dark mode with a cyan Peacock color](docs/screenshots/dark-hyrox-predictor.png) | ![The same session in light mode](docs/screenshots/light-hyrox-predictor.png) |

The sessions in these pictures have every [place](#places) turned on except the page, so the color shows on messages, headings and tool rows too.

A project has no color until you set one, such as `/peacock color red`. Then three things take it:

- **The icon** in the new row above the message box. The project name and status next to it stay the app's own colors.
- **The slash command** in the chat (`/peacock`).
- **The app's accent**: switches, links and highlighted buttons.

The page, the message bubbles and the text stay as they were, unless you turn those [places](#places) on.

## What it does

- **A band above the prompt** with the project's icon, its name, and whether the session is working, idle, or needs you (and what for).
- **An accent color per project**, once you set one, so every session in the same project matches. A project you haven't set looks as Claude always does. Surfaces and text stay the app's own.
- **Automatic colors, if you want them** (`/peacock auto on`): every project gets a color and icon worked out from its folder path, with nothing to set up. Off to begin with.
- **A board** (`/peacock board`) listing every open session that runs Peacock, in two groups: **Peacock on** for projects with a color, then **Peacock off** for the rest. In each group, the sessions waiting on you come first.
- **Your own choices**, remembered per project across sessions.

## Install

At the prompt of a terminal session:

```text
/plugin install peacock --marketplace johnpapa/peacock-claude
```

From a shell:

```bash
claude plugin install peacock --marketplace johnpapa/peacock-claude
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `johnpapa/peacock-claude`, then Add plugin.

## Update

Peacock does not update by itself. To get the latest version, run these two from a shell. The first fetches the newest list of versions; without it, the second can say you are already up to date when you are not.

```bash
claude plugin marketplace update peacock-claude
```

```bash
claude plugin update peacock@peacock-claude
```

Then restart Claude Code, or run `/reload-plugins` in a session that is already open.

An update arrives only when Peacock's version number goes up, so if the command says Peacock is already at the latest version, there is nothing new to get. To see which version you have:

```bash
claude plugin list
```

## Commands

Every command starts with `/peacock`. `/preen` is a shorter name for the same command, so `/preen blue` and `/peacock blue` do the same thing.

A command that changes something says what it did and then shows the status, the same block `/peacock status` gives.

**See what is set**

<table>
  <tr><th width="340" align="left">Command</th><th align="left">What it does</th></tr>
  <tr><td nowrap><code>/peacock</code></td><td>Shows this project's icon and color, then every command</td></tr>
  <tr><td nowrap><code>/peacock help</code></td><td>Lists every command</td></tr>
  <tr><td nowrap><code>/peacock status</code></td><td>Shows what is set right now: this project's color and icon, whether Peacock is paused, and which places are on. <a href="#status">See it</a></td></tr>
</table>

**Color**

<table>
  <tr><th width="340" align="left">Command</th><th align="left">What it does</th></tr>
  <tr><td nowrap><code>/peacock color &lt;name or #hex&gt;</code></td><td>Sets the color to a <a href="#colors">built-in color</a> by name, or to any six-digit hex: <code>/peacock color blue</code>, <code>/peacock color #b5179e</code></td></tr>
  <tr><td nowrap><code>/peacock &lt;name or #hex&gt;</code></td><td>The same, shorter: <code>/peacock blue</code></td></tr>
  <tr><td nowrap><code>/peacock pick</code></td><td>Opens a list of every color, and your favorites, to click instead of type. <a href="#colors">See it</a></td></tr>
  <tr><td nowrap><code>/peacock surprise</code></td><td>Picks a random color, different from the current one. Run it again for another</td></tr>
  <tr><td nowrap><code>/peacock auto on</code></td><td>Gives every project a color and icon without asking, worked out from its folder path. Off to begin with</td></tr>
  <tr><td nowrap><code>/peacock auto off</code></td><td>Only the projects you set have a color</td></tr>
</table>

**Favorites**

<table>
  <tr><th width="340" align="left">Command</th><th align="left">What it does</th></tr>
  <tr><td nowrap><code>/peacock favorite save &lt;name&gt;</code></td><td>Saves the current color under a name, for use in any project</td></tr>
  <tr><td nowrap><code>/peacock favorite &lt;name&gt;</code></td><td>Uses a saved color in this project</td></tr>
  <tr><td nowrap><code>/peacock favorite remove &lt;name&gt;</code></td><td>Deletes a saved color</td></tr>
  <tr><td nowrap><code>/peacock favorites</code></td><td>Lists your saved colors</td></tr>
</table>

**Places**

<table>
  <tr><th width="340" align="left">Command</th><th align="left">What it does</th></tr>
  <tr><td nowrap><code>/peacock show</code></td><td>Lists the places and which are on</td></tr>
  <tr><td nowrap><code>/peacock show &lt;place&gt;</code></td><td>Turns a place on, such as <code>/peacock show messages</code></td></tr>
  <tr><td nowrap><code>/peacock hide &lt;place&gt;</code></td><td>Turns a place off, such as <code>/peacock hide band</code></td></tr>
</table>

**Icon**

<table>
  <tr><th width="340" align="left">Command</th><th align="left">What it does</th></tr>
  <tr><td nowrap><code>/peacock icon &lt;character&gt;</code></td><td>Sets the icon to one character, such as <code>/peacock icon ★</code>. A shape takes the project's color; an emoji keeps its own, so a dot in the color sits beside it</td></tr>
  <tr><td nowrap><code>/peacock icon reset</code></td><td>Drops the icon you chose and keeps the color</td></tr>
</table>

**Board**

<table>
  <tr><th width="340" align="left">Command</th><th align="left">What it does</th></tr>
  <tr><td nowrap><code>/peacock board</code></td><td>Opens the board of sessions, grouped under Peacock on and Peacock off. <a href="#the-board">See it</a></td></tr>
</table>

**Turn off and undo**

<table>
  <tr><th width="340" align="left">Command</th><th align="left">What it does</th></tr>
  <tr><td nowrap><code>/peacock pause</code></td><td>No Peacock colors anywhere: Claude looks as it did before Peacock, in every project. Your choices are kept</td></tr>
  <tr><td nowrap><code>/peacock resume</code></td><td>Brings the colors back</td></tr>
  <tr><td nowrap><code>/peacock clear</code></td><td>Forgets everything you set for this project: its color and its icon. The project has no color again, or its automatic one if <code>/peacock auto</code> is on. Asks first</td></tr>
  <tr><td nowrap><code>/peacock clear all</code></td><td>Deletes everything Peacock has saved, in every project, and leaves Peacock paused. Asks first</td></tr>
</table>

### Status

`/peacock status` shows what is set for the project: its color, its icon, and which places are on.

<p align="center">
  <img src="docs/screenshots/dark-status.png" alt="The reply to /peacock status, listing the color, the icon and which places are on" width="640">
</p>

### The board

`/peacock board` opens a list of every open session in the side panel. Sessions whose project has a color are under **Peacock on**, the rest under **Peacock off**, and the session you are in is in bold.

<p align="center">
  <img src="docs/screenshots/dark-board.png" alt="The Peacock board in the side panel, listing sessions under Peacock on and Peacock off" width="640">
</p>

## When a change shows

In the session where you type a command, the change shows right away. Every other open session in the same project picks it up within 15 seconds, and so do other projects after `/peacock pause`, `/peacock resume` or a change of places.

## Undo

Three ways back:

| You want | Type | What is kept |
| --- | --- | --- |
| Claude's own look in every project | `/peacock pause` | Everything. `/peacock resume` brings it back |
| This project back to the color and icon Peacock picks | `/peacock clear` | Your places and favorites, and every other project |
| A clean slate, as if Peacock had never been used | `/peacock clear all` | Nothing |

`/peacock pause` and `/peacock resume` are the switch for every project. `/peacock clear` is for this project only, and leaves Peacock running.

Peacock asks "are you sure?" before anything is deleted: `/peacock clear`, `/peacock clear all` and `/peacock favorite remove <name>`.

## Colors

Peacock has twelve colors built in. Type the name, or give any six-digit hex such as `/peacock #b5179e`.

Or run `/peacock pick` and click one in the side panel:

<p align="center">
  <img src="docs/screenshots/dark-pick.png" alt="The Peacock color list in the side panel, with cyan ticked" width="640">
</p>

These are the twelve colors you can choose from, with the command to type for each and its exact value:

| | Color | Type | Value |
| --- | --- | --- | --- |
| ![red](docs/swatches/red.svg) | Red | `/peacock red` | `#c93b33` |
| ![orange](docs/swatches/orange.svg) | Orange | `/peacock orange` | `#c9661a` |
| ![amber](docs/swatches/amber.svg) | Amber | `/peacock amber` | `#b26a00` |
| ![green](docs/swatches/green.svg) | Green | `/peacock green` | `#1f8a4c` |
| ![teal](docs/swatches/teal.svg) | Teal | `/peacock teal` | `#0a7c74` |
| ![cyan](docs/swatches/cyan.svg) | Cyan | `/peacock cyan` | `#127c9c` |
| ![blue](docs/swatches/blue.svg) | Blue | `/peacock blue` | `#2f6fd0` |
| ![indigo](docs/swatches/indigo.svg) | Indigo | `/peacock indigo` | `#5c63d6` |
| ![purple](docs/swatches/purple.svg) | Purple | `/peacock purple` | `#7a4fd6` |
| ![pink](docs/swatches/pink.svg) | Pink | `/peacock pink` | `#c2408a` |
| ![scarlet](docs/swatches/scarlet.svg) | Scarlet | `/peacock scarlet` | `#ff3d00` |
| ![olive](docs/swatches/olive.svg) | Olive | `/peacock olive` | `#a08f05` |

With `/peacock auto on`, a project with no color chosen gets one of these automatically, worked out from its folder path. Each one is chosen to stand out in both light mode and dark mode: at least 3:1 contrast against the app's light and dark backgrounds, the accessibility guideline for icons and controls. A test keeps it that way.

## Places

A place is a part of the app where Peacock can show the project's color. `/peacock show <place>` turns one on and `/peacock hide <place>` turns it off. Name several in one command to change them together: `/peacock show messages page`.

| Place | What gets the color | Default |
| --- | --- | --- |
| `accent` | Links, slash commands, switches and buttons | On |
| `band` | The row above the message box: icon, project name, status and the color's hex value | On |
| `outline` | A border around the band, the row above the message box. It needs `band` on | Off |
| `messages` | Your own message bubbles in the chat | Off |
| `border` | A border around your own message bubbles | Off |
| `page` | The background behind the conversation, lightly tinted | Off |
| `headings` | Headings inside Claude's replies: your color where it can be read, and a lighter or darker shade of it where it can't | Off |
| `tools` | The rows for tool calls, such as reading a file or running a command: your color where it can be read, and a lighter or darker shade of it where it can't | Off |

Your choice of places is the same in every project.

## Exact colors

Peacock shows the color you chose, not a shade of it. The icon above the message box and the accent's fill (switches, buttons) are always the exact value. Accent text (links, slash commands) is the exact value too wherever it can still be read. Claude Code drops a whole look whose text falls under 3:1 against the page, so for a color too light or too dark for that, such as a pale yellow on a light page, the text alone takes the nearest readable shade.

## Limits

- The app draws colored words only when they are readable enough on the page, in light mode and in dark mode separately, and that bar is high. So `headings` and `tools` are the two places where Peacock does not always use your exact color: where your color would not pass, they take a lighter or darker shade of it. Scarlet headings are a darker scarlet in light mode, for example, while blue ones are your blue. Every other place uses your exact color.
- The colors draw in the desktop app. The terminal and editor extensions show the band, without the accent.
- The mobile app shows none of it yet: no band and no colors. Commands still run there, and their replies show as plain text.
- Permission prompts keep the app's own look.
- The board lists only sessions that have Peacock loaded. Each one checks in every 15 seconds, so another session's status can be that far behind, and a session that stops checking in drops off after a minute.
- Peacock can't color the app's own session list, the session name in the title bar, the message box or the row under it: Claude Code gives a mod no way to reach them. The `outline` place is the nearest thing to a colored message box.
- A row on the board can't switch you to that session.

## Develop

```bash
claude plugin validate .
```

```bash
claude plugin test .
```

```bash
claude --plugin-dir .
```

The logic is in `hooks/register.tsx`, and the automatic colors and icons are in `hooks/identity.ts`. `hooks/make-colors.js` is copied from Claude Code's mod kit; leave it as it is and copy it again when Claude Code updates.

## Privacy

Peacock sends nothing anywhere. Everything it saves stays in a file on your machine, under `~/.claude/plugins/store`:

- **Your choices:** each project's folder path with the color and icon you chose for it, your places, your favorites, and whether Peacock is paused.
- **The board:** while a session is open, one line with its project name, folder path, status and what it is waiting for. The line is removed when the session ends.

`/peacock clear all` deletes everything Peacock has saved.

To report a security problem, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE), except two files that belong to Anthropic and are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

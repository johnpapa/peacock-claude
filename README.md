# Flock

Tell your Claude sessions apart. Flock is a mod for Claude Code that gives every project a color, an icon and a name you can spot at a glance, and shows what each session is doing.

## What it looks like

<!-- Screenshot goes here. Save it as docs/screenshot.png, then replace the line below with:
![A Claude session with Flock on](docs/screenshot.png)
-->
> _Screenshot coming soon._

With a color set, such as `/flock color red`, three things take it:

- **The icon** in the new row above the message box. The project name and status next to it stay the app's own colors.
- **The slash command** in the chat (`/flock`).
- **The app's accent**: switches, links and highlighted buttons.

The page, the message bubbles and the text stay as they were, unless you turn those [places](#places) on.

## What it does

- **A band above the prompt** with the project's icon, its name, and whether the session is working, idle, or needs you (and what for).
- **An accent color per project**, worked out from the folder path, so every session in the same project matches with nothing to set up. Surfaces and text stay the app's own.
- **A board** (`/flock board`) listing every open session that runs Flock, with the ones waiting on you first.
- **Your own choices**, remembered per project across sessions.

## Install

At the prompt of a terminal session:

```text
/plugin install flock --marketplace johnpapa/flock-claude
```

From a shell:

```bash
claude plugin install flock --marketplace johnpapa/flock-claude
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `johnpapa/flock-claude`, then Add plugin.

## Update

Flock does not update by itself. To get the latest version, from a shell:

```bash
claude plugin update flock@flock-claude
```

Then restart Claude Code, or run `/reload-plugins` in a session that is already open.

An update arrives only when Flock's version number goes up, so if the command says Flock is already at the latest version, there is nothing new to get. To see which version you have:

```bash
claude plugin list
```

## Commands

| Command | What it does |
| --- | --- |
| `/flock` | Shows this project's icon and color, then every command |
| `/flock help` | Lists every command |
| `/flock color <name or #hex>` | Sets the color to a [built-in color](#colors) by name, or to any six-digit hex: `/flock color blue`, `/flock color #b5179e` |
| `/flock <name or #hex>` | The same, shorter: `/flock blue` |
| `/flock pick` | Opens a list of every color, and your favorites, to click instead of type |
| `/flock surprise` | Picks a random color, different from the current one. Run it again for another |
| `/flock favorite save <name>` | Saves the current color under a name, for use in any project |
| `/flock favorite <name>` | Uses a saved color in this project |
| `/flock favorite remove <name>` | Deletes a saved color |
| `/flock favorites` | Lists your saved colors |
| `/flock show` | Lists the places and which are on |
| `/flock show <place>` | Turns a place on, such as `/flock show messages` |
| `/flock hide <place>` | Turns a place off, such as `/flock hide band` |
| `/flock icon ★` | Sets the icon to one character. A shape takes the project's color; an emoji keeps its own, so a dot in the color sits beside it |
| `/flock icon reset` | Goes back to the automatic icon and keeps the color |
| `/flock board` | Opens the board of sessions |
| `/flock pause` | No Flock colors anywhere: Claude looks as it did before Flock, in every project. Your choices are kept |
| `/flock resume` | Brings the colors back |
| `/flock clear` | Forgets everything you set for this project: its color and its icon. Flock picks a color and icon for it again. Asks first |
| `/flock clear all` | Deletes everything Flock has saved, in every project, and leaves Flock paused. Asks first |

## When a change shows

In the session where you type a command, the change shows right away. Every other open session in the same project picks it up within 15 seconds, and so do other projects after `/flock pause`, `/flock resume` or a change of places.

## Undo

Three ways back:

| You want | Type | What is kept |
| --- | --- | --- |
| Claude's own look in every project | `/flock pause` | Everything. `/flock resume` brings it back |
| This project back to the color and icon Flock picks | `/flock clear` | Your places and favorites, and every other project |
| A clean slate, as if Flock had never been used | `/flock clear all` | Nothing |

`/flock pause` and `/flock resume` are the switch for every project. `/flock clear` is for this project only, and leaves Flock running.

Flock asks "are you sure?" before anything is deleted: `/flock clear`, `/flock clear all` and `/flock favorite remove <name>`.

## Colors

Flock has twelve colors built in. Type the name, or give any six-digit hex such as `/flock #b5179e`.

| | Color | Type | Value |
| --- | --- | --- | --- |
| ![red](docs/swatches/red.svg) | Red | `/flock red` | `#c93b33` |
| ![orange](docs/swatches/orange.svg) | Orange | `/flock orange` | `#c9661a` |
| ![amber](docs/swatches/amber.svg) | Amber | `/flock amber` | `#b26a00` |
| ![green](docs/swatches/green.svg) | Green | `/flock green` | `#1f8a4c` |
| ![teal](docs/swatches/teal.svg) | Teal | `/flock teal` | `#0a7c74` |
| ![cyan](docs/swatches/cyan.svg) | Cyan | `/flock cyan` | `#127c9c` |
| ![blue](docs/swatches/blue.svg) | Blue | `/flock blue` | `#2f6fd0` |
| ![indigo](docs/swatches/indigo.svg) | Indigo | `/flock indigo` | `#5c63d6` |
| ![purple](docs/swatches/purple.svg) | Purple | `/flock purple` | `#7a4fd6` |
| ![pink](docs/swatches/pink.svg) | Pink | `/flock pink` | `#c2408a` |
| ![scarlet](docs/swatches/scarlet.svg) | Scarlet | `/flock scarlet` | `#ff3d00` |
| ![olive](docs/swatches/olive.svg) | Olive | `/flock olive` | `#a08f05` |

A project with no color chosen gets one of these automatically, worked out from its folder path. Each one is chosen to stand out in both light mode and dark mode: at least 3:1 contrast against the app's light and dark backgrounds, the accessibility guideline for icons and controls. A test keeps it that way.

## Places

A place is a part of the app where Flock can show the project's color. `/flock show <place>` turns one on and `/flock hide <place>` turns it off. Name several in one command to change them together: `/flock show messages page`.

| Place | What gets the color | Default |
| --- | --- | --- |
| `accent` | Links, slash commands, switches and buttons | On |
| `band` | The row above the message box: icon, project name, status and the color's hex value | On |
| `outline` | A border around the band, the row above the message box. It needs `band` on | Off |
| `messages` | Your own message bubbles in the chat | Off |
| `border` | A border around your own message bubbles | Off |
| `page` | The background behind the conversation, lightly tinted | Off |
| `headings` | Headings inside Claude's replies: your color where it can be read, and a lighter or darker shade of it where it can't | Off |
| `tools` | The rows for tool calls, such as reading a file or running a command | Off |

Your choice of places is the same in every project.

## Exact colors

Flock shows the color you chose, not a shade of it. The icon above the message box and the accent's fill (switches, buttons) are always the exact value. Accent text (links, slash commands) is the exact value too wherever it can still be read. Claude Code drops a whole look whose text falls under 3:1 against the page, so for a color too light or too dark for that, such as a pale yellow on a light page, the text alone takes the nearest readable shade.

## Limits

- The app draws a colored heading only when it is readable enough on the page, in light mode and in dark mode separately, and that bar is high. So `headings` is the one place where Flock does not always use your exact color: where your color would not pass, the heading is a lighter or darker shade of it. Scarlet headings are a darker scarlet in light mode, for example, while blue ones are your blue. Tool rows use the exact color, and the app draws those in its own color when it judges yours unreadable.
- The accent color draws in the desktop and mobile apps. The terminal and editor extensions show the band, without the accent.
- Permission prompts keep the app's own look.
- The board lists only sessions that have Flock loaded. Each one checks in every 15 seconds, so another session's status can be that far behind, and a session that stops checking in drops off after a minute.
- Flock can't color the app's own session list, the session name in the title bar, the message box or the row under it: Claude Code gives a mod no way to reach them. The `outline` place is the nearest thing to a colored message box.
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

## License

MIT

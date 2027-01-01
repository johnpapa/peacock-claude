# Colors and places

Each project has one color. You choose the color for the project, and the parts of the app that show it.

## Choose a color

On a new install, each project gets one of the built-in colors automatically. It's one that none of your other projects has, and the project keeps it. Every session there has the same one. Once all twelve are taken, two projects can share a color: choose another for one of them.

A line above the message box says how to choose. It goes away for good when you choose a color or press **✕**.

If you used Peacock for Claude before it did this, your projects stay as they are. `/peacock auto on` turns it on. Sessions in the cloud start with no color.

To choose, click a color in a grid, or type a name or any six-digit hex color:

| To | Type |
| --- | --- |
| Click one | `/peacock pick` |
| Use a built-in color | `/peacock teal` |
| Use any other, with or without the `#` | `/peacock b5179e` |
| Get a random one | `/peacock surprise` |
| Color every project without asking | `/peacock auto on` |
| Change the icon | `/peacock icon ★` |
| Save this color to use in other projects | `/peacock favorite save work`, then `/peacock favorite work` |

These are built in, and each one shows clearly in light and dark mode:

| | Color | Type | Value |
| --- | --- | --- | --- |
| ![red](swatches/red.svg) | Red | `/peacock red` | `#d02a38` |
| ![orange](swatches/orange.svg) | Orange | `/peacock orange` | `#e8620c` |
| ![brown](swatches/brown.svg) | Brown | `/peacock brown` | `#a0622d` |
| ![green](swatches/green.svg) | Green | `/peacock green` | `#1f8a4c` |
| ![teal](swatches/teal.svg) | Teal | `/peacock teal` | `#0a7c74` |
| ![cyan](swatches/cyan.svg) | Cyan | `/peacock cyan` | `#0097b2` |
| ![blue](swatches/blue.svg) | Blue | `/peacock blue` | `#2f6fd0` |
| ![indigo](swatches/indigo.svg) | Indigo | `/peacock indigo` | `#6257e0` |
| ![purple](swatches/purple.svg) | Purple | `/peacock purple` | `#9a45cf` |
| ![pink](swatches/pink.svg) | Pink | `/peacock pink` | `#e0529c` |
| ![olive](swatches/olive.svg) | Olive | `/peacock olive` | `#808000` |
| ![slate](swatches/slate.svg) | Slate | `/peacock slate` | `#64748b` |

`amber` still gives you brown. `scarlet` is gone, but a project that used it keeps its color.

## When a color is hard to see

Some colors nearly disappear into the page, such as bright yellow in light mode or navy in dark mode. Peacock for Claude asks before it uses one. Choose the closest color that shows in both modes, keep yours, or cancel. If you only ever use the other mode, keep yours.

The 84 colors in the grid, the built-in ones among them, all show clearly in both modes.

## Choose where it shows

A place is a part of the app that can take the color. Turn one on with `/peacock show <place>` and off with `/peacock hide <place>`. Your choice covers every project. See [which are on by default](defaults.md).

| Place | What it changes |
| --- | --- |
| `accent` | Links, slash commands, switches, and buttons |
| `band` | The row above the message box: icon, project, status, time, and the color's hex value. A narrow window drops the hex value first |
| `icon` | The project's icon, in the band and the footer |
| `nudges` | No color: a line above the message box [when another session needs you](nudges.md) |
| `messages` | Your message bubbles. In the terminal, a bar beside them |
| `border` | A line around the band and around your message bubbles |
| `page` | A light, still tint behind the conversation. For shapes that move, use a backdrop |
| `headings` | Headings in Claude's replies, and the title of each `/peacock` status |
| `tools` | The rows for tool calls, such as reading a file |
| `footer` | The icon and project name at the bottom right, next to the message box |
| `backdrop`, `pet` | [A scene or a pet](backdrops-and-pets.md) |

The desktop app shows them all. The terminal shows `band`, `icon`, `nudges`, `messages`, `border` around the band only, and `footer`, which needs [fullscreen rendering](https://code.claude.com/docs/en/fullscreen). VS Code shows `band`, `icon`, `nudges`, and `border` around the band only.

To change several, name them together, such as `/peacock show messages page`. To change every one, use `all`.

Here is a session with every place on except `page`, with a [nudge](nudges.md) from another session:

| Dark | Light |
| --- | --- |
| ![A Claude session in dark mode in purple: the message, the Read row, the Plan heading, the line around the band, and the name in the footer. Fireflies drift at the sides, a red panda sleeps beside the message box, and a nudge above the band says psst!](screenshots/dark-node-hello.png) | ![The same session in light mode, with the nudge after its psst! is gone](screenshots/light-node-hello.png) |

## Why a word can look different from your color

Some colors are too pale or too dark to read as words, such as yellow on a white page. Peacock for Claude makes those words darker or lighter. The icon, switches, and buttons always use your exact color. Light and dark mode are handled apart.

# Colors and places

Each project has one color. You choose the color for the project, and the parts of the app that show it.

## Choose a color

On a new install, every project starts in blue. A line above the message box says how to choose a color. It goes away for good when you choose one or press **✕**.

If you used Peacock for Claude before it had a starting color, projects you never colored stay that way. So do projects you clear, and sessions in the cloud.

To choose, type a name or a six-digit hex color, or click one in a list:

| To | Type |
| --- | --- |
| Use a built-in color | `/peacock teal` |
| Use your own | `/peacock #b5179e` |
| Click one | `/peacock pick` |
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

![The Peacock for Claude color list in the side panel, in dark and light mode: the eleven built-in colors, with purple ticked, then three saved favorites](screenshots/pick.png)

*The list `/peacock pick` opens, with your favorites below the built-in colors.*

`amber` still gives you brown. `scarlet` is gone, but a project that used it keeps its color.

## Choose where it shows

A place is a part of the app that can take the color. Turn one on with `/peacock show <place>` and off with `/peacock hide <place>`. Your choice covers every project.

| Place | What it changes | At first |
| --- | --- | --- |
| `accent` | Links, slash commands, switches, and buttons | On |
| `band` | The row above the message box: icon, project, status, time, and the color's hex value. A narrow window drops the hex value first | On |
| `icon` | The project's icon, everywhere. Off, the project's name takes the color | On |
| `nudges` | No color: a line above the message box [when another session needs you](nudges.md) | On, once the board's details are |
| `outline` | A border around the band. Needs `band` on | Off |
| `messages` | Your message bubbles. In the terminal, a bar beside them | Off |
| `border` | A border around your message bubbles | Off |
| `page` | A light, still tint behind the conversation. For shapes that move, use a backdrop | Off |
| `headings` | Headings in Claude's replies | Off |
| `tools` | The rows for tool calls, such as reading a file | Off |
| `beside` | The icon and project name beside the message box | Off |
| `backdrop`, `pet` | [A scene or a pet](backdrops-and-pets.md) | Off |

The desktop app shows them all. The terminal shows `band`, `icon`, `nudges`, `outline`, `messages`, and `beside`, which needs [fullscreen rendering](https://code.claude.com/docs/en/fullscreen). VS Code shows `band`, `icon`, `nudges`, and `outline`.

To change several, name them together, such as `/peacock show messages page`. To change every one, use `all`.

Here is a session with every place on except `page`, with a [nudge](nudges.md) from another session:

| Dark | Light |
| --- | --- |
| ![A Claude session in dark mode in purple: the message, the Read row, the Plan heading, the outlined band, and the name beside the message box. Fireflies drift at the sides, a red panda sleeps beside the message box, and a nudge above the band says psst!](screenshots/dark-node-hello.png) | ![The same session in light mode, with the nudge after its psst! is gone](screenshots/light-node-hello.png) |

## Why a word can look different from your color

Some colors are too pale or too dark to read as words, such as yellow on a white page. Peacock for Claude makes those words darker or lighter. The icon, switches, and buttons always use your exact color. Light and dark mode are handled apart.

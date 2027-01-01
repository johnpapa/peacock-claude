# Commands

Every command and every way to use it, on one page you can search. `/peacock help` shows the list in Claude, with what a new install starts with marked as the default. `/preen` is a shorter name for `/peacock`.

To see what starts on or off, read [what's on by default](defaults.md).

After a change, the reply says what it did and shows the status. It shows right away in the session you type it in, and within 15 seconds in others.

## Shortcuts

Five commands have a one-letter shortcut. Each works exactly like the full command:

| Shortcut | Same as |
| --- | --- |
| `/peacock b` | `/peacock board` |
| `/peacock s` | `/peacock status` |
| `/peacock c` | `/peacock pick` |
| `/peacock h` | `/peacock help` |
| `/peacock f` | `/peacock favorites` |

## Color

Each project has one color. These set it:

| Command | What it does |
| --- | --- |
| `/peacock <name>` | Sets this project's color: `red`, `orange`, `brown`, `green`, `teal`, `cyan`, `blue`, `indigo`, `purple`, `pink`, `olive`, or `slate`. See [the colors](colors.md#choose-a-color) |
| `/peacock <#hex>` | Sets any six-digit color, such as `/peacock #b5179e` |
| `/peacock color <name or #hex>` | The same as the two above |
| `/peacock pick` | Opens a list of every color and your favorites, to click |
| `/peacock surprise` | Picks a random color. Type it again for another |
| `/peacock auto on` | Gives every project a color and icon. No two projects get the same color while there are any left. The ones you set keep yours. On from the start on a new install |
| `/peacock auto off` | Only the projects you set have a color |
| `/peacock auto` | Says whether that is on |

## Icon

Each project can have its own icon. It shows in the row above the message box and in the footer:

| Command | What it does |
| --- | --- |
| `/peacock icon <character>` | Sets the icon to one character or emoji, such as `/peacock icon ★` or `/peacock icon 🚀`. An emoji keeps its own colors |
| `/peacock icon reset` | Drops the icon you chose and keeps the color |
| `/peacock hide icon` or `show icon` | Hides icons in every project, or brings them back |

## Favorites

A favorite is a color you save under a name, to use in any project. A name can be several words.

| Command | What it does |
| --- | --- |
| `/peacock favorites` | Lists them |
| `/peacock favorite save <name>` | Saves this project's color |
| `/peacock favorite <name>` | Uses one in this project |
| `/peacock favorite remove <name>` | Deletes one |

## Board and nudges

The board and nudges cover every project:

| Command | What it does |
| --- | --- |
| `/peacock board` | Opens [the board](board.md) of every open session |
| `/peacock show activity` | Shows what each session is doing, on the board. On to begin with |
| `/peacock hide activity` | Stops that, and deletes what was saved for it |
| `/peacock show nudges` | Tells you when [another session needs you](nudges.md). Off to begin with |
| `/peacock hide nudges` | Turns nudges off |

## Where the color shows

These cover every project. See [what each place looks like](colors.md#choose-where-it-shows).

| Command | What it does |
| --- | --- |
| `/peacock show` | Lists the places, and which are on |
| `/peacock show <place>` | Turns one on: `accent`, `band`, `icon`, `nudges`, `messages`, `border`, `headings`, `tools`, `footer`, `backdrop`, or `pet` |
| `/peacock hide <place>` | Turns one off |
| `/peacock show <place> <place>` | Changes several at once, such as `/peacock show messages headings`. `hide` works the same way |
| `/peacock show all` | Turns every place on |
| `/peacock hide all` | Turns every place off. The reply gives the command that brings back what was on |

## Pet

A pet sits beside the message box, in the desktop app. See [the four pets](backdrops-and-pets.md#pets).

| Command | What it does |
| --- | --- |
| `/peacock pet <pet>` | Picks one and shows it: `cat`, `dog`, `penguin`, or `redpanda` |
| `/peacock pet <pet> <strength>` | Sets both, such as `/peacock pet dog soft` |
| `/peacock pet strength <strength>` | `soft`, `medium`, or `bold`. Starts at bold |
| `/peacock pet` | Says which pet this project has |
| `/peacock hide pet` or `show pet` | Hides pets in every project, or brings them back. `/peacock pet off` hides them too |

## Backdrop

A backdrop is a scene behind the conversation, in the desktop app. The project needs a color first. See [the backdrops](backdrops-and-pets.md#backdrops).

| Command | What it does |
| --- | --- |
| `/peacock backdrop <scene>` | Picks one and shows it: `bubbles`, `firefly`, or `snowflakes` |
| `/peacock backdrop <scene> <strength>` | Sets both, such as `/peacock backdrop bubbles bold` |
| `/peacock backdrop strength <strength>` | `soft`, `medium`, or `bold`. Starts at soft |
| `/peacock backdrop` | Says which backdrop this project has |
| `/peacock hide backdrop` or `show backdrop` | Hides backdrops in every project, or brings them back. `/peacock backdrop off` hides them too |

## Status and help

These change nothing:

| Command | What it does |
| --- | --- |
| `/peacock status` | Shows the version and what is set. Include it when you report a bug |
| `/peacock` | Shows this project's icon and color, then every command |
| `/peacock help` | Lists every command |

## Undo

Pick by how much you want to undo:

| Command | What it does | What it keeps |
| --- | --- | --- |
| `/peacock pause` | Makes Claude look as it did before, in every project | Everything. `/peacock resume` brings it back, with any place, pet, or backdrop you changed while it was paused |
| `/peacock reset` | Leaves only [the places that start on](defaults.md), in every project, and forgets this project's backdrop and pet. The reply gives the commands that undo it | Every color, icon, and favorite, and the backdrops and pets of other projects, hidden until you show them |
| `/peacock clear` | Forgets this project's color, icon, backdrop, and pet. It has its [automatic color](colors.md#choose-a-color) again, or none if you turned those off | Your places, your favorites, and every other project |
| `/peacock clear all` | Deletes what is saved for every project and starts over, as on a new install: each project has an [automatic color](colors.md#choose-a-color). Can't be undone | Only whether Claude can run commands for you |

`reset` and both `clear` commands ask first. So does deleting a favorite, or replacing one with another color.

## Ask in plain words

Name Peacock and say what you want, and Claude runs the command:

- "Make Peacock teal with a rocket icon"
- "Give me a Peacock red panda"
- "What is set in Peacock right now?"

| Command | What it does |
| --- | --- |
| `/peacock ask off` | Stops this. If you ask anyway, Claude offers to turn it back on |
| `/peacock ask on` | Allows it again. This is how it starts |
| `/peacock ask` | Says whether it is on |

Claude can't run `clear all` or `ask` for you.

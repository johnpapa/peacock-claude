# What's on by default

This is how a new install starts. To see what's on now, type:

```text
/peacock status
```

To go back to this and keep your colors and icons, type:

```text
/peacock reset
```

It turns on the places that start on, turns off [nudges](nudges.md) and every other place that starts off, in every project, and forgets this project's backdrop and pet. The estimated cost, activity, plain words, and automatic colors stay as you set them.

## On

| What | To change it, type |
| --- | --- |
| **[Automatic colors](colors.md#choose-a-color):** a color for each project, until you choose one | `/peacock green` for this project, or `/peacock auto off` for no color |
| **`accent`:** your color on links, slash commands, switches, and buttons | `/peacock hide accent` |
| **`band`:** the row above the message box | `/peacock hide band` |
| **`icon`:** the project's icon | `/peacock hide icon` |
| **`border`:** a line around the band and your messages | `/peacock hide border` |
| **[Activity](board.md#see-what-each-session-is-doing):** what each session is doing, on the board | `/peacock hide activity` |
| **[Cloud sessions](board.md#see-your-cloud-sessions):** on the board, while Remote Control is on in the session the board is in | Type `/remote-control` to see them. There is no switch |
| **[Plain words](commands.md#ask-in-plain-words):** Claude runs a command when you ask for it | `/peacock ask off` |

## Off

| What | To turn it on |
| --- | --- |
| **[Nudges](nudges.md):** a line when another session needs you | `/peacock show nudges` |
| **[Estimated cost](board.md#show-what-each-session-costs):** what each session has cost so far, on the board | Check **Show estimated cost** at the bottom of the board |
| **[Pet](backdrops-and-pets.md#pets):** an animal beside the message box. Starts at bold | `/peacock pet cat` |
| **[Backdrop](backdrops-and-pets.md#backdrops):** a scene behind the chat. Starts at soft | `/peacock backdrop bubbles` |
| **`messages`:** your color on your messages | `/peacock show messages` |
| **`page`:** a light tint behind the conversation | `/peacock show page` |
| **`headings`:** your color on headings in Claude's replies | `/peacock show headings` |
| **`tools`:** your color on the rows for tool calls | `/peacock show tools` |
| **`footer`:** the icon and project name at the bottom right, next to the message box | `/peacock show footer` |

A color, a pet, or a backdrop you pick is for one project. Everything else here covers every project.

[The board](board.md) needs no setup: `/peacock board` opens it at any time. It always shows each session's model.

## If you already use it

A new version doesn't change what you have. Projects with no color stay that way, projects that started in blue stay blue, and `border` stays as you had it. To get what a new install has, and keep your colors and icons, type:

```text
/peacock auto on
```

```text
/peacock reset
```

To start over completely, type `/peacock clear all`, which deletes everything you saved, in every project.

In the cloud, projects start with no color, and `border` starts off.

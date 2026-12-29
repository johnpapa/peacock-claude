# What's on by default

This is how a new install starts. To see what's on now, type:

```text
/peacock status
```

## On

| What | To change it, type |
| --- | --- |
| **Blue in every project,** until you choose [a color](colors.md#choose-a-color) | `/peacock green`, or `/peacock auto off` for no color |
| **`accent`:** your color on links, slash commands, switches, and buttons | `/peacock hide accent` |
| **`band`:** the row above the message box | `/peacock hide band` |
| **`icon`:** the project's icon | `/peacock hide icon` |
| **[Plain words](commands.md#ask-in-plain-words):** Claude runs a command when you ask for it | `/peacock ask off` |

## Off

| What | To turn it on, type |
| --- | --- |
| **[Details](board.md#see-what-each-session-is-doing):** what each session is doing, on the board | `/peacock show details` |
| **[Nudges](nudges.md):** a line when another session needs you. They also start when you turn details on | `/peacock show nudges` |
| **[Pet](backdrops-and-pets.md#pets):** an animal beside the message box. Starts at bold | `/peacock pet cat` |
| **[Backdrop](backdrops-and-pets.md#backdrops):** a scene behind the chat. Starts at soft | `/peacock backdrop bubbles` |
| **`outline`:** a border around the band | `/peacock show outline` |
| **`messages`:** your color on your messages | `/peacock show messages` |
| **`border`:** a border around your messages | `/peacock show border` |
| **`page`:** a light tint behind the conversation | `/peacock show page` |
| **`headings`:** your color on headings in Claude's replies | `/peacock show headings` |
| **`tools`:** your color on the rows for tool calls | `/peacock show tools` |
| **`beside`:** the icon and project name beside the message box | `/peacock show beside` |
| **Automatic colors:** a different color for each project, chosen for you | `/peacock auto on` |

A color, a pet, or a backdrop you pick is for one project. Everything else here covers every project.

[The board](board.md) needs no setup: `/peacock board` opens it at any time.

If you used Peacock for Claude before projects started in blue, yours don't turn blue. Sessions in the cloud don't either.

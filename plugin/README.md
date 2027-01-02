# Peacock for Claude

Tell your Claude sessions apart. Peacock for Claude gives each project its own color and icon, and a board shows what every open session is doing and which one needs you.

- **Color:** each project gets its own. Type `/peacock blue` to choose one, or `/peacock pick` to see them all.
- **Board:** `/peacock board` lists every open session, with the ones that need you first.
- **Extras, off until you turn them on:** a pet beside the message box, a backdrop, and a nudge when another session needs you.

It works best in the Claude desktop app. The terminal shows less. See [where it works](https://github.com/johnpapa/peacock-claude#where-it-works), [every command](https://github.com/johnpapa/peacock-claude/blob/main/docs/commands.md), and [all the docs](https://github.com/johnpapa/peacock-claude/blob/main/docs/README.md).

Peacock for Claude is a separate product from Peacock for VS Code.

## What it runs and watches

Peacock for Claude has no server, downloads nothing, runs no programs, and reads no keys.

**It calls two tools itself:**

- **`mcp__ccd_window__open_session_in`**, from the desktop app, opens a session beside this one. It runs only when you press that session on the board or in a nudge. It gives the app the session's id and project name.
- **`ListAgents`**, from Claude Code, lists your cloud sessions. It runs when you open the board, and at most once a minute while the board is open. It is given nothing. Claude Code gets the list from Anthropic with your sign-in.

Nothing that comes back from either one decides what runs next.

**It watches these events, and passes each one on unchanged:**

- **Tool calls and permission checks** (`tool.check`, `PermissionRequest`, `PostToolUse`, `PostToolUseFailure`, `PostToolBatch`): to say on the board what a session is doing. It never allows, denies, or changes one.
- **Sessions and turns** (`session.*`, `turn.*`): to know when Claude starts, stops, or waits.
- **Messages you send** (`prompt.submit`): to know that you sent one. It doesn't read or save the words.

**It answers only its own:** the `/peacock` command, and a tool named `peacock` that lets Claude run that command when you ask.

**It reads these files:** the small ones Claude Code keeps for each open session in `~/.claude/sessions`, the choices saved by any copy of Peacock for Claude, and its own `plugin.json`. It also checks whether a folder exists or has a `.git`, and reads a few environment variables, such as `HOME`, to find those folders and tell where it runs.

## Privacy

What it saves stays in a file on your computer: your choices, and one line about each open session while it's open. Type `/peacock hide activity` to leave out what a session is doing. See [exactly what it saves and runs](https://github.com/johnpapa/peacock-claude/blob/main/docs/privacy.md).

## License

[MIT](LICENSE), except the files in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

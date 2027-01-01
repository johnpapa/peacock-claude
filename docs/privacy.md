# Privacy, and what it runs

Peacock for Claude sends nothing anywhere. What it saves stays in a file on your computer.

## What it saves

The files are under `~/.claude/plugins/store`, one file for each installed copy:

- **Your choices:**
  - Each project's folder path, with its color, icon, backdrop, and pet
  - The automatic color each project got, with its folder path and when it got it
  - Your places and favorites
  - Whether projects get a color automatically, and whether the line about it still shows
  - Whether the board shows activity and costs, whether nudges are on, whether Peacock for Claude is paused, and whether Claude can run it
  - A list of choices already copied from another copy's file, only while that file can't be read. It can include the folder path of a project you cleared
- **The board:** one line for each open session, removed when the session ends. It holds the project name, folder path, and status. It also holds what the session waits for, when that started, and whether its version can show activity and costs. It names the session's model.
- **Runs from a script,** such as `claude -p`: only the run's id and when it last checked in, so the board can leave it out. Removed when the run ends.
- **What each session is doing:** unless you turn it off with `/peacock hide activity`. The same line also holds one of these:
  - Claude's question and its possible answers
  - The name of the step, file, or tool in use, or the site being read
  - Claude's short description of a command or an agent

  It never holds the command itself, a file's folder or contents, or your messages. A password in Claude's words is saved as `•••` where Peacock for Claude can recognize it, such as `password=…` or a login in a web address. It can't recognize every one. It is removed when the session ends or you turn activity off.
- **Each session's estimated cost:** only while **Show estimated cost** is checked on the board. The same line then also holds the amount in dollars. It is removed when the session ends or you uncheck the box.
- **Nudges** save only whether they're on. They read the lines above.

`/peacock clear all` deletes all of this except whether Claude can run it. It clears only the copy in use.

To report a security problem, see [SECURITY.md](../SECURITY.md).

## What it runs

Peacock for Claude is a mod: its code runs inside Claude Code, in `hooks/register.tsx`. It reads no keys or tokens, runs no programs, downloads nothing, and sends nothing anywhere. It does these things, and nothing else:

- **Its own command.** It adds `/peacock`, and `/preen` as a shorter name, and answers both itself.
- **A tool for Claude.** It lists a tool named `peacock` that runs the same code as the `/peacock` command, except `clear all` and `ask`. After `/peacock ask off`, the tool stays listed with a one-line description, and does nothing until you say yes to turning it back on.
- **The app's look.** It sets the session's theme colors, draws the band above the prompt and its side panels, and colors the reply to its own command.
- **Hints as you type.** It suggests the next word after `/peacock` and `/preen`, and leaves every other command's hints as they are.
- **Session events.** When a session starts, changes state, or ends, it updates that session's line on the board.
- **Its own saved files.** The first time a copy starts, it looks in `~/.claude/plugins/store` for choices another copy saved. It brings those over. It reads only files whose names start with `peacock_`, and never changes them.
- **What a session is doing.** Each session notes in memory when Claude starts and ends a turn or a tool call, asks a question, or asks for permission. Unless you hid the board's activity, it saves one line made from that. It only watches: it never answers, changes, or blocks a call.
- **The model and the cost.** It asks Claude Code for this session's model and, only with **Show estimated cost** checked, its cost so far. Claude Code works out the cost.
- **Session titles for nudges.** While a nudge shows, it reads the same small files as the board, for the asking session's title.
- **Open sessions.** While the board is open, it reads the small files Claude Code keeps in `~/.claude/sessions`, one for each open session: its folder, title, start time, status, what it waits for, and where it runs. That is how the board lists sessions that don't run Peacock for Claude. To find a session's project, it checks which folder above it has a `.git`. It never changes those files and saves none of what it reads.
- **Sessions in the cloud.** While the board is open, it asks Claude Code for its own list of your sessions, the one `/list-agents` shows, at most once a minute. With Remote Control on, Claude Code gets your cloud sessions for that list from Anthropic, with your sign-in. Peacock for Claude makes no request itself. It shows each one's title and status, and saves none of it.
- **Whether it is new here.** Before it saves anything, it looks in the same folder for a file from any copy. If there is none, projects get a color automatically, and `border` is on.
- **Whether a project is still there.** When a project gets an automatic color and all twelve are taken, it checks which projects still have their folder. A deleted one no longer holds its color.
- **Its own version.** At start it reads its `plugin.json`, to show the version in the status.
- **Opening a session.** Only when you press a row on the board or a nudge, it asks the desktop app to show that session. It uses the app's own tool for that. The app's id for the session comes from the same small files as its title.

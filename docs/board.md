# The board

The board lists every Claude Code session open on your computer, with the ones that need you first.

```text
/peacock board
```

It opens in the side panel, under **Peacock for Claude**.

![The board in dark and light mode. Needs you holds one session that asks which snack you want. Working holds one, Idle holds five, and In other apps is open and holds one in a terminal](screenshots/board.png)

## Find the session you want

Sessions are in groups:

- **Needs you:** sessions waiting for your answer or permission, the longest wait first. Click a group's title to fold it. The title still says how many it holds.
- **Working:** sessions where Claude is busy.
- **Idle:** sessions with nothing to do, the last to finish first. With more than six, **Show more** shows the rest.
- **In other apps:** sessions in another app than the one you're in. The title names one app or two, such as **In Terminal** or **In Terminal and VS Code**. It says **In other apps** for more. The group starts folded, and its title says if one needs you. Open it, and each row says where to find that session. **Terminal** means any terminal, including the one inside VS Code or a JetBrains IDE.

Each row starts with a mark for its status, the same ones as Claude's own list of threads: an amber ring for needs you, a turning ring for working, and a ring of dots for idle. Then come the session's title and how long since its status changed. Its project is below, in the project's color. To set a title, type `/rename` in that session.

Each row also names the session's model, such as Opus 5.6. Cloud sessions have none: Claude Code doesn't say which model they use.

## Show what each session costs

Check **Show estimated cost** at the bottom of the board. It starts off, and applies to every session on your computer.

Each row then shows what its session has cost so far. A new amount shows within 15 seconds, and `/clear` starts it over.

Costs are Claude Code's estimates at list price, not your bill. On a Pro or Max plan, use within the plan isn't charged this way.

## Open a session

In the desktop app, click a row with an **→**. The arrow stands out when you point at the row. The session opens on the right, beside the one you're in.

To close it, click in it and press `Cmd+Ctrl+W`, or `Ctrl+Alt+W` on Windows. The session keeps running.

You need Claude Code 2.1.358 or later. Sessions in other apps can't be opened from the board.

## See your cloud sessions

Turn on Remote Control in the session the board is in: type `/remote-control`. The board then lists your cloud sessions too, under **Working** and **Idle** with the rest. Each has the word **Cloud** below its title. A session on another computer that has Remote Control on says **Another computer**.

These rows can't be opened from the board. A cloud session that waits for you is listed as idle: Claude Code's list doesn't say when one needs you.

Threads of a Claude project aren't listed: Claude Code doesn't list them to a mod.

The names come from Claude Code's own list, the one `/list-agents` shows. Claude Code gets it from Anthropic, at most once a minute while the board is open. [Nothing is saved](privacy.md).

## See what each session is doing

Each row that is working or waiting says more:

- Asks: Which database should the app use?
- Asks to run a command: publish the package to npm
- Step 4 of 7: Fixing the login tests
- Editing notes.md

Each session saves that line [on your computer](privacy.md) while it's open. To turn it off and delete what was saved, type `/peacock hide activity`. `/peacock show activity` turns it back on.

## If a session or its activity is missing

Find what you see:

| What you see | Why |
| --- | --- |
| A session isn't listed | It runs from a script, such as `claude -p`, or it's a thread of a Claude project |
| No cloud sessions are listed | Remote Control is off in the session the board is in. Type `/remote-control` |
| A row has no activity | It's idle, or you hid activity |
| A row says **update Peacock** | Its session runs an older version of Peacock for Claude. Type `/reload-plugins` in that session. If it still says so, [update](../README.md#update) and type it again |
| A row says **model unknown** | Its session runs without Peacock for Claude, or with [another copy](troubleshooting.md#your-colors-are-gone-after-a-restart) of it |
| A row has no cost | Its session is new, runs in the cloud, or runs an older version of Peacock for Claude |
| No row has an **→** | You're in a terminal or VS Code, or on an older Claude Code |
| A status is out of date | The board updates every 15 seconds |
| A closed session is still there | It crashed. It goes away when you next start Claude Code |

# The board

The board lists every Claude Code session open on your computer, with the ones that need you first.

```text
/peacock board
```

It opens in the side panel, under **Peacock**.

![The board in dark and light mode. Needs you holds one session that asks which snack you want. Working holds one, Idle holds five, and In other apps is open and holds one in a terminal](screenshots/board.png)

## Find the session you want

Sessions are in groups:

- **Needs you:** sessions waiting for your answer or permission, the longest wait first.
- **Working:** sessions where Claude is busy. Click the title to fold the group.
- **Idle:** sessions with nothing to do, the last to finish first. With more than six, **Show more** shows the rest. This group folds too.
- **In other apps:** sessions in another app than the one you're in, such as a terminal or VS Code. It starts folded, and its title says if one needs you. Open it, and each row says where to find that session.
- **In the cloud:** your [cloud sessions](#see-your-cloud-sessions). It starts folded, and its title says how many are working.

Each row shows the session's title, its project, and how long since its status changed. To set a title, type `/rename` in that session.

## Open a session

In the desktop app, click a row with an **→**. The session opens on the right, beside the one you're in.

To close it, click in it and press `Cmd+Ctrl+W`, or `Ctrl+Alt+W` on Windows. The session keeps running.

You need Claude Code 2.1.358 or later. Sessions in other apps can't be opened from the board.

## See your cloud sessions

Turn on Remote Control in the session the board is in: type `/remote-control`. The board then lists your cloud sessions under **In the cloud**, and your sessions on other computers that have Remote Control on.

Each row shows the session's title and whether it is working or idle. These rows can't be opened from the board, and they don't say when a session needs you.

Threads of a Claude project aren't listed: Claude Code doesn't list them to a mod.

The names come from Claude Code's own list, the one `/list-agents` shows. Claude Code gets it from Anthropic, at most once a minute while the board is open. [Nothing is saved](privacy.md).

## See what each session is doing

Press **Show details** on the board, or type `/peacock show details`. Each row that is working or waiting then says more:

- Asks: Which database should the app use?
- Asks to run a command: publish the package to npm
- Step 4 of 7: Fixing the login tests
- Editing notes.md

Details are off at first, because each session saves that line [on your computer](privacy.md). To turn them off and delete what was saved, type `/peacock hide details`. [Nudges](nudges.md) need details on.

## If a session or its details are missing

Find what you see:

| What you see | Why |
| --- | --- |
| A session isn't listed | It runs from a script, such as `claude -p`, or it's a thread of a Claude project |
| No cloud sessions are listed | Remote Control is off in the session the board is in. Type `/remote-control` |
| A row has no details | It's idle, or it needs `/reload-plugins`. A note on the board names those |
| No row has an **→** | You're in a terminal or VS Code, or on an older Claude Code |
| A status is out of date | The board updates every 15 seconds |
| A closed session is still there | It crashed. It goes away when you next start Claude Code |

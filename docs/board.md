# The board

The board lists every Claude Code session open on your computer, with the ones that need you first.

```text
/peacock board
```

It opens in the side panel, under **Peacock for Claude**.

![The board in dark and light mode. Needs you holds one session that asks which snack you want. Working holds one, Idle holds five, and In other apps is open and holds one in a terminal](screenshots/board.png)

## Find the session you want

Sessions are in groups:

- **Needs you:** sessions waiting for your answer or permission, the longest wait first.
- **Working:** sessions where Claude is busy. Click the title to fold the group.
- **Idle:** sessions with nothing to do, the last to finish first. With more than six, **Show more** shows the rest. This group folds too.
- **In other apps:** sessions in another app than the one you're in. The title names one app or two, such as **In Terminal** or **In Terminal and VS Code**. It says **In other apps** for more. The group starts folded, and its title says if one needs you. Open it, and each row says where to find that session. **Terminal** means any terminal, including the one inside VS Code or a JetBrains IDE.

Each row shows the session's title, its project, and how long since its status changed. To set a title, type `/rename` in that session.

## Choose what each row shows

Check a box at the top of the board to show more. All three start off, and a choice applies to every session on your computer:

- **Details:** [what each session is doing](#see-what-each-session-is-doing) or asking.
- **Model:** the model the session uses, such as Opus 5.6. In a narrow panel it gives way to the rest.
- **Estimated cost:** what the session has cost so far. A new amount shows within 15 seconds, and `/clear` starts it over.

Costs are Claude Code's estimates at list price, not your bill. On a Pro or Max plan, use within the plan isn't charged this way.

## Open a session

In the desktop app, click a row with an **→**. The session opens on the right, beside the one you're in.

To close it, click in it and press `Cmd+Ctrl+W`, or `Ctrl+Alt+W` on Windows. The session keeps running.

You need Claude Code 2.1.358 or later. Sessions in other apps can't be opened from the board.

## See what each session is doing

Check **Details** on the board, or type `/peacock show details`. Each row that is working or waiting then says more:

- Asks: Which database should the app use?
- Asks to run a command: publish the package to npm
- Step 4 of 7: Fixing the login tests
- Editing notes.md

Details are off at first, because each session saves that line [on your computer](privacy.md). To turn them off and delete what was saved, uncheck the box or type `/peacock hide details`. [Nudges](nudges.md) need details on.

## If a session or its details are missing

Find what you see:

| What you see | Why |
| --- | --- |
| A session isn't listed | It runs in the cloud or from a script, such as `claude -p` |
| A row has no details | It's idle, or it needs `/reload-plugins`. A note on the board names those |
| A row has no model or cost | It runs without Peacock for Claude, or it needs `/reload-plugins`. A new session has no cost yet |
| No row has an **→** | You're in a terminal or VS Code, or on an older Claude Code |
| A status is out of date | The board updates every 15 seconds |
| A closed session is still there | It crashed. It goes away when you next start Claude Code |

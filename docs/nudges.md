# Nudges

A nudge is a line above the message box that says another session needs you, so you don't have to go and look.

```text
/peacock show nudges
```

This also turns on [the board's details](board.md#see-what-each-session-is-doing), which nudges are made from. If those are already on, so are nudges, unless you turned them off.

## What a nudge says

| The other session | The nudge says, for example |
| --- | --- |
| Asks a question | Asks: Which database should the app use? |
| Waits for permission | Asks to run a command: npm install |

Only sessions that wait on you nudge, the same ones the board lists under **Needs you**. A session that has only finished its reply doesn't.

When several wait, they share one line, such as **2 sessions need you**. Click it to open the list, and again to close it.

If the project you're in has a [pet](backdrops-and-pets.md#pets), it sits beside the words, in your project's color. When a session starts to wait, your pet jumps and says "psst!" for a few seconds. With no pet, the line is quiet. In a narrow window, where your pet sits small above the message box, it moves up to the nudge while one shows, so you see it once.

## Open or hide a nudge

- **Go to the session:** click its nudge. It opens on the right, in the desktop app only.
- **Hide it:** click **✕**. It comes back only when that session waits for something new.
- **Turn nudges off:** type `/peacock hide nudges`.

A nudge never answers for you. You answer in the session itself, where you can see what led to the question.

## If no nudge shows

1. Type `/peacock show nudges` to be sure they're on.
2. Send a message in the session you're in. A new session shows none until you do.
3. Type `/reload-plugins` in the other session, if it was open before you installed or updated Peacock for Claude.

Nudges don't show in the threads of a Claude project, and they don't cover sessions in the cloud.

# Nudges

A nudge is a line above the message box that says another session needs you, so you don't have to go and look.

```text
/peacock show nudges
```

Nudges start off. Once on, they work in every project.

![A nudge above the message box, in a project with a red panda. It says a session in ai-ready asks which snack you want. A small red panda sits beside the words, and the large one beside the message box. In dark mode the small one says psst!, and in light mode it is quiet](screenshots/nudge.png)

*Dark shows the first few seconds, with "psst!". Light shows the nudge after that.*

## What a nudge says

| The other session | The nudge says, for example |
| --- | --- |
| Asks a question | Asks: Which database should the app use? |
| Waits for permission | Asks to run a command: npm install |

If you hid [the board's activity](board.md#see-what-each-session-is-doing), a nudge says only **Needs your input** or **Needs your permission**.

Only sessions that wait on you nudge. One that has finished its reply doesn't.

When several wait, they share one line, such as **2 sessions need you**. Click it to open the list, and again to close it.

If the project you're in has a [pet](backdrops-and-pets.md#pets), a second, small one sits beside the words. When a session starts to wait, it jumps and says "psst!" for a few seconds. With no pet, the line is quiet. In the terminal you see the word without the animal.

## Open or hide a nudge

- **Go to the session:** click its nudge. It opens on the right, in the desktop app only. A session in another app, such as a terminal, can't be opened this way.
- **Hide it:** click **✕**. It comes back only when that session waits for something new.
- **Turn nudges off:** type `/peacock hide nudges`.

A nudge never answers for you. You answer in the session itself, where you can see what led to the question.

## If no nudge shows

1. Type `/peacock show nudges` to be sure they're on.
2. Send a message in the session you're in. A new session shows none until you do.
3. Type `/reload-plugins` in the other session. It needs Peacock for Claude loaded, even though the board can list it without.

Nudges don't show in the threads of a Claude project, and they don't cover sessions in the cloud.

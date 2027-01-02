# Changelog

What changes in Peacock for Claude, newest first. Each change adds a line under **Unreleased**. A release moves those lines under its version number.

## Unreleased

### Added

- **Use any color you like.** `/peacock pick` now has a grid of 84 colors, each with at least 3:1 contrast in Claude's own light and dark modes. A click saves the color, and the panel stays open so you can try others. Point at one to see its name or hex value. For any other color, type its hex value, such as `/peacock color #b5179e`. It works without the `#` too. ([#232](https://github.com/johnpapa/peacock-claude/issues/232))
- **A color that nearly disappears comes with a better one,** such as a darker yellow for bright yellow in light mode. When you type one, Peacock for Claude says which mode is the problem and offers the closest color that shows in both: use it, keep yours, or cancel. Colors you already chose stay as they are. ([#232](https://github.com/johnpapa/peacock-claude/issues/232))

### Changed

- **Shorter tab names in the side panel:** with the board and the color list both open, their tabs now say **Board** and **Colors**. ([#254](https://github.com/johnpapa/peacock-claude/pull/254))
- **A favorite can't be named after a built-in color,** such as `teal`: it could hold a different color. One you already saved that way still works. ([#232](https://github.com/johnpapa/peacock-claude/issues/232))
- **Twelve more automatic colors:** once your projects use all twelve built-in colors, the next twelve get new ones, so 24 projects can each have their own. A project that already has a color keeps it. ([#253](https://github.com/johnpapa/peacock-claude/pull/253), [#NNN](https://github.com/johnpapa/peacock-claude/pull/NNN))
- **Installing gets the latest release:** a new install or an update now gives you the newest release, not changes on `main` that are still waiting for one. The commands stay the same. ([#245](https://github.com/johnpapa/peacock-claude/issues/245))
- The code that opens a session and lists cloud sessions moved, so Claude's plugin directory can read every call the mod makes. The small drawings moved to a file of their own. Nothing works differently. ([#31](https://github.com/johnpapa/peacock-claude/issues/31))
- The plugin is in its own folder, `plugin/`, so an install no longer brings the docs, pictures and tests with it. The install and update commands stay the same. ([#31](https://github.com/johnpapa/peacock-claude/issues/31))
- **Your color reads well in light and dark mode:** in the desktop app, project names and links take a darker shade of your color in light mode and a lighter one in dark mode, where they need it. They change with the app, and the color you chose stays saved. ([#248](https://github.com/johnpapa/peacock-claude/issues/248))

### Docs

- The plugin has a README of its own, for its page in Claude's plugin directory. It names the tools Peacock for Claude uses itself, and what it watches. ([#31](https://github.com/johnpapa/peacock-claude/issues/31))

## v0.8.0, 2027-01-01

### Added

- **One-letter shortcuts:** `/peacock b` opens the board, `s` shows the status, `c` sets a color, as in `/peacock c blue`, or opens the list of colors, `h` shows the help and `f` lists your favorites. ([#239](https://github.com/johnpapa/peacock-claude/issues/239), [#241](https://github.com/johnpapa/peacock-claude/issues/241))
- **Slate, a twelfth color:** a blue-gray, `#64748b`. Type `/peacock slate`, or click it in `/peacock pick`. ([#204](https://github.com/johnpapa/peacock-claude/pull/204))
- **`/peacock reset` goes back to how Peacock for Claude starts:** only `accent`, `band`, `icon` and `border` on, in every project, and no backdrop or pet in this one. Colors, icons and favorites are kept. It asks first, and its reply gives the commands that undo it. ([#193](https://github.com/johnpapa/peacock-claude/issues/193))
- **On a new install, each project gets a color automatically:** one of the built-in colors, so you can tell projects apart before you type a command. A line above the message box says how to choose another. It goes away for good when you choose a color or press **✕**. If you already use Peacock for Claude, a project with no color stays that way. `/peacock auto on` turns it on. ([#179](https://github.com/johnpapa/peacock-claude/pull/179), [#203](https://github.com/johnpapa/peacock-claude/pull/203))
- **Each session's model, on the board:** its name follows the project's, such as `shop · Opus 5.6`. A session on an older version has **update Peacock** there. One without Peacock for Claude, or with another copy of it, has **model unknown**. ([#182](https://github.com/johnpapa/peacock-claude/issues/182))
- **Cloud sessions, on the board:** with Remote Control on in the session the board is in, the board lists your cloud sessions, and your sessions on other computers, under **Working** and **Idle** with the rest. Each has a ☁ and the word **Cloud** below its title. The names come from Claude Code's own list of sessions, and none are saved. That list doesn't say when a cloud session needs you. Threads of a Claude project aren't listed yet: Claude Code doesn't list them to a mod. ([#180](https://github.com/johnpapa/peacock-claude/issues/180))

### Changed

- **The icon and name next to the message box are gone.** The place was called `beside` in 0.7.0. The band shows both. ([#237](https://github.com/johnpapa/peacock-claude/issues/237))
- **`/peacock show all` and `/peacock hide all` are gone.** Name the places instead, such as `/peacock show messages headings`. To turn off everything for a while, type `/peacock pause`. ([#237](https://github.com/johnpapa/peacock-claude/issues/237))
- **Each command has one spelling.** `/preen` is gone: type `/peacock`. So are `pet off` and `backdrop off`: type `/peacock hide pet` or `/peacock hide backdrop`. To change a backdrop's strength, name the backdrop too, such as `/peacock backdrop bubbles bold`. ([#237](https://github.com/johnpapa/peacock-claude/issues/237))
- **Pets are always bold.** They no longer take a strength: type `/peacock pet dog`. A pet you had at `soft` or `medium` is bold now. ([#237](https://github.com/johnpapa/peacock-claude/issues/237))
- **Backdrops have two strengths, `soft` and `bold`.** `medium` is gone, and a backdrop you had at `medium` draws at `soft`. For a stronger one, type `/peacock backdrop bubbles bold`. ([#237](https://github.com/johnpapa/peacock-claude/issues/237))
- **Backdrops draw only their shapes.** They no longer color the page behind them, so the background of the app, or of your theme, stays as it is. ([#237](https://github.com/johnpapa/peacock-claude/issues/237))
- **Old names no longer work:** `amber`, `waves`, `aurora`, and `cat` or `dog` as a backdrop. A project keeps its color. One that still has an old backdrop saved shows none until you pick another, and a cat or dog saved that way comes back with `/peacock pet cat` or `/peacock pet dog`. ([#237](https://github.com/johnpapa/peacock-claude/issues/237))
- **Projects that started in blue get an automatic color,** if you never chose one for them. To keep blue, type `/peacock blue`. ([#237](https://github.com/johnpapa/peacock-claude/issues/237))
- **`page` is gone,** because it conflicts too much with custom themes. If you had it on, the background behind the conversation goes back to the app's own, and your other places stay. ([#234](https://github.com/johnpapa/peacock-claude/issues/234))
- **`/peacock status` is a compact table:** what each line is about on the left, what is set on the right. The desktop app draws it in smaller text, so it takes less room. So do the replies to commands that change something. ([#236](https://github.com/johnpapa/peacock-claude/issues/236))
- **An emoji icon stands alone:** in the band, an icon such as 🚀 no longer has a dot beside it, which looked like a second icon. The project's name next to it is in your color. ([#238](https://github.com/johnpapa/peacock-claude/issues/238))
- **The board and nudges show each session's status with the same marks as Claude's own list of threads:** an amber ring for needs you, a turning ring for working and a ring of dots for idle. They take the place of the project's icon there. Your icon still shows in the band. ([#227](https://github.com/johnpapa/peacock-claude/issues/227))
- **Needs you folds on the board, like the other groups,** and its title looks like theirs. Folded, it still says how many sessions need you. ([#227](https://github.com/johnpapa/peacock-claude/issues/227))
- **Point at a row that opens, on the board or a nudge, and its arrow turns bright and bold.** ([#226](https://github.com/johnpapa/peacock-claude/issues/226))
- **Project names are in their color** on the board, on nudges and in the band. It took hiding the icons before. ([#230](https://github.com/johnpapa/peacock-claude/issues/230))
- **Automatic colors skip the ones your other projects have,** whether you picked those or they were automatic. A project keeps the color it gets. Once all twelve are taken, a color can repeat. If you already use automatic colors and two projects share one, one of them may change the first time you open it after this update. To keep a color, type it, such as `/peacock red`. ([#207](https://github.com/johnpapa/peacock-claude/pull/207))
- **Automatic colors use each built-in color once.** Red was in their list twice, so it came up twice as often. Slate has the second spot. If you use automatic colors, about 1 in 12 of your projects changes from red to slate. To keep one red, type `/peacock red` in it. ([#204](https://github.com/johnpapa/peacock-claude/pull/204))
- A color of your own that is close to gray gets quieter message bubbles. They were stronger than the color itself. ([#204](https://github.com/johnpapa/peacock-claude/pull/204))
- **A new install starts with `border` on:** a line in the project's color around the band and your messages. If you already use Peacock for Claude, nothing changes until you type `/peacock show border` or `/peacock reset`. In the cloud it still starts off. ([#202](https://github.com/johnpapa/peacock-claude/pull/202))
- **`border` now covers both lines:** the one around the band and the one around your messages, turned on and off together with `/peacock show border` and `/peacock hide border`. `outline` was the line around the band and is no longer a place. If you had only `outline` on, type `/peacock show border` to get the line back. ([#198](https://github.com/johnpapa/peacock-claude/pull/198))
- **`/peacock clear all` starts over, as on a new install:** each project has its automatic color, only the places that start on are on, and the line that says how to pick a color shows again. It used to leave Peacock for Claude paused, so you had to type `/peacock resume` too. In the cloud, projects have no color, as before. ([#196](https://github.com/johnpapa/peacock-claude/pull/196))
- **The board always says what each session is doing or asking.** It used to wait for you to press **Show details**, and that button is gone. Each open session saves that line on your computer. If you hid details before, they stay hidden, and `/peacock hide activity` turns them off and deletes what was saved. ([#182](https://github.com/johnpapa/peacock-claude/issues/182))
- **Nudges have their own on and off,** apart from the board's details. They start off on a new install: `/peacock show nudges` turns them on. If you see nudges now, you keep them. With details hidden, a nudge says only that a session needs your answer or permission. ([#182](https://github.com/johnpapa/peacock-claude/issues/182))
- **The bottom of the board is shorter.** Most of its notes are gone. A session that still runs an older version says **update Peacock** on its own row, and one line below says how.
- **"Details" is now "activity":** `/peacock show activity` and `/peacock hide activity`. ([#180](https://github.com/johnpapa/peacock-claude/issues/180))
- With details hidden, a row no longer says "Needs your input", because its group already does. Every row with a second line has the thin line from its icon. ([#182](https://github.com/johnpapa/peacock-claude/issues/182))
- The thin line on each row of the board runs from the icon to the row's last line, so it takes in the whole session. It used to stop at the first line of a question that wraps. ([#192](https://github.com/johnpapa/peacock-claude/pull/192))
- **The board names the app your other sessions are in:** the title at the bottom says **In Terminal · 1** or **In Terminal and VS Code · 3**, so you know where to look without opening it. It said **In other apps** for all of them, and still does for three or more apps. In a narrow panel, "1 needs you" is no longer split across two lines. ([#176](https://github.com/johnpapa/peacock-claude/issues/176))
- Three checks in the tests now fail when what they check breaks, and eight tests that others already covered are gone. Nothing changes in the mod. ([#201](https://github.com/johnpapa/peacock-claude/pull/201))

### Fixed

- **Screen readers say what a session needs,** on nudges and on the board: its status, what it asks or does, and for how long. They used to say only its title and project. The line for several nudges says how many need you, and each ✕ says which session it hides. ([#243](https://github.com/johnpapa/peacock-claude/issues/243))
- **The large pet no longer ends up behind the chat.** Where it goes now follows your text size and zoom, and no longer depends on the list of sessions. ([#229](https://github.com/johnpapa/peacock-claude/issues/229))
- **`/peacock help` marks every default the same way,** beside its command, place or strength. Only some lines said it. ([#225](https://github.com/johnpapa/peacock-claude/issues/225))
- **The warning in a project with no color names `/peacock auto on`,** which gives every project a color. ([#224](https://github.com/johnpapa/peacock-claude/issues/224))
- **The board and the color list say why they can't show in a Remote Control session,** in plain words, and where to open them instead. They gave a technical error. ([#222](https://github.com/johnpapa/peacock-claude/issues/222))
- **"Lock file is already being held" no longer fills the chat when many sessions are open.** Two sessions sometimes save at the same moment, and one has to try again. That now happens quietly, within 15 seconds, and the board stays up to date meanwhile. A color or another choice of yours that isn't saved still says so. Thanks to [@gius](https://github.com/gius) for the report. ([#205](https://github.com/johnpapa/peacock-claude/issues/205))
- **The board no longer shows a step from a job you left.** When you stop Claude partway through a list and ask something else, the session's row says what Claude does now. It used to keep the old step. ([#218](https://github.com/johnpapa/peacock-claude/pull/218))
- **Runs from a script stay off the board.** `claude -p` and the Agent SDK each showed up as a session, for up to a minute after they ended too. The same goes for a run that Claude starts from the desktop app. A session you close right after a reply no longer stays on the board either. ([#219](https://github.com/johnpapa/peacock-claude/pull/219))
- A row on the board no longer gets stuck on "Opening" when Peacock for Claude reloads, as after an update, while the app is still answering. ([#216](https://github.com/johnpapa/peacock-claude/pull/216))
- **A new install always gets its automatic colors.** If the session's status changed while Peacock for Claude was still starting for the first time, the install could be taken for an old one, with no automatic colors, ever. This never showed in real first runs. ([#214](https://github.com/johnpapa/peacock-claude/pull/214))
- **Turning on only `border` keeps your app theme.** So does a pet or a backdrop on its own, or `backdrop` with none picked. Each used to replace your theme with default grays and blue. ([#209](https://github.com/johnpapa/peacock-claude/pull/209))
- **`/peacock show` and `/peacock hide` work while Peacock for Claude is paused:** the change is saved and shows when you resume, and the reply says so. They used to answer that it is paused and forget what you asked for. ([#197](https://github.com/johnpapa/peacock-claude/pull/197))
- `/peacock pet` and `/peacock backdrop` work while paused in the same way. ([#199](https://github.com/johnpapa/peacock-claude/pull/199))
- **`/peacock icon` takes one character or emoji, as it says:** it also took two, such as `ab` or 🚀🚀, and invisible ones that left the icon blank. If you already have an icon of two characters, it stays until you change it. ([#210](https://github.com/johnpapa/peacock-claude/pull/210))
- **A nudge you hid stays hidden until that session waits for something new.** It used to come back after your computer slept, and when you typed `/peacock hide activity` or turned nudges off and on. ([#211](https://github.com/johnpapa/peacock-claude/pull/211))
- After `/clear`, the band stays, and the session keeps one up-to-date row on the board. The band used to disappear, and the board listed the session twice. ([#182](https://github.com/johnpapa/peacock-claude/issues/182))
- **No part of a password in a web address shows on the board.** When Claude read a page whose address has a login in it, and the password had an `@`, the part after the `@` showed on the board and was saved on your computer. Now only the site is named, or just "a page" when the site isn't clear. ([#212](https://github.com/johnpapa/peacock-claude/pull/212))
- **A password in Claude's own words is hidden on the board.** When Claude writes a login into a step, a question or its description of a command, the board shows and saves `•••` in its place, or leaves the login out of a web address. It can't recognize every password, such as an ordinary word with nothing marking it. ([#220](https://github.com/johnpapa/peacock-claude/pull/220))
- The **Peacock status** titles further up the conversation change with your project's color, like your messages and Claude's headings. They used to keep the color they were printed in. The dot, hex value and icon under each one still show what was set at the time. ([#190](https://github.com/johnpapa/peacock-claude/pull/190))
- The board shows your session's own steps, not those of an agent it started. When an agent kept its own list, the row showed the agent's step and count. ([#213](https://github.com/johnpapa/peacock-claude/pull/213))
- One of the tests for nudges no longer fails now and then on a busy computer. It changes nothing in the mod. ([#187](https://github.com/johnpapa/peacock-claude/pull/187))
- **Bubbles, fireflies and pets stay still when your computer is set to reduce motion.** Only snowflakes and nudges did before. ([#215](https://github.com/johnpapa/peacock-claude/pull/215))

### Docs

- New pictures of the board, the color list and the terminal show what this version looks like. [`SECURITY.md`](SECURITY.md) uses the full name, and [`AGENTS.md`](AGENTS.md) says to squash and merge every pull request.
- The agent guide no longer has a release step for the closed tracking issue, and says the maintainer tries visual changes on the desktop before they merge. ([#208](https://github.com/johnpapa/peacock-claude/pull/208))
- [`AGENTS.md`](AGENTS.md) says that nothing on GitHub links to a Claude project, thread or session, and to keep updates short. ([#206](https://github.com/johnpapa/peacock-claude/pull/206))
- [Troubleshooting](docs/troubleshooting.md#a-project-shows-another-projects-color) says how to remove a color that shows in a Claude project where you didn't set one. ([#189](https://github.com/johnpapa/peacock-claude/issues/189))
- [Contributing](CONTRIBUTING.md) has a short note about AI help, and [`AGENTS.md`](AGENTS.md) says that commits name people, not AI tools. ([#188](https://github.com/johnpapa/peacock-claude/pull/188))
- A new page, [What's on by default](docs/defaults.md), lists everything that is on or off when you install Peacock for Claude, with the command to change each one. The README and [the docs](docs/README.md) now list it and [Commands](docs/commands.md) first, and the docs are in groups. ([#186](https://github.com/johnpapa/peacock-claude/pull/186))
- The README shows how to install Peacock for Claude right under the first pictures, then the board, then the pets. Its docs table is now one line, and how to develop is in a new [`CONTRIBUTING.md`](CONTRIBUTING.md). ([#177](https://github.com/johnpapa/peacock-claude/pull/177))
- A [`media`](media/README.md) folder holds the scenes and drawings behind the board and nudges videos, so they can be remade. It changes nothing in the mod. ([#178](https://github.com/johnpapa/peacock-claude/pull/178))

## v0.7.0, 2026-12-27

### Added

- **Every open session, on the board:** it now lists each Claude Code session open on this computer, also those that don't run Peacock for Claude, and says so below them. Those in another app than the one you're in, such as a terminal or VS Code, are in one part at the bottom, **In other apps**. It starts folded, with a count, and says when one of them needs you. Opened, each row says where to find that session. Sessions and threads in the cloud aren't listed. ([#162](https://github.com/johnpapa/peacock-claude/issues/162))
- **Nudges:** when another session needs you, a nudge above the message box says so: its icon, its title and how long it has waited, and the board's pointer line down to what it needs, such as Claude's question or a permission it waits for. Only sessions that wait on you nudge, the same ones the board lists under "Needs you". Press it to show that session on the right, or **✕** to hide it. A nudge never answers for you. Several waiting sessions are one line, such as `2 sessions need you`, which opens into two lines for each. The pet of the project you are in sits beside the words, and jumps and says "psst!" for a few seconds when a session starts to wait. Nudges are on to begin with and quiet until the board's details are on: `/peacock show nudges` turns those on, and `/peacock hide nudges` turns nudges off. ([#160](https://github.com/johnpapa/peacock-claude/issues/160))
- **What each session is doing, on the board:** press **Show details** on the board. The row of each session that is working or waiting on you then says what is happening now, such as `Step 4 of 7: Fixing the login tests`, `Editing notes.md`, or the question Claude is asking. The board names the sessions that need `/reload-plugins` first. It is off until you turn it on, because each session then saves that line in a file on your computer while it is open. The board asks once; `/peacock hide details` and `/peacock show details` change it later. ([#155](https://github.com/johnpapa/peacock-claude/issues/155))
- The board and the band show how long each session has been working, idle or waiting on you. The time starts over when the status changes. On the board, the sessions that need you are sorted with the longest wait at the top. The times line up at the right. "needs you" is no longer orange, so the only colors are your projects' own. Thanks to [Neo95Cola on X](https://x.com/Neo95Cola) for the idea. ([#123](https://github.com/johnpapa/peacock-claude/issues/123))
- **`snowflakes` backdrop:** snowflakes in the project's color, drifting slowly down beside the conversation. `/peacock backdrop snowflakes` turns it on. ([#151](https://github.com/johnpapa/peacock-claude/issues/151))
- **Open a session from the board:** in the desktop app, press a row and that session opens in a pane on the right, beside the one you are in. ([#7](https://github.com/johnpapa/peacock-claude/issues/7))
- `/peacock hide all` turns every place off and `/peacock show all` turns every place on, in every project. It used to take all eleven names. `hide all` keeps your colors, and its reply gives the command that turns back on what was on. ([#145](https://github.com/johnpapa/peacock-claude/issues/145))

- `icon` is a place, on to begin with. `/peacock hide icon` hides the icons in every project: on the band, the board, the `beside` marker and in replies. The project's name takes the color, so you can still tell projects apart. Nothing else takes the icon's place, except on the board, where a mark for the session's status does. The icons you chose are kept. ([#154](https://github.com/johnpapa/peacock-claude/pull/154), [#157](https://github.com/johnpapa/peacock-claude/pull/157))

### Changed

- **The board is grouped by what each session needs:** **Needs you**, **Working**, then **Idle**, in place of Peacock on and Peacock off, each with a count. **Working** and **Idle** fold with a click, and **Show more** shows the idle sessions after the first five. The last to finish is first. It has a title, and its notes are below the sessions. ([#155](https://github.com/johnpapa/peacock-claude/issues/155))
- A place's name works in the singular or the plural: `/peacock hide icons` is `/peacock hide icon`, and `/peacock show heading` is `/peacock show headings`. The `icon`, `pet` and `backdrop` commands do too, such as `/peacock icons ★`. It used to ask whether you meant the other one. ([#159](https://github.com/johnpapa/peacock-claude/pull/159))
- A session waiting on you says "needs your input" or "needs your permission". It used to say "needs you: input needed" and "needs you: permission prompt". ([#123](https://github.com/johnpapa/peacock-claude/issues/123))
- The board marks the session you are in with its title in bold and the words "(this session)". Only its name was in bold, which was hard to spot. Each row leads with the session's title, with the project's name below it, so you can tell two sessions in one project apart. With no title, the name leads, and two in one project show when they started. The titles line up whatever their icon. ([#141](https://github.com/johnpapa/peacock-claude/issues/141))
- The `aurora` backdrop is gone. `bubbles` and `firefly` stay. A project that used `aurora`, or `waves` before it, shows no backdrop until you pick one of those, and `/peacock backdrop aurora` says so. ([#149](https://github.com/johnpapa/peacock-claude/issues/149))
- There is no default backdrop. A project shows none until you pick one for it, and `/peacock show backdrop` names the choices. It used to draw `aurora` in every project where you hadn't picked. ([#149](https://github.com/johnpapa/peacock-claude/issues/149))
- `/peacock icon` sets only the icon. In a project with no color it also turned on a color nobody picked, with the band and the accent in it. Now the icon and the project's name show in the app's own text color until you set a color. A project where you set only an icon loses the color it had: pick one, such as `/peacock green`, or use `/peacock auto on` to get the automatic one back. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- In a project with no color, replies and the status open with a bold line that says some changes won't show until you set one, and how. It used to say so only for the backdrop, so `/peacock show messages` looked as if it did nothing. The line goes away once the project has a color. ([#143](https://github.com/johnpapa/peacock-claude/issues/143))

### Fixed

- Headings and tool rows keep your color over a backdrop or with a pet. The app drew them in its own text color there, because it wants a solid color behind such words. They now sit on one that matches the page, so a backdrop's shapes pass behind those words and Claude's replies while `headings` or `tools` is on. ([#172](https://github.com/johnpapa/peacock-claude/issues/172))
- The list `/peacock pick` opens keeps up with your favorites while it is open. One you removed stayed in it, and one you saved or replaced didn't show. A change made in another session shows within 15 seconds. ([#171](https://github.com/johnpapa/peacock-claude/pull/171))
- The large pet no longer hides behind the board or another plugin's side panel. With a panel open and the list of sessions closed, it was drawn too far right, behind the panel, and the band had none either. It also stands a little further from the message box, clear of the shadow around the box. A panel of the app's own can still cover it. ([#168](https://github.com/johnpapa/peacock-claude/issues/168))
- In a narrow window the band stays on one line, inside its border. The color's value ran past the border and was cut off, and in the terminal a long name wrapped a few letters at a time. Now the color's value goes first, then the time, and then a long name is cut. ([#164](https://github.com/johnpapa/peacock-claude/pull/164))
- A new desktop app session uses your project from its first moment. For up to 15 seconds it could use a temporary folder the app starts sessions in, so a color, icon or other choice was saved there ("spare-jusJK2 is now blue"), nothing changed on screen, and the board listed the session under "off". ([#153](https://github.com/johnpapa/peacock-claude/pull/153))
- A favorite saved in another session is no longer lost when this one has a "Delete the favorite?" or "Replace the favorite?" question open. The answer used to save the list as it was before the question. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- `/peacock favorites save <name>` saves the color. With the plural, `save`, `remove` and a favorite's name were ignored and you got the list. `favorite` and `favorites` now do the same. ([#139](https://github.com/johnpapa/peacock-claude/issues/139))
- Two changes made at the same moment, such as one you type and one Claude runs, are both kept. The later one used to save over the earlier. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- `/peacock clear` deletes nothing if another session changed the project while its question was open. It used to delete the new choices too. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- A damaged file from one copy of Peacock for Claude no longer holds back the colors saved by the others, or brings back a color you cleared each time a session starts. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- A damaged session line no longer makes every command fail. The board leaves that line out, and drops a closed session whose line is dated in the future. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- One damaged favorite no longer empties the `/peacock pick` list or makes its command fail. The rest still work. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- `/peacock clear` asks about everything it forgets. It named only the color and the icon, then deleted the project's backdrop and pet too. The question now lists what the project has, and a project with only a pet or a backdrop can be cleared: it used to say there was nothing to clear. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- Turning on a backdrop in a project with no color says that it shows once the project has one. It used to say the backdrop was on, and nothing appeared. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- A gray, black or white project gets gray message bubbles, page and backdrop. They were tinted red. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- `/peacock icon` takes emoji made of several joined ones, such as 👩‍💻, 🏴‍☠️ and 1️⃣. It used to ask for one character. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))
- `/peacock blue green` asks whether you meant `/peacock blue` or `/peacock green`. It used to say it didn't know "blue", then suggest the same words again. ([#129](https://github.com/johnpapa/peacock-claude/issues/129))

### Docs

- **Guides in [`docs/`](docs/README.md):** short pages for getting started, the board, nudges, colors and places, backdrops and pets, commands, troubleshooting and privacy. The README is about a fifth as long and links to them. Docs now follow Vercel's writing guidelines, kept in `.claude/skills/`. ([#165](https://github.com/johnpapa/peacock-claude/pull/165))
- The docs show real screenshots of the board, a nudge, the terminal, the color list and a session with every place but `page` on, in place of drawings, a mockup and an older version.
- The README and the places table say what shows in the terminal and in VS Code. The README said headings take your color there, which they don't, and left out the outline, the bar beside your messages and the icon beside the prompt.
- The pull request checklist asks for screenshots or a recording of any UI change, in the pull request itself. ([#133](https://github.com/johnpapa/peacock-claude/issues/133))
- The README's install steps match the desktop app's current menus, and say that the terminal command, the shell command and the desktop app are three ways to do the same install, so you pick one. The Claude Code version you need, and how to update it, moved to its own Requirements section. ([#121](https://github.com/johnpapa/peacock-claude/issues/121))
- Every pull request has a checklist of what has to be done before it merges: code, tests, CI, security, performance, accessibility, docs and a try in the desktop app. ([#125](https://github.com/johnpapa/peacock-claude/issues/125))
- CI and the README's Develop section validate with `--strict`, as `AGENTS.md` asks, so a validation warning now fails the check. ([#127](https://github.com/johnpapa/peacock-claude/issues/127))

## v0.6.1, 2026-12-23

### Changed

- A pet you pick without a strength draws at `bold`. It used to start at `soft`, which looked faded. A strength that is already saved stays, and so does the `soft` that earlier versions saved when you gave none: `/peacock pet strength bold` changes it. Backdrops still start at `soft`. ([#106](https://github.com/johnpapa/peacock-claude/issues/106))

### Fixed

- A pet shows in a project with no color. `/peacock pet cat` said the cat was on, but nothing appeared until you set a color. Now the pet shows by itself in cyan, and the band, the accent and everything else stay as Claude has them. Once you set a color, the pet takes it. ([#114](https://github.com/johnpapa/peacock-claude/issues/114))

### Docs

- The README shows the four pets moving, near the top. The two pictures at the top have a pet in each window. ([#108](https://github.com/johnpapa/peacock-claude/issues/108))
- The social share card shows the pets in its session windows, and its tagline mentions them. ([#110](https://github.com/johnpapa/peacock-claude/issues/110))
- The README's picture of the four pets shows each one in its own color: a pink cat, an orange dog, a cyan penguin and a purple red panda. ([#112](https://github.com/johnpapa/peacock-claude/issues/112))
- The README's picture of the board is a new screenshot, with a session that needs you at the top. ([#116](https://github.com/johnpapa/peacock-claude/issues/116))
- The README's status picture is a new screenshot, with the version, the new cyan and a napping red panda. ([#118](https://github.com/johnpapa/peacock-claude/issues/118))

## v0.6.0, 2026-12-23

### Added

- Two new pets: a `penguin` chick that waddles and flaps its wings, and a `redpanda` that naps under its striped tail and wakes to look around. `/peacock pet penguin` or `/peacock pet red panda` picks one. ([#101](https://github.com/johnpapa/peacock-claude/issues/101))

### Changed

- The built-in colors look like their names. Red, orange, cyan, indigo, purple, pink and olive have new shades. `amber` looked brown, so it is now `brown`, in a truer brown; typing `amber` still works and gives you brown. `scarlet` looked orange, so it is gone. A color you already saved, for a project or as a favorite, stays exactly as it is: pick its name again to get the new shade. With `/peacock auto on`, a project with no color of its own takes the new shade by itself. ([#103](https://github.com/johnpapa/peacock-claude/issues/103))

### Docs

- The README explains the changed color names. Its color list and terminal pictures show the new colors. ([#103](https://github.com/johnpapa/peacock-claude/issues/103))

## v0.5.8, 2026-12-22

### Added

- The `cat` and `dog` are pets now, with a setting of their own, so one can sit on any backdrop or show without one. `/peacock pet dog bold` picks one, and `/peacock hide pet` hides it. The pet and the backdrop each keep their own strength, and `/peacock status` shows both on one line. A project that had one as its backdrop looks the same, and `/peacock backdrop cat` still works. ([#93](https://github.com/johnpapa/peacock-claude/issues/93))

### Changed

- With a pet on, the big firefly in the `firefly` backdrop flies higher, so it doesn't sit behind the pet. ([#93](https://github.com/johnpapa/peacock-claude/issues/93))
- The `waves` backdrop is gone: it was the busiest one, with moving edges right where you read and type. `aurora` takes its place as the backdrop you get without picking one. A project that used `waves` now shows `aurora` at the same strength. ([#92](https://github.com/johnpapa/peacock-claude/issues/92))

### Fixed

- The `cat` and `dog` stay in view when a side panel is open or the window is small. With room beside the message box, the big one sits next to the box. Without room, a small one sits in the band, or by itself on top of the message box when the band is off. ([#90](https://github.com/johnpapa/peacock-claude/issues/90), [#95](https://github.com/johnpapa/peacock-claude/issues/95))
- A pet with no backdrop no longer tints the page behind the chat. Turn on `page` if you want the tint. ([#97](https://github.com/johnpapa/peacock-claude/issues/97))

## v0.5.7, 2026-12-22

### Added

- `/peacock status` shows the version you are running, beside its title. So does the one-line status after a click in the `/peacock pick` list. ([#87](https://github.com/johnpapa/peacock-claude/issues/87))

### Docs

- The README has a Contributors section, which starts with [@softchris](https://github.com/softchris). ([#85](https://github.com/johnpapa/peacock-claude/issues/85))

## v0.5.6, 2026-12-22

### Fixed

- Clicking a color in the `/peacock pick` list no longer shows "no answer came back". The chat says what changed, then shows the status on one line. ([#81](https://github.com/johnpapa/peacock-claude/issues/81))

### Docs

- The README says that an open side panel hides the `cat` and `dog`. ([#82](https://github.com/johnpapa/peacock-claude/issues/82))

## v0.5.5, 2026-12-22

### Fixed

- Colors no longer seem gone when a computer has two copies of Peacock for Claude, one installed from GitHub and one from a Claude account. The first time a copy starts, it brings over the colors, places and favorites the other one saved, and replaces nothing already set. ([#77](https://github.com/johnpapa/peacock-claude/issues/77))

## v0.5.4, 2026-12-22

### Changed

- The `cat` and `dog` backdrops move a little more often, in short bursts with rests between. The cat flicks its tail, blinks slowly and twitches an ear. The dog wags more often and lifts its head sooner. ([#74](https://github.com/johnpapa/peacock-claude/pull/74))

## v0.5.3, 2026-12-22

### Fixed

- In an ordinary session, the `firefly`, `bubbles`, `cat` and `dog` backdrops are back where v0.5.0 drew them, at the open sides. v0.5.1 moved them in for project threads, and the band then covered most of the cat and dog. Now only project threads draw them further in. ([#66](https://github.com/johnpapa/peacock-claude/issues/66))

## v0.5.2, 2026-12-22

Merged but not released on its own: v0.5.3 includes it.

### Fixed

- The `cat` and `dog` backdrops show whole in a project thread at any width. They sit a fixed distance from the right edge, further in than the part the app cuts off. In a narrow thread, text can pass in front of them. ([#66](https://github.com/johnpapa/peacock-claude/issues/66))

## v0.5.1, 2026-12-22

### Fixed

- The `firefly`, `bubbles`, `cat` and `dog` backdrops sit further in from the sides, because the thread of a Claude project cuts the sides off. `firefly` and `bubbles` also have a few shapes in the middle, so a narrow thread shows some. ([#66](https://github.com/johnpapa/peacock-claude/issues/66))

### Docs

- Install says that Peacock for Claude hooks only calls to its own `peacock` tool. It said there was no hook on tool calls, which stopped being true in v0.5.0. ([#31](https://github.com/johnpapa/peacock-claude/issues/31))
- Where it works and Limits say what shows in the threads of a Claude project, that `/peacock` can't be typed there, and that a backdrop's sides are cut off. ([#66](https://github.com/johnpapa/peacock-claude/issues/66))

## v0.5.0, 2026-12-22

### Added

- Name Peacock in a request, such as "make Peacock teal with a rocket icon", and Claude runs the command. `/peacock ask off` turns it off. Thanks to [@softchris](https://github.com/softchris). ([#61](https://github.com/johnpapa/peacock-claude/pull/61))

### Changed

- `/peacock favorite save <name>` asks before it replaces a favorite. ([#62](https://github.com/johnpapa/peacock-claude/pull/62))
- `/peacock status` shows the color and the icon on one line, so it takes less space. ([#63](https://github.com/johnpapa/peacock-claude/pull/63))

### Docs

- Install says which Claude Code version Peacock for Claude needs, 2.1.333 or later, and how to update.
- Install says that searching the plugin directory won't find Peacock for Claude yet, so add it from this repository. ([#31](https://github.com/johnpapa/peacock-claude/issues/31))
- A Troubleshooting section in the README, for when `/peacock` is not recognized.

## v0.4.2, 2026-12-21

### Added

- In the terminal, the `messages` place draws a bar in the project's color down the left of each message you send. No new place: turning on `messages` turns it on.

### Fixed

- The **Peacock status** title is readable with a very pale or very dark color, such as `#ffff00`: it takes a shade of your color that can be read in both modes. The dot and icon stay exact.

### Docs

- Where it works shows a screenshot of Claude Code in the terminal.
- `beside` shows in the terminal's normal layout too, not only full-screen.
- Colors says in plain words that the built-in colors are easy to see in both modes, and that a hex color is used as typed, with colored words darkened or lightened when they would be hard to read.
- Exact colors is now How your color shows, and says plainly which places always use your exact color and which words take a shade to stay readable.
- A Where it works section in the README, after What it does: everything in the desktop app, some of it in the terminal and VS Code, nothing yet in the mobile app.
- The Backdrop section shows a real screenshot of the dog scene, next to the mockups.

## v0.4.1, 2026-12-21

### Fixed

- `/peacock status` no longer says "Not drawn here" in the terminal and VS Code, where the colors do draw.

### Docs

- The README calls the mod Peacock for Claude throughout, keeping the app's own labels such as **Peacock on**.
- Two README pictures saved again with the same pixels, so the plugin directory's scan no longer reads their compressed bytes as a download-and-run command.
- Limits: the terminal and VS Code draw the same set, the band and the project's color in headings, the dot and the icon, not only the band.
- The backdrop shows in the desktop app only; the mobile app draws none of Peacock for Claude yet. ([#8](https://github.com/johnpapa/peacock-claude/issues/8))

## v0.4.0, 2026-12-20

### Added

- **`backdrop` place:** a scene behind the conversation in the project's color: `waves`, `bubbles`, `aurora` or `firefly`, each moving slowly, in light and dark mode. Off to begin with: `/peacock backdrop <scene> [soft|medium|bold]`, soft by default, and `/peacock backdrop strength <level>`. Each project keeps its own. Desktop app only. ([#18](https://github.com/johnpapa/peacock-claude/issues/18))
- **`beside` place:** a small marker beside the message box, with the project's icon and name in its color, the name where there is room. Off to begin with: `/peacock show beside`. Shown in the desktop app's Code tab and the terminal's fullscreen layout. The desktop app hides it during a voice call. ([#20](https://github.com/johnpapa/peacock-claude/issues/20))
- **`cat` and `dog` backdrops:** a kitten that swishes its tail and blinks, and a Cavapoo puppy that lifts its head and wags its tail, each small at the right edge, sitting just above the message box. `medium` and `bold` frost the app's panels less, so any scene shows through them more: `/peacock backdrop cat` or `/peacock backdrop dog`. ([#40](https://github.com/johnpapa/peacock-claude/issues/40))

### Docs

- `AGENTS.md`: the rules for changing Peacock for Claude (workflow, changelog, releases, product rules), with `.claude/CLAUDE.md` pointing to it.
- README Limits: messages sent through a voice call keep the app's own look.
- README: the backdrop picture shows all six scenes as mockups of the desktop app, in light and dark mode.
- README Limits: a backdrop shows clearly only beside the frosted sidebar and conversation, which matters most for `firefly`, `bubbles`, `cat` and `dog`.

## Earlier releases

- [v0.3.2](https://github.com/johnpapa/peacock-claude/releases/tag/v0.3.2), 2026-12-20
- [v0.3.1](https://github.com/johnpapa/peacock-claude/releases/tag/v0.3.1), 2026-12-20
- [v0.3.0](https://github.com/johnpapa/peacock-claude/releases/tag/v0.3.0), 2026-12-20

Their notes are on the [releases page](https://github.com/johnpapa/peacock-claude/releases).

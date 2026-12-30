# Security

## Reporting a problem

Please report a security problem privately, not in a public issue.

1. Open the [Security tab](https://github.com/johnpapa/peacock-claude/security) of this repository.
2. Choose **Report a vulnerability**.
3. Say what you found, how to reproduce it, and which version of Peacock and Claude Code you used.

Only the maintainer sees the report. You'll get a reply there, and credit in the fix if you want it.

## Which version gets fixes

The latest version on the `main` branch. Update Peacock before reporting, in case the problem is already fixed.

## What the board's Open button does

Peacock for Claude asks the desktop app to show another of your sessions, through the app's own tool for it. It does so only when you press a row on the board, and it's the one tool of the app's it uses. While the board is open, it also asks Claude Code for its own list of your sessions, through Claude Code's `ListAgents` tool, to show those in the cloud. It reads the list and sends nothing.

## What Peacock can and can't do

Peacock reads the project's folder path, the session's status, and the folder, title and status of your other open sessions, saves its own settings on your machine, and draws colors. It also notes which tool calls each session makes, and saves one line about what the session is doing and its model. `/peacock hide details` stops that line, but not the model. When a project gets an automatic color and all twelve are taken, it checks which of your projects' folders still exist. For a run from a script, such as `claude -p`, it saves only the run's id and when it last checked in. With the board's estimated cost on, which is off to begin with, it saves that for each session. It does not read or write your files, run programs, use the network, or act on Claude's tool calls, other than calls to its own `peacock` tool. It never answers a question or a permission prompt for you. It has no dependencies. See [Privacy](docs/privacy.md#what-it-saves) for what it saves.

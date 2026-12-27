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

Peacock for Claude asks the desktop app to show another of your sessions, through the app's own tool for it. It does so only when you press a row on the board, and it's the one tool of the app's it uses.

## What Peacock can and can't do

Peacock reads the project's folder path, the session's status, and the folder, title and status of your other open sessions, saves its own settings on your machine, and draws colors. With the board's details on, which are off to begin with, it also notes which tool calls each session makes and saves one line about what the session is doing. It does not read or write your files, run programs, use the network, or act on Claude's tool calls, other than calls to its own `peacock` tool and one more: with the board's details on, a question Claude asks with one pick can be answered from a nudge in another of your sessions, with one of the answers Claude offered. It never answers a permission prompt. It has no dependencies. See [Privacy](README.md#privacy) for what it saves.

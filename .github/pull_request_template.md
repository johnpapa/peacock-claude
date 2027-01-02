<!-- What changes, and why. Link the issue: Closes #123 -->

## Checklist

<!-- Tick only what is done. If an item doesn't apply, keep it, tick it and add "N/A:" with a short reason. -->

**Code**

- [ ] Does one thing, and I read the whole diff: it does what the issue asks, handles errors and has nothing unused or needlessly complex
- [ ] Keeps working for people who already use it: saved choices and existing commands, or the break is explained above
- [ ] Follows the product rules in `AGENTS.md`, and any code or art from someone else is allowed and listed in `THIRD-PARTY-NOTICES.md`

**Tests and CI**

- [ ] Tried to break it, as `AGENTS.md` describes, with what I tried and what I found written here
- [ ] Tests added or updated, and a bug fix has a test that fails without it
- [ ] `claude plugin validate ./plugin --strict` passes, and so do the tests, run as `AGENTS.md` says
- [ ] CI passes on the latest commit

**Security, performance and accessibility**

- [ ] No secrets, new dependencies or network use, and any new file access or saved data is in `docs/privacy.md` and in `SECURITY.md`
- [ ] No needless work at startup, on each draw or in the 15-second check-in
- [ ] Readable in light and dark mode, color is never the only signal, and motion stops when reduced motion is on

**Docs**

- [ ] `CHANGELOG.md` line under **Unreleased**, with a link to its issue
- [ ] The page in `docs/` updated, and the README if it says so too
- [ ] Screenshots in the README and `docs/` updated, with alt text

**Seen and tried**

- [ ] Screenshots or a recording of any UI change are in this description: before and after, in light and dark mode
- [ ] Tried in the desktop app, and in a terminal if the change shows or runs there

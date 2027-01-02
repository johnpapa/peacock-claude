// Opening a session from its row on the board. Only the desktop app can: it has a tool of its own that shows another
// session in a pane beside this one, the one its docs describe under "Ask Claude to open another session".
// The calls themselves are in register.tsx.

// The app's own id for a session. It isn't the one the board and the hooks use.
const APP_ID = /^local_[\w-]{1,100}$/
const SAID_MAX = 160

export const appIdOf = (value: unknown): string | undefined => (typeof value === 'string' && APP_ID.test(value) ? value : undefined)

/** The app's words on one short line, without the long ids it puts in them. */
export function plainWords(value: unknown): string {
  const words = String(value ?? '')
    .replace(/\b(session )?local_[\w-]+/gi, 'the session')
    .replace(/[\s\p{C}]+/gu, ' ')
    .trim()
    .replace(/^the session/, 'The session')

  return [...words].length > SAID_MAX ? `${[...words].slice(0, SAID_MAX - 1).join('')}…` : words
}

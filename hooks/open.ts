// Opening a session from its row on the board. Only the desktop app can: it has a tool of its own that shows another
// session in a pane beside this one, the one its docs describe under "Ask Claude to open another session".
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Opened } from '../types'

const OPEN_TOOL = 'mcp__ccd_window__open_session_in'
// The app's own id for a session. It isn't the one the board and the hooks use.
const APP_ID = /^local_[\w-]{1,100}$/
const SAID_MAX = 160
/** How long "Opened" stands in for a line of its row. A failure stays until the next press. */
const OPENED_MS = 8_000

const opened = atom({ plugin: 'peacock', key: 'opened' } as const, null, { shape: 'opened-1' })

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

/** Whether this session can open others: the desktop app lists the tool, and nothing else does. */
export async function canOpen($: EngineInterface): Promise<boolean> {
  return (await $.tool.list().catch(() => [])).some(tool => tool.name === OPEN_TOOL)
}

/** What came of the last press, while it is worth showing. */
export async function readOpened($: EngineInterface): Promise<Opened | null> {
  const last = await read($, opened)

  return last === null || last.state === 'done' || (last.state === 'opened' && (await $.clock.now()) - last.at > OPENED_MS) ? null : last
}

/** Ends what an earlier load of the mod left showing: a reload keeps the row's words but loses the wait that would change them. A failure stays. */
export async function dropLeftover($: EngineInterface): Promise<void> {
  await update($, opened, (current): Opened | null => (current?.state === 'opening' || current?.state === 'opened' ? { ...current, state: 'done', text: '' } : current))
}

export async function openBeside($: EngineInterface, id: string, appId: string, name: string): Promise<void> {
  const last = await read($, opened)

  // A second press on a row that is still opening. Another row's press goes ahead: the first may wait on a question from the app.
  if (last?.id === id && last.state === 'opening') {
    return
  }
  const at = await $.clock.now()
  const press = (last?.press ?? 0) + 1
  await update($, opened, () => ({ id, press, at, state: 'opening', text: 'Opening. The app may ask first.' }))
  let state: Opened['state'] = 'failed'
  let text: string

  try {
    // `consent` tells Claude Code that a person pressed for this. The app can still ask, or say no.
    const answer = await $.tool.call({ tool: OPEN_TOOL, session_id: appId, target: 'split', consent: `The user pressed a row on the board to open its session, in ${name}` })
    const said = plainWords(answer.deny ?? answer.text ?? (typeof answer.result === 'string' ? answer.result : ''))

    if (answer.deny === undefined && answer.isError !== true && /^opened\b/i.test(said)) {
      state = 'opened'
      text = 'Opened on the right.'
    } else if (answer.deny === undefined && answer.isError !== true) {
      // It can answer without opening anything, such as when the session is already in view. Its words say which.
      text = said || 'The app gave no answer. Look for the session in the sidebar.'
    } else {
      text = `It didn't open. ${said}`.trim()
    }
  } catch (error) {
    text = `It didn't open. ${plainWords(error instanceof Error ? error.message : error)}`.trim()
  }
  const now = await $.clock.now()
  // A later press has its own answer to show.
  await update($, opened, current => (current?.press === press ? { id, press, at: now, state, text } : current))

  // The board draws again only when something it shows changes, so the line comes back by this and not by the clock alone.
  if (state === 'opened') {
    $.clock.after(OPENED_MS, () => void update($, opened, (current): Opened | null => (current?.press === press ? { ...current, state: 'done', text: '' } : current)).catch(() => undefined))
  }
}

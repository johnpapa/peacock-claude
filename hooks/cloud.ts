// Sessions that don't run on this computer: in the cloud, or on another computer through Remote Control. Claude Code keeps
// no file for them here. It has a list of its own, the one behind /list-agents, and holds them in it while this session is
// connected to Remote Control. The board asks Claude Code for that list. Peacock for Claude itself sends nothing.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Away, AwayList } from '../types'
import { hideLogins } from './doing'

const LIST_TOOL = 'ListAgents'
export const CLOUD = 'Cloud'
export const OTHER_COMPUTER = 'Another computer'
/** How often at most the list is asked for. Claude Code fetches it from Anthropic, so not at every check-in. */
export const AWAY_MS = 60_000
/** More rows than this are left out, the idle ones first. */
export const AWAY_MAX = 30
const NAME_MAX = 80
const STATES: Record<string, Away['status']> = { busy: 'busy', working: 'busy', running: 'busy', idle: 'idle', waiting: 'waiting', blocked: 'waiting' }
// A row of the list as Claude Code prints it: "  Fix login [26c797]  ·  cloud  ·  idle".
const PRINTED = /^\s+(.*\S)\s+\[([0-9a-f]{4,16})\]\s+·\s+([^·]*[^·\s])\s+·\s+([a-z]+)\b/i

const away = atom({ plugin: 'peacock', key: 'away' } as const, { rows: [], canList: false }, { shape: 'away-1' })

const whereOf = (type: unknown): Away['where'] | undefined => (typeof type !== 'string' ? undefined : /cloud/i.test(type) ? CLOUD : /remote control/i.test(type) ? OTHER_COMPUTER : undefined)

function rowOf(name: unknown, ref: unknown, type: unknown, status: unknown): Away | undefined {
  const where = whereOf(type)
  // Only a status of its own: a word such as "constructor" is none.
  const state = typeof status === 'string' && Object.hasOwn(STATES, status.toLowerCase()) ? STATES[status.toLowerCase()] : undefined
  const words = typeof name === 'string' ? hideLogins(name.replace(/[\s\p{C}]+/gu, ' ').trim()) : ''

  // One that is offline isn't running, and a status this version doesn't know could be anything: neither is listed.
  if (where === undefined || state === undefined || typeof ref !== 'string' || ref === '') {
    return undefined
  }

  return { id: ref.slice(0, 40), name: [...(words === '' ? 'Untitled session' : words)].slice(0, NAME_MAX).join(''), where, status: state }
}

/** The sessions beyond this computer in what the tool answered. Its shape isn't in the docs, so anything else is none. */
export function awayIn(answer: unknown): Away[] {
  const found = new Map<string, Away>()
  const add = (row: Away | undefined): void => {
    if (row !== undefined && !found.has(row.id)) {
      found.set(row.id, row)
    }
  }
  const { result, text } = (typeof answer === 'object' && answer !== null ? answer : {}) as { result?: unknown; text?: unknown }
  const sections = typeof result === 'object' && result !== null ? (result as { sections?: unknown }).sections : undefined

  for (const section of Array.isArray(sections) ? sections : []) {
    const rows = typeof section === 'object' && section !== null ? (section as { rows?: unknown }).rows : undefined

    for (const row of Array.isArray(rows) ? rows : []) {
      if (typeof row === 'object' && row !== null) {
        const { name, ref, type, status } = row as Record<string, unknown>
        add(rowOf(name, ref, type, status))
      }
    }
  }
  // An answer with no rows of its own still has the printed list.
  if (found.size === 0) {
    const printed = typeof text === 'string' ? text : typeof result === 'string' ? result : ''

    for (const line of printed.slice(0, 100_000).split('\n')) {
      const match = PRINTED.exec(line)
      add(match === null ? undefined : rowOf(match[1], match[2], match[3], match[4]))
    }
  }
  const order = { waiting: 0, busy: 1, idle: 2 }

  // The ones to act on first, so they are the last to be left out. Among equals, Claude Code's own order: newest first.
  return [...found.values()].sort((a, b) => order[a.status] - order[b.status]).slice(0, AWAY_MAX)
}

export function readAway($: EngineInterface): Promise<AwayList> {
  return read($, away)
}

let askedAt = -Infinity
let isAsking = false

/** Forget when the list was last asked for. For a new session, and for tests. */
export function resetAway(): void {
  askedAt = -Infinity
  isAsking = false
}

/** Ask Claude Code for its list, unless it was asked a moment ago. Never throws, and a session without the tool asks nothing. */
export async function lookAway($: EngineInterface): Promise<void> {
  const now = await $.clock.now()

  // A clock set back would otherwise stop it asking for good.
  if (isAsking || (now >= askedAt && now - askedAt < AWAY_MS)) {
    return
  }
  isAsking = true
  askedAt = now
  let next: AwayList = { rows: [], canList: false }

  try {
    if ((await $.tool.list()).some(tool => tool.name === LIST_TOOL)) {
      const answer = await $.tool.call({ tool: LIST_TOOL })

      // Refused, as by a permission rule: the same as a session that can't list.
      if (answer.deny === undefined && answer.isError !== true) {
        next = { rows: awayIn(answer), canList: true }
      }
    }
  } catch {
    // Listed as none. The next look asks again.
  } finally {
    isAsking = false
  }
  const told = JSON.stringify(next)

  if (told !== JSON.stringify(await read($, away).catch(() => undefined))) {
    await update($, away, () => next).catch(() => undefined)
  }
}

/**
 * The rows that show before "Show more": the first few, the board's own session wherever it is, and at least one from
 * beyond this computer when there is one, in place of the last of the others. They keep their order.
 */
export function firstFew<T>(rows: T[], ownAt: number, max: number, isAway: (row: T) => boolean): T[] {
  const kept = new Set(rows.map((_, at) => at).filter(at => at === ownAt || at < (ownAt < max ? max : max - 1)))
  const awayAt = rows.findIndex(isAway)
  if (awayAt >= 0 && ![...kept].some(at => isAway(rows[at] as T))) {
    const last = [...kept].filter(at => at !== ownAt).at(-1)
    if (last !== undefined && kept.size > 1) {
      kept.delete(last)
    }
    kept.add(awayAt)
  }

  return rows.filter((_, at) => kept.has(at))
}

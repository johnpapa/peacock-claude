export type Status = {
  status: 'busy' | 'waiting' | 'idle'
  waitingFor?: string
  /** When the session entered this status, in milliseconds. Missing on a line an earlier version saved. */
  since?: number
}

/** How one project looks: every session in the same folder shares it. */
export type Look = {
  name: string
  root: string
  color: string
  glyph: string
  /** Set when the person has chosen no color for the project and automatic looks are off: it is drawn in no color. */
  isPlain?: true
  /** Set on a plain project whose icon the person chose: the icon shows, in the app's own text color. */
  hasIcon?: true
}

/** One session's line on the board, kept in the store so other sessions read it. */
export type Row = Look & Status & { id: string; at: number }

/** TEST ONLY, the pet's bubble: one session's open question, kept in the store while it waits so another session can show it. */
export type Ask = {
  /** The call's id, so an answer can't land on a later question. */
  id: string
  /** The session that asked. */
  from: string
  name: string
  color?: string
  question: string
  options: string[]
  /** Whether a press on an option can answer it: one question, one pick. */
  canAnswer: boolean
  at: number
}

declare module 'claude-code' {
  interface PluginState {
    peacock: {
      look: Shaped<Look | null>
      status: Shaped<Status>
      rows: Shaped<Row[]>
      /** What the board and the band count from: the last check-in that changed a time on show. */
      now: Shaped<number>
      /** TEST ONLY, the pet's bubble: the other sessions' open questions on show here. */
      asks: Shaped<Ask[]>
    }
  }
}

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

/** What a session is doing now, saved only while the person has session activity on. */
export type Doing = {
  /** The whole line, ready to draw, such as "Editing notes.md" or "Step 4 of 7: Fixing the tests". */
  text: string
  /** Set while a question of Claude's waits for the person. */
  question?: {
    /** The id of the call that asks it. */
    id: string
    text: string
    /** The answers offered, in order. */
    options: string[]
    /** Set when more than one answer can be picked. */
    multi?: true
    /** How many more questions the same dialog asks after this one. */
    more?: number
  }
}

/**
 * One session's line on the board, kept in the store so other sessions read it. `canTell` is set by every version that can
 * save `doing`, on or off, so a session still running an older one can be told apart.
 */
export type Row = Look & Status & { id: string; at: number; canTell?: true; doing?: Doing }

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

/** What came of the last press of a row's open button. In memory only: never saved. */
export type Opened = {
  /** The row's session. */
  id: string
  /** Counts the presses, so a slow answer can't replace a later one's. */
  press: number
  at: number
  state: 'opening' | 'opened' | 'failed'
  text: string
}

declare module 'claude-code' {
  interface PluginState {
    peacock: {
      look: Shaped<Look | null>
      status: Shaped<Status>
      opened: Shaped<Opened | null>
      rows: Shaped<Row[]>
      /** What the board and the band count from: the last check-in that changed a time on show. */
      now: Shaped<number>
      /** TEST ONLY, the pet's bubble: the other sessions' open questions on show here. */
      asks: Shaped<Ask[]>
    }
  }
}

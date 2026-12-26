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

/** What came of the last press of a row's open button. In memory only: never saved. */
export type Opened = {
  /** The row's session. */
  id: string
  /** Counts the presses, so a slow answer can't replace a later one's. */
  press: number
  at: number
  /** `done` is an `opened` whose words have had their time. */
  state: 'opening' | 'opened' | 'failed' | 'done'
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
    }
  }
}

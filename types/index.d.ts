export type Status = {
  status: 'busy' | 'waiting' | 'idle'
  waitingFor?: string
}

/** How one project looks: every session in the same folder shares it. */
export type Look = { name: string; root: string; color: string; glyph: string }

/** One session's line on the board, kept in the store so other sessions read it. */
export type Row = Look & Status & { id: string; at: number }

declare module 'claude-code' {
  interface PluginState {
    peacock: {
      look: Shaped<Look | null>
      status: Shaped<Status>
      rows: Shaped<Row[]>
    }
  }
}

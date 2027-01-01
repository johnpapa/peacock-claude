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
  /** Set for someone who started when every project began in blue, while they have chosen nothing for the project: it stays blue. */
  isStart?: true
}

/** What a session is doing now, saved only while the person has the board's details on. */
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
 * `model` is empty when Claude Code doesn't tell it, and missing only from a version that can't save it.
 */
export type Row = Look & Status & { id: string; at: number; canTell?: true; doing?: Doing; model?: string }

/** Another session that waits on the person, as the card above the message box shows it. Kept in this session only, never saved. */
export type Ask = {
  /** Tells one nudge from another: the session, and the question or the moment it began to wait. */
  key: string
  /** The session that waits. */
  from: string
  /** What Hide remembers: when it began to wait, and its question's id. Null when it asks none, missing when it can't be told. */
  wait: { since?: number; question?: string | null }
  name: string
  /** The session's title, where it has one. */
  title?: string
  /** Its project's color. Missing when it has none. */
  color?: string
  /** The pet of the project this nudge shows in, where it has one and pets are on: your own pet tells you. */
  pet?: string
  /** That project's color, for the pet. Missing when it has none. */
  petColor?: string
  /** A question of Claude's with its answers, anything else it waits for, or a reply that is finished. */
  kind: 'question' | 'waiting'
  /** The session's own line, such as "Asks to run a command". */
  text: string
  question?: NonNullable<Doing['question']>
  /** When it began to wait. */
  since?: number
  /** The desktop app's id for the session, which opening it takes. */
  appId?: string
}

/** A session that doesn't run on this computer, from Claude Code's own list. In memory only: never saved. */
export type Away = {
  /** Claude Code's short name for it in that list. */
  id: string
  name: string
  where: 'Cloud' | 'Another computer'
  status: 'busy' | 'idle' | 'waiting'
}

/** `canList` is false where Claude Code has no such list to ask for, or refused. */
export type AwayList = { rows: Away[]; canList: boolean }

/** What came of the last press of a row's open button. In memory only: never saved. */
export type Opened = {
  /** The row's session. */
  id: string
  /** Counts the presses, so a slow answer can't replace a later one's. */
  press: number
  at: number
  /** `done` has nothing more to show: an `opened` whose words have had their time, or one a reload of the mod cut short. */
  state: 'opening' | 'opened' | 'failed' | 'done'
  text: string
}

/** What was typed in the color list's box and not used yet: no color it knows, or one that nearly disappears in a mode. */
export type Tried = {
  text: string
  hard?: { color: string; mode: 'light' | 'dark'; near: string }
}

declare module 'claude-code' {
  interface PluginState {
    peacock: {
      look: Shaped<Look | null>
      /** In memory only: never saved. */
      tried: Shaped<Tried | null>
      status: Shaped<Status>
      opened: Shaped<Opened | null>
      rows: Shaped<Row[]>
      /** The sessions in the cloud and on other computers, while the board is open. In memory only: never saved. */
      away: Shaped<AwayList>
      /** What the board shows of Claude Code's own list of sessions, as one string. In memory only: never saved. */
      openList: Shaped<string>
      /** What the board and the band count from: the last check-in that changed a time on show. */
      now: Shaped<number>
      /** The other sessions that wait on the person, for the card above the message box. */
      asks: Shaped<Ask[]>
      /** Whether the person has sent a message in this session. A new one shows no card before that. */
      spoken: Shaped<boolean>
      /** What the person folded on this session's board, whether every idle row shows, and whether
       *  the part for other apps is open. In memory only: never saved. */
      view: Shaped<{ folded: string[]; isAllIdle: boolean; isElsewhereOpen: boolean }>
    }
  }
}

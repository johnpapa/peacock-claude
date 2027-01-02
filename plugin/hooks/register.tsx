import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Ask, Away, AwayList, Look, Opened, Row, Status, Tried } from '../types'
import { closest, COLORS, colorWord, DEFAULT_PLACES, contrast, elapsedText, elapsedWords, modelName, PAGES, PLACES, SHADES, UNSAVED_PLACES, autoLook, freeColor, goneIn, inReply, isVersionFrom, nameOf, nearest, own, parseColor, parseGlyph, placeOf, savedGlyph, linkShades, shadesOf, statusText, surpriseColor, tone, typedColor } from './identity'
import type { Place } from './identity'
import { Activity, hideLogins, oneLine, readDoing } from './doing'
import { makeColors } from './make-colors.js'
import { appIdOf, plainWords } from './open'
import { AWAY_MS, awayIn, CLOUD, firstFew } from './cloud'
import { foldArrow, hook, HOOK_CORNER, HOOK_STEM, HOOK_WIDTH, markSvg, STEM_LINES, swatchSvg, tileSvg } from './marks'
import { ROOM_PAD, columnWidth, PETS, PET_EDGE, PET_WIDTH, PLAIN_PET, CALL_STAY_S, CALL_WAIT_S, PSST_WIDTH, NUDGE_PET, petNudgeSvg, psstSvg, petLabel, petSvg, DEFAULT_STRENGTH, glassOf, SCENES, STRENGTHS, isPet, isScene, isStrength, parseSceneName, sceneName, sceneSvg } from './backdrop'
import type { Pet, Scene, Scenery, Spot, Strength } from './backdrop'

const BOARD = 'peacock-board'
const PICKER = 'peacock-colors'
// How many characters wide a color in the terminal's grid is: a terminal's lines are about two characters tall.
const SHADE_WIDTH = 2
// The colors in one row of the grid, and the most and least points one of them takes in the app, the space around it included.
const SHADES_ACROSS = 12
const SHADE_MOST = 26
const SHADE_LEAST = 14
// The most points to count on in one of the columns the app gives a panel's width in. How wide one is follows the person's
// text size, and can't be worked out in a narrow chat, so this is on the small side: a row of the grid has to fit.
const PANEL_COLUMN = 6
// The small square in front of a color's name in the app, in points.
const SWATCH = 14
// The first word of every command, for guessing what a mistyped one meant.
const WORDS = ['help', 'status', 'color', 'pick', 'surprise', 'icon', 'auto', 'show', 'hide', 'backdrop', 'pet', 'favorites', 'favorite', 'board', 'ask', 'pause', 'resume', 'reset', 'clear']
// A single letter in place of a whole command. Only these five have one.
const LETTERS: Record<string, string> = { b: 'board', s: 'status', c: 'color', h: 'help', f: 'favorites' }
const BEAT_MS = 15_000
// How often a session looks whether the board's details were turned on or off in another one. It reads one saved value.
const PEEK_MS = 3_000
// The app draws a heading in a chosen color only when it stands out about this much from the page.
// Worked out by trying colors: the app does not publish the number.
const HEADING_BAR = 4.6
// A bright orange-red (#ff3d00) on the dark page measured 4.6 and was not drawn, so the dark side is held to a lighter gray.
const HEADING_ON = PAGES
// Over a backdrop the app draws a heading or a tool row in its own text color, and says nothing, unless a solid color is
// under the words. The app insets such rows by about 4 points of its own; padding 0 takes that away, so they start that much
// further left (seen in the desktop app, 2026-12-27).
const SOLID = { backgroundColor: 'bg-assistant-message', padding: 0 } as const
const STALE_MS = 60_000
// The bar a line the mod draws itself must clear on both pages: it can't follow the mode, so it takes one color for both.
const DRAWN_BAR = 3
// The bar for a project's name where one color has to do for both modes: a terminal, VS Code or a phone. A little lower, so
// that every built-in color is drawn exactly: the lowest is indigo at 2.71, on a dark page counted lighter than the app's own.
const NAME_BAR = 2.7

// The color for a line the mod draws itself: the color as chosen when it reads on both pages, else the
// design system's nearest shade of the same hue that does, else none (the app's own text color).
function readableBoth(c: string, bar = DRAWN_BAR): string | undefined {
  const reads = (v: string) => contrast(v, HEADING_ON.light) >= bar && contrast(v, HEADING_ON.dark) >= bar

  if (reads(c)) return c

  try {
    const light = makeColors({ label: 'shade', roles: { pro: c } }).theme.inputs.light as Record<string, string> | undefined

    return ['role-pro-450', 'role-pro-400', 'role-pro-500'].map(key => light?.[key]).find((v): v is string => v !== undefined && reads(v))
  } catch {
    return undefined
  }
}

// The color whose shades the app's links have now, one for each mode: this project's, while the accent place is on.
let linked: string | undefined
// How many times the look was sent.
let paints = 0

type Drawing = Parameters<EngineInterface['ui']['resolve']>[0]

/**
 * Words on one line in a project's color, readable in light and in dark mode. Where the app's links have that color, the words
 * take it from them by name, and the app follows the mode. Any other color is laid over the same words in the app's text
 * color: see shadesOf. Only the desktop app is known to lay one over the other, so elsewhere it is one color for both.
 */
function inColor($: EngineInterface, e: Drawing, color: string, words: string, style: { bold?: boolean; size?: 'footnote' } = {}) {
  const { Box, Text } = $.ui.resolve(e)
  const line = (ink: string | undefined) => (
    <Text {...style} color={ink} wrap="truncate-end">
      {words}
    </Text>
  )

  if (e.surface !== 'desktop') {
    return line(readableBoth(color, NAME_BAR))
  }

  if (color === linked) {
    return line('suggestion')
  }

  // The first takes no room, so the second lands on it. Its words start at its top: the app would center them on no height,
  // half a line too high. Not position="absolute": a button can't hold that.
  return (
    <Box flexDirection="column" gap={0} flexShrink={1} minWidth={0}>
      <Box height={0} alignItems="flex-start" flexShrink={0} minWidth={0} overflow="visible">
        {line('text')}
      </Box>
      {line(shadesOf(color).over)}
    </Box>
  )
}

// Every command, grouped: shown by /peacock help, by /peacock on its own, and for a word Peacock doesn't know.
// A command's output is drawn as markdown, so each group is a bold title over a list, the command in code type.
// Each next word and what it does, in a few words: the rows the prompt box offers.
const NEXT: Record<string, string> = {
  help: 'list every command',
  status: 'what is set right now',
  color: 'set the color, such as /peacock color blue, or choose from a grid',
  pick: 'choose any color from a grid',
  surprise: 'a random color',
  icon: 'set the icon',
  auto: 'a color for every project, without asking',
  show: 'turn a place on, or list the places',
  hide: 'turn a place off',
  backdrop: 'the scene and strength behind the chat',
  pet: 'a pet beside the message box',
  favorites: 'list your saved colors',
  favorite: 'use, save or remove a saved color',
  board: 'every open session, and what each one is doing',
  ask: 'let Claude run Peacock for Claude when you ask in plain words',
  pause: 'no Peacock colors anywhere',
  resume: 'bring the colors back',
  reset: 'only the places it starts with, and no backdrop or pet here',
  clear: "forget this project's color, icon, backdrop and pet",
}

// A backdrop's strengths in words, with the one a new backdrop has marked.
const LEVELS = Object.keys(STRENGTHS).map(level => (level === DEFAULT_STRENGTH ? `${level} (default)` : level)).join(', ')

const GROUPS: [string, [string, string][]][] = [
  ['Color', [
    ['/peacock color <name or hex>', `set the color: ${Object.keys(COLORS).join(', ')}, or any hex, with or without the #, such as b5179e. By itself, it opens the grid`],
    ['/peacock <name or hex>', 'the same, shorter, such as /peacock blue'],
    ['/peacock pick', 'open a grid of 84 colors and click one, or type any other'],
    ['/peacock surprise', 'a random color; run it again for another'],
    ['/peacock auto on', 'give every project a color and icon without asking. Each gets a color no other has, while there are any left'],
    ['/peacock auto off', 'only the projects you set have a color'],
  ]],
  ['Icon', [
    ['/peacock icon <character>', 'set the icon, such as /peacock icon ★'],
    ['/peacock icon reset', 'drop the icon you chose and keep the color'],
  ]],
  ['Where the color shows', [
    ['/peacock show', 'list the places and which are on'],
    ['/peacock show <place>', 'turn a place on, such as /peacock show messages'],
    ['/peacock hide <place>', 'turn a place off, such as /peacock hide band'],
  ]],
  ['Places', Object.entries(PLACES).map(([place, what]): [string, string] => [place, what])],
  ['Backdrop', [
    ['/peacock backdrop', 'the scene and strength this project uses, and the choices'],
    ['/peacock backdrop <scene> [level]', `pick the scene and turn the backdrop on: ${Object.keys(SCENES).join(', ')}. The level is how strong it draws, such as /peacock backdrop bubbles bold: ${LEVELS}`],
    ['/peacock hide backdrop', 'turn it off'],
  ]],
  ['Pet', [
    ['/peacock pet', 'the pet this project has, and the choices'],
    ['/peacock pet <pet>', `pick a pet and show it, on any backdrop or none: ${Object.keys(PETS).join(', ')}`],
    ['/peacock hide pet', 'hide it; /peacock show pet brings it back'],
  ]],
  ['Favorites', [
    ['/peacock favorites', 'list your saved colors'],
    ['/peacock favorite save <name>', 'save the current color under a name'],
    ['/peacock favorite <name>', 'use a saved color in this project'],
    ['/peacock favorite remove <name>', 'delete a saved color'],
  ]],
  ['Ask Claude', [
    ['/peacock ask on', 'let Claude run these for you when you name Peacock, such as "make Peacock teal with a rocket icon"'],
    ['/peacock ask off', 'Claude has to ask you to turn it back on first'],
    ['/peacock ask', 'whether it is on'],
  ]],
  ['Board and help', [
    ['/peacock board', 'open the board of every open session'],
    ['/peacock show activity', 'on the board, say what each working session is doing and what each waiting one asks'],
    ['/peacock hide activity', 'stop that, and delete what was saved for it'],
    ['/peacock status', 'what is set right now: this project\'s color and icon, whether Peacock is paused, and which places are on'],
    ['/peacock', 'this project\'s icon and color, and this list'],
    ['/peacock help', 'this list'],
  ]],
  ['Undo', [
    ['/peacock pause', 'no Peacock colors anywhere: Claude looks as it did before Peacock, in every project. Your choices are kept'],
    ['/peacock resume', 'bring the colors back'],
    ['/peacock reset', 'go back to how it starts: only the accent, band, icon and border places on, in every project, and this project\'s backdrop and pet forgotten. Colors, icons and favorites are kept'],
    ['/peacock clear', 'forget everything you set for this project: its color, icon, backdrop and pet. The project has no color again, or its automatic one if /peacock auto is on'],
    ['/peacock clear all', 'delete everything Peacock has saved, in every project: colors, icons, backdrops, pets, places and favorites. Every project has an automatic color, as on a new install; this cannot be undone'],
  ]],
]

// The command a first word stands for. A shortcut letter is its whole command, in either case: a phone writes /peacock B.
// A command that is also a place's name works in the plural too: /peacock icons ★ is /peacock icon ★.
function commandOf(typed: string): string {
  const letter = typed.toLowerCase()

  if (own(LETTERS, letter)) {
    return LETTERS[letter]!
  }
  const place = placeOf(typed)

  return place !== undefined && own(NEXT, place) ? place : typed
}

// The commands offered for what is typed so far, with the one its letter stands for first.
const withLetter = (part: string, offered: string[]): string[] =>
  own(LETTERS, part) ? [LETTERS[part]!, ...offered.filter(word => word !== LETTERS[part])] : offered

// What a new install starts with, marked beside its command in the help. Each place says whether it starts on or off.
const STARTS = ['/peacock auto on', '/peacock hide backdrop', '/peacock hide pet', '/peacock ask on', '/peacock show activity']
const startOf = (command: string): string =>
  own(PLACES, command) ? ` (${DEFAULT_PLACES.includes(command as Place) ? 'on' : 'off'} by default)` : STARTS.includes(command) ? ' (default)' : ''

// The shortcut letter of a command, in the command's own row of the help.
const letterOf = (command: string): string => {
  const letter = Object.keys(LETTERS).find(key => command === `/peacock ${LETTERS[key]}` || command.startsWith(`/peacock ${LETTERS[key]} <`))

  return letter === undefined ? '' : ` or \`${letter}\``
}

const NOTES: Record<string, string> = { Places: 'A place is a part of the app that can take the project\'s color.' }

const HELP = 'Default means how a new install starts. A single letter is a shortcut: `/peacock b` is `/peacock board`.\n\n' + GROUPS.map(([title, rows]) => `**${title}**\n\n${NOTES[title] === undefined ? '' : `${NOTES[title]}\n\n`}${rows.map(([command, does]) => `- \`${command}\`${letterOf(command)}${startOf(command)}: ${does}`).join('\n')}`).join('\n\n')

const look = atom({ plugin: 'peacock', key: 'look' } as const, null, { shape: 'look-1' })
const status = atom({ plugin: 'peacock', key: 'status' } as const, { status: 'idle' }, { shape: 'status-1' })
const rows = atom({ plugin: 'peacock', key: 'rows' } as const, [], { shape: 'rows-1' })
// What the board shows of Claude Code's own list of sessions, as one string, so the board draws again when it changes.
const openList = atom({ plugin: 'peacock', key: 'openList' } as const, '', { shape: 'open-list-1' })
// Written at a check-in when a time on show has changed, so whatever shows it draws again.
const checkedAt = atom({ plugin: 'peacock', key: 'now' } as const, 0, { shape: 'now-1' })

// ---- The card above the message box: another session that waits on the person speaks up here, with its project's pet.
// It has its own on and off. It is drawn from what the sessions already save for the board: what each needs in full while the
// board's details are on, and otherwise only that it needs an answer or a permission.
const asks = atom({ plugin: 'peacock', key: 'asks' } as const, [], { shape: 'asks-3' })
// The last pick in the color list. Picks run one after another, and one that a newer click replaced is passed over.
let picking: Promise<void> = Promise.resolve()
let picks = 0

// What the color list has to say about what was last typed in it, and whether it is asking for a favorite's name.
const tried = atom({ plugin: 'peacock', key: 'tried' } as const, null, { shape: 'tried-1' })
const spoken = atom({ plugin: 'peacock', key: 'spoken' } as const, false, { shape: 'spoken-1' })
// How often a session looks for others that wait. The store can't tell it, so it asks.
const ASK_MS = 3_000
// What the person hid here, by the session that waits. Gone when this session ends, or once that one is seen to work, rest or
// wait anew. One that can't be seen for a while, as after the computer slept, is still hidden when it is back.
const hidden = new Map<string, Ask['wait']>()

// Whether two looks at a session saw it wait for the same thing. What it asks counts where both looks could tell.
const isSameWait = (a: Ask['wait'], b: Ask['wait']): boolean =>
  a.question !== undefined && b.question !== undefined && (a.question !== null || b.question !== null) ? a.question === b.question : a.since === b.since

// Opening a session beside this one, and the list of sessions beyond this computer. They are here, not in open.ts and
// cloud.ts, because the plugin directory reads a mod's calls only where `$` is given to functions of this same file.
const OPEN_TOOL = 'mcp__ccd_window__open_session_in'
const LIST_TOOL = 'ListAgents'
/** How long "Opened" stands in for a line of its row. A failure stays until the next press. */
const OPENED_MS = 8_000

const opened = atom({ plugin: 'peacock', key: 'opened' } as const, null, { shape: 'opened-1' })

const away = atom({ plugin: 'peacock', key: 'away' } as const, { rows: [], canList: false }, { shape: 'away-1' })

/** Whether this session can open others: the desktop app lists the tool, and nothing else does. */
async function canOpen($: EngineInterface): Promise<boolean> {
  return (await $.tool.list().catch(() => [])).some(tool => tool.name === OPEN_TOOL)
}

/** What came of the last press, while it is worth showing. */
async function readOpened($: EngineInterface): Promise<Opened | null> {
  const last = await read($, opened)

  return last === null || last.state === 'done' || (last.state === 'opened' && (await $.clock.now()) - last.at > OPENED_MS) ? null : last
}

/** Ends what an earlier load of the mod left showing: a reload keeps the row's words but loses the wait that would change them. A failure stays. */
async function dropLeftover($: EngineInterface): Promise<void> {
  await update($, opened, (current): Opened | null => (current?.state === 'opening' || current?.state === 'opened' ? { ...current, state: 'done', text: '' } : current))
}

async function openBeside($: EngineInterface, id: string, appId: string, name: string): Promise<void> {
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

function readAway($: EngineInterface): Promise<AwayList> {
  return read($, away)
}

let askedAt = -Infinity
let isAsking = false

/** Forget when the list was last asked for. For a new session, and for tests. */
function resetAway(): void {
  askedAt = -Infinity
  isAsking = false
}

/** Ask Claude Code for its list, unless it was asked a moment ago. Never throws, and a session without the tool asks nothing. */
async function lookAway($: EngineInterface): Promise<void> {
  const now = await $.clock.now()

  // A clock set back would otherwise stop it asking for good.
  if (isAsking || (now >= askedAt && now - askedAt < AWAY_MS)) {
    return
  }
  isAsking = true
  askedAt = now
  let found: AwayList = { rows: [], canList: false }

  try {
    if ((await $.tool.list()).some(tool => tool.name === LIST_TOOL)) {
      const answer = await $.tool.call({ tool: LIST_TOOL })

      // Refused, as by a permission rule: the same as a session that can't list.
      if (answer.deny === undefined && answer.isError !== true) {
        found = { rows: awayIn(answer), canList: true }
      }
    }
  } catch {
    // Listed as none. The next look asks again.
  } finally {
    isAsking = false
  }
  const told = JSON.stringify(found)

  if (told !== JSON.stringify(await read($, away).catch(() => undefined))) {
    await update($, away, () => found).catch(() => undefined)
  }
}

// Reads the other sessions' lines from the store, and draws again when who waits has changed.
async function watchAsks($: EngineInterface): Promise<void> {
  const found: Ask[] = []
  const was = await read($, asks)

  if (sessionId !== '' && (await readPlaces($)).includes('nudges')) {
    const now = await $.clock.now()
    const isDetailed = await hasDetails($)
    let labels: Awaited<ReturnType<typeof readListed>> | undefined
    // The pet on a nudge is this project's own, in this project's color: your pet tells you that others need you.
    // With no pet here, or pets hidden, a nudge has no animal and no "psst!".
    const mine = (await savedPlaces($)).includes('pet') ? await $.store.get(`session:${sessionId}`) : undefined
    const pet = isRow(mine) && typeof mine.root === 'string' ? await readPet($, mine.root).catch(() => undefined) : undefined
    const petColor = isRow(mine) && mine.isPlain !== true && typeof mine.color === 'string' && parseColor(mine.color) !== undefined ? mine.color : undefined

    for (const key of await $.store.keys()) {
      const row = key.startsWith('session:') ? await $.store.get(key) : undefined

      // One whose session stopped checking in was left by a crash.
      if (!isRow(row) || row.id === sessionId || !(Math.abs(now - row.at) <= STALE_MS) || typeof row.name !== 'string') {
        continue
      }
      const doing = isDetailed ? readDoing(row.doing) : undefined

      if (row.status !== 'waiting') {
        hidden.delete(row.id)
      }
      // Only what the board lists under "Needs you": a session that waits. One that has only finished doesn't nudge. One whose
      // question is on its way isn't told of twice.
      if (row.status !== 'waiting' || (isDetailed && doing === undefined && row.canTell === true)) {
        continue
      }
      const question = doing?.question
      const wait: Ask['wait'] = {
        ...(typeof row.since === 'number' ? { since: row.since } : {}),
        ...(doing === undefined ? {} : { question: question?.id ?? null }),
      }
      const hid = hidden.get(row.id)

      if (hid !== undefined && isSameWait(hid, wait)) {
        // What it asks may be told only now, with the board's activity turned on.
        hidden.set(row.id, { ...hid, ...wait })
        continue
      }
      hidden.delete(row.id)
      labels ??= await readListed($).catch(() => new Map())
      const { title, started, appId } = labels.get(row.id) ?? {}
      const label = title === undefined || title === '' ? started : title
      const hasColor = row.isPlain !== true && typeof row.color === 'string' && parseColor(row.color) !== undefined

      found.push({
        key: `${row.id} ${question?.id ?? `${row.status} ${row.since ?? ''}`}`,
        from: row.id,
        wait,
        name: oneLine(row.name, 60),
        ...(label === undefined ? {} : { title: label }),
        ...(hasColor ? { color: row.color } : {}),
        ...(pet === undefined ? {} : { pet, ...(petColor === undefined ? {} : { petColor }) }),
        kind: question !== undefined ? 'question' : 'waiting',
        text: doing?.text ?? oneLine(capital(statusText(row))),
        ...(question === undefined ? {} : { question }),
        ...(typeof row.since === 'number' ? { since: row.since } : {}),
        ...(appId === undefined ? {} : { appId }),
      })
    }
  }
  // The longest wait first.
  found.sort((a, b) => (a.since ?? Infinity) - (b.since ?? Infinity) || a.from.localeCompare(b.from))

  if (found.length < 2) {
    isStackOpen = false
  }
  // A pet that has called out long enough rests, and a card that is gone is forgotten.
  const shownNow = new Set(found.map(ask => ask.key))
  const at = await $.clock.now()
  let hasSettled = false
  for (const [key, since] of called) {
    if (!shownNow.has(key)) {
      called.delete(key)
    } else if (typeof since === 'number' && !(at - since >= 0 && at - since < CALL_MS)) {
      called.set(key, 'settled')
      hasSettled = true
    }
  }
  if (JSON.stringify(was) !== JSON.stringify(found)) {
    await update($, asks, () => found)
  } else if (hasSettled) {
    await $.ui.invalidate('ui.render')
  }
}

// A press on the card. It acts only on what is still on show: anything else does nothing.
async function pressNudge($: EngineInterface, key: string, press: 'open' | 'hide' | 'stack' | 'hide-all'): Promise<void> {
  if (press === 'stack') {
    isStackOpen = !isStackOpen
    await $.ui.invalidate('ui.render')

    return
  }
  if (press === 'hide-all') {
    const all = await read($, asks)

    for (const one of all) {
      hidden.set(one.from, one.wait)
    }
    if (all.length > 0) {
      $.ui.toast(all.length === 1 ? `Hidden here. ${all[0]!.name} is still waiting for you.` : `Hidden here. ${all.length} sessions are still waiting for you.`)
    }
    await watchAsks($)
    await $.ui.invalidate('ui.render')

    return
  }
  const ask = (await read($, asks)).find(one => one.key === key)

  if (ask === undefined) {
    return
  }
  if (press === 'open') {
    if (ask.appId !== undefined) {
      await openBeside($, ask.from, ask.appId, ask.name)
      const came = await readOpened($)
      $.ui.toast(came?.id === ask.from ? `${ask.name}: ${came.text}` : `${ask.name}: opening on the right.`)
    }

    return
  }
  hidden.set(ask.from, ask.wait)
  $.ui.toast(`Hidden here. ${ask.name} is still waiting for you.`)
  await watchAsks($)
  await $.ui.invalidate('ui.render')
}

// When each card on show was first drawn here, or 'settled' once its pet has called out and rests.
const called = new Map<string, number | 'settled'>()
// How long a nudge calls out for: the quiet wait, then the word's stay. The mod draws each part when it begins, so the
// movement never waits inside a drawing, where a redraw of the band would start the wait over.
const CALL_WAIT_MS = CALL_WAIT_S * 1_000
const CALL_MS = (CALL_WAIT_S + CALL_STAY_S) * 1_000
// The color the word is said in for a session with no color: quiet, and readable in light and dark.
const PLAIN_WORD = '#8f8f8a'
// The room the line for them all needs besides its words, and the room the word a pet says takes, in cells.
const COUNT_ROOM = 16
// The room a session's second line needs besides its words, how wide a letter of the app's font is, and the least room
// worth giving a project's name: the dot and five letters or so. All in cells.
const ROW_ROOM = 9
const LETTER = 0.85
const NAME_LEAST = 7
const PSST_ROOM = 7

// The room the arrow of the line for them all has, in cells.
const NUDGE_ARROW_ROOM = 3
// How large a pet is beside its "psst!", in points: as tall as a line of words.
const PET_HEIGHT = 20
// Whether the line that stands for several waiting sessions is open, showing each of them. Closed at first, so
// however many wait, the nudges are one line until the person asks for more.
let isStackOpen = false
// The look, kept easy to change while it is being chosen. Two lines a session puts the project after what it needs;
// three gives the project a line of its own, as on the board. Without an X on each, only the line for them all hides.
// How much sooner the project's name gives way than what the session needs, where a line is too narrow for both.
const NAME_GIVES = 50
const NUDGE_LINES: 2 | 3 = 2
const HAS_OWN_HIDE: boolean = true
// How many sessions an opened line shows. The rest are a count.
const MAX_NUDGES = 5

// What a waiting session is said to do, in the same few words wherever it is said.
export const nudgeSays = (ask: Pick<Ask, 'kind' | 'text'>): string =>
  ask.kind === 'question' ? 'asks' : ask.kind === 'waiting' && ask.text.startsWith('Asks to ') ? 'needs your permission' : 'is waiting on you'

// What a screen reader says for a row that opens. A button's label takes the place of everything drawn in it, so the label
// has to say it all.
const openSays = (parts: (string | undefined)[]): string => `Open ${parts.filter(part => part !== undefined && part !== '').join(', ')}`

// The nudges, in the app's own font. They tell, and never answer: a session can be opened or hidden, nothing more. At
// rest they are one line, however many sessions wait: one session is its own two lines, and several are a line that
// says how many and opens into two lines for each, laid out as a row of the board with the board's pointer line down to
// what the session needs. No fill, bar or frame of their own: the app's panel around the band is the card.
async function nudgeCards($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0], list: readonly Ask[], now: number, bodyColumns: unknown) {
  const table = $.ui.resolve(e)
  const { Box, Button, Text } = table
  const Svg = e.surface === 'desktop' && 'Svg' in table ? table.Svg : undefined
  const canOpenAny = e.surface === 'desktop' && list.some(ask => ask.appId !== undefined) && (await canOpen($))
  // Where the app can draw a button that holds a Box, a mark is a small padded button with no frame of its own, and an
  // arrow is the board's small picture, which sits level with the words where a character sits low. Never the app's own
  // framed button around a mark: that one is as tall as two lines.
  const isCard = e.surface === 'desktop' && (await hasCards($))
  const mark = (key: string, label: string, sign: string, onPress: () => unknown, isOpen?: boolean) => (
    <Button key={key} plain label={label} {...(isCard ? {} : { dimColor: isOpen === undefined })} onPress={onPress}>
      {isCard ? (
        <Box paddingX={EDGE} alignItems="center">
          {isOpen !== undefined && Svg !== undefined ? <Svg source={foldArrow(isOpen)} width={12} height={12} alt="" /> : <Text dimColor>{sign}</Text>}
        </Box>
      ) : (
        sign
      )}
    </Button>
  )
  // What the session needs, in the board's own words: "Asks: Which database?" and "Asks to run a command: …".
  const needs = (ask: Ask): string =>
    ask.text === 'Waiting for your answer' ? 'Waiting on you' : ask.text
  const isStack = list.length > 1
  // How many cells a line has. Where the app doesn't say, it is taken to be wide.
  const columns = typeof bodyColumns === 'number' && bodyColumns > 0 ? bodyColumns : Infinity
  const shown = isStack ? list.slice(0, MAX_NUDGES) : list
  const left = list.length - shown.length
  // A nudge calls out when it is first drawn here, and never again for the same wait. Every one is asked, so each is noted.
  const calling = list.filter(ask => {
    if (!called.has(ask.key)) {
      called.set(ask.key, now)
      // Drawn again when the quiet wait is over and when the call is, whatever else redraws the band or doesn't.
      for (const wait of [CALL_WAIT_MS, CALL_MS]) {
        $.clock.after(wait + 20, () => void Promise.resolve($.ui.invalidate('ui.render')).catch(() => undefined))
      }
    }
    const since = called.get(ask.key)

    return typeof since === 'number' && now - since >= CALL_WAIT_MS && now - since < CALL_MS
  })
  // A session's pet stays beside the words. When a nudge calls out the pet waits a moment, hops, and "psst!" pops in
  // after the words, so nothing that was there moves. Only the word comes and goes.
  const petOf = (ask: Ask | undefined, isCalling = ask !== undefined && calling.includes(ask)) => {
    const pet = ask?.pet !== undefined && isPet(ask.pet) ? ask.pet : undefined

    return pet === undefined || ask === undefined || Svg === undefined ? null : <Svg source={petNudgeSvg(pet, ask.petColor ?? PLAIN_PET, isCalling)} alt={`A small ${petLabel(pet)}`} height={NUDGE_PET.height} width={NUDGE_PET.width} />
  }
  const psst = (ask: Ask) => {
    // The word is white on the color, so it reads in either mode on the shade for light mode, which is the darker one.
    return Svg !== undefined ? (
      <Svg source={psstSvg(ask.petColor === undefined ? PLAIN_WORD : shadesOf(ask.petColor).light)} alt="psst!" height={PET_HEIGHT} width={PSST_WIDTH} />
    ) : ask.petColor === undefined ? (
      <Text bold>psst!</Text>
    ) : (
      inColor($, e, ask.petColor, 'psst!', { bold: true })
    )
  }
  const Hook = ({ rowsAbove }: { rowsAbove: number }) =>
    Svg !== undefined ? (
      <Svg {...hook(rowsAbove)} width={HOOK_WIDTH} alt="" />
    ) : (
      <Box flexDirection="column" flexShrink={0} width={ICON_ROOM}>
        {rowsAbove > 0 && <Text dimColor>│</Text>}
        <Text dimColor>╰─</Text>
      </Box>
    )
  // How many need you: the same sessions as the board's "Needs you", so the two counts agree.
  const waiting = list.length
  const count = (isShort: boolean): string => (isShort ? `${waiting} need${waiting === 1 ? 's' : ''} you` : `${waiting} session${waiting === 1 ? ' needs' : 's need'} you`)

  // One session, as a row of the board: the mark for one that needs you, what it is about and how long it has waited, and the pointer line down
  // to what it needs, with its project after that. Nothing wraps: a long title or need is cut, and the X keeps its place.
  // A press anywhere on it but the X shows that session on the right.
  const card = (ask: Ask, at: number) => {
    const waited = elapsedText(ask.since, now)
    const openLabel = openSays([ask.title, ask.name, needs(ask), waited === undefined || waited === 'just now' ? undefined : `waiting ${elapsedWords(waited)}`])
    const canOpenIt = canOpenAny && ask.appId !== undefined
    const hasNameLine = NUDGE_LINES === 3 && ask.title !== undefined
    // The project's name takes its color, as on the board.
    const nameLine = (words: string) =>
      ask.color === undefined ? (
        <Text dimColor wrap="truncate-end">
          {words}
        </Text>
      ) : (
        inColor($, e, ask.color, words)
      )
    // Alone, the session's own pet stands in its title's line, in the room of the row's top padding.
    const lonePet = isStack ? null : petOf(ask)
    const body = (
      // Keyed, so its arrow can stand out when the pointer is anywhere on the row.
      <Box key={`peacock-nudge-row-${at}`} gap="sm" paddingX={EDGE} paddingTop={lonePet === null ? 'xs' : 0} paddingBottom="xs" width="100%">
        <Box flexDirection="column" gap={0} alignItems="flex-end" flexShrink={0} minWidth={ICON_ROOM} paddingTop={lonePet === null ? 0 : 'xs'}>
          <Box justifyContent="center" minWidth={ICON_ROOM}>
            {statusMark($, e, 0)}
          </Box>
          <Hook rowsAbove={hasNameLine ? 1 : 0} />
        </Box>
        <Box flexDirection="column" gap={0} flexGrow={1} flexShrink={1} minWidth={0}>
          <Box gap="sm" alignItems="flex-end">
            {lonePet}
            {!isStack && ask.pet !== undefined && calling.includes(ask) && psst(ask)}
            <Box flexShrink={1} minWidth={0}>
              {ask.title === undefined && ask.color !== undefined ? (
                inColor($, e, ask.color, ask.name, { bold: true })
              ) : (
                <Text bold wrap="truncate-end">
                  {ask.title ?? ask.name}
                </Text>
              )}
            </Box>
            {/* The arrow follows the words a press acts on. At the row's end it read as pointing at the X. */}
            {canOpenIt && isCard && (
              <Box flexShrink={0}>
                <Text dimColor hover={{ dimColor: false, bold: true }}>→</Text>
              </Box>
            )}
            {/* The time ends every row at the same place, whatever the title's length. */}
            <Box flexGrow={1} flexShrink={0} justifyContent="flex-end">
              {waited === undefined || waited === 'just now' ? null : (
                <Text dimColor tabular>
                  {waited}
                </Text>
              )}
            </Box>
          </Box>
          {hasNameLine && nameLine(ask.name)}
          <Box gap={0}>
            <Box flexShrink={1} minWidth={0}>
              <Text wrap="truncate-end">{needs(ask)}</Text>
            </Box>
            {/* What it needs keeps its room: in a narrow window the project's name is cut first. */}
            {/* The dot is part of the name, so they are cut together and no dot is left alone. Where only a letter or two
                of the name would fit, it is left out. */}
            {ask.title !== undefined && !hasNameLine && columns - ROW_ROOM - needs(ask).length * LETTER >= NAME_LEAST && (
              <Box flexShrink={NAME_GIVES} minWidth={0}>
                {/* The app would drop a plain space here. */}
                {nameLine(`\u00a0·\u00a0${ask.name}`)}
              </Box>
            )}
          </Box>
        </Box>
      </Box>
    )

    return (
      <Box gap={0} alignItems="flex-start">
        {/* A column, so the button is as wide as the row. In a row it is only as wide as its words, and the times of the
            rows end at different places: seen in the app in a wide window. */}
        <Box flexDirection="column" gap={0} flexGrow={1} flexShrink={1} minWidth={0}>
          {canOpenIt && isCard ? (
            <Button key={`peacock-nudge-open-${at}`} plain label={openLabel} onPress={() => pressNudge($, ask.key, 'open')}>
              {body}
            </Button>
          ) : (
            body
          )}
        </Box>
        <Box gap="xs" flexShrink={0} alignItems="center" paddingY="xs" paddingLeft="xs">
          {/* Where the app can't draw a button that holds a Box, a small arrow opens it. */}
          {canOpenIt && !isCard && <Button key={`peacock-nudge-open-${at}`} plain label={openLabel} dimColor onPress={() => pressNudge($, ask.key, 'open')}>→</Button>}
          {(HAS_OWN_HIDE || !isStack) && mark(`peacock-nudge-hide-${at}`, `Hide ${ask.title ?? ask.name}`, '✕', () => pressNudge($, ask.key, 'hide'))}
        </Box>
      </Box>
    )
  }

  if (!isStack) {
    return card(list[0]!, 0)
  }
  const speaker = list.find(ask => ask.pet !== undefined)
  const room = (words: string): number => COUNT_ROOM + words.length * LETTER
  // Only a pet says "psst!": with none here, the line is quiet.
  const isCalling = calling.length > 0 && speaker !== undefined
  // The pet's place is taller than the words and takes the line's top padding, so the line is as tall with a pet as
  // without, calling or not, and the words stand at the line's foot beside the pet's feet.
  const stackPet = petOf(speaker, isCalling)
  // While the word is out it needs room too: the count is said short sooner, and gives its place up where even that
  // doesn't fit, so the word is seen at every width.
  const fits = (words: string): boolean => room(words) + (isCalling ? PSST_ROOM : 0) <= columns
  const said = fits(count(false)) ? count(false) : fits(count(true)) || !isCalling ? count(true) : undefined

  // One pet speaks for them all: the first session that has one, so it doesn't change when the call is over. The word
  // comes out of the pet, and the count moves over for it. The count is said in fewer words where the window is too
  // narrow for all of them, so it is never cut. In the narrowest, the word takes its place for those few seconds.
  const words = [
    stackPet,
    isCalling && speaker !== undefined ? psst(speaker) : null,
    said === undefined ? null : (
      <Box flexShrink={1} minWidth={0}>
        <Text bold wrap="truncate-end">{said}</Text>
      </Box>
    ),
  ]

  // The same words as the titles on the board have, whatever the width.
  const stackLabel = `${count(false)}, ${isStackOpen ? 'open' : 'folded'}`

  return (
    <Box flexDirection="column" gap={0}>
      {/* The line that stands for them all: only how many, so long names can't crowd it, and one line at every width. For
          its first few seconds a pet says "psst!" on it. */}
      {isCard ? (
        <Box gap={0} alignItems="flex-start">
          {/* The whole line but its X is one button, so a press on the words opens the list too. In a column, so it is
              as wide as the line, with its padding inside for the app's hover box. */}
          <Box flexDirection="column" gap={0} flexGrow={1} flexShrink={1} minWidth={0}>
            <Button key="peacock-nudge-stack" plain label={stackLabel} onPress={() => pressNudge($, '', 'stack')}>
              <Box gap="xs" alignItems="flex-end" paddingTop={stackPet === null ? 'xs' : 0} paddingBottom="xs" width="100%">
                <Box minWidth={NUDGE_ARROW_ROOM} flexShrink={0} justifyContent="center" alignItems="center" height={1}>
                  {Svg !== undefined ? <Svg source={foldArrow(isStackOpen)} width={12} height={12} alt="" /> : <Text dimColor>{isStackOpen ? '▼' : '▶\uFE0E'}</Text>}
                </Box>
                {words}
              </Box>
            </Button>
          </Box>
          <Box flexShrink={0} alignItems="center" paddingY="xs" paddingLeft="xs">
            {mark('peacock-nudge-hide-all', 'Hide all', '✕', () => pressNudge($, '', 'hide-all'))}
          </Box>
        </Box>
      ) : (
        <Box gap="xs" alignItems="flex-end" paddingTop={stackPet === null ? 'xs' : 0} paddingBottom="xs">
          <Box minWidth={NUDGE_ARROW_ROOM} flexShrink={0} justifyContent="center" alignItems="center" height={1}>
            {mark('peacock-nudge-stack', stackLabel, isStackOpen ? '▼' : '▶\uFE0E', () => pressNudge($, '', 'stack'), isStackOpen)}
          </Box>
          {words}
          <Box flexGrow={1} />
          <Box flexShrink={0} alignItems="center" height={1}>{mark('peacock-nudge-hide-all', 'Hide all', '✕', () => pressNudge($, '', 'hide-all'))}</Box>
        </Box>
      )}
      {isStackOpen && shown.map((ask, at) => card(ask, at))}
      {isStackOpen && left > 0 && (
        <Box paddingX={EDGE + ICON_ROOM + 1}>
          <Text dimColor wrap="truncate-end">{left === 1 ? '1 more session is waiting. Hide one to see it.' : `${left} more sessions are waiting. Hide one to see the next.`}</Text>
        </Box>
      )}
    </Box>
  )
}
// ---- End of the card's own part. ----

// What was pressed on this session's board. Every group starts open, a long Idle group starts cut, and
// the part for other apps starts folded.
const view = atom({ plugin: 'peacock', key: 'view' } as const, { folded: [], isAllIdle: false, isElsewhereOpen: false }, { shape: 'view-1' })
// The oldest Claude Code seen to draw a button that holds a Box. 2.1.333, the oldest supported, refuses it.
const CARDS_SINCE = '2.1.358'
const hasCards = async ($: EngineInterface): Promise<boolean> => {
  const base = await $.session.version().then(found => found.base ?? found.version, () => '')

  return isVersionFrom(base, CARDS_SINCE)
}

// The room at each side of every line on the board, in cells. The app draws a box around a title under the pointer, and
// this keeps that box off the words while the titles stay in line with the rows. A terminal keeps a column there itself.
const EDGE = 1

// What a row says in place of the model. One that checks in without a model still runs the code from before an update. One that
// never checks in here has no Peacock for Claude, or runs another copy, which saves its line elsewhere: no reload changes that.
// What each means is said once, below the rows.
const BEHIND = 'update Peacock'
const BEHIND_NOTE = 'Update Peacock: type /reload-plugins in that session. If it still says so, follow Update in the README, then reload again.'
const UNTOLD = 'model unknown'
const UNTOLD_NOTE = 'Model unknown: that session runs without Peacock for Claude, or with another copy of it.'

// How many idle rows show before "Show more". One row over is shown too, since the words would take its place.
const IDLE_MAX = 5

// "Deal desk", "deal-desk" and "DEAL_DESK" say the same.
const plainWord = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, '')

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

// When an idle session became idle, or 0 when that isn't known.
const finished = (row: Row): number => (typeof row.since === 'number' && Number.isFinite(row.since) ? row.since : 0)

// A session whose line is on its way: it can say what it is doing, and hasn't yet. An idle one has nothing to say.
const isAwaited = (row: Row): boolean => rank(row) < 2 && row.canTell === true && row.doing === undefined
// The room each mark on the board has, in cells.
const ICON_ROOM = 2
// The mark at the left of each row on the board and of each nudge, by rank: needs you, working, idle. They are the marks of Claude's own
// list of threads, so nobody has to learn them: an amber ring, half filled, an open ring that turns, and a ring
// of dots. The colors show on light and dark. Where no picture can be drawn, the nearest characters.
const MARKS = ['◐', '◡', '◌']

function statusMark($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0], at: number) {
  const table = $.ui.resolve(e)
  const { Text } = table

  return e.surface === 'desktop' && 'Svg' in table ? <table.Svg source={markSvg(at)} width={18} height={20} alt="" /> : <Text {...(at === 0 ? { color: 'warning' as const } : { dimColor: true })}>{MARKS[at]}</Text>
}
// Room for the arrow of a row that opens, wide enough for it in the app's font.
const ARROW_ROOM = 2

// How the band's name gives way in a narrow window: so much sooner than the status that the status isn't cut at all until
// the name is down to this many columns. 10,000 is the most Claude Code takes.
const NAME_FIRST = 10_000
const NAME_KEEPS = 6

// How a status and its time are drawn, the same on the board and in the band. No colors: next to the projects' own colors
// they read as another project's. One that needs you is at full strength, and the rest are quiet.
const statusLook = (s: Status): { dimColor?: boolean } => (s.status === 'waiting' ? {} : { dimColor: true })

type Saved = { color?: string; glyph?: string; scene?: string; strength?: string; pet?: string }

// What the person set for a project, in words, so that clear asks about all it will delete. Each saved field has its
// word here: a new field without one doesn't type-check.
const SAVED_AS: Record<keyof Saved, string> = { color: 'color', glyph: 'icon', scene: 'backdrop', strength: 'backdrop', pet: 'pet' }

function savedWords(saved: Saved): string[] {
  const words = (Object.keys(SAVED_AS) as (keyof typeof SAVED_AS)[]).filter(field => saved[field] !== undefined).map(field => SAVED_AS[field])

  return [...new Set(words)]
}

/** Words as they read in a sentence: a, b and c. */
const sentence = (words: string[]): string => words.join(', ').replace(/, ([^,]*)$/, ' and $1')

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && typeof (value as Row).id === 'string' && typeof (value as Row).at === 'number'

// A line the board can draw. One that lacks something, from a damaged file, is left out.
const isWholeRow = (row: Row): boolean => typeof row.name === 'string' && typeof row.color === 'string' && parseColor(row.color) !== undefined && typeof row.glyph === 'string'

// The board's order. A status this version doesn't know, saved by a newer one, reads as idle, so it sorts as idle.
const rank = (row: Pick<Row, 'status'>): number => (row.status === 'waiting' ? 0 : row.status === 'busy' ? 1 : 2)

let sessionId = ''
// Set once this session has closed, so that a check-in still on its way doesn't save its line again.
let isEnded = false
// This session's last save of its own line, which closing waits for before it deletes the line.
let lineSave: Promise<unknown> = Promise.resolve()
// Whether anything has drawn this session yet, and whether its last check-in was a script's.
let wasDrawn = false
let wasScript = false
// What this session is doing, from its own events.
let activity = new Activity()

// Every session saves to one file, and with many open two can reach for it at once. Claude Code then refuses one of them
// after a short wait. The next check-in saves the same line again.
const isBusy = (error: unknown): boolean => /lock file is already being held/i.test(String(error))
// A file read while another session writes it looks damaged for a moment. One that is damaged stays that way.
const isTorn = (error: unknown): boolean => /store file .* is malformed/is.test(String(error))
// How long a file can look damaged before the chat says so.
const TORN_MS = 30_000
// When the file first looked damaged, and whether the chat said so. Undefined once a check-in works.
let torn: { since: number; isTold: boolean } | undefined

/** Say in the chat why something the mod does by itself failed, unless trying again, at the next check-in or start, is all it takes. */
async function report($: EngineInterface, error: unknown, what = ''): Promise<void> {
  if (isBusy(error)) {
    return
  }
  if (isTorn(error)) {
    const now = await $.clock.now()
    torn ??= { since: now, isTold: false }

    if (torn.isTold || now - torn.since < TORN_MS) {
      return
    }
    torn.isTold = true
  }
  $.ui.log(`${what}${String(error)}`)
}

// For a save that the next check-in makes again: a busy file is left for then, and anything else still fails. Resolves to
// whether it was saved.
const orLater = (save: Promise<unknown>): Promise<boolean> =>
  save.then(
    () => true,
    error => {
      if (!isBusy(error)) {
        throw error
      }

      return false
    },
  )

// The version of the copy that is running, or '' if it can't be read. Read once at start, not each time it is shown:
// an update can change the file on disk while the old code is still running.
let version = ''

async function readVersion($: EngineInterface): Promise<string> {
  const manifest = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)) as { version?: unknown } | null

  return typeof manifest?.version === 'string' ? manifest.version : ''
}

// Changes are saved one at a time, each worked out from what is saved at that moment. A value read earlier can be old by
// now: another session, Claude's tool or a second command may have changed it, above all while a question waited.
let saving: Promise<unknown> = Promise.resolve()

/** Save a value worked out from the one saved now, right away or in a promise. Undefined deletes it. */
function edit($: EngineInterface, key: string, change: (now: unknown) => unknown): Promise<void> {
  const turn = saving.then(async () => {
    const value = await change(await $.store.get(key))

    if (value !== undefined) {
      await $.store.set(key, value)

      return
    }
    await $.store.delete(key)
    // While another copy's file waits to be read, `brought` lists what is settled here. What is cleared joins it.
    const brought = await $.store.get('brought')

    if (Array.isArray(brought) && !brought.includes(key)) {
      await $.store.set('brought', [...brought, key])
    }
  })
  saving = turn.catch(() => undefined)

  return turn
}

/** Change some of what is saved for a project and keep the rest. */
async function editLook($: EngineInterface, key: string, change: Saved): Promise<void> {
  await edit($, key, now => ({ ...(now as Saved | undefined), ...change }))

  // They know how to pick a color now, whichever way they did.
  if (change.color !== undefined) {
    // The automatic color it had is free for another project. One left behind does no harm: the picked color counts.
    await edit($, `${GIVEN}${key.slice('look:'.length)}`, () => undefined).catch(() => undefined)
    await endHint($)
  }
}

/** Turn places on or off and keep the others as they are. */
async function editPlaces($: EngineInterface, change: (places: Place[]) => Place[]): Promise<void> {
  const wasNudging = await hasNudges($)
  let isNudging = wasNudging

  await edit($, 'places', now => {
    const places = change(placesIn(now, wasNudging))
    isNudging = places.includes('nudges')

    return listOf(places)
  })

  if (isNudging !== wasNudging) {
    await $.store.set('nudges', isNudging)
  }
}

// The choices that cover every project, next to each project's own under look:<folder>.
const SHARED = ['places', 'favorites', 'auto', 'off', 'ask', 'details', 'nudges', 'start']
// The automatic color each project got, under given:<folder>, so that it keeps it whatever other projects get later.
const GIVEN = 'given:'
const isChoice = (key: string): boolean => key.startsWith('look:') || key.startsWith(GIVEN) || SHARED.includes(key)
// Whether a choice from another copy's file has the shape it should: one that doesn't must not take a healthy one's place.
const isSound = (key: string, value: unknown): boolean =>
  key === 'places' ? Array.isArray(value) : key.startsWith('look:') || key.startsWith(GIVEN) || key === 'favorites' ? typeof value === 'object' && value !== null && !Array.isArray(value) : typeof value === 'boolean'

async function resolveLook($: EngineInterface): Promise<Look> {
  const repo = await $.session.repo().catch(() => null)

  return lookAt($, repo?.root ?? (await $.session.cwd()), root => giveColor($, root))
}

// A project's color as others must see it. `at` is when it got an automatic one, and missing for any other color. `isNew`
// is set until it has been looked at once more: see giveColor.
type Taken = { color: string; at?: number; isNew?: true }
type Given = Taken & { at: number }

const readGiven = (value: unknown): Given | undefined => {
  const { color, at, isNew } = (value ?? {}) as { color?: unknown; at?: unknown; isNew?: unknown }
  const known = typeof color === 'string' ? parseColor(color) : undefined

  return known === undefined ? undefined : { color: known, at: typeof at === 'number' ? at : 0, ...(isNew === true ? { isNew } : {}) }
}

/** The color the person set for a project, if it is one. */
const chosenColor = (saved: unknown): string | undefined => {
  const { color } = (saved ?? {}) as { color?: unknown }

  return typeof color === 'string' ? parseColor(color) : undefined
}

// The empty folder the desktop app starts a session in before it moves it to the project, such as
// ~/.claude/spares/spare-jusJK2. It is no project.
const isSpare = (root: string): boolean => /[\\/]spares[\\/]spare-[A-Za-z0-9]{6}$/.test(root)

/** The color of every project known here, by folder: the one the person set, or else the automatic one. */
async function readTaken($: EngineInterface): Promise<Map<string, Taken>> {
  const [chosen, given, guessed] = [new Map<string, Taken>(), new Map<string, Taken>(), new Map<string, Taken>()]
  const now = await $.clock.now()

  for (const key of await $.store.keys()) {
    if (key.startsWith('look:')) {
      const root = key.slice('look:'.length)
      const color = chosenColor(await $.store.get(key))

      if (color !== undefined) {
        chosen.set(root, { color })
      } else if (!guessed.has(root)) {
        // It has a pet or an icon of its own, and no automatic color saved yet: it had the one its folder gives.
        guessed.set(root, { color: autoLook(root).color })
      }
    } else if (key.startsWith(GIVEN)) {
      const known = readGiven(await $.store.get(key))

      if (known !== undefined) {
        given.set(key.slice(GIVEN.length), known)
      }
    } else if (key.startsWith('session:')) {
      const row = await $.store.get(key)

      // An open session shows this color, also when an older version runs there, which saves none.
      if (isRow(row) && isWholeRow(row) && Math.abs(now - row.at) <= STALE_MS && typeof row.root === 'string' && row.isPlain !== true) {
        guessed.set(row.root, { color: parseColor(row.color)! })
      }
    }
  }

  return new Map([...guessed, ...given, ...chosen].filter(([root]) => !isSpare(root)))
}

/** The colors of every project but this one. */
const colorsBeside = (root: string, taken: Map<string, Taken>): string[] => [...taken].filter(([other]) => other !== root).map(([, { color }]) => color)

// How long a folder may take to say it is there. One on a drive that is offline can take forever, and counts as there.
const FOLDER_MS = 1_000

/**
 * A free color for a project. Only when every color is taken does it look at which projects still have their folder: a
 * deleted one, such as a worktree, no longer holds its color. A drive that is unplugged looks the same, so not sooner.
 */
async function freeHere($: EngineInterface, root: string, taken: Map<string, Taken>): Promise<string> {
  const colors = colorsBeside(root, taken)
  const color = freeColor(root, colors)

  if (!colors.includes(color)) {
    return color
  }
  const isLate = new Promise<false>(resolve => void $.clock.after(FOLDER_MS, () => resolve(false)))
  const known = [...taken]
  const isGone = await Promise.all(known.map(([one]) => Promise.race([isLate, $.fs.stat(one).then(() => false, error => /\bENOENT\b/.test(String(error)))])))

  return freeColor(root, colorsBeside(root, new Map(known.filter((_, index) => !isGone[index]))))
}

// How long after a project got its color it is looked at once more. By then a save that had to wait has landed or failed.
const SETTLE_MS = 5_000

/**
 * The automatic color of this session's project. The first time, it takes one no other project has and saves it.
 *
 * Two projects opened at the same moment can both find a color free. So each looks again once its own is saved, and once
 * more at a later check-in, in case the other's save was slow. The one that got it later takes another. After that it
 * keeps its color, whatever others get. One that can't be saved, as while another session holds the file, is still
 * drawn, and the next check-in tries again. So nothing is said in the chat.
 */
async function giveColor($: EngineInterface, root: string): Promise<string> {
  const key = `${GIVEN}${root}`
  const given = readGiven(await $.store.get(key))

  if (given !== undefined && (given.isNew !== true || (await $.clock.now()) - given.at < SETTLE_MS)) {
    return given.color
  }
  let color = given?.color ?? (await freeHere($, root, await readTaken($)))

  if (isSpare(root)) {
    return color
  }
  // Not for a project that was given a color by hand in the meantime.
  const save = (value: Given): Promise<void> => edit($, key, async now => (chosenColor(await $.store.get(`look:${root}`)) === undefined ? value : now))
  let at = given?.at

  try {
    // A few tries are plenty.
    for (let tries = 0; tries < 4; tries += 1) {
      if (at === undefined) {
        at = await $.clock.now()
        await save({ color, at, isNew: true })
      }
      const mine = at
      const taken = await readTaken($)
      const isTaken = [...taken].some(([other, one]) => other !== root && one.color === color && one.at !== undefined && (one.at < mine || (one.at === mine && other < root)))
      const free = isTaken ? await freeHere($, root, taken) : color

      if (free === color) {
        if (given?.at === mine) {
          await save({ color, at: mine })
        }
        break
      }
      color = free
      at = undefined
    }
  } catch {
    // The next check-in tries again.
  }

  return color
}

/** The look of the project in a folder, whichever session asks. `autoColor` gives its automatic color, where it needs one. */
async function lookAt($: EngineInterface, root: string, autoColor: (root: string) => Promise<string>): Promise<Look> {
  const saved = ((await $.store.get(`look:${root}`)) ?? {}) as Saved
  const auto = autoLook(root)

  // A saved value is used only when it is a color or an icon: anything else falls back to the automatic one.
  const color = chosenColor(saved)
  const glyph = typeof saved.glyph === 'string' ? savedGlyph(saved.glyph) : undefined

  // A project has a color once the person sets one for it, or while automatic looks are on.
  // Without either it is plain: no color is drawn for it anywhere. An icon they chose still shows, and
  // brings no color nobody picked.
  const isPlain = color === undefined && !(await isAuto($))

  return { name: nameOf(root), root, color: color ?? (isPlain ? auto.color : await autoColor(root)), glyph: glyph ?? auto.glyph, ...(isPlain ? { isPlain: true as const, ...(glyph === undefined ? {} : { hasIcon: true as const }) } : {}) }
}

const levelOf = (saved: unknown): Strength => (typeof saved === 'string' && isStrength(saved) ? saved : DEFAULT_STRENGTH)

// The backdrop this project uses. There is no scene until the person picks one, and none for a saved scene that no longer
// exists.
async function readBackdrop($: EngineInterface, root: string): Promise<{ scene?: Scene; strength: Strength }> {
  const { scene, strength } = ((await $.store.get(`look:${root}`)) ?? {}) as Saved

  return {
    ...(typeof scene === 'string' && isScene(scene) ? { scene } : {}),
    strength: levelOf(strength),
  }
}

// The pet this project has, whether or not it is showing. None until the person picks one.
async function readPet($: EngineInterface, root: string): Promise<Pet | undefined> {
  const { pet } = ((await $.store.get(`look:${root}`)) ?? {}) as Saved

  return typeof pet === 'string' && isPet(pet) ? pet : undefined
}

// What shows behind the conversation in the places that are on.
async function readDrawn($: EngineInterface, root: string, places: Place[]): Promise<{ scenery?: Scenery; pet?: Pet }> {
  const { scene, strength } = places.includes('backdrop') ? await readBackdrop($, root) : { scene: undefined, strength: DEFAULT_STRENGTH }
  const pet = places.includes('pet') ? await readPet($, root) : undefined

  return { ...(scene === undefined ? {} : { scenery: { scene, strength } }), ...(pet === undefined ? {} : { pet }) }
}

// Which places show the color: the person's choice, the same in every project.
// The icon place came after people had saved their lists, and it is on to begin with. So a list without it means on,
// and hiding it saves this mark in the list. Versions from before the place pass over the mark.
const NO_ICON = 'no-icon'
// Nudges were once on to begin with, but drew nothing until the board's details were turned on, and this mark hid them.
const NO_NUDGES = 'no-nudges'

/** The list to save for these places, in the order they are listed in, whatever order they were turned on in. */
const listOf = (places: Place[]): string[] => [...(Object.keys(PLACES) as Place[]).filter(place => places.includes(place)), ...(places.includes('icon') ? [] : [NO_ICON]), ...(places.includes('nudges') ? [] : [NO_NUDGES])]

function placesIn(saved: unknown, isNudging: boolean): Place[] {
  const isOn = (place: Place): boolean =>
    place === 'nudges' ? isNudging : !Array.isArray(saved) ? UNSAVED_PLACES.includes(place) : place === 'icon' ? !saved.includes(NO_ICON) : saved.includes(place)

  return (Object.keys(PLACES) as Place[]).filter(isOn)
}

// Whether nudges are on: their own choice, saved under 'nudges', and off to begin with. Someone who chose before it was
// saved by itself had them only with the board's details turned on, and keeps what they had.
async function hasNudges($: EngineInterface): Promise<boolean> {
  const saved = await $.store.get('nudges')

  if (typeof saved === 'boolean') {
    return saved
  }
  const places = await $.store.get('places')

  return (await $.store.get('details')) === true && !(Array.isArray(places) && places.includes(NO_NUDGES))
}

const savedPlaces = async ($: EngineInterface): Promise<Place[]> => placesIn(await $.store.get('places'), await hasNudges($))

// The saved colors by name. A saved value that isn't a color is passed over, and stays saved as it is.
const colorsIn = (saved: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries(saved ?? {}).filter((one): one is [string, string] => typeof one[1] === 'string' && parseColor(one[1]) !== undefined))

const readFavorites = async ($: EngineInterface): Promise<Record<string, string>> => colorsIn(await $.store.get('favorites'))

// Ask before anything is deleted. A dismissed question, or a run with nobody to ask, counts as no.
async function sure($: EngineInterface, question: string, yes: string): Promise<boolean> {
  try {
    return (await $.ui.ask(question, { options: [yes, 'Cancel'], header: 'Peacock' })) === yes
  } catch {
    return false
  }
}

/** Saves this project's color as a favorite, or removes one, after asking about any it would lose. Returns what to say. */
async function editFavorite($: EngineInterface, current: Look, act: 'save' | 'remove', name: string): Promise<string> {
  if (act === 'save' && current.isPlain) {
    return `${inReply(current.name)} has no color to save yet. Set one first, such as /peacock blue.`
  }
  // It would say one color and could hold another. One saved by an older version still works, and can be removed.
  if (act === 'save' && own(COLORS, name)) {
    return `Nothing was saved: ${name} is a named color already. Give your favorite another name.`
  }
  const favorites = await readFavorites($)
  const removed = own(favorites, name) ? favorites[name] : undefined

  if (act === 'remove' && removed === undefined) {
    return `No favorite named "${name}".`
  }
  if (act === 'remove' && !(await sure($, `Delete the favorite "${name}" (${removed})? It cannot be undone.`, 'Delete favorite'))) {
    return 'Nothing was deleted.'
  }
  if (act === 'save' && removed !== undefined && removed !== current.color && !(await sure($, `Replace the favorite "${name}" (${removed}) with this project's color (${current.color})? It cannot be undone.`, 'Replace favorite'))) {
    return `Nothing was saved. "${name}" is still ${removed}.`
  }
  // The yes was about the color in the question. If the name holds another one by now, nothing is replaced or deleted.
  let changed: string | undefined
  await edit($, 'favorites', saved => {
    const now = (saved ?? {}) as Record<string, string>
    const held = own(colorsIn(now), name) ? now[name] : undefined
    // Saving the color it already holds changes nothing, so that needs no question.
    changed = held !== removed && !(act === 'save' && held === current.color) ? held : undefined

    if (changed !== undefined) {
      return now
    }

    return act === 'save' ? { ...now, [name]: current.color } : Object.fromEntries(Object.entries(now).filter(([one]) => one !== name))
  })

  // The color list may be open, and it lists the favorites.
  await apply($)
  await $.ui.invalidate('ui.render')

  if (changed !== undefined) {
    return `Nothing was ${act === 'save' ? 'saved' : 'deleted'}: another session just set "${name}" to ${changed}. Run it again to change that one.`
  }

  return act === 'save' ? `Saved ${current.color} as "${name}". Use it in any project with /peacock favorite ${name}.` : `Removed "${name}".`
}

/**
 * The color to use for one a person typed. One that nearly disappears in light or dark mode is theirs to settle: the closest
 * that shows, their own all the same, another they type, or none. With nobody to ask, theirs is used and the note says so.
 */
async function settleColor($: EngineInterface, color: string): Promise<{ color?: string; note?: string }> {
  const mode = goneIn(color)

  if (mode === undefined) {
    return { color }
  }
  const near = closest(color)

  // In a session that just started, the window can be a moment away. A script has none to wait for.
  if ((await $.session.surfaces()).length === 0 && ((await isScripted($)) || !(await joins($)))) {
    return { color, note: ` It is very hard to see in ${mode} mode: ${near} is the closest that shows in both.` }
  }
  const [use, keep] = [`Use ${near}`, `Keep ${color}`]
  const answer = await $.ui
    .ask(`${color} is very hard to see in ${mode} mode. Use ${near}, the closest color that shows in both?`, { options: [use, keep, 'Cancel'], header: 'Peacock' })
    .catch(() => undefined)

  if (answer === undefined || answer === 'Cancel') {
    return {}
  }
  if (answer === use || answer === keep) {
    return { color: answer === use ? near : color }
  }
  // Typed in place of a choice: another color, which can need the question too.
  const other = typedColor(answer)

  return other === undefined ? { note: ` Peacock doesn't know the color "${inReply(answer.trim())}".` } : settleColor($, other)
}

// Where Claude Code keeps each plugin's saved values: a JSON file per installed copy, peacock_<where it came from>.json.
// The docs don't name the files, so anything unexpected here means there is nothing to bring over.
async function storeFolder($: EngineInterface): Promise<string | undefined> {
  const config = await configFolder($)

  return config === undefined ? undefined : `${config}/plugins/store`
}

// Where Claude Code keeps its own files.
async function configFolder($: EngineInterface): Promise<string | undefined> {
  const config = await $.env.get('CLAUDE_CONFIG_DIR').catch(() => undefined)

  if (config) {
    return config
  }
  const home = (await $.env.get('HOME').catch(() => undefined)) || (await $.env.get('USERPROFILE').catch(() => undefined))

  return home ? `${home}/.claude` : undefined
}

const TITLE_MAX = 80

/** A session as Claude Code itself lists it. */
type Listed = {
  /** Its title, or '' if it has none yet: what tells two sessions in one project apart. */
  title: string
  /** When it started, which does the same without a title. */
  started: string
  /** The desktop app's id for it, which opening it takes. A session in a terminal has none. */
  appId?: string
  /** Where it runs. Missing when the file doesn't say. */
  where?: string
  /** What the board needs to list it when it doesn't check in. Missing when the file doesn't say, or a script runs it. */
  open?: Status & { cwd: string }
}

// Where a session runs, in the words the board uses. The docs don't list these values, so one that isn't here still gets a name.
const DESKTOP = 'Desktop app'
const TERMINAL = 'Terminal'
const BACKGROUND = 'Background'
const APPS = new Map<unknown, string>([
  ['cli', TERMINAL],
  ['claude-vscode', 'VS Code'],
  ['claude-desktop', DESKTOP],
])
const whereOf = (kind: unknown, entrypoint: unknown): string | undefined =>
  kind === 'bg' || kind === 'background' ? BACKGROUND : typeof entrypoint === 'string' ? (APPS.get(entrypoint) ?? 'Another app') : undefined

// The same words as they read in a title. The order is the order they are named in.
const IN_TITLE = new Map([
  [TERMINAL, 'Terminal'],
  ['VS Code', 'VS Code'],
  [DESKTOP, 'the desktop app'],
])

/** The title over the sessions in other apps, from where each one runs. It names one app or two; more would be too long. */
function elsewhereTitle(wheres: (string | undefined)[]): string {
  const kinds = new Set(wheres)
  const named = [...IN_TITLE].filter(([where]) => kinds.has(where)).map(([, words]) => words)
  // Two sessions in apps the board doesn't know may be in two different ones.
  const place =
    named.length === kinds.size && named.length <= 2
      ? named.join(' and ')
      : kinds.size === 1 && kinds.has(BACKGROUND)
        ? 'the background'
        : wheres.length === 1
          ? 'another app'
          : 'other apps'

  return `In ${place} · ${wheres.length}`
}

const STATUSES: readonly unknown[] = ['waiting', 'busy', 'idle']
const WHY_MAX = 40

// Claude Code keeps a small file for each open session on this computer, with or without Peacock for Claude. The docs don't
// describe it, so anything unexpected means less is shown. The board reads them as it draws, and nothing here is saved.
async function readListed($: EngineInterface): Promise<Map<string, Listed>> {
  const found = new Map<string, Listed>()
  const config = await configFolder($)

  if (config === undefined) {
    return found
  }
  const newest = new Map<string, number>()
  const now = await $.clock.now()
  const today = new Date(now).toDateString()

  for (const file of await $.fs.list(`${config}/sessions`).catch(() => [])) {
    if (!/^\d+\.json$/.test(file.name)) {
      continue
    }
    try {
      const { sessionId: id, name, nameSource, startedAt, hostSessionId, cwd, kind, entrypoint, status: state, statusUpdatedAt, waitingFor } = JSON.parse(await $.fs.read(`${config}/sessions/${file.name}`)) as Record<string, unknown>

      // A session that crashed leaves its file behind, so one that was resumed can have two. The later start is the live one.
      if (typeof id !== 'string' || typeof startedAt !== 'number' || Number.isNaN(new Date(startedAt).getTime()) || startedAt < (newest.get(id) ?? -Infinity)) {
        continue
      }
      // `derived` is a name made from the folder's, which says nothing the row doesn't.
      const title = typeof name === 'string' && nameSource !== 'derived' ? [...hideLogins(name.replace(/[\s\p{C}]+/gu, ' ').trim())].slice(0, TITLE_MAX).join('') : ''
      const start = new Date(startedAt)
      const started = start.toDateString() === today ? start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : start.toLocaleDateString([], { month: 'short', day: 'numeric' })
      // A script's session (`claude -p`, the SDK) isn't one the person can go to. One that Claude started can go by an app's
      // name here, and says itself that it is a script's.
      const isScript = (typeof entrypoint === 'string' && entrypoint.startsWith('sdk')) || isFresh(await $.store.get(`${SCRIPT}${id}`), now)
      const isKnown = typeof cwd === 'string' && cwd !== '' && STATUSES.includes(state) && !isScript
      newest.set(id, startedAt)
      found.set(id, {
        title,
        started: `started ${started}`,
        appId: appIdOf(hostSessionId),
        // What the desktop app can open is the desktop app's, however it was started.
        where: appIdOf(hostSessionId) === undefined ? whereOf(kind, entrypoint) : DESKTOP,
        ...(isKnown && {
          open: {
            cwd,
            status: state as Status['status'],
            ...(state === 'waiting' && typeof waitingFor === 'string' && { waitingFor: oneLine(waitingFor, WHY_MAX) }),
            ...(typeof statusUpdatedAt === 'number' && { since: statusUpdatedAt }),
          },
        }),
      })
    } catch {
      // A file cut short while it is being written. The next draw reads it whole.
    }
  }

  return found
}

// The project each folder belongs to: the closest folder up from it with a .git, as in this session, or itself.
const roots = new Map<string, string>()

async function rootOf($: EngineInterface, cwd: string): Promise<string> {
  const known = roots.get(cwd)

  if (known !== undefined) {
    return known
  }
  let root = cwd

  for (let at = cwd; ; ) {
    if ((await $.fs.stat(`${at}/.git`).catch(() => undefined)) !== undefined) {
      root = at
      break
    }
    const up = at.replace(/[\\/][^\\/]*$/, '')

    if (up === at || up === '') {
      break
    }
    at = up
  }
  roots.set(cwd, root)

  return root
}

// The colors given so far to projects that are only listed on the board.
const listedColors = new Map<string, string>()

/** The open sessions that don't check in, because they don't run Peacock for Claude or run it from another copy. */
async function readOthers($: EngineInterface, all: Map<string, Listed>, seen: Row[]): Promise<Row[]> {
  const others: Row[] = []
  // Nothing is saved for a project that is only listed: it shows the color it would get. Read once, and only if needed.
  // It is remembered in this session, so that a row keeps its color when another one closes, until a project takes it.
  let taken: Map<string, Taken> | undefined
  const autoColor = async (root: string): Promise<string> => {
    const known = readGiven(await $.store.get(`${GIVEN}${root}`))?.color

    if (known !== undefined) {
      return known
    }
    taken ??= await readTaken($)
    const before = listedColors.get(root)
    const others = new Map([...[...listedColors].map(([one, color]) => [one, { color }] as const), ...taken])
    const color = before !== undefined && !colorsBeside(root, taken).includes(before) ? before : freeColor(root, colorsBeside(root, others))
    listedColors.set(root, color)

    return color
  }

  for (const [id, { open }] of all) {
    if (open !== undefined && id !== sessionId && !seen.some(row => row.id === id)) {
      const { cwd, ...state } = open
      others.push({ ...(await lookAt($, await rootOf($, cwd), autoColor)), ...state, id, at: 0 })
    }
  }

  return others
}

// Of the sessions that need the person, the longest wait comes first. One with no start time goes after those.
function inOrder(list: Row[], now: number): Row[] {
  const start = (row: Row): number => (row.status !== 'waiting' ? 0 : elapsedText(row.since, now) === undefined ? Infinity : row.since!)

  return [...list].sort((a, b) => rank(a) - rank(b) || (start(a) === start(b) ? 0 : start(a) - start(b)) || a.name.localeCompare(b.name))
}

// Whether an automatic color from another copy is one a project here has, with others free. That project then gets a free
// one when it opens.
async function isGivenHere($: EngineInterface, key: string, value: unknown): Promise<boolean> {
  const color = key.startsWith(GIVEN) ? readGiven(value)?.color : undefined

  if (color === undefined) {
    return false
  }
  const root = key.slice(GIVEN.length)
  const colors = colorsBeside(root, await readTaken($))

  return colors.includes(color) && !colors.includes(freeColor(root, colors))
}

// Someone with two copies (one from GitHub, one from their Claude account) has two sets of saved choices, and the app
// can switch copies when it restarts. So the first time a copy runs, it brings over what the others saved, newest
// first. It only fills in what isn't set here, and never changes the other copies' files. Once, so that what the
// person clears later stays cleared.
async function bringOver($: EngineInterface): Promise<void> {
  const brought = await $.store.get('brought')

  if (brought === true) {
    return
  }
  const folder = await storeFolder($)

  if (folder === undefined) {
    return
  }
  const files = (await $.fs.list(folder))
    .filter(file => file.kind === 'file' && /^peacock_.+\.json$/.test(file.name))
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
  // A file that can't be read is tried again the next time. Until then this remembers the files that were read and the
  // choices already settled here, so nothing the person has cleared since comes back.
  const mine = await $.store.keys()
  const settled = new Set<unknown>([...mine, ...(Array.isArray(brought) ? brought : [])])

  // This comes over only to a copy that has nothing yet: in one already in use, projects would take automatic colors.
  if (mine.length > 0) {
    settled.add('start')
  }
  let isWhole = true

  // This copy's own file is in the list too. Everything in it is already settled, so it adds nothing.
  for (const file of files) {
    if (settled.has(file.name)) {
      continue
    }
    let theirs: unknown

    try {
      theirs = JSON.parse(await $.fs.read(`${folder}/${file.name}`))
    } catch {
      isWhole = false
      continue
    }
    settled.add(file.name)

    if (typeof theirs !== 'object' || theirs === null) {
      continue
    }
    for (const [key, value] of Object.entries(theirs)) {
      if (!settled.has(key) && isChoice(key) && isSound(key, value) && !(await isGivenHere($, key, value))) {
        await $.store.set(key, value)
        settled.add(key)
      }
    }
  }
  const isFile = (name: unknown): boolean => files.some(file => file.name === name)

  await $.store.set('brought', isWhole ? true : [...settled].filter(one => isFile(one) || isChoice(String(one))))
}

// Documented: set in every cloud session, a project's threads too. Each has a computer of its own.
const inCloud = async ($: EngineInterface): Promise<boolean> => (await $.env.get('CLAUDE_CODE_REMOTE').catch(() => undefined)) === 'true'

// Marks a new install, under 'start': true while the line that says how to pick a color shows, false once it is gone for
// good. Nothing is saved for someone who already uses Peacock for Claude, so none of their projects take a color. It is new
// only when this copy has saved nothing and no copy has a file, not even an empty one. When that can't be told, it is not
// new. In the cloud every session has a computer of its own and would look new each time, so none is.
async function markNew($: EngineInterface): Promise<void> {
  if ((await inCloud($)) || (await $.store.keys()).length > 0) {
    return
  }
  const folder = await storeFolder($)

  if (folder === undefined) {
    return
  }
  // Claude Code makes the folder when a plugin first saves something, so on a new computer it isn't there yet.
  const files = await $.fs.list(folder).catch(error => {
    if (/\bENOENT\b/.test(String(error))) {
      return []
    }
    throw error
  })

  if (!files.some(file => /^peacock_.+\.json$/.test(file.name))) {
    await startOver($)
  }
}

// What must come before this session saves anything, because what is saved is how a new install, or a new copy, is told.
async function prepare($: EngineInterface): Promise<void> {
  await markNew($).catch(() => undefined)
  // A file that can't be read is left for the next session to try.
  await bringOver($).catch(() => undefined)
}

// How long a status or a command waits for that. A drive that is offline can take forever.
const PREPARE_MS = 5_000
// Every look at what is saved so far, and the same with that limit.
let prepared: Promise<void> | undefined
let preparedInTime: Promise<void> | undefined

/** Look at what is saved, after any look that is still going. */
function startPrepare($: EngineInterface): Promise<void> {
  const all = prepared === undefined ? prepare($) : prepared.then(() => prepare($))
  prepared = all
  preparedInTime = Promise.race([all, new Promise<void>(resolve => void $.clock.after(PREPARE_MS, () => resolve()))])

  return all
}

// The session's status, or a command, can come while the session is still starting, or even before. Whichever comes first
// starts the look, and the others wait for it.
const ready = async ($: EngineInterface): Promise<void> => {
  if (preparedInTime === undefined) {
    void startPrepare($)
  }
  await preparedInTime
}

// How many times a session ended here, so that what waited meanwhile saves nothing for it.
let ends = 0

// What a new install saves. The places are saved too, so that one can start with more on than someone who never chose any.
async function startOver($: EngineInterface): Promise<void> {
  await $.store.set('auto', true)
  await $.store.set('start', true)
  await $.store.set('places', listOf(DEFAULT_PLACES))
}

// The places it starts with here. In the cloud no install is known to be new, so there they are the ones for nothing saved.
const startPlaces = async ($: EngineInterface): Promise<Place[]> => ((await inCloud($)) ? UNSAVED_PLACES : DEFAULT_PLACES)

// The line that says how to pick a color has done its job, in every project.
async function endHint($: EngineInterface): Promise<void> {
  if ((await $.store.get('start')) === true) {
    await $.store.set('start', false)
  }
}

// Whether every project gets a color and icon without the person setting one. On from the start on a new install,
// and otherwise off unless they turn it on. Saved under 'auto'. An install that has only 'start' saved was new before
// automatic colors were on by default, so it gets them too.
async function isAuto($: EngineInterface): Promise<boolean> {
  const saved = await $.store.get('auto')

  return saved === undefined ? typeof (await $.store.get('start')) === 'boolean' : saved === true
}

// Whether the person has paused Peacock, which is for every project. Saved under 'off'.
async function isOff($: EngineInterface): Promise<boolean> {
  return (await $.store.get('off')) === true
}

// Whether Claude may run Peacock for Claude when asked in plain words. On unless the person turns it off. Saved under 'ask'.
async function isAsk($: EngineInterface): Promise<boolean> {
  return (await $.store.get('ask')) !== false
}

// Whether each session saves what it is doing for the board to show. On unless the person turned it off. Saved under 'details'.
async function hasDetails($: EngineInterface): Promise<boolean> {
  return (await $.store.get('details')) !== false
}

// The model a session uses, in plain words. Empty when Claude Code doesn't tell it. Nothing when the session didn't say, as
// on a version from before the board had models, or when what it saved is damaged.
const readModel = (saved: unknown): Pick<Row, 'model'> => {
  return typeof saved === 'string' ? { model: oneLine(saved) } : {}
}
async function modelNow($: EngineInterface): Promise<Pick<Row, 'model'>> {
  const model = await $.session.model().catch(() => undefined)

  return readModel(typeof model === 'string' ? modelName(model) : '')
}

// Save this session's line again when what it is doing changed after its status did. Nothing to do while details are off.
async function retell($: EngineInterface): Promise<void> {
  try {
    if (await hasDetails($)) {
      await beat($)
    }
  } catch (error) {
    await report($, error, 'peacock: board line not saved: ')
  }
}

// Details aren't a place, but /peacock show and hide take them too, in the singular as well.
const isDetails = (word: string): boolean => /^(activity|activities)$/i.test(word)

// Turn the board's details on or off, for every session. Off deletes what is saved at once.
async function setDetails($: EngineInterface, isOn: boolean): Promise<void> {
  // Nudges stay as they are: an older choice about them is read from this one, so it is saved by itself first.
  if (typeof (await $.store.get('nudges')) !== 'boolean') {
    await $.store.set('nudges', await hasNudges($))
  }
  await $.store.set('details', isOn)

  if (!isOn) {
    for (const key of await $.store.keys()) {
      const row = key.startsWith('session:') ? await $.store.get(key) : undefined

      if (isRow(row) && row.doing !== undefined) {
        const { doing: _dropped, ...kept } = row
        await $.store.set(key, kept)
      }
      // Left by a version that let one session answer another's question.
      if (key.startsWith('answer:')) {
        await $.store.delete(key)
      }
    }
  }
  await follow($)
  await watchAsks($)
  await $.ui.invalidate('ui.render')
}

// Whether details were on when this session last saved its line.
let wasDetailed: boolean | undefined
// How often, and how many times at most, the board looks again for the lines of the other sessions once something is on.
const CATCH_UP_MS = 1_000
const CATCH_UP_TRIES = 20

// Save this session's line for the new choice at once. Then look again each second until every session has saved what is now
// on, so the board doesn't wait for two check-ins, its own and theirs.
async function follow($: EngineInterface, tries = CATCH_UP_TRIES): Promise<void> {
  await beat($)

  if (tries > 0 && (await hasDetails($)) && (await read($, rows)).some(isAwaited)) {
    $.clock.after(CATCH_UP_MS, () => void follow($, tries - 1).catch(() => undefined))
  }
}

// Follows a choice made in another session.
async function peek($: EngineInterface): Promise<void> {
  if ((await hasDetails($)) !== wasDetailed) {
    await follow($)
  }
}

// Whether the icon place is on. Asked of the saved places, so pausing changes nothing here.
const isIcons = async ($: EngineInterface): Promise<boolean> => (await savedPlaces($)).includes('icon')

// The project's icon and a blank, to go before its name in a reply. Nothing while icons are hidden.
const iconBefore = async ($: EngineInterface, current: Look): Promise<string> => ((await isIcons($)) ? `${current.glyph} ` : '')

// What Claude reads about its tool. It rides on every request, so it is the commands and their choices only, and one line while ask is off.
const TOOL_ON = `Runs one Peacock for Claude command for the person: this project's color, icon, backdrop and pet, their favorites and the board. Use it only when they name Peacock, or are following up on a Peacock for Claude change. "Make this teal" or "show my sessions" alone can mean their own code or something else, so don't use it for those. Several changes: one call each, in order. Then tell them what changed.

Commands: ${GROUPS.filter(([title]) => title !== 'Places' && title !== 'Ask Claude').flatMap(([, rows]) => rows.map(([command]) => command)).filter(command => command !== '/peacock clear all').join('; ')}
Colors: ${Object.keys(COLORS).join(', ')}
Places: ${Object.keys(PLACES).join(', ')}
Scenes: ${Object.keys(SCENES).join(', ')}
Pets: ${Object.keys(PETS).join(', ')}
Backdrop levels: ${Object.keys(STRENGTHS).join(', ')}`
const TOOL_OFF = 'Changes this project\'s Peacock for Claude color, icon, backdrop or pet. Use it only when the person names Peacock. It is off: a call asks them to turn it on, then runs. Make one call and wait for its answer.'

// Which description this session lists. Listing the tool again under the same name replaces it.
let listed: string | undefined

async function listTool($: EngineInterface): Promise<void> {
  const description = (await isAsk($)) ? TOOL_ON : TOOL_OFF

  if (description === listed) {
    return
  }
  listed = description
  // Some sessions take no tools from mods: the colors and the typed commands work without it.
  await $.tool.register({
    name: 'peacock',
    description,
    isDeferred: false,
    inputSchema: { type: 'object', properties: { args: { type: 'string', description: 'The words after /peacock, such as "color teal" or "backdrop bubbles bold"' } }, required: ['args'] },
  }).catch(() => undefined)
}

// The places in use now: none while Peacock is paused, which leaves the app looking as it did before Peacock.
async function readPlaces($: EngineInterface): Promise<Place[]> {
  return (await isOff($)) ? [] : savedPlaces($)
}

// A project with no color keeps the app's own look. The one thing drawn for it is a pet the person picked, in a color
// of its own: the set names no colors and no style, so every other place stays the app's own until a color is chosen.
async function paintPlain($: EngineInterface, current: Look): Promise<void> {
  const pet = (await readPlaces($)).includes('pet') ? await readPet($, current.root) : undefined

  if (pet === undefined) {
    await $.theme.clear()

    return
  }
  const glass = glassOf()
  await $.theme.set({ backdrop: { scene: sceneName({ pet, color: PLAIN_PET }), ...(glass === undefined ? {} : { glass }) } })
}

// The places that take their color from the theme's colors.
const TINTED: Place[] = ['accent', 'messages', 'headings', 'tools']

// Paint the project's color in the places chosen; everything else stays the app's own.
async function paint($: EngineInterface, current: Look): Promise<void> {
  const before = linked
  // Until the links are known to have the color, no words take it from them. Two of these can overlap, such as a command and
  // the timer's. The theme sent last stands, so only the newest one says what the links have.
  paints += 1
  const mine = paints
  linked = undefined
  const links = await sendLook($, current)

  if (mine === paints) {
    linked = links
  }

  // A name drawn in the links' color has to let go of it when they change to another.
  if (linked !== before) {
    await Promise.resolve($.ui.invalidate('ui.render')).catch(() => undefined)
  }
}

/** Sends the theme, and gives back the color whose shades the links have in it: none where they have the app's own. */
async function sendLook($: EngineInterface, current: Look): Promise<string | undefined> {
  try {
    if (current.isPlain) {
      await paintPlain($, current)

      return undefined
    }
    const places = await readPlaces($)
    const c = current.color
    const { scenery, pet } = await readDrawn($, current.root, places)
    const isDrawn = scenery !== undefined || pet !== undefined
    // Colors replace the person's whole app theme, so they go only with a place that needs them. The border, a backdrop and a
    // pet do without. The band, the icon and nudges are drawn by the mod, not by the theme.
    const isTinted = places.some(place => TINTED.includes(place))

    if (!isTinted && !places.includes('border') && !isDrawn) {
      await $.theme.clear()

      return undefined
    }
    // The app works its own shades out of an accent. Pin them instead: the fill (switches, buttons) to the color as chosen,
    // and the text (links, slash commands) in each mode to the color where it reads, else to its shade for
    // it. The app drops a whole theme whose text is under 3:1, so try the most exact first and step down.
    // Shade 450 is the fill; the text shade is 600 in light mode and 300 in dark.
    const shades = linkShades(c)
    const pins = (text: number, shade: string, isPinned: boolean): Record<number, string> => ({ 450: c, ...(isPinned && { [text]: shade }) })
    const headings = places.includes('headings')
    const build = (lightText: boolean, darkText: boolean, pinFill: boolean) =>
      makeColors({
        label: `Peacock: ${current.name}`,
        ...(places.includes('accent') ? { roles: { accent: c } } : {}),
        light: { roles: { ...(places.includes('accent') && pinFill ? { accent: { seed: c, stops: pins(600, shades.light, lightText) } } : {}) } },
        dark: { roles: { ...(places.includes('accent') && pinFill ? { accent: { seed: c, stops: pins(300, shades.dark, darkText) } } : {}) } },
      })
    const paints = (made: { problems: string[] }): boolean => !made.problems.some(line => line.startsWith("Desktop won't paint"))
    const tries: [boolean, boolean, boolean][] = [[true, true, true], [true, false, true], [false, true, true], [false, false, true], [false, false, false]]
    let theme = build(false, false, false).theme
    let links: string | undefined

    for (const [lightText, darkText, pinFill] of tries) {
      try {
        const made = build(lightText, darkText, pinFill)

        if (paints(made)) {
          theme = made.theme
          links = places.includes('accent') && lightText && darkText ? c : undefined
          break
        }
      } catch {
        // A pin the design system can't use: step down to the next.
      }
    }

    if (places.includes('messages')) {
      theme.inputs = {
        ...theme.inputs,
        light: { ...theme.inputs.light, 'bg-user-message': tone(c, 0.55, 0.88), 'text-user-message': tone(c, 0.4, 0.14) },
        dark: { ...theme.inputs.dark, 'bg-user-message': tone(c, 0.45, 0.26), 'text-user-message': tone(c, 0.3, 0.94) },
      }
    }
    // The border of your bubbles takes the color as chosen, through the conversation's own style.
    const hex = c as `#${string}`
    const style: { Heading?: { color: 'text-user-message' }; ToolUse?: { color: 'text-user-message' } & Partial<typeof SOLID>; AssistantMessage?: typeof SOLID; UserMessage?: { borderColor?: `#${string}`; borderWidth?: number; color?: 'text-primary' } } = {}

    if (headings || places.includes('tools')) {
      // Words in a heading or a tool row need a color for each mode, and the mod is never told the mode. The app has four color names a
      // theme may give per mode; this borrows the one for the words in your bubbles, and hands those words back
      // to the app's own text color. Each mode gets the color as chosen where such words can be read in it, and
      // the design system's shade of the same hue where it can't.
      const stock = makeColors({ label: 'shade', roles: { pro: c } }).theme.inputs
      const reads = (behind: string): boolean => contrast(c, behind) >= HEADING_BAR
      theme.inputs = {
        ...theme.inputs,
        light: { ...theme.inputs.light, 'text-user-message': (reads(HEADING_ON.light) ? c : (stock.light?.['role-pro-600'] ?? c)) as `#${string}` },
        dark: { ...theme.inputs.dark, 'text-user-message': (reads(HEADING_ON.dark) ? c : (stock.dark?.['role-pro-300'] ?? c)) as `#${string}` },
      }
      style.UserMessage = { color: 'text-primary' }
    }

    if (headings) {
      style.Heading = { color: 'text-user-message' }
    }

    if (places.includes('tools')) {
      style.ToolUse = { color: 'text-user-message' }
    }

    if (places.includes('border')) {
      style.UserMessage = { ...style.UserMessage, borderColor: hex, borderWidth: 1 }
    }
    // A pet by itself is a backdrop to the app too. The solid color is the page's own, so it doesn't show.
    // Claude's replies get it for the tool rows alone too: the app gives them this color by its name in any case.
    if (isDrawn && (style.Heading !== undefined || style.ToolUse !== undefined)) {
      const { light, dark } = theme.inputs as { light: Record<string, string>; dark: Record<string, string> }
      theme.inputs = {
        ...theme.inputs,
        light: { ...theme.inputs.light, 'bg-assistant-message': (light['gray-10'] ?? HEADING_ON.light) as `#${string}` },
        dark: { ...theme.inputs.dark, 'bg-assistant-message': (dark['gray-850'] ?? HEADING_ON.dark) as `#${string}` },
      }
      style.AssistantMessage = SOLID

      if (style.ToolUse !== undefined) {
        style.ToolUse = { ...style.ToolUse, ...SOLID }
      }
    }
    const styled = Object.keys(style).length > 0
    const glass = glassOf(scenery)
    // The backdrop rides in the same call as the colors: a later call replaces the whole theme.
    const backdrop = !isDrawn ? {} : { backdrop: { scene: sceneName({ scenery, pet, color: c }), ...(glass === undefined ? {} : { glass }) } }
    const colors = isTinted ? { colors: theme } : {}
    // A build that doesn't take a style or a backdrop throws: step down to what it takes, and with nothing left, to the app's own look.
    await $.theme
      .set({ ...colors, ...(styled ? { style } : {}), ...backdrop })
      .catch(() => $.theme.set({ ...colors, ...backdrop }))
      .catch(() => (isTinted ? $.theme.set(colors) : $.theme.clear()))

    return links
  } catch (error) {
    $.ui.log(`peacock: color not set: ${String(error)}`)

    return undefined
  }
}

// What a script's run saves instead of a line, by its id: when it last checked in.
const SCRIPT = 'script:'

/** Whether a script's run checked in lately. One that crashed doesn't, and its session can be opened again by a person. */
const isFresh = (at: unknown, now: number): boolean => typeof at === 'number' && Math.abs(now - at) <= STALE_MS

/**
 * Whether a script runs this session (`claude -p`, the SDK), so nobody can go to it. Nothing draws one. That alone says
 * little: an app draws its session only a little after it starts. A run that Claude starts in the desktop app goes by the
 * app's name too, and is told by CLAUDECODE, which Claude Code sets for the commands it runs.
 */
async function isScripted($: EngineInterface): Promise<boolean> {
  try {
    const isStarted = (await $.env.get('CLAUDE_CODE_ENTRYPOINT'))?.startsWith('sdk') === true || (await $.env.get('CLAUDECODE')) === '1'

    // Once drawn it is a person's, also while its window is closed.
    wasDrawn ||= isStarted && (await $.session.surfaces()).length > 0

    return isStarted && !wasDrawn
  } catch {
    return false
  }
}

// Write this session's line to the shared store and read everyone else's.
async function beat($: EngineInterface): Promise<void> {
  const current = await read($, look)

  if (current === null || sessionId === '') {
    return
  }
  const now = await $.clock.now()
  const state = await read($, status)
  // Noted first: a choice changed while this runs then looks new, and the line is saved again.
  const isDetailed = await hasDetails($)
  wasDetailed = isDetailed
  // The agents matter only once Claude's own turn is over and the session is still busy.
  const told = isDetailed ? activity.now(state, state.status === 'busy' ? await $.agent.list().catch(() => []) : []) : undefined
  const doing = told
  const isScript = await isScripted($)
  // Nothing is waited for from its id on: /clear can give the session another one.
  const mine: Row = { ...current, ...state, canTell: true, ...(doing === undefined ? {} : { doing }), ...(await modelNow($)), id: sessionId, at: now }

  if (isEnded) {
    return
  }
  // The board leaves a script's run out. Claude Code's own list can call it an app's session, so it says here that it isn't.
  lineSave = isScript ? $.store.set(`${SCRIPT}${sessionId}`, now) : $.store.set(`session:${sessionId}`, mine)
  // The other sessions' lines are read either way, so this board stays up to date.
  let canSave = await orLater(lineSave)
  // Each refusal takes a while, so after the first one the rest is left for the next check-in.
  const drop = async (key: string): Promise<void> => {
    canSave = canSave && (await orLater($.store.delete(key)))
  }

  if (wasScript && !isScript) {
    await drop(`${SCRIPT}${sessionId}`)
  }
  // Left as it was when that failed, so the next check-in tries again.
  wasScript = isScript || (wasScript && !canSave)

  const seen: Row[] = []
  const keys = await $.store.keys()
  // This session's own line is the one just made, also when it could not be saved: the saved one can be old or missing.
  const ownKey = isScript ? undefined : `session:${mine.id}`

  if (ownKey !== undefined && !keys.includes(ownKey)) {
    keys.push(ownKey)
  }

  for (const key of keys) {
    if (key.startsWith(SCRIPT) && !isFresh(await $.store.get(key), now)) {
      await drop(key)
    }

    if (!key.startsWith('session:')) {
      continue
    }
    const row = key === ownKey ? mine : await $.store.get(key)

    if (!isRow(row) || !(Math.abs(now - row.at) <= STALE_MS)) {
      // A session that stopped checking in has closed or crashed. One from the future was written before the clock was set back.
      await drop(key)
      continue
    }
    if (isWholeRow(row)) {
      const { doing: saved, model, ...line } = row
      const theirs = isDetailed ? readDoing(saved) : undefined
      seen.push({ ...line, ...(theirs === undefined ? {} : { doing: theirs }), ...readModel(model) })
    }
  }
  torn = undefined
  // Only when a time on show would change, so the band isn't drawn again at every check-in for nothing.
  const last = await read($, checkedAt)

  if (seen.some(row => elapsedText(row.since, last) !== elapsedText(row.since, now))) {
    await update($, checkedAt, () => now)
  }
  await update($, rows, () => inOrder(seen, now))

  // Claude Code's own list is read only while the board is open.
  if ((await $.ui.panes().catch(() => [])).some(pane => pane.id === BOARD)) {
    const told = JSON.stringify([...(await readListed($))].map(([id, { title, open }]) => [id, title, open?.status, open?.waitingFor, elapsedText(open?.since, now)]))

    if (told !== (await read($, openList))) {
      await update($, checkedAt, () => now)
      await update($, openList, () => told)
    }
    // Not waited for: Claude Code fetches that list, and the check-in shouldn't wait on the network.
    void lookAway($)
  }
}

// What this session last drew, so the timer can tell when another session changed it.
let drawn = ''

// What the app says about the chat's part of the window, in columns: how wide it is, and the free room beside the
// message box. It doesn't say how wide the window is or whether a side panel is open, so a pet is placed from these.
const chat = { now: 0, room: 0 }
// A side panel known to be open beside the chat, in columns across its body: one of a plugin's panes was drawn docked
// there since the chat's width last changed. Opening or closing a panel changes that width, which forgets this, and a
// pane still docked is drawn again and says so again. The app's own panels say nothing, and stay unknown.
const dock: { columns?: number } = {}
// A docked pane's frame and padding around its body, in points. Measured on a screenshot of the app.
const DOCK_FRAME = 48
// The pet the backdrop last drew, and where, so a spot that has since changed can be drawn again.
const shown: { pet?: Pet; spot: string } = { spot: '' }
// How far a pet sits from the message box.
const PET_GAP = 20

// Where the pet goes in an ordinary session. The app frosts the chat, so the only clear place is the gap to the
// right of the message box, which a side panel or a smaller window makes narrower. With room for it at full size,
// the pet sits there, next to the box. Without, it is `away`: the backdrop draws none, and a small one sits in the
// band, or by itself on top of the message box when the band is off. It reads only what the app last said, so
// anything that shows a pet can ask it.
function petSpot(scene: Pet): Spot {
  if (chat.now === 0) {
    return {}
  }
  const column = columnWidth(chat.now, chat.room)
  const pane = Math.round(chat.now * column)
  const gap = Math.round(chat.room * column) + ROOM_PAD

  if (gap < PET_WIDTH[scene] + PET_GAP + PET_EDGE) {
    return { isAway: true }
  }
  // Clear of the message box and of the shadow around it, and nearer the middle of the room when there is more of it.
  const clear = Math.min(Math.max(Math.round((gap - PET_WIDTH[scene]) / 2), PET_GAP), PET_GAP * 2)

  return dock.columns === undefined ? { right: gap - clear, left: pane - gap + clear, pane } : { right: gap - clear + Math.round(dock.columns * column) + DOCK_FRAME }
}

const signature = async ($: EngineInterface, current: Look): Promise<string> => JSON.stringify([current.root, current.color, current.glyph, current.isPlain === true, current.hasIcon === true, await $.store.get('start'), await readPlaces($), await readBackdrop($, current.root), await readPet($, current.root), await readFavorites($)])

async function apply($: EngineInterface): Promise<Look> {
  const current = await resolveLook($)
  await update($, look, () => current)
  await paint($, current)
  drawn = await signature($, current)
  await beat($)

  return current
}

// Every beat: pick up a color, icon, place, favorite or on/off change made in another session, then check in.
async function sync($: EngineInterface): Promise<void> {
  // After /clear, or a resume in the same window, the session goes on under another id with what it kept in memory gone,
  // and nothing starts it again. So it takes up the new id here, leaves its old line behind and draws afresh.
  const id = await $.session.id()
  const isSwapped = id !== sessionId

  if (isSwapped || (await read($, look)) === null) {
    if (isSwapped) {
      const left = sessionId
      sessionId = id
      activity = new Activity()
      await orLater($.store.delete(`session:${left}`))
      await orLater($.store.delete(`${SCRIPT}${left}`))
    }
    await apply($)
    await $.ui.invalidate('ui.render')

    return
  }
  if ((await signature($, await resolveLook($))) !== drawn) {
    await apply($)
    await $.ui.invalidate('ui.render')

    return
  }
  await beat($)
}

const STATUS_TITLE = '**Peacock status**'
// The icon shares the color's line, after this.
const ICON_LABEL = ' · Icon: '
// Where the status is drawn as a table, its first column is narrow, so the long labels are shorter there.
const STATUS_LABELS: Record<string, string | undefined> = { 'Places on': 'On', 'Places off': 'Off', 'Automatic colors': 'Auto colors', 'Board activity': 'Activity' }
const STATUS_LABEL_WIDTH = 11

// What is set right now, as one block: /peacock status shows it, and so does every command that changes something.
async function statusBlock($: EngineInterface): Promise<string> {
  const current = await resolveLook($)
  const paused = await isOff($)
  const lit = await savedPlaces($)
  const dark = (Object.keys(PLACES) as Place[]).filter(place => !lit.includes(place))
  const named = Object.keys(COLORS).find(name => COLORS[name as keyof typeof COLORS] === current.color)
  const icons = lit.includes('icon')
  const { scenery, pet } = await readDrawn($, current.root, lit)
  const behind = [...(scenery === undefined ? [] : [`Backdrop: ${scenery.scene}, ${scenery.strength}`]), ...(pet === undefined ? [] : [`Pet: ${petLabel(pet)}`])]
  const lines = [
    `- Color: ${current.isPlain ? 'none set for this project' : named === undefined ? current.color : `${named} (${current.color})`}${icons ? `${ICON_LABEL}${current.isPlain && !current.hasIcon ? 'none set' : current.glyph}` : ''}`,
    // Said only when it is on: it says where a color nobody picked came from.
    ...((await isAuto($)) ? ['- Automatic colors: on for every project'] : []),
    ...((await hasDetails($)) ? [] : ['- Board activity: off; /peacock show activity turns it on']),
    // Said only when it is off: on is how it starts.
    ...((await isAsk($)) ? [] : ['- Ask Claude: off; /peacock ask on turns it on']),
    // Said only when it is paused: otherwise the colors on screen already say it is on.
    ...(paused ? ['- Peacock: paused in every project; /peacock resume brings the colors back'] : []),
    `- Places on: ${lit.length === 0 ? 'none' : lit.join(', ')}`,
    `- Places off: ${dark.length === 0 ? 'none' : dark.join(', ')}`,
    // The backdrop and the pet share a line. Each is said only when it is on.
    ...(behind.length === 0 ? [] : [`- ${behind.join(' · ')}`]),
  ]

  return `${STATUS_TITLE}${version === '' ? '' : ` · ${version}`}\n\n${lines.join('\n')}`
}

// The first line of a reply in a project with no color, where most changes can't be seen: only an icon and a pet are
// drawn without one. In bold and with a sign, so it isn't read past.
const noColor = (icons: boolean): string => `**⚠️ This project has no color, so some changes won't show until you set one.** Try \`/peacock green\`, \`/peacock pick\` to choose from a list, or \`/peacock auto on\` to give every project a color. Only ${icons ? 'an icon or a pet' : 'a pet'} shows without a color.`

// Whether a place draws the project's color. An icon shows without one, and nudges have none.
const needsColor = (place: Place): boolean => place !== 'icon' && place !== 'nudges'

// Puts that line above a reply. Not while Peacock is paused or every place is off: then a color wouldn't show either.
const flagged = async ($: EngineInterface, text: string): Promise<{ text: string }> => ({ text: (await resolveLook($)).isPlain && (await readPlaces($)).some(needsColor) ? `${noColor(await isIcons($))}\n\n${text}` : text })

// A command that changed something says what it did, then shows the status.
const done = async ($: EngineInterface, did: string): Promise<{ text: string }> => flagged($, `${did}\n\n${await statusBlock($)}`)

/** Said while paused, after a choice is saved or listed: it is kept, and draws nothing yet. */
const UNTIL_RESUMED = 'Peacock for Claude is paused, so nothing shows until you type /peacock resume.'

/** Said when a project has no backdrop to show: what to pick. */
const noScene = (project: string): string =>
  `${project} has no backdrop yet: pick one with ${Object.keys(SCENES).map(scene => `/peacock backdrop ${scene}`).join(', ').replace(/, (?=[^,]*$)/, ' or ')}.`

/** For a color with other words around it: asks which was meant, naming each color typed. Undefined when there is none. */
const whichColor = (words: string[]): string | undefined => {
  const typed = words.map(word => colorWord(word.replace(/[,.;:!?]+$/, ''))).filter(word => typedColor(word) !== undefined)
  // Four is plenty to choose from, and keeps the reply short whatever was typed.
  const commands = [...new Set(typed)].slice(0, 4).map(color => `/peacock ${color}`)

  if (words.length < 2 || commands.length === 0) {
    return undefined
  }

  return commands.length === 1
    ? `Did you mean ${commands[0]}? Type the color with no other words.`
    : `A project has one color at a time. Did you mean ${commands.slice(0, -1).join(', ')} or ${commands.at(-1)}?`
}

const drawsNothing = (reason: string): boolean => reason.startsWith('no-surface')

/** Why a panel didn't open. Claude Code's own reason for a session that draws nothing, as through Remote Control, is written for developers. */
const notShown = (what: string, command: string, reason: string): string =>
  drawsNothing(reason)
    ? `This session can't show the ${what} right now. If it just opened, type /peacock ${command} again. Nothing Peacock for Claude draws shows in a session you open through Remote Control, or in a script: there, start a session in a terminal, or a Local one in the desktop app.`
    : `The ${what} could not be shown here: ${reason}.`

// How long a command waits for the app's window, and how often it looks. The desktop app can run the first command a moment
// before its window joins the session, and until then Claude Code says that nothing can draw.
const WINDOW_MS = 3_000
const WINDOW_STEP_MS = 100

/** Waits for the app's window, and says whether it joined. */
async function joins($: EngineInterface): Promise<boolean> {
  for (let waited = 0; waited < WINDOW_MS; waited += WINDOW_STEP_MS) {
    await $.clock.sleep(WINDOW_STEP_MS)

    if ((await $.session.surfaces()).length > 0) {
      return true
    }
  }

  return false
}

/** Open a panel the person asked for. In a session that just started, that waits for the window. */
async function openPanel($: EngineInterface, id: string, title: string): ReturnType<EngineInterface['ui']['open']> {
  const pane = { id, title, focus: true as const }
  const first = await $.ui.open(pane)

  // A script has no window to wait for.
  if (first.isPlaced || !drawsNothing(first.reason) || (await isScripted($))) {
    return first
  }

  return (await joins($)) ? $.ui.open(pane) : first
}

// Everything /peacock does, by the words after it: typed by the person, or run by Claude's tool.
async function runPeacock($: EngineInterface, args: string): Promise<{ text: string }> {
  const words = args.trim().split(/\s+/)
  // A bare color works too: /peacock blue is /peacock color blue.
  const [first = '', ...rest] = typedColor(words[0] ?? '') !== undefined && words.length === 1 ? ['color', ...words] : words
  const verb = commandOf(first)
  const value = rest.join(' ')
  // Asked afresh, not remembered: the desktop app starts a session in a temporary folder and moves it to the project.
  const current = await resolveLook($)

  // It moved since the last check-in, so everything drawn is for the old folder: the board would list it there.
  if ((await read($, look))?.root !== current.root) {
    await apply($)
    await $.ui.invalidate('ui.render')
  }
  const key = `look:${current.root}`
  // The folder's name as it is written in a reply.
  const project = inReply(current.name)
  const saved = ((await $.store.get(key)) ?? {}) as Saved

  if (verb === '') {
    if (await isOff($)) {
      return { text: `Peacock is paused in every project. ${current.isPlain ? '/peacock resume brings it back.' : `/peacock resume brings back ${await iconBefore($, current)}${project}, color ${current.color}.`}\n\n${HELP}` }
    }
    if (current.isPlain) {
      return flagged($, HELP)
    }
    return { text: `${await iconBefore($, current)}${project}: color ${current.color}${saved.color === undefined ? ', its automatic one. Choose another with /peacock pick' : ''}.\n\n${HELP}` }
  }

  if (verb === 'status') {
    return flagged($, await statusBlock($))
  }

  if (verb === 'help') {
    return { text: HELP }
  }

  if (verb === 'board') {
    await beat($)
    const opened = await openPanel($, BOARD, 'Peacock for Claude')
    // The sessions beyond this computer come a moment later, and the board draws again when they do.
    void lookAway($)

    return { text: opened.isPlaced ? 'The board is ready in the side panel. Open the panel if it is closed.' : notShown('board', 'board', opened.reason) }
  }


  // With no color after it, /peacock color opens the list too.
  if (verb === 'pick' || (verb === 'color' && value === '')) {
    await update($, tried, () => null)
    const opened = await openPanel($, PICKER, 'Peacock colors')

    return { text: opened.isPlaced ? 'The color list is ready in the side panel. Open the panel if it is closed, then click a color to use it in this project, or type any other in its box.' : `${notShown('color list', 'pick', opened.reason)} Or type a color's name after /peacock: ${Object.keys(COLORS).join(', ')}.` }
  }

  if (verb === 'auto') {
    const word = value.trim().toLowerCase()

    if (word === '') {
      return { text: (await isAuto($)) ? 'Automatic colors are on: every project has a color and icon, and no two get the same color while there are any left. /peacock auto off turns them off.' : `Automatic colors are off: a project has a color only once you set one. /peacock auto on gives every project a color and icon.` }
    }
    if (word !== 'on' && word !== 'off') {
      return { text: `Peacock doesn't know "auto ${value.trim()}". Use /peacock auto on or /peacock auto off.` }
    }
    await $.store.set('auto', word === 'on')
    // The line about picking a color speaks of how projects started, which they have now changed.
    await endHint($)
    await apply($)
    await $.ui.invalidate('ui.render')

    return done($, word === 'on' ? 'Automatic colors are on: every project now has a color and icon, and no two get the same color while there are any left. The ones you set keep yours.' : 'Automatic colors are off: only the projects you set have a color.')
  }

  if (verb === 'ask') {
    const word = value.trim().toLowerCase()

    if (word === 'on' || word === 'off') {
      await $.store.set('ask', word === 'on')

      return done($, word === 'on' ? 'Claude can now run Peacock for Claude when you name it, such as "make Peacock teal with a rocket icon".' : 'Claude can no longer run Peacock for Claude. If you ask it for a change, you get the choice to turn this back on.')
    }

    return { text: word === '' ? `Asking Claude in plain words is ${(await isAsk($)) ? 'on. /peacock ask off turns it off.' : 'off. /peacock ask on turns it on.'}` : `Peacock for Claude doesn't know "ask ${value.trim()}". Use /peacock ask on or /peacock ask off.` }
  }

  if (verb === 'pause' || verb === 'resume') {
    if (value !== '') {
      return { text: `Peacock doesn't know "${verb} ${value}". /peacock ${verb} is the whole command, and it covers every project.` }
    }
    await $.store.set('off', verb === 'pause')
    await apply($)
    await $.ui.invalidate('ui.render')

    return done($, verb === 'pause' ? 'Peacock is paused: Claude looks as it did before Peacock, in every project. Your choices are kept, and /peacock resume brings them back.' : current.isPlain ? 'Peacock is back.' : `Peacock is back: ${await iconBefore($, current)}${project}, color ${current.color}.`)
  }

  if (verb === 'clear' && value !== '' && value !== 'all') {
    return { text: `Peacock doesn't know "clear ${value}". Use /peacock clear for this project, or /peacock clear all for every project.` }
  }

  if (verb === 'clear' && value === 'all') {
    const isCloud = await inCloud($)

    if (!(await sure($, `Clear everything Peacock has saved, in every project? That is every color, icon, backdrop and pet you chose, your places and your favorites. ${isCloud ? 'No project will have a color' : 'Every project will have an automatic color, as on a new install'}. It cannot be undone.`, 'Clear everything'))) {
      return { text: 'Nothing was cleared.' }
    }
    for (const one of await $.store.keys()) {
      // Whether Claude may run commands stays as the person set it.
      if (!one.startsWith('session:') && !one.startsWith(SCRIPT) && one !== 'ask') {
        await $.store.delete(one)
      }
    }
    // What was cleared here must not come back from another copy.
    await $.store.set('brought', true)

    // As on a new install: automatic colors, the line that says how to pick one, and the places it starts with. Not in
    // the cloud, where nothing starts with a color.
    if (!isCloud) {
      await startOver($)
    }
    await apply($)
    await $.ui.invalidate('ui.render')

    return done($, `Everything Peacock saved is cleared: every project's color, icon, backdrop and pet, your places and your favorites.${isCloud ? '' : ' Every project has an automatic color, as on a new install. /peacock pick gives this one another.'}`)
  }

  if (verb === 'reset') {
    if (value !== '') {
      return { text: `Peacock for Claude doesn't know "reset ${value}". /peacock reset is the whole command.${/^icons?$/i.test(value) ? ' /peacock icon reset drops the icon you chose.' : ''} Nothing changed.` }
    }
    if (await isOff($)) {
      return { text: 'Peacock for Claude is paused, so nothing was reset. /peacock resume brings it back.' }
    }
    const places = await savedPlaces($)
    const first = await startPlaces($)
    const extra = places.filter(place => !first.includes(place))
    const missing = first.filter(place => !places.includes(place))
    // The backdrop and the pet, the backdrop with its strength. The color and the icon are not part of a reset.
    const { color: _color, glyph: _glyph, ...scenery } = saved
    const mine = savedWords(scenery)
    const isMoved = extra.length > 0 || missing.length > 0

    if (!isMoved && mine.length === 0) {
      return done($, `There is nothing to reset: only the places Peacock for Claude starts with are on, and ${project} has no backdrop or pet.`)
    }
    const changes = [
      ...(extra.length > 0 ? [`turns off ${sentence(extra)}`] : []),
      ...(missing.length > 0 ? [`turns on ${sentence(missing)}`] : []),
    ]
    const question = `Go back to how Peacock for Claude starts? ${isMoved ? `This ${changes.join(' and ')}, in every project.` : ''}${mine.length > 0 ? `${isMoved ? ' It also' : 'This'} forgets the ${sentence(mine)} of ${current.name}.` : ''} Colors, icons and favorites are kept.`
    const { scene, strength } = await readBackdrop($, current.root)
    const pet = await readPet($, current.root)

    if (!(await sure($, question, 'Reset'))) {
      return { text: 'Nothing was reset.' }
    }
    // The yes was about what the question named, as with clear. The project is saved first: if it changed, so do no places.
    let isSame = JSON.stringify(await savedPlaces($)) === JSON.stringify(places)

    if (isSame) {
      await edit($, key, now => {
        isSame = JSON.stringify(now ?? {}) === JSON.stringify(saved)

        if (!isSame || mine.length === 0) {
          return now
        }
        // Older versions saved a strength for the pet too.
        const { scene: _scene, strength: _strength, pet: _pet, petStrength: _petStrength, ...kept } = saved as Saved & { petStrength?: unknown }

        return Object.keys(kept).length === 0 ? undefined : kept
      })
    }
    if (!isSame) {
      return { text: 'Nothing was reset: your choices changed while the question was open. Run /peacock reset again to see what it would do now.' }
    }
    if (isMoved) {
      await editPlaces($, () => first)
    }
    await apply($)
    await watchAsks($)
    await $.ui.invalidate('ui.render')
    // Picking a scene or a pet turns its place on too, so these come before the places that were hidden.
    const hide = [...missing, ...(scene !== undefined && !places.includes('backdrop') ? ['backdrop'] : []), ...(pet !== undefined && !places.includes('pet') ? ['pet'] : [])]
    const back = [
      ...(scene === undefined ? [] : [`/peacock backdrop ${scene} ${strength}`]),
      ...(pet === undefined ? [] : [`/peacock pet ${pet}`]),
      ...(extra.length > 0 ? [`/peacock show ${extra.join(' ')}`] : []),
      ...(hide.length > 0 ? [`/peacock hide ${hide.join(' ')}`] : []),
    ]

    return done($, `Peacock for Claude is back to how it starts${isMoved ? ', in every project' : ''}.${mine.length > 0 ? ` The ${sentence(mine)} of ${project} ${mine.length > 1 ? 'are' : 'is'} forgotten.` : ''} Colors, icons and favorites are kept.${back.length === 0 ? '' : ` To undo this: ${back.map(line => `\`${line}\``).join(', then ')}.`}`)
  }

  if (verb === 'clear') {
    const mine = savedWords(saved)

    if (mine.length === 0) {
      return { text: `There is nothing to clear: you have set nothing for ${project}.${(await isAuto($)) ? ' Its color is the automatic one. /peacock pick changes it, and /peacock auto off leaves a color only where you set one.' : ''}` }
    }
    const question = `Forget everything you set for ${current.name}: its ${sentence(mine)}?${(await isAuto($)) ? ' Its color and icon will be the automatic ones.' : ''} It cannot be undone.`

    if (!(await sure($, question, 'Clear this project'))) {
      return { text: 'Nothing was cleared.' }
    }
    // The yes was about what the question named. If another session changed it since, nothing is deleted.
    let isSame = true
    await edit($, key, now => {
      isSame = JSON.stringify(now ?? {}) === JSON.stringify(saved)

      return isSame ? undefined : now
    })

    if (!isSame) {
      return { text: `Nothing was cleared: what is set for ${project} changed while the question was open. Run /peacock clear again to see what it would forget now.` }
    }
    await endHint($)
    const fresh = await apply($)
    await $.ui.invalidate('ui.render')

    return done($, `Everything you set for ${project} is forgotten${fresh.isPlain ? ', so it has no color now' : `, and it has its automatic look again: ${await iconBefore($, fresh)}${fresh.color}`}. Your places and favorites are shared by every project, so they are kept.`)
  }

  if (verb === 'color') {
    const picked = typedColor(value)

    if (picked === undefined) {
      const which = whichColor(rest)

      if (which !== undefined) {
        return { text: which }
      }
      const meant = nearest(value, Object.keys(COLORS))

      return { text: `Peacock doesn't know the color "${value.trim()}".${meant === undefined ? '' : ` Did you mean /peacock color ${meant}?`} Give a color name (${Object.keys(COLORS).join(', ')}) or a hex such as #b5179e. /peacock pick has those and more to click.` }
    }
    // One it already has was settled when it was picked.
    const { color, note = '' }: { color?: string; note?: string } = !current.isPlain && picked === current.color ? { color: picked } : await settleColor($, picked)

    if (color === undefined) {
      return { text: `Nothing changed: ${current.isPlain ? `${project} still has no color` : `${project} is still ${current.color}`}.${note}` }
    }
    // The app can move a new session from an empty folder to its project while the question waits for an answer.
    const now = await resolveLook($)
    await editLook($, `look:${now.root}`, { color })
    await apply($)

    return done($, `${inReply(now.name)} is now ${color !== picked || colorWord(value).startsWith('#') ? color : `${colorWord(value)} (${color})`}.${note} Every session in this project picks it up within 15 seconds.`)
  }

  if ((verb === 'show' || verb === 'hide') && rest.some(isDetails)) {
    // Details are on or off for the board, not a place for the color, so they are not mixed.
    if (!rest.every(isDetails)) {
      return { text: `Activity is part of the board, not a place for the color. Nothing changed: run /peacock ${verb} activity by itself.` }
    }
    await setDetails($, verb === 'show')

    return done(
      $,
      verb === 'show'
        ? 'The board now shows activity: what each working session is doing and what each waiting one asks. It is saved only on this computer, while a session is open. /peacock hide activity turns it off.'
        : 'The board no longer shows activity, and what was saved for it is deleted, in every session. /peacock show activity turns it on again.',
    )
  }

  if (verb === 'show' || verb === 'hide') {
    // A change made while paused is saved like any other, and draws nothing until the person resumes. The reply says so.
    const paused = await isOff($)
    const places = await savedPlaces($)
    const list = (shown: Place[]): string => (Object.keys(PLACES) as Place[]).map(place => `- **${shown.includes(place) ? 'on' : 'off'}** \`${place}\`: ${PLACES[place]}`).join('\n')

    if (rest.length === 0) {
      return flagged($, `${paused ? `${UNTIL_RESUMED} Then this is where` : 'Where'} this project's color shows:\n\n${list(places)}\n\nChange it with /peacock show <place> or /peacock hide <place>. Several at once works: /peacock show messages headings.`)
    }
    const unknown = rest.filter(word => placeOf(word) === undefined)

    if (unknown.length > 0) {
      const meant = unknown.map(word => nearest(word, [...Object.keys(PLACES), 'activity'])).filter(word => word !== undefined)

      return { text: `Peacock can't color "${unknown.join(', ')}".${meant.length === 0 ? '' : ` Did you mean /peacock ${verb} ${meant.join(' ')}?`} The places are: ${Object.keys(PLACES).join(', ')}.` }
    }
    const named = [...new Set(rest.map(placeOf).filter(place => place !== undefined))]
    await editPlaces($, now => (Object.keys(PLACES) as Place[]).filter(place => (verb === 'show' ? now.includes(place) || named.includes(place) : now.includes(place) && !named.includes(place))))
    await apply($)
    await watchAsks($)
    await $.ui.invalidate('ui.render')
    const chosen = await readBackdrop($, current.root)
    const isBare = verb === 'show' && named.includes('backdrop') && chosen.scene === undefined
    const petless = verb === 'show' && named.includes('pet') && (await readPet($, current.root)) === undefined

    return done($, `${paused ? 'Saved: turned' : 'Turned'} ${verb === 'show' ? 'on' : 'off'} ${named.join(', ')}.${paused ? ` ${UNTIL_RESUMED}` : ''}${petless ? ` ${project} has no pet yet: pick one with /peacock pet cat, or see them all with /peacock pet.` : ''}${isBare ? ` ${noScene(project)}` : ''}`)
  }

  // As with show and hide, a pet or a backdrop picked while paused is saved and waits for the person to resume.
  const paused = (verb === 'pet' || verb === 'backdrop') && (await isOff($))
  const kept = (did: string): Promise<{ text: string }> => done($, paused ? `Saved. ${did} ${UNTIL_RESUMED}` : did)

  if (verb === 'pet') {
    // "red panda" and "red-panda" work too.
    const [first = '', ...extra] = rest.join(' ').toLowerCase().replace(/^red[ -]panda\b/, 'redpanda').split(' ')
    const places = await savedPlaces($)
    const mine = await readPet($, current.root)
    const isShowing = places.includes('pet')
    const choices = `Pets: ${Object.keys(PETS).map(pet => `\`${pet}\``).join(', ')}.`

    if (first === '') {
      const state = mine === undefined ? `${project} has no pet yet.` : isShowing ? `The pet is on: ${petLabel(mine)}.` : `The pet is hidden. /peacock show pet brings back the ${petLabel(mine)}.`

      return { text: `${state} It shows in the desktop app, not the terminal, VS Code or the mobile app yet.${paused ? ` ${UNTIL_RESUMED}` : ''}\n\n${choices}\n\nPick with /peacock pet <pet>.` }
    }
    if (!isPet(first) || extra.length > 0) {
      const meant = nearest(first, Object.keys(PETS))

      return { text: `Peacock doesn't know the pet "${rest.join(' ')}".${meant === undefined || isPet(first) ? '' : ` Did you mean /peacock pet ${meant}?`} ${choices}` }
    }
    await editLook($, key, { pet: first })
    await editPlaces($, now => (now.includes('pet') ? now : [...now, 'pet']))
    await apply($)
    await $.ui.invalidate('ui.render')

    return kept(`${project} now has a pet ${petLabel(first)}. It shows in the desktop app.${current.isPlain ? ' It is cyan until this project has a color, such as /peacock green.' : ''}`)
  }

  if (verb === 'backdrop') {
    const [first = '', second = '', ...extra] = rest.map(word => word.toLowerCase())
    const places = await savedPlaces($)
    const chosen = await readBackdrop($, current.root)
    const isShowing = places.includes('backdrop') && chosen.scene !== undefined
    const choices = `Scenes: ${Object.keys(SCENES).map(scene => `\`${scene}\``).join(', ')}. Strengths: ${Object.keys(STRENGTHS).map(level => `\`${level}\``).join(', ')}.`

    if (first === '') {
      const state = isShowing ? `The backdrop is on: ${chosen.scene}, ${chosen.strength}.` : chosen.scene === undefined ? noScene(project) : `The backdrop is off. /peacock backdrop ${chosen.scene} turns it on.`

      return flagged($, `${state} It shows in the desktop app, not the terminal, VS Code or the mobile app yet.${paused ? ` ${UNTIL_RESUMED}` : ''}\n\n${choices}\n\nPick with /peacock backdrop <scene> [level].`)
    }
    // The scene, and a strength after it if given: /peacock backdrop bubbles bold.
    if (!isScene(first) || (second !== '' && !isStrength(second)) || extra.length > 0) {
      const meant = nearest(first, Object.keys(SCENES))

      return { text: `Peacock doesn't know the backdrop "${rest.join(' ')}".${meant === undefined || isScene(first) ? '' : ` Did you mean /peacock backdrop ${meant}?`} ${choices}` }
    }
    let strength: Strength = DEFAULT_STRENGTH
    await edit($, key, now => {
      const was = (now ?? {}) as Saved
      strength = isStrength(second) ? second : levelOf(was.strength)

      return { ...was, scene: first, strength }
    })
    await editPlaces($, now => (now.includes('backdrop') ? now : [...now, 'backdrop']))
    await apply($)
    await $.ui.invalidate('ui.render')

    return kept(`${project} now has the ${first} backdrop, ${strength}. It shows in the desktop app.`)
  }

  if (verb === 'surprise') {
    const color = surpriseColor(current.color)
    await editLook($, key, { color })
    await apply($)

    return done($, `Surprise: ${project} is now ${color}. Run /peacock surprise again for another, or /peacock favorite save <name> to keep it.`)
  }

  if (verb === 'favorites' || verb === 'favorite') {
    const favorites = await readFavorites($)
    const [first = '', ...more] = rest
    const names = Object.keys(favorites)

    if (first === '') {
      return { text: names.length === 0 ? 'No favorites yet. Save this color with /peacock favorite save <name>.' : `Your favorites:\n\n${names.map(name => `- \`${name}\`: ${favorites[name]}`).join('\n')}\n\nUse one with /peacock favorite <name>.` }
    }

    if (first === 'save' || first === 'remove') {
      const name = more.join(' ').toLowerCase()

      return { text: name === '' ? `Give a name, such as /peacock favorite ${first} client work` : await editFavorite($, current, first, name) }
    }
    const name = rest.join(' ').toLowerCase()
    const color = own(favorites, name) ? parseColor(favorites[name] ?? '') : undefined

    if (color === undefined) {
      return { text: `No favorite named "${name}". ${names.length === 0 ? 'Save one with /peacock favorite save <name>.' : `You have: ${names.join(', ')}.`}` }
    }
    await editLook($, key, { color })
    await apply($)

    return done($, `${project} now uses "${name}" (${color}).`)
  }

  if (verb === 'icon' && value.trim().toLowerCase() === 'reset') {
    // Only the icon goes back: the color the person chose stays.
    await edit($, key, now => {
      const { glyph: _dropped, ...kept } = (now ?? {}) as Saved

      return Object.keys(kept).length === 0 ? undefined : kept
    })
    const fresh = await apply($)

    return done($, fresh.isPlain ? `${inReply(fresh.name)} has no icon or color set now.` : `${inReply(fresh.name)} ${(await isIcons($)) ? `shows its automatic icon again: ${fresh.glyph}` : 'has its automatic icon again, hidden for now'}. The color is unchanged.`)
  }

  if (verb === 'icon') {
    const glyph = parseGlyph(value)

    if (glyph === undefined) {
      return { text: 'Give one character or emoji, such as /peacock icon ★' }
    }
    await editLook($, key, { glyph })
    await apply($)

    return done($, (await isIcons($)) ? `${project} now shows ${glyph}.` : `${glyph} is saved for ${project}, but the icon place is off: /peacock show icon turns it on.`)
  }

  const meant = nearest(verb, [...WORDS, ...Object.keys(COLORS)])
  // A mistyped command, such as sho, matters more than a color after it.
  const which = meant === undefined || own(COLORS, meant) ? whichColor(words) : undefined

  if (which !== undefined) {
    return { text: which }
  }

  // A misspelled color goes on its own too, so the hint leaves out the words after it.
  if (meant !== undefined) {
    return { text: `Peacock doesn't know "${verb}". Did you mean /peacock ${(own(COLORS, meant) ? [meant] : [meant, ...rest]).join(' ')}? /peacock help lists every command.` }
  }

  return { text: `Peacock doesn't know "${verb}".\n\n${HELP}` }
}

// While a panel is dragged the widths change faster than the app redraws, and the backdrop can be asked before the
// new width is in. So a little later this checks that the pet is where it belongs, and asks again if not, a few times.
async function settle($: EngineInterface, tries: number): Promise<void> {
  if (shown.pet === undefined || JSON.stringify(petSpot(shown.pet)) === shown.spot) {
    return
  }
  await $.ui.invalidate('ui.render')

  if (tries > 1) {
    $.clock.after(400, () => void settle($, tries - 1).catch(() => undefined))
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // A session that starts here has seen no nudge yet: each calls out when it first shows in it.
    called.clear()
    listedColors.clear()
    delete dock.columns
    hidden.clear()
    sessionId = await $.session.id()
    isEnded = false
    wasDrawn = false
    wasScript = false
    activity = new Activity()
    wasDetailed = undefined
    resetAway()
    await dropLeftover($)
    await $.command.register({
      name: 'peacock',
      description: 'Color and icon for this project. Next word: help, status, color, pick, surprise, auto, favorite, show, hide, backdrop, pet, icon, board, ask, pause, resume, clear',
      argumentHint: '[help | status | color | pick | surprise | auto | favorite | show | hide | backdrop | pet | icon | board | ask | pause | resume | clear]',
    })
    // The app keeps each command's hint for the session; ask it to read them again so a renamed or new command shows its own.
    await $.ui.invalidate('command.describe')
    await startPrepare($)
    // Without a version the status shows just its title.
    version = await readVersion($).catch(() => '')
    // A session starts out idle, from now. One that already has a start time, as after an update of the mod, keeps it.
    const startedAt = await $.clock.now()
    await update($, status, was => ({ ...was, since: was.since ?? startedAt }))
    // One that fails here is made up for at the next check-in, so the timers start either way.
    await apply($).catch(error => report($, error))
    $.clock.every(BEAT_MS, () => void sync($).catch(error => report($, error)))
    // Another session's question should show soon after it is asked, sooner than a check-in comes round.
    $.clock.every(ASK_MS, () => void watchAsks($).catch(() => undefined))
    $.clock.every(PEEK_MS, () => void peek($).catch(() => undefined))

    return next(e)
  })

  on('session.state', async ($, e, next) => {
    const before = ends
    const at = await $.clock.now()
    // The time starts over only when the status itself changes, not when the same one is reported again.
    if (e.status !== 'waiting') {
      activity.answered()
    }
    await update($, status, was => ({ status: e.status, ...(e.waitingFor === undefined ? {} : { waitingFor: e.waitingFor }), since: was.status === e.status ? (was.since ?? at) : at }))
    await ready($)

    if (ends === before) {
      // A full look, not only a check-in: the session may have moved to its project since the last one.
      await sync($).catch(error => report($, error))
    }

    return next(e)
  })

  // Whether a message came since the last turn began. A turn doesn't say who began it: with none, it goes on with the same job.
  let isAsked = false

  // What this session is doing, for its line on the board. Each of these only watches: the answer is always the one
  // beneath. An agent's own calls are left out, because the session's line is about the session.
  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) {
      activity.start(!isAsked)
      isAsked = false
      void retell($)
    }

    return next(e)
  })

  on('turn.complete', ($, e, next) => {
    if (e.agentId === undefined) {
      activity.end(e.reason)
      // The session can say it is idle before this is heard, so its line is saved again.
      void retell($)
    }

    return next(e)
  })

  on('tool.check', ($, e, next) => {
    // Claude's own calls: a mod's, such as this one's "are you sure?", are not what the session is doing.
    if (e.agentId === undefined && e.tool_use_id !== undefined && e.op === undefined && next.origin.plugin === 'engine') {
      activity.call(e.tool_use_id, e.tool, e.input)
    }

    return next(e)
  })

  on('classic.PermissionRequest', ($, e, next) => {
    activity.ask(e.tool_name, e.tool_input)
    // The session can say it is waiting before this is heard, so its line is saved again.
    void retell($)

    return next(e)
  })

  on('classic.PostToolUse', ($, e, next) => {
    activity.done(e.tool_use_id, e.tool_name, e.tool_input, e.tool_response, e.agent_id)

    return next(e)
  })

  on('classic.PostToolUseFailure', ($, e, next) => {
    activity.done(e.tool_use_id, e.tool_name, e.tool_input, { success: false }, e.agent_id)

    return next(e)
  })

  // Every call Claude made together has ended. One that was refused is heard only here.
  on('classic.PostToolBatch', ($, e, next) => {
    if (e.agent_id === undefined) {
      activity.settled()
    }

    return next(e)
  })

  on('session.end', async ($, e, next) => {
    // After /clear or a resume the session goes on, and its next check-in takes up the new id.
    isEnded = e.reason !== 'clear' && e.reason !== 'resume'
    ends += 1

    if (sessionId !== '') {
      await lineSave.catch(() => undefined)
      await $.store.delete(`session:${sessionId}`).catch(() => undefined)
      await $.store.delete(`${SCRIPT}${sessionId}`).catch(() => undefined)
    }

    return next(e)
  })

  // The next word, offered in the prompt box as it is typed.
  on('prompt.autocomplete', async ($, e, next) => {
    const theirs = await next(e)
    const typed = e.text.slice(0, e.cursor)
    const said = /^\/peacock(?:\s+(.*))?$/.exec(typed)

    if (said === null) {
      return theirs
    }
    const words = (said[1] ?? '').split(/\s+/)

    // What follows a finished command is offered in the plural too. A word still being typed is left as it is.
    if (words.length > 1) {
      words[0] = commandOf(words[0]!)
    }
    const part = (words.at(-1) ?? '').toLowerCase()
    const starts = (names: readonly string[]): string[] => names.filter(name => name.startsWith(part) && name !== part)
    const mine =
      said[1] === undefined
        ? // Just the command so far: every next word, each written after it.
          Object.keys(NEXT).map(word => ({ text: `${typed} ${word}`, label: word, description: NEXT[word]! }))
        : words.length === 1
          ? [...withLetter(part, starts(Object.keys(NEXT))).map(word => ({ text: word, description: NEXT[word]! })), ...starts(Object.keys(COLORS)).map(name => ({ text: name, description: COLORS[name as keyof typeof COLORS] }))]
          : words[0] === 'ask' && words.length === 2
            ? starts(['on', 'off']).map(word => ({ text: word, description: word === 'on' ? 'Claude runs the commands when you ask' : 'only you run the commands' }))
          : words[0] === 'auto'
            ? starts(['on', 'off']).map(word => ({ text: word, description: word === 'on' ? 'a color for every project' : 'only the projects you set' }))
            : words[0] === 'show' || words[0] === 'hide'
            ? [...starts(Object.keys(PLACES)).map(place => ({ text: place, description: PLACES[place as Place] })), ...(words.length === 2 ? starts(['activity']).map(word => ({ text: word, description: 'on the board, what each session is doing or asking' })) : [])]
            : words[0] === 'backdrop' && words.length === 2
            ? starts(Object.keys(SCENES)).map(scene => ({ text: scene, description: SCENES[scene as Scene] }))
            : words[0] === 'pet' && words.length === 2
            ? starts(Object.keys(PETS)).map(pet => ({ text: pet, description: PETS[pet as Pet] }))
            : words[0] === 'backdrop' && isScene(words[1] ?? '') && words.length === 3
            ? starts(Object.keys(STRENGTHS)).map(level => ({ text: level, description: STRENGTHS[level as Strength] }))
            : []

    return { suggestions: [...theirs.suggestions, ...mine] }
  })

  // Claude's tool is listed as each message is sent, in time for that message, so it follows /peacock ask.
  // Not at session start: with a tool listed there, the desktop app's spinner kept going when the first thing sent was a command.
  on('prompt.submit', async ($, e, next) => {
    // Claude Code sends these itself, such as when work in the background ended.
    isAsked ||= e.origin?.kind !== 'task-notification' && e.origin?.kind !== 'auto-continuation'
    await listTool($)
    // From the first message on, this session shows who else waits.
    if (!(await read($, spoken))) {
      await update($, spoken, () => true)
    }

    return next(e)
  })

  on('command.run', { command: 'peacock' }, async ($, e) => {
    await ready($)

    // A command is the person writing here too. The app doesn't send it as a message, so it is counted here.
    if (!(await read($, spoken))) {
      await update($, spoken, () => true)
    }

    return runPeacock($, e.args)
  })

  // Claude's calls run one at a time: two changes made at once would each save over the other.
  let last: Promise<unknown> = Promise.resolve()

  on('tool.run', { tool: 'mcp__peacock__peacock' }, async ($, e) => {
    const args = String((e as { args?: unknown }).args ?? '').trim().replace(/^\/?peacock\b\s*/i, '')

    if (/^(ask|clear\s+all)\b/i.test(args)) {
      return { deny: 'Only the person can run /peacock ask and /peacock clear all: ask them to type it.' }
    }
    const turn = last.then(async () => {
      await ready($)

      if (!(await isAsk($))) {
        if (!(await sure($, 'Let Claude run Peacock for Claude when you ask in plain words? You have this turned off. Yes turns it on in every project and makes the change you asked for.', 'Turn it on'))) {
          return { deny: 'Nothing was changed: the person has this off and did not turn it on. Don\'t try again unless they ask. They can type /peacock ask on.' }
        }
        await $.store.set('ask', true)
      }

      return { result: (await runPeacock($, args)).text }
    })
    last = turn.catch(() => undefined)

    // Caught here, not on the registration: the plugin directory reads only a plain `on(...)`.
    return turn.catch(() => ({ deny: 'Peacock for Claude could not run that command.' }))
  })

  // The backdrop's scene and the pet, drawn from the name the theme carries: Peacock's own only, in the apps that draw one.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const wanted = e.props.plugin === 'peacock' ? parseSceneName(e.props.scene) : undefined

    if (wanted === undefined || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    // Claude Code sets this in the sessions of a Claude project, whose threads cut off the scene's sides. It isn't in
    // the docs, so if it can't be read, the scene draws as in an ordinary session.
    const isThread = (await $.env.get('CLAUDE_CODE_PROJECTS_SESSION').catch(() => undefined)) === '1'
    const { scenery, pet } = wanted
    // Only a pet moves, and only in an ordinary session: a scene fills the window, and a thread has its own place.
    const spot = !isThread && pet !== undefined ? petSpot(pet) : {}
    shown.pet = isThread ? undefined : pet
    shown.spot = JSON.stringify(spot)
    return <Svg source={sceneSvg(wanted, isThread, spot)} alt={`${pet === undefined ? '' : `A ${petLabel(pet)}`}${scenery === undefined ? '' : `${pet === undefined ? 'A' : ' on a'} ${scenery.scene} backdrop`} in the project's color`} isInteractive />
  })

  // A reply that names one color shows that color beside it, so the person sees what they chose.
  on('ui.render', { component: 'CommandOutput', props: { command: 'peacock' } }, async ($, shown, next) => {
    // The app can put the mod's name and a colon in front of a reply. The person just typed the command, so it is dropped.
    const reply = { ...shown, props: { ...shown.props, text: shown.props.text.replace(/^peacock:\s*/, '') } }
    const { Box, Text } = $.ui.resolve(reply)
    const [said = '', block] = reply.props.text.split(STATUS_TITLE)
    // Only what the command says it did counts: the status block below it names the color again.
    const text = said.split('\n\n')[0] ?? ''
    const colors = new Set((text.match(/#[0-9a-f]{6}\b/gi) ?? []).map(color => color.toLowerCase()))
    // Help and "such as #b5179e" name a color only as an example.
    const dotted = colors.size === 1 && !text.includes('**') && !text.includes('such as')

    if (block === undefined) {
      return dotted ? (
        <Box flexDirection="row" gap={1}>
          <Text color={[...colors][0]!}>●</Text>
          {await next(reply)}
        </Box>
      ) : (
        next(reply)
      )
    }
    // The status is drawn here as a small table, not as markdown, so its rows sit close and the color's can carry a dot in that color.
    // In the text the icon shares the color's line, and the pet the backdrop's. Each has a row of its own here.
    const rows = block.split('\n').filter(line => line.startsWith('- ')).flatMap(line => line.slice(2).split(/ · (?=(?:Icon|Pet): )/))
    const did = said.trim()
    // What follows the title on its own line: the version, as "· 1.2.3".
    const release = (block.split('\n')[0] ?? '').trim()
    // The project's color, read from the status's own color line: the dot and the icon are drawn in it, or its words with icons hidden.
    const shade = /#[0-9a-f]{6}\b/i.exec(rows.find(row => row.startsWith('Color: ')) ?? '')?.[0]
    const hasIcon = rows.some(row => row.startsWith('Icon: '))

    // The title is a heading, so it follows the project's color and the headings place as they are now, like the headings in Claude's
    // replies. The rows below it say what was set when they were printed, and keep that. Reading the look draws this again when it changes.
    const current = await read($, look)
    const title = current !== null && !current.isPlain && (await readPlaces($)).includes('headings') ? current.color : undefined

    return (
      <Box flexDirection="column" gap={1}>
        {/* No dot on what the command says it did: the status below shows the color beside its hex. */}
        {did !== '' && (await next({ ...reply, props: { ...reply.props, text: did } }))}
        <Box flexDirection="column">
          {/* Drawn here, in the project's color of now, while the headings place is on: the app drops a heading handed to it from this row. */}
          <Box flexDirection="row" gap={1}>
            {title === undefined ? <Text bold>Peacock status</Text> : inColor($, reply, title, 'Peacock status', { bold: true })}
            {release !== '' && <Text dimColor>{release}</Text>}
          </Box>
          {rows.map((row, index) => {
            const [label = '', ...rest] = row.split(': ')
            const value = rest.join(': ')

            return (
              <Box key={`status-${label}`} flexDirection="column">
                {/* A line costs a whole row in the terminal, so only the apps draw it. */}
                {index > 0 && reply.surface !== 'terminal' && <Box height={0.05} backgroundColor="promptBorder" />}
                <Box flexDirection="row" gap={1}>
                  <Box width={STATUS_LABEL_WIDTH} flexShrink={0}>
                    <Text dimColor size="footnote">{STATUS_LABELS[label] ?? label}</Text>
                  </Box>
                  {/* The value keeps to its own column, so a long list wraps under itself. */}
                  <Box flexDirection="row" gap={1} flexGrow={1} flexShrink={1} minWidth={0}>
                    {/* There is no icon row while icons are hidden. Then there is no dot either, and the color's own words show it. */}
                    {label === 'Color' && shade !== undefined && hasIcon && <Text color={shade} size="footnote">●</Text>}
                    {label === 'Color' && shade !== undefined && !hasIcon ? (
                      inColor($, reply, shade, value, { size: 'footnote' })
                    ) : (
                      <Text color={label === 'Icon' ? shade : undefined} size="footnote">{value}</Text>
                    )}
                  </Box>
                </Box>
              </Box>
            )
          })}
        </Box>
      </Box>
    )
  })

  // In the terminal, the messages place draws a bar in the project's color down the left of each message you send.
  // The terminal draws no theme, so this is how your messages take the color there. The message itself is the app's own.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || (e.props.origin.kind !== 'composer' && e.props.origin.kind !== 'bridge')) {
      return next(e)
    }
    const current = await read($, look)

    if (current === null || current.isPlain || !(await readPlaces($)).includes('messages')) {
      return next(e)
    }
    const { Box } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" gap={1}>
        <Box width={1} backgroundColor={current.color} />
        <Box flexDirection="column" flexGrow={1}>
          {await next(e)}
        </Box>
      </Box>
    )
  })

  // The card above the band's row. A hook of its own around the band's, so it shows with the band off or no color set.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, asks)

    // A session the person hasn't written in yet stays as the app drew it.
    if (list.length === 0 || e.props.hasSurvey || e.props.isCollapsed || !(await read($, spoken))) {
      return next(e)
    }
    const { Box } = $.ui.resolve(e)

    return (
      <Box flexDirection="column" gap="sm" backgroundColor="transparent">
        {await nudgeCards($, e, list, await $.clock.now(), e.props.bodyColumns)}
        {await next(e)}
      </Box>
    )
  })

  // On a new install, one line above the band says how to pick a color, until they pick one or press its X. It shows only
  // while there is a color to see. It wraps in a narrow window, so the command is never cut.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, look)

    if (current === null || current.isPlain || e.props.hasSurvey || e.props.isCollapsed || (await $.store.get('start')) !== true || !(await readPlaces($)).some(needsColor)) {
      return next(e)
    }
    const { Box, Button, Text } = $.ui.resolve(e)
    // As on a nudge: a small padded button where the app can draw one, not its framed one.
    const isCard = e.surface === 'desktop' && (await hasCards($))
    const dismiss = async (): Promise<void> => {
      await endHint($)
      await $.ui.invalidate('ui.render')
    }

    return (
      <Box flexDirection="column" gap="sm" backgroundColor="transparent">
        <Box gap="sm" alignItems="flex-start">
          <Box flexGrow={1} flexShrink={1} minWidth={0}>
            <Text>
              {'This project got its color automatically. Type '}
              <Text bold>/peacock pick</Text>
              {' to choose another.'}
            </Text>
          </Box>
          <Box flexShrink={0}>
            <Button key="peacock-start-hide" plain label="Dismiss" {...(isCard ? {} : { dimColor: true })} onPress={dismiss}>
              {isCard ? (
                <Box paddingX={EDGE} alignItems="center">
                  <Text dimColor>✕</Text>
                </Box>
              ) : (
                '✕'
              )}
            </Button>
          </Box>
        </Box>
        {await next(e)}
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, look)

    if (current === null || e.props.hasSurvey) {
      return next(e)
    }
    const icons = await isIcons($)
    // A project with no color has no band, unless the person gave it an icon and icons show. Its pet can be here either way.
    const places = (await readPlaces($)).filter(place => !current.isPlain || place === 'pet' || (place === 'band' && current.hasIcon && icons))
    const color = current.isPlain ? undefined : current.color
    const { Box, Text } = $.ui.resolve(e)
    const Svg = e.surface === 'desktop' ? $.ui.resolve(e).Svg : undefined
    // With no room beside the message box for the pet, it sits here, small, at the end of the row.
    const pet = e.surface === 'desktop' && places.includes('pet') ? await readPet($, current.root) : undefined
    const guest = pet !== undefined && petSpot(pet).isAway ? pet : undefined
    const small = guest !== undefined && Svg !== undefined ? <Svg source={petSvg(guest, current.isPlain ? PLAIN_PET : current.color)} alt={`A small ${petLabel(guest)}`} height={26} /> : undefined

    // With the band off, the small one sits by itself on top of the message box, at its right end.
    if (!places.includes('band')) {
      return small === undefined ? (
        next(e)
      ) : (
        // One row tall, so the box the app draws around it is as short as it can be. The pet is a little taller than
        // a row and is let to reach past it, into the box's own padding.
        <Box backgroundColor="transparent" height={1} alignItems="center" overflow="visible">
          <Box flexGrow={1} />
          {small}
        </Box>
      )
    }
    const now = await read($, status)
    const lasted = elapsedText(now.since, await read($, checkedAt))
    // The message box itself keeps the app's look, so the border goes on the row that sits on it.
    // The row asks for no fill of its own: the app otherwise fills a bordered row.
    const border = places.includes('border') ? ({ borderStyle: 'round', borderColor: current.color } as const) : {}

    // One line that never crosses its border. What doesn't fit wraps to a line below, which is out of sight: the color's
    // value first, then the time. After that the name is cut, and what the session needs only once the name is short.
    return (
      <Box gap="sm" alignItems="center" backgroundColor="transparent" {...border}>
        <Box flexGrow={1} flexShrink={1} minWidth={0} height={1} overflow="hidden" flexWrap="wrap" alignItems="center" columnGap="sm" rowGap={1}>
          <Box flexShrink={1} minWidth={0} alignItems="center" gap="sm">
            {/* One icon, never two: an emoji keeps its own colors, and the name beside it has the project's. */}
            {icons && (
              <Box flexShrink={0}>
                <Text color={color}>{current.glyph}</Text>
              </Box>
            )}
            {/* The name takes the color, as on the board and a nudge. */}
            <Box flexShrink={NAME_FIRST} minWidth={Math.min(current.name.length, NAME_KEEPS)}>
              {color === undefined ? (
                <Text bold wrap="truncate-end">
                  {current.name}
                </Text>
              ) : (
                inColor($, e, color, current.name, { bold: true })
              )}
            </Box>
            <Box flexShrink={1} minWidth={0}>
              <Text {...statusLook(now)} wrap="truncate-end">
                {statusText(now)}
              </Text>
            </Box>
          </Box>
          {lasted !== undefined && (
            <Box flexShrink={0}>
              <Text {...statusLook(now)} tabular>
                {lasted}
              </Text>
            </Box>
          )}
          {/* The color's value, out of the way: the smallest text size, dimmed. /peacock status shows it too. */}
          {color !== undefined && (
            <Box flexShrink={0}>
              <Text dimColor size="caption">
                {color}
              </Text>
            </Box>
          )}
        </Box>
        {small !== undefined && <Box flexShrink={0}>{small}</Box>}
      </Box>
    )
  })

  // Nothing is drawn in the spot beside the prompt. It is listened to for what it says about the chat.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    // This spot is told how wide the chat is, which the backdrop isn't. When that changes, the backdrop draws again.
    if (e.surface === 'desktop' && e.props.floatColumns > 0 && (e.props.floatColumns !== chat.now || e.props.maxColumns !== chat.room)) {
      chat.now = e.props.floatColumns
      chat.room = e.props.maxColumns
      delete dock.columns

      // Only a pet has a place to change. A scene by itself, or none, is left as it is.
      if (shown.pet !== undefined) {
        void $.ui.invalidate('ui.render')
        $.clock.after(300, () => void settle($, 3).catch(() => undefined))
      }
    }

    return next(e)
  })

  // A pane docked beside the chat is a side panel, which the pet's place has to know about. Any plugin's pane tells.
  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    const columns = e.props.bodyColumns

    if (e.surface === 'desktop' && e.props.placement === 'dock' && typeof columns === 'number' && columns > 0 && columns !== dock.columns) {
      dock.columns = columns
      if (shown.pet !== undefined) {
        void Promise.resolve($.ui.invalidate('ui.render')).catch(() => undefined)
      }
    }

    return next(e)
  })

  // The color in use, then the ones with a name. The grid and the box for any other are behind a button.
  on('ui.render', { component: 'Pane', requestId: PICKER }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const current = await read($, look)
    const favorites = await readFavorites($)

    const attempt = await read($, tried)
    const inUse = current !== null && !current.isPlain ? current.color : undefined

    // The list stays open, so the next click can try another. It shows the color in use itself: a line in the chat for each
    // one tried would fill the chat.
    const choose = (color: string, text?: string): Promise<void> => {
      picks += 1
      const mine = picks
      picking = picking
        .catch(() => undefined)
        .then(async () => {
          if (mine !== picks) {
            return
          }
          const now = await resolveLook($)
          try {
            await editLook($, `look:${now.root}`, { color })
          } catch {
            // As while another session holds the file. A toast, because the top of a scrolled panel can be out of sight.
            await $.ui.toast(`Couldn't save ${ownName(color)}. Try again.`)

            return
          }
          await update($, tried, was => ({ isMore: was?.isMore === true, ...(text === undefined ? {} : { text }) }))
          await apply($)
        })

      return picking
    }
    const attemptColor = async (text: string): Promise<void> => {
      const color = typedColor(text)

      if (color !== undefined) {
        // Not waited for: a terminal empties the box once this returns, and the typed color has to come after that.
        choose(color, text.trim()).catch(() => undefined)

        return
      }
      await update($, tried, was => ({ isMore: was?.isMore === true, ...(text.trim() === '' ? {} : { text }) }))
    }
    // A built-in color goes by its name too, any other by its hex value alone.
    const ownName = (color: string): string => Object.keys(COLORS).find(one => COLORS[one] === color) ?? color
    const called = (color: string): string => (ownName(color) === color ? color : `${ownName(color)} (${color})`)
    // The app draws pictures to the point, so there the squares are pictures. It gives a box with a line around it room of its
    // own, and a row of those didn't fit. A terminal gets filled blocks, and the rest a square character.
    const Svg = e.surface === 'desktop' && (await hasCards($)) ? $.ui.resolve(e).Svg : undefined
    const isBlock = e.surface === 'terminal' && (await hasCards($))
    const across = e.props.bodyColumns
    const size = typeof across === 'number' && across > 0 ? Math.min(Math.max(Math.floor((across * Math.min(columnWidth(chat.now, chat.room), PANEL_COLUMN)) / SHADES_ACROSS), SHADE_LEAST), SHADE_MOST) : SHADE_MOST
    const shade = (color: string) => {
      const props = {
        key: `shade-${color}`,
        plain: true,
        // Drawn nowhere a square is: it says which color this is to a screen reader.
        label: `${called(color)}${color === inUse ? ' ✓' : ''}`,
        onPress: () => choose(color),
      } as const

      return (
        // Under the pointer, it lights its name beside the grid's heading.
        <Box key={`over-${color}`} flexShrink={0} hover={{ scope: `shade-${color}` }}>
          {Svg !== undefined ? (
            <Button {...props}>
              {/* The pointer fills the gap around the square, which draws a line around it in the app's own text color. */}
              <Box hover={{ scope: `shade-${color}`, backgroundColor: 'text' }}>
                <Svg source={tileSvg(color, size, color === inUse)} width={size} height={size} alt="" />
              </Box>
            </Button>
          ) : isBlock ? (
            <Button {...props}>
              <Box width={SHADE_WIDTH} height={1} backgroundColor={color as `#${string}`} justifyContent="center">
                <Text bold color="#ffffff">{color === inUse ? '✓' : ' '}</Text>
              </Box>
            </Button>
          ) : (
            <Button {...props}>
              <Text color={color}>■</Text>{color === inUse ? '✓' : ''}
            </Button>
          )}
        </Box>
      )
    }
    // A color with words after it, its square like the ones in the grid.
    const withSwatch = (color: string, words: string) =>
      Svg !== undefined ? (
        <Box gap="xs" alignItems="center">
          <Svg source={swatchSvg(color, SWATCH)} width={SWATCH} height={SWATCH} alt="" />
          <Text>{words}</Text>
        </Box>
      ) : (
        <Text>
          <Text color={color}>■</Text> {words}
        </Text>
      )
    // One that nearly disappears is used all the same, with the closest that shows a click away.
    const goneMode = inUse === undefined ? undefined : goneIn(inUse)
    const near = inUse === undefined || goneMode === undefined ? undefined : closest(inUse)
    const close = async (): Promise<void> => {
      await update($, tried, () => null)
      await $.ui.close({ id: PICKER }).catch(() => undefined)
    }
    const hides = (await isOff($)) ? UNTIL_RESUMED : (await readPlaces($)).some(needsColor) ? undefined : 'Every place that shows a color is off. To turn one on, type /peacock show accent.'
    const rowGap = e.surface === 'terminal' || Svg !== undefined ? 0 : 'xs'
    // Every color with a name looks the same: the built-in ones and the person's own. In the app they line up in three columns
    // with no gray behind them, and a longer name takes the room it needs.
    const named = (title: string, prefix: string, colors: Record<string, string>) => (
      <Box flexDirection="column">
        <Text bold>{title}</Text>
        <Box flexWrap="wrap" gap={Svg === undefined ? 'xs' : 0}>
          {Object.entries(colors).map(([name, color]) => {
            const props = { key: `${prefix}-${name}`, label: `${name}${color === inUse ? ' ✓' : ''}`, onPress: () => choose(color) }

            return Svg === undefined ? (
              <Button {...props}>{withSwatch(color, props.label)}</Button>
            ) : (
              <Box key={`at-${props.key}`} minWidth="33%">
                <Button {...props} plain>
                  <Box gap="xs" alignItems="center" paddingRight={1}>
                    <Svg source={tileSvg(color, size, color === inUse)} width={size} height={size} alt="" />
                    <Text bold={color === inUse}>{name}</Text>
                  </Box>
                </Button>
              </Box>
            )
          })}
        </Box>
      </Box>
    )
    const isMore = attempt?.isMore === true
    // What was typed stays in the box until another color is clicked.
    const typedText = attempt?.text ?? ''
    const isWrong = typedText !== '' && typedColor(typedText) === undefined
    const moreWords = isMore ? 'Fewer colors' : 'More colors'

    return (
      <Box flexDirection="column" gap="md">
        {/* The color in use, in words. A tick below shows where it is. */}
        <Box flexDirection="column">
          <Box gap="sm" alignItems="center" justifyContent="space-between">
            <Text bold>{current === null ? 'Color' : `Color for ${current.name}`}</Text>
            <Button key="pick-done" onPress={close}>Done</Button>
          </Box>
          {inUse === undefined ? <Text>None yet.</Text> : withSwatch(inUse, called(inUse))}
          {/* The same words before and after a click: the tick and the line above say what is in use. */}
          <Text>Your color saves when you click it.</Text>
          {hides !== undefined && <Text>{hides}</Text>}
        </Box>
        {named('Named colors', 'pick-name', COLORS)}
        {Object.keys(favorites).length > 0 && named('Your favorites', 'pick-Your favorites', favorites)}
        <Box>
{/* An arrow to unfold, as the board has. */}
          <Button key="pick-more" label={moreWords} {...(Svg === undefined ? {} : { plain: true as const })} onPress={() => update($, tried, was => ({ ...was, isMore: !isMore }))}>
            {Svg === undefined ? (
              moreWords
            ) : (
              <Box gap="xs" alignItems="center" paddingRight={1}>
                <Svg source={foldArrow(isMore)} width={12} height={12} alt="" />
                <Text bold>{moreWords}</Text>
              </Box>
            )}
          </Button>
        </Box>
        {isMore && (
          <Box flexDirection="column" gap="md">
            <Box flexDirection="column">
              <Box gap="sm">
                <Text bold>Pick a color</Text>
                {/* Each color's name sits here unseen until the pointer is on that color, so nothing moves. */}
                <Box flexGrow={1} height={1}>
                  {SHADES.flat().map(color => (
                    <Box key={`name-${color}`} position="absolute" top={0} left={0} display="none" hover={{ scope: `shade-${color}`, display: 'flex' }}>
                      <Text dimColor>{called(color)}</Text>
                    </Box>
                  ))}
                </Box>
              </Box>
              <Box flexDirection="column" gap={rowGap}>
                {SHADES.map(row => <Box key={`shades-${row[0]}`} flexWrap={Svg === undefined ? 'wrap' : 'nowrap'} gap={rowGap}>{row.map(shade)}</Box>)}
              </Box>
            </Box>
            <Box flexDirection="column">
              <Text bold>Type a color</Text>
              <Input key="pick-any" placeholder="such as b5179e or teal" value={typedText} submitLabel="Apply" onSubmit={attemptColor} />
              {isWrong && <Text>That isn't a color name or a six-digit hex code. Try one like b5179e.</Text>}
            </Box>
          </Box>
        )}
        {/* Last, so that nothing moves when it comes and goes. A favorite can be hard to see too. */}
        {near !== undefined && (
          <Box flexDirection="column" alignItems="flex-start" gap="xs">
            <Text>Hard to see in {goneMode} mode. Try this instead:</Text>
            <Button key="pick-closest" label={`Use ${near}`} onPress={() => choose(near)}>
              {withSwatch(near, `Use ${near}`)}
            </Button>
          </Box>
        )}
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: BOARD }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    // Down from a row's mark to the last line of that row, however its words wrap, so the line takes in the whole session.
    const Hook = () => {
      const Svg = e.surface === 'desktop' ? $.ui.resolve(e).Svg : undefined

      return (
        <Box flexDirection="column" flexGrow={1} gap={0}>
          {/* No height of its own, so it never makes the row taller. It only fills what the words beside it leave. */}
          <Box flexDirection="column" flexGrow={1} flexShrink={1} height={0} overflow="hidden" width={Svg === undefined ? ICON_ROOM : undefined}>
            {Svg === undefined ? <Text dimColor>{Array(STEM_LINES).fill('│').join('\n')}</Text> : <Svg source={HOOK_STEM} width={HOOK_WIDTH} height={STEM_LINES * 20} alt="" />}
          </Box>
          <Box flexShrink={0} width={Svg === undefined ? ICON_ROOM : undefined}>
            {Svg === undefined ? <Text dimColor>╰─</Text> : <Svg source={HOOK_CORNER} width={HOOK_WIDTH} height={20} alt="" />}
          </Box>
        </Box>
      )
    }
    // Reading these is what draws the board again when a time or Claude Code's list changes.
    await read($, checkedAt)
    await read($, openList)
    const far = await readAway($)
    const now = await $.clock.now()
    const labels = await readListed($)
    const checkedIn = await read($, rows)
    const list = inOrder([...checkedIn, ...(await readOthers($, labels, checkedIn))], now)
    const isDetailed = await hasDetails($)
    const paused = await isOff($)
    const { folded, isAllIdle, isElsewhereOpen } = await read($, view)
    // The groups hold the sessions of the app this board is in. The rest can't be opened from here, so they have a part of
    // their own, below. One that Claude Code doesn't list, or lists without
    // saying where it runs, stays in the groups.
    const hereWhere = labels.get(sessionId)?.where ?? (e.surface === 'terminal' ? TERMINAL : DESKTOP)
    const isElsewhere = (row: Row): boolean => {
      const where = labels.get(row.id)?.where

      return where !== undefined && where !== hereWhere
    }
    const near = list.filter(row => !isElsewhere(row))
    const elsewhere = list.filter(isElsewhere)
    const isCard = await hasCards($)
    // A row that can be pressed is a card, so all of it opens its session. That takes a Claude Code that draws cards.
    const canOpenRows = e.surface === 'desktop' && list.some(row => row.id !== sessionId && labels.get(row.id)?.appId !== undefined) && isCard && (await canOpen($))
    // The app draws a box around a row under the pointer. The space between the rows goes inside that box, so it stays off the
    // words and the board is no taller.
    const rowRoom = canOpenRows ? 'xs' : 0
    const rowGap = canOpenRows ? 0 : 'sm'
    const titleGap = canOpenRows ? 0 : 'xs'
    // A step less, for the room the last row of a group has below it.
    const groupGap = canOpenRows ? 'md' : 'lg'
    const lastOpened = canOpenRows ? await readOpened($) : null
    // The title a row leads with. One that only says the project's name again is none.
    const titleOf = (row: Row): string | undefined => {
      const title = labels.get(row.id)?.title ?? ''

      return title !== '' && plainWord(title) !== plainWord(row.name) ? title : undefined
    }
    // What tells two sessions of one project apart when neither has a title: when each started.
    const isTwin = (row: Row): boolean => titleOf(row) === undefined && list.some(other => other.id !== row.id && other.name === row.name && titleOf(other) === undefined)
    // How many letters fit beside the mark on a row's second line. The arrow is on the first, so it takes no room
    // here. Where the app doesn't say how wide the board is, all do.
    const columns = e.props.bodyColumns
    const width = typeof columns === 'number' && columns > 0 ? columns - EDGE * 2 - ICON_ROOM - 2 : Infinity
    // Every session that can say its model does, idle or not. This says why one didn't.
    const lacking = (row: Row): string | undefined => (row.id === sessionId || row.model !== undefined ? undefined : row.at === 0 ? UNTOLD : BEHIND)
    const line = (row: Row) => {
      // The session the board is open in has its title in bold, and says so in words beside its project's name.
      const isHere = row.id === sessionId
      const lasted = elapsedText(row.since, now)
      const title = titleOf(row)
      // The name takes the color. With no color set it is quiet below a title.
      const nameIn = (style: { bold?: boolean; dimColor?: boolean }) =>
        row.isPlain ? (
          <Text {...style} wrap="truncate-end">
            {row.name}
          </Text>
        ) : (
          inColor($, e, row.color, row.name, { bold: style.bold })
        )
      // The part for other apps has no groups, so its rows say where to find each session and its status, unless details say it.
      const place = isElsewhere(row) ? [labels.get(row.id)?.where, ...(row.status === 'waiting' && isDetailed ? [] : [statusText(row)])].join(' · ') : undefined
      const after = isHere ? '(this session)' : title !== undefined && place !== undefined ? `· ${place}` : undefined
      const appId = canOpenRows && !isHere ? labels.get(row.id)?.appId : undefined
      const nameLine = (style: { bold?: boolean; dimColor?: boolean }) =>
        after !== undefined ? (
          // In a narrow panel the name is cut, and the words after it stay whole.
          <Box flexShrink={1} minWidth={0}>
            <Box flexShrink={1} minWidth={0}>
              {nameIn(style)}
            </Box>
            <Box flexShrink={0}>
              {/* The app would drop a plain space here, and draws any gap wider than one. */}
              <Text {...(!isHere && { dimColor: true })}>{`\u00a0${after}`}</Text>
            </Box>
          </Box>
        ) : (
          nameIn(style)
        )
      // The group's name says working, idle or needs you. With details on, what a waiting session needs is said at full
      // strength, and the rest is quiet.
      const isWaiting = row.status === 'waiting'
      const said = !isDetailed || rank(row) === 2 ? undefined : row.doing?.text ?? (isWaiting ? capital(statusText(row)) : isAwaited(row) ? 'Checking…' : undefined)
      const started = isTwin(row) ? labels.get(row.id)?.started : undefined
      const under = [place, started].filter(part => part !== undefined).join(' · ')
      const words = title === undefined ? under : after === undefined ? row.name : `${row.name} ${after}`
      // Every row names its model, after the words of its second line. In a narrow board the project's name is cut for it,
      // and where even that isn't enough the model has a line of its own. A session that didn't say its
      // model has the reason there.
      const lack = lacking(row)
      // Smaller than the model's name would be, where the app has sizes: it is a hint, not something about the session's work.
      const small = lack !== undefined ? ({ size: 'caption' } as const) : {}
      const known = lack ?? (row.model || undefined)
      const least = words.length - (title === undefined ? 0 : Math.max(0, row.name.length - NAME_KEEPS))
      const isBeside = known !== undefined && (words === '' || least + 3 + known.length <= width)
      const model = isBeside ? known : undefined
      const hasSecond = words !== '' || model !== undefined
      // What came of a press stands in for the last of these lines for a few seconds, so the row stays as tall as it was.
      // Only a failure, which can be long, gets a line of its own.
      const pressed = lastOpened?.id === row.id ? lastOpened : undefined
      const isFailed = pressed?.state === 'failed'
      const answer = pressed !== undefined && !isFailed && <Text wrap="truncate-end">{pressed.text}</Text>
      const told =
        answer && hasSecond ? (
          answer
        ) : title !== undefined ? (
          nameLine({ dimColor: row.isPlain })
        ) : under !== '' ? (
          <Text dimColor wrap="truncate-end">
            {under}
          </Text>
        ) : undefined
      const second =
        model === undefined || answer ? (
          told
        ) : told === undefined ? (
          <Text dimColor wrap="truncate-end" {...small}>
            {model}
          </Text>
        ) : (
          <Box flexShrink={1} minWidth={0}>
            <Box flexShrink={NAME_FIRST} minWidth={0}>
              {told}
            </Box>
            <Box flexShrink={1} minWidth={0}>
              <Text dimColor wrap="truncate-end" {...small}>{`\u00a0· ${model}`}</Text>
            </Box>
          </Box>
        )
      const openLabel = openSays([
        title,
        row.name,
        isElsewhere(row) ? labels.get(row.id)?.where : undefined,
        `${statusText(row)}${lasted === undefined || lasted === 'just now' ? '' : ` for ${elapsedWords(lasted)}`}`,
        said,
        started,
        known,
        pressed?.text,
      ])
      const body = (
        <Box key={`board-${row.id}`} alignItems="stretch" gap="sm" paddingX={EDGE} paddingY={rowRoom} {...(appId !== undefined && { width: '100%' })}>
          {/* The mark says the status and the name takes the color. The project's icon is left to the band. */}
          <Box flexDirection="column" gap={0} alignItems="flex-end" flexShrink={0} minWidth={ICON_ROOM}>
            <Box justifyContent="center" minWidth={ICON_ROOM}>
              {statusMark($, e, rank(row))}
            </Box>
            {/* A thin line down from there to the last line of the row. */}
            {(said !== undefined || hasSecond || isFailed) && <Hook />}
          </Box>
          {/* No wider than the row, so a long title is cut inside it and not past it. */}
          <Box flexDirection="column" gap={0} flexGrow={1} flexShrink={1} minWidth={0}>
            {/* What the session is about, or the project's name when it has no title, and the time at the right edge. */}
            <Box gap="sm">
              {/* It takes the width that is left, so the times end on one line whatever its length. */}
              <Box flexGrow={1} flexShrink={1} minWidth={0}>
                {answer && !hasSecond ? (
                  answer
                ) : title === undefined ? (
                  nameLine({ bold: isHere })
                ) : (
                  <Text bold={isHere} wrap="truncate-end">
                    {title}
                  </Text>
                )}
              </Box>
              <Box gap="sm" flexShrink={0}>
                {lasted !== undefined && (
                  <Text dimColor tabular>
                    {lasted === 'just now' ? 'now' : lasted}
                  </Text>
                )}
                {/* Every row keeps the arrow's place, also the board's own, which has none. The arrow is bright and bold with the
                    pointer anywhere on its row. */}
                {canOpenRows && (
                  <Box flexShrink={0} width={ARROW_ROOM} justifyContent="flex-end">
                    {appId !== undefined && <Text dimColor hover={{ dimColor: false, bold: true }}>→</Text>}
                  </Box>
                )}
              </Box>
            </Box>
            {/* The project, below a title. Two sessions of one project with no title have the time each started. */}
            {second}
            {known !== undefined && !isBeside && (
              <Text dimColor wrap="truncate-end" {...small}>
                {known}
              </Text>
            )}
            {/* What it is doing or asking. A question is shown whole, and its answers are left for the session itself. Anything
                else stops at two lines. */}
            {said !== undefined && <Text {...(isWaiting ? {} : { dimColor: true, maxLines: 2 })}>{said}</Text>}
            {isFailed && <Text>{pressed?.text}</Text>}
          </Box>
        </Box>
      )

      return appId === undefined ? (
        body
      ) : (
        <Button key={`open-${row.id}`} plain label={openLabel} onPress={() => openBeside($, row.id, appId, row.name)}>
          {body}
        </Button>
      )
    }
    // A session in the cloud or on another computer is in the same groups as the rest. No project is known for it, so
    // where it runs is where the project's name would be. It can't be opened
    // from here, and Claude Code's list has no time for it.
    const awayLine = (row: Away) => (
      <Box key={`away-${row.id}`} alignItems="stretch" gap="sm" paddingX={EDGE} paddingY={rowRoom}>
        <Box flexDirection="column" gap={0} alignItems="flex-end" flexShrink={0} minWidth={ICON_ROOM}>
          <Box justifyContent="center" minWidth={ICON_ROOM}>
            {statusMark($, e, rank(row))}
          </Box>
          {/* The same thin line as every row with a line below its title. */}
          <Hook />
        </Box>
        <Box flexDirection="column" gap={0} flexGrow={1} flexShrink={1} minWidth={0}>
          <Text wrap="truncate-end">{row.name}</Text>
          <Text dimColor wrap="truncate-end">{row.where}</Text>
        </Box>
      </Box>
    )
    const anyLine = (row: Row | Away) => ('where' in row ? awayLine(row) : line(row))
    const farOf = (status: Away['status']) => far.rows.filter(row => row.status === status)
    // Words to press, with no button's frame around them: the desktop app draws none around a card, which is a button that
    // holds a Box. An older Claude Code refuses one and would lose the whole board, so there it is an ordinary button. Where
    // only a label can be drawn, it says the same.
    const Title = ({ id, text, alert = '', isOpen, onPress }: { id: string; text: string; alert?: string; isOpen: boolean; onPress: () => unknown }) => {
      // In the app the arrow is a small picture: as a character it sits below the words. It says nothing the label doesn't.
      const Svg = isCard && e.surface === 'desktop' ? $.ui.resolve(e).Svg : undefined
      const mark = Svg !== undefined ? '' : ` ${isOpen ? '⌄' : '›'}`
      const words =
        alert === '' ? (
          <Text dimColor>{`${text}${mark}`}</Text>
        ) : (
          <Text>
            <Text dimColor>{text}</Text>
            <Text bold>{alert}</Text>
            <Text dimColor>{mark}</Text>
          </Text>
        )

      return (
        // In a row of its own, so only the title can be pressed and not the whole width.
        <Box paddingLeft={isCard ? 0 : EDGE}>
          <Button key={id} plain label={`${text}${alert}, ${isOpen ? 'open' : 'folded'}`} onPress={async () => void (await onPress())}>
            {isCard ? (
              <Box gap="xs" alignItems="center" paddingX={e.surface === 'terminal' ? 0 : EDGE} paddingY="xs">
                {words}
                {Svg !== undefined && <Svg source={foldArrow(isOpen)} width={12} height={12} alt="" />}
              </Box>
            ) : (
              words
            )}
          </Button>
        </Box>
      )
    }
    // More space between the groups than between the rows, so it's clear where each starts and ends. A folded group still says
    // how many it holds.
    const group = (title: string, members: (Row | Away)[], shown = members) => {
      const isOpen = !folded.includes(title)
      const head = `${title} · ${members.length}`
      const more = isAllIdle ? 'Show less' : `Show more · ${members.length - shown.length}`

      return members.length > 0 && (
        <Box flexDirection="column" gap={titleGap}>
          <Title
            id={`board-group-${title}`}
            text={head}
            isOpen={isOpen}
            onPress={() => update($, view, now => ({ ...now, folded: now.folded.includes(title) ? now.folded.filter(other => other !== title) : [...now.folded, title] }))}
          />
          {isOpen && (
            <Box flexDirection="column" gap={rowGap}>
              {shown.map(anyLine)}
              {(shown.length < members.length || isAllIdle && title === 'Idle' && members.length > IDLE_MAX + 1) && (
                <Box justifyContent="center">
                  <Button key="board-more" label={more} onPress={async () => void (await update($, view, now => ({ ...now, isAllIdle: !now.isAllIdle })))} />
                </Box>
              )}
            </Box>
          )}
        </Box>
      )
    }
    const waiting = near.filter(row => rank(row) === 0)
    const waitsElsewhere = elsewhere.filter(row => rank(row) === 0).length
    // The last to finish is first, so what "Show more" holds back is the oldest. The board's own session always shows.
    // Those beyond this computer come after its own: an idle one in the cloud can be days old. One of them always shows,
    // so nobody has to press "Show more" to learn that the cloud is listed.
    const idle: (Row | Away)[] = [...near.filter(row => rank(row) === 2).sort((a, b) => finished(b) - finished(a)), ...farOf('idle')]
    const isCut = !isAllIdle && idle.length > IDLE_MAX + 1
    const ownAt = idle.findIndex(row => !('where' in row) && row.id === sessionId)
    const shownIdle = isCut ? firstFew(idle, ownAt, IDLE_MAX, row => 'where' in row) : idle
    // The rows in view: not in a folded group, and not held back by "Show more".
    const inView = [...(folded.includes('Needs you') ? [] : waiting), ...(folded.includes('Working') ? [] : near.filter(row => rank(row) === 1)), ...(folded.includes('Idle') ? [] : shownIdle), ...(isElsewhereOpen ? elsewhere : [])]
    const isLacking = (lack: string): boolean => inView.some(row => !('where' in row) && lacking(row) === lack)
    // Below the rows is only what no row can say, and it is rare: that nothing is colored while paused, and that the board
    // has only the sessions that check in. Why a row in view has no model, and what to do about it, is here once.
    const notes = [
      ...(paused ? ['Peacock for Claude is paused, so no colors show.'] : []),
      ...(isLacking(BEHIND) ? [BEHIND_NOTE] : []),
      ...(isLacking(UNTOLD) ? [UNTOLD_NOTE] : []),
      ...(labels.size === 0 ? ['Only sessions that run Peacock for Claude are listed.'] : []),
    ]

    return (
      <Box flexDirection="column" gap={groupGap}>
        <Box flexDirection="column" gap={0}>
          <Box paddingX={EDGE}>
            <Text bold>Sessions</Text>
          </Box>
          {/* The rows of other apps don't open. While they show, the arrow tells which ones do. */}
          {canOpenRows && (
            <Box paddingX={EDGE}>
              <Text dimColor>{(isElsewhereOpen && elsewhere.length > 0) || far.rows.length > 0 ? 'Click a session with an → to open it on the right' : 'Click a session to open it on the right'}</Text>
            </Box>
          )}
        </Box>
        {list.length + far.rows.length === 0 && (
          <Box paddingX={EDGE}>
            <Text dimColor>No sessions are open yet.</Text>
          </Box>
        )}
        {/* Folded, its title still says how many need the person. */}
        {group('Needs you', [...waiting, ...farOf('waiting')])}
        {group('Working', [...near.filter(row => rank(row) === 1), ...farOf('busy')])}
        {group('Idle', idle, shownIdle)}
        {elsewhere.length > 0 && (
          <Box flexDirection="column" gap={titleGap}>
            {/* Folded, the title still says when one of them waits, so none waits unseen. A narrow panel moves those words to the next
                line together. */}
            <Title
              id="board-elsewhere"
              text={elsewhereTitle(elsewhere.map(row => labels.get(row.id)?.where))}
              alert={waitsElsewhere === 0 ? '' : ` ·\u00a0${waitsElsewhere}\u00a0${waitsElsewhere === 1 ? 'needs' : 'need'}\u00a0you`}
              isOpen={isElsewhereOpen}
              onPress={() => update($, view, now => ({ ...now, isElsewhereOpen: !now.isElsewhereOpen }))}
            />
            {isElsewhereOpen && (
              <Box flexDirection="column" gap={rowGap}>
                {elsewhere.map(line)}
              </Box>
            )}
          </Box>
        )}
        {notes.length > 0 && (
          <Box flexDirection="column" gap={0}>
            {notes.map(note => (
              <Box paddingX={EDGE}>
                {/* A footnote: the smallest size, dimmed, like the hint on a row. */}
                <Text dimColor size="caption">
                  {note}
                </Text>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    )
  })
}

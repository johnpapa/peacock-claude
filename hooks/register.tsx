import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Ask, Away, Look, Row, Status, Tried } from '../types'
import { closest, COLORS, colorWord, DEFAULT_PLACES, contrast, elapsedText, FORMER, formerOf, modelName, PAGES, PLACES, SHADES, UNSAVED_PLACES, autoLook, freeColor, goneIn, inReply, isVersionFrom, nameOf, nearest, own, parseColor, parseGlyph, placeOf, savedGlyph, statusText, surpriseColor, takesColor, tone, typedColor } from './identity'
import type { Place } from './identity'
import { Activity, hideLogins, oneLine, readDoing } from './doing'
import { makeColors } from './make-colors.js'
import { appIdOf, canOpen, dropLeftover, openBeside, readOpened } from './open'
import { CLOUD, firstFew, lookAway, readAway, resetAway } from './cloud'
import { ROOM_PAD, columnWidth, PETS, PET_EDGE, PET_WIDTH, PLAIN_PET, CALL_STAY_S, CALL_WAIT_S, PSST_WIDTH, NUDGE_PET, petNudgeSvg, psstSvg, petLabel, petSvg, DEFAULT_PET_STRENGTH, DEFAULT_STRENGTH, GLASS, GONE_SCENES, SCENES, STRENGTHS, isPet, isScene, isStrength, pageOver, parseSceneName, sceneName, sceneSvg } from './backdrop'
import type { Guest, Pet, Scene, Scenery, Spot, Strength } from './backdrop'

const BOARD = 'peacock-board'
const PICKER = 'peacock-colors'
// How many characters wide a color in the list's grid is.
const SHADE_WIDTH = 2
// The first word of every command, for guessing what a mistyped one meant.
const WORDS = ['help', 'status', 'color', 'pick', 'surprise', 'icon', 'auto', 'show', 'hide', 'backdrop', 'pet', 'favorites', 'favorite', 'board', 'ask', 'pause', 'resume', 'reset', 'clear']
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
// The bar for a project's name, drawn in its color. A little lower, so that every built-in color
// is drawn exactly: the lowest is indigo at 2.71, on a dark page counted lighter than the app's own.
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

// Every command, grouped: shown by /peacock help, by /peacock on its own, and for a word Peacock doesn't know.
// A command's output is drawn as markdown, so each group is a bold title over a list, the command in code type.
// Each next word and what it does, in a few words: the rows the prompt box offers.
const NEXT: Record<string, string> = {
  help: 'list every command',
  status: 'what is set right now',
  color: 'set the color by name or hex',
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

// The strengths in words, with the one a new backdrop or pet has marked.
const strengths = (start: Strength): string => Object.keys(STRENGTHS).map(level => (level === start ? `${level} (default)` : level)).join(', ')

const GROUPS: [string, [string, string][]][] = [
  ['Color', [
    ['/peacock color <name or hex>', `set the color: ${Object.keys(COLORS).join(', ')}, or any hex, with or without the #, such as b5179e`],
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
    ['/peacock hide all', 'turn every place off, in every project. Your colors are kept'],
    ['/peacock show all', 'turn every place on'],
  ]],
  ['Places', Object.entries(PLACES).map(([place, what]): [string, string] => [place, what])],
  ['Backdrop', [
    ['/peacock backdrop', 'the scene and strength this project uses, and the choices'],
    ['/peacock backdrop <scene> [level]', `pick the scene and turn the backdrop on: ${Object.keys(SCENES).join(', ')}. Add a strength to set both, such as /peacock backdrop bubbles bold`],
    ['/peacock backdrop strength <level>', `how strong it draws: ${strengths(DEFAULT_STRENGTH)}`],
    ['/peacock hide backdrop', 'turn it off'],
  ]],
  ['Pet', [
    ['/peacock pet', 'the pet this project has, and the choices'],
    ['/peacock pet <pet> [level]', `pick a pet and show it, on any backdrop or none: ${Object.keys(PETS).join(', ')}. Add a strength to set both, such as /peacock pet dog bold`],
    ['/peacock pet strength <level>', `how strong it draws, apart from the backdrop: ${strengths(DEFAULT_PET_STRENGTH)}`],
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

// A command that is also a place's name works in the plural too: /peacock icons ★ is /peacock icon ★.
function commandOf(typed: string): string {
  const place = placeOf(typed)

  return place !== undefined && own(NEXT, place) ? place : typed
}

// What a new install starts with, marked beside its command in the help. Each place says whether it starts on or off.
const STARTS = ['/peacock auto on', '/peacock hide backdrop', '/peacock hide pet', '/peacock ask on', '/peacock show activity']
const startOf = (command: string): string =>
  own(PLACES, command) ? ` (${DEFAULT_PLACES.includes(command as Place) ? 'on' : 'off'} by default)` : STARTS.includes(command) ? ' (default)' : ''

const NOTES: Record<string, string> = { Places: 'A place is a part of the app that can take the project\'s color.' }

const HELP = 'Type `/peacock` or the shorter `/preen`: they are the same command. Default means how a new install starts.\n\n' + GROUPS.map(([title, rows]) => `**${title}**\n\n${NOTES[title] === undefined ? '' : `${NOTES[title]}\n\n`}${rows.map(([command, does]) => `- \`${command}\`${startOf(command)}: ${does}`).join('\n')}`).join('\n\n')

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
// What the person last tried in the color list's box, while it needs something from them.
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
    const pet = isRow(mine) && typeof mine.root === 'string' ? (await readPet($, mine.root).catch(() => undefined))?.pet : undefined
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

    return pet === undefined || ask === undefined || Svg === undefined ? null : <Svg source={petNudgeSvg(pet, 'bold', ask.petColor ?? PLAIN_PET, isCalling)} alt={`A small ${petLabel(pet)}`} height={NUDGE_PET.height} width={NUDGE_PET.width} />
  }
  const psst = (ask: Ask) => {
    const color = (ask.petColor === undefined ? undefined : readableBoth(ask.petColor, NAME_BAR)) ?? PLAIN_WORD

    return Svg !== undefined ? (
      <Svg source={psstSvg(color)} alt="psst!" height={PET_HEIGHT} width={PSST_WIDTH} />
    ) : (
      <Text bold color={ask.petColor === undefined ? undefined : color}>
        psst!
      </Text>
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
    const canOpenIt = canOpenAny && ask.appId !== undefined
    const hasNameLine = NUDGE_LINES === 3 && ask.title !== undefined
    // The project's name takes its color, as on the board.
    const named = ask.color === undefined ? undefined : readableBoth(ask.color, NAME_BAR)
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
              <Text bold wrap="truncate-end" {...(ask.title === undefined && named !== undefined ? { color: named } : {})}>
                {ask.title ?? ask.name}
              </Text>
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
          {hasNameLine && (
            <Text dimColor={named === undefined} color={named} wrap="truncate-end">
              {ask.name}
            </Text>
          )}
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
                <Text dimColor={named === undefined} color={named} wrap="truncate-end">{`\u00a0·\u00a0${ask.name}`}</Text>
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
            <Button key={`peacock-nudge-open-${at}`} plain label={`Open ${ask.title === undefined ? '' : `${ask.title}, `}${ask.name}`} onPress={() => pressNudge($, ask.key, 'open')}>
              {body}
            </Button>
          ) : (
            body
          )}
        </Box>
        <Box gap="xs" flexShrink={0} alignItems="center" paddingY="xs" paddingLeft="xs">
          {/* Where the app can't draw a button that holds a Box, a small arrow opens it. */}
          {canOpenIt && !isCard && <Button key={`peacock-nudge-open-${at}`} plain label={`Open ${ask.name}`} dimColor onPress={() => pressNudge($, ask.key, 'open')}>→</Button>}
          {(HAS_OWN_HIDE || !isStack) && mark(`peacock-nudge-hide-${at}`, 'Hide', '✕', () => pressNudge($, ask.key, 'hide'))}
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

  return (
    <Box flexDirection="column" gap={0}>
      {/* The line that stands for them all: only how many, so long names can't crowd it, and one line at every width. For
          its first few seconds a pet says "psst!" on it. */}
      {isCard ? (
        <Box gap={0} alignItems="flex-start">
          {/* The whole line but its X is one button, so a press on the words opens the list too. In a column, so it is
              as wide as the line, with its padding inside for the app's hover box. */}
          <Box flexDirection="column" gap={0} flexGrow={1} flexShrink={1} minWidth={0}>
            <Button key="peacock-nudge-stack" plain label={isStackOpen ? 'Less' : 'More'} onPress={() => pressNudge($, '', 'stack')}>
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
            {mark('peacock-nudge-stack', isStackOpen ? 'Less' : 'More', isStackOpen ? '▼' : '▶\uFE0E', () => pressNudge($, '', 'stack'), isStackOpen)}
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
// The arrow beside a group's title: down while it is open, right while it is folded.
const foldArrow = (isOpen: boolean): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><path d="${isOpen ? 'M2 4.25 6 8.25l4-4' : 'M4.25 2l4 4-4 4'}" fill="none" stroke="#8f8f8a" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`
// The mark at the left of each row on the board and of each nudge, by rank: needs you, working, idle. They are the marks of Claude's own
// list of threads, so nobody has to learn them: an amber ring, half filled, an open ring that turns, and a ring
// of dots. The colors show on light and dark. Where no picture can be drawn, the nearest characters.
const MARKS = ['◐', '◡', '◌']
const markSvg = (at: number): string => {
  const gray = '#8f8f8a'
  const amber = '#cc8500'
  const drawn = [
    `<circle cx="9.5" cy="10" r="6.5" fill="none" stroke="${amber}" stroke-width="1.5"/><path d="M9.5 6.7a3.3 3.3 0 0 1 0 6.6z" fill="${amber}"/>`,
    // Only this one moves, and it stands still for someone who asked for less motion.
    `<style>.peacock-turn{transform-origin:9.5px 10px;animation:peacock-turn 1.2s linear infinite}@keyframes peacock-turn{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.peacock-turn{animation:none}}</style><g class="peacock-turn"><path d="M15.41 11.04A6 6 0 1 1 4.41 6.82" fill="none" stroke="${gray}" stroke-width="1.6" stroke-linecap="round"/><circle cx="9.5" cy="4" r="1" fill="${gray}" fill-opacity=".35"/><circle cx="13.6" cy="5.6" r="1" fill="${gray}" fill-opacity=".7"/></g>`,
    [[15.5, 10], [13.74, 14.24], [9.5, 16], [5.26, 14.24], [3.5, 10], [5.26, 5.76], [9.5, 4], [13.74, 5.76]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="${gray}"/>`).join(''),
  ][at]

  return `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="20" viewBox="0 0 18 20">${drawn}</svg>`
}
function statusMark($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0], at: number) {
  const table = $.ui.resolve(e)
  const { Text } = table

  return e.surface === 'desktop' && 'Svg' in table ? <table.Svg source={markSvg(at)} width={18} height={20} alt="" /> : <Text {...(at === 0 ? { color: 'warning' as const } : { dimColor: true })}>{MARKS[at]}</Text>
}
// The line from a nudge's mark down to what its session needs, in pixels of the app: a text line is 20 tall, and the line
// ends halfway down the one it points at. The gray shows on light and dark.
const HOOK_WIDTH = 18
// Room for the arrow of a row that opens, wide enough for it in the app's font.
const ARROW_ROOM = 2
const hook = (rowsAbove: number): { source: string; height: number } => {
  const end = rowsAbove * 20 + 10

  return {
    height: end + 1,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${HOOK_WIDTH}" height="${end + 1}" viewBox="0 0 ${HOOK_WIDTH} ${end + 1}"><path d="M9.5 1V${end - 6}q0 6 6 6H${HOOK_WIDTH}" fill="none" stroke="#8a8a86" stroke-opacity=".7"/></svg>`,
  }
}

// The same line on the board, where words wrap and only the app knows how tall a row is. So it is in two parts: a stem that is
// longer than any row and cut to the room the row has, and a corner as tall as a text line, at the row's bottom.
const STEM_LINES = 30
const HOOK_STEM = `<svg xmlns="http://www.w3.org/2000/svg" width="${HOOK_WIDTH}" height="${STEM_LINES * 20}" viewBox="0 0 ${HOOK_WIDTH} ${STEM_LINES * 20}" preserveAspectRatio="none"><path d="M9.5 0V${STEM_LINES * 20}" fill="none" stroke="#8a8a86" stroke-opacity=".7"/></svg>`
const HOOK_CORNER = `<svg xmlns="http://www.w3.org/2000/svg" width="${HOOK_WIDTH}" height="20" viewBox="0 0 ${HOOK_WIDTH} 20"><path d="M9.5 0V4q0 6 6 6H${HOOK_WIDTH}" fill="none" stroke="#8a8a86" stroke-opacity=".7"/></svg>`

// How the band's name gives way in a narrow window: so much sooner than the status that the status isn't cut at all until
// the name is down to this many columns. 10,000 is the most Claude Code takes.
const NAME_FIRST = 10_000
const NAME_KEEPS = 6

// How a status and its time are drawn, the same on the board and in the band. No colors: next to the projects' own colors
// they read as another project's. One that needs you is at full strength, and the rest are quiet.
const statusLook = (s: Status): { dimColor?: boolean } => (s.status === 'waiting' ? {} : { dimColor: true })

type Saved = { color?: string; glyph?: string; scene?: string; strength?: string; pet?: string; petStrength?: string; /** The person cleared it where projects start in blue: it has no color, not even that one. */ isCleared?: true }

// What the person set for a project, in words, so that clear asks about all it will delete. Each saved field has its
// word here: a new field without one doesn't type-check.
const SAVED_AS: Record<Exclude<keyof Saved, 'isCleared'>, string> = { color: 'color', glyph: 'icon', scene: 'backdrop', strength: 'backdrop', pet: 'pet', petStrength: 'pet' }

function savedWords(saved: Saved): string[] {
  // A cat or dog saved as the scene, from when they were scenes, is a pet and its strength is the pet's.
  const wasScene = typeof saved.scene === 'string' && isPet(saved.scene)
  const words = (Object.keys(SAVED_AS) as (keyof typeof SAVED_AS)[]).filter(field => saved[field] !== undefined).map(field => (wasScene && SAVED_AS[field] === 'backdrop' ? 'pet' : SAVED_AS[field]))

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
    const next = await change(await $.store.get(key))

    if (next !== undefined) {
      await $.store.set(key, next)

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
      if (isRow(row) && isWholeRow(row) && Math.abs(now - row.at) <= STALE_MS && typeof row.root === 'string' && row.isPlain !== true && row.isStart !== true) {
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
  const save = (next: Given): Promise<void> => edit($, key, async now => (chosenColor(await $.store.get(`look:${root}`)) === undefined ? next : now))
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
      const next = isTaken ? await freeHere($, root, taken) : color

      if (next === color) {
        if (given?.at === mine) {
          await save({ color, at: mine })
        }
        break
      }
      color = next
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

  // A project has a color once the person sets one for it, while automatic looks are on, or where projects start in blue.
  // Without any of those it is plain: no color is drawn for it anywhere. An icon they chose still shows, and
  // brings no color nobody picked.
  const isBare = color === undefined && !(await isAuto($))
  const isStart = isBare && saved.isCleared !== true && (await hasStart($))
  const isPlain = isBare && !isStart
  const fallback = isStart ? START_COLOR : isPlain ? auto.color : undefined

  return { name: nameOf(root), root, color: color ?? fallback ?? (await autoColor(root)), ...(isStart ? { isStart: true as const } : {}), glyph: glyph ?? auto.glyph, ...(isPlain ? { isPlain: true as const, ...(glyph === undefined ? {} : { hasIcon: true as const }) } : {}) }
}

const levelOf = (saved: unknown): Strength => (typeof saved === 'string' && isStrength(saved) ? saved : DEFAULT_STRENGTH)

// The backdrop this project uses. There is no scene until the person picks one, and none for a saved scene that no longer
// exists, such as aurora: `gone` names it, so a reply can say so. The cat and dog were once scenes and are pets now.
async function readBackdrop($: EngineInterface, root: string): Promise<{ scene?: Scene; gone?: string; strength: Strength }> {
  const { scene, strength } = ((await $.store.get(`look:${root}`)) ?? {}) as Saved

  return {
    ...(typeof scene !== 'string' ? {} : isScene(scene) ? { scene } : GONE_SCENES.includes(scene) ? { gone: scene } : {}),
    strength: levelOf(strength),
  }
}

// The pet this project has, whether or not it is showing. None until the person picks one. Its strength is saved only
// once the person gives one, so a pet without a saved strength draws at the starting one.
async function readPet($: EngineInterface, root: string): Promise<Guest | undefined> {
  const { pet, petStrength } = ((await $.store.get(`look:${root}`)) ?? {}) as Saved

  return typeof pet === 'string' && isPet(pet) ? { pet, strength: typeof petStrength === 'string' && isStrength(petStrength) ? petStrength : DEFAULT_PET_STRENGTH } : undefined
}

// What shows behind the conversation in the places that are on.
async function readDrawn($: EngineInterface, root: string, places: Place[]): Promise<{ scenery?: Scenery; guest?: Guest }> {
  const { scene, strength } = places.includes('backdrop') ? await readBackdrop($, root) : { scene: undefined, strength: DEFAULT_STRENGTH }
  const guest = places.includes('pet') ? await readPet($, root) : undefined

  return { ...(scene === undefined ? {} : { scenery: { scene, strength } }), ...(guest === undefined ? {} : { guest }) }
}

// The cat and dog were once backdrop scenes. A project that has one saved gets it as its pet, at the same strength, and
// looks as it did. The scene stays saved as it was, for a session still running an older version. Only a project with no
// pet yet is changed, so this finds nothing the next time, and a pet the person hid stays hidden.
async function movePets($: EngineInterface): Promise<void> {
  const moves: [string, Saved][] = []
  let hasPet = false

  for (const key of await $.store.keys()) {
    const saved = key.startsWith('look:') ? (((await $.store.get(key)) ?? {}) as Saved) : {}
    hasPet ||= saved.pet !== undefined

    if (typeof saved.scene === 'string' && isPet(saved.scene) && saved.pet === undefined) {
      moves.push([key, { pet: saved.scene, petStrength: levelOf(saved.strength) }])
    }
  }
  const places = await savedPlaces($)

  // The place comes first. A project's own save is what says it is done, so one that stops partway goes on at the next start.
  // Once a project has a pet, pets hidden since then stay hidden.
  if (moves.length > 0 && !hasPet && places.includes('backdrop') && !places.includes('pet')) {
    await editPlaces($, now => (now.includes('pet') ? now : [...now, 'pet']))
  }
  for (const [key, change] of moves) {
    await editLook($, key, change)
  }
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
    place === 'nudges' ? isNudging : !Array.isArray(saved) ? UNSAVED_PLACES.includes(place) : place === 'icon' ? !saved.includes(NO_ICON) : saved.includes(place) || Object.entries(FORMER).some(([was, now]) => now === place && saved.includes(was))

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

  // The starting color comes over only to a copy that has nothing yet: in one already in use, projects would turn blue.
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

// A new install starts with automatic colors, so there is something to see before anything is set and projects can be told
// apart. For a few days it started with every project in this color instead, and whoever started then keeps it.
const START_COLOR = COLORS['blue']!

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
  await movePets($).catch(error => report($, error, 'peacock: pets not carried over: '))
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

// Whether projects start in blue here: on an install from before automatic colors were on by default. Choosing those, on
// or off, takes its place.
async function hasStart($: EngineInterface): Promise<boolean> {
  return typeof (await $.store.get('start')) === 'boolean' && (await $.store.get('auto')) === undefined
}

// The line that says how to pick a color has done its job, in every project.
async function endHint($: EngineInterface): Promise<void> {
  if ((await $.store.get('start')) === true) {
    await $.store.set('start', false)
  }
}

// Whether every project gets a color and icon without the person setting one. On from the start on a new install,
// and otherwise off unless they turn it on. Saved under 'auto'.
async function isAuto($: EngineInterface): Promise<boolean> {
  return (await $.store.get('auto')) === true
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
// The word is activity. Details was its name before, and still works.
const isDetails = (word: string): boolean => /^(activity|activities|details?)$/i.test(word)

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
Levels: ${Object.keys(STRENGTHS).join(', ')}`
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
  const guest = (await readPlaces($)).includes('pet') ? await readPet($, current.root) : undefined

  if (guest === undefined) {
    await $.theme.clear()

    return
  }
  const glass = GLASS[guest.strength]
  await $.theme.set({ backdrop: { scene: sceneName({ guest, color: PLAIN_PET }), ...(glass === undefined ? {} : { glass }) } })
}

// The places that take their color from the theme's colors.
const TINTED: Place[] = ['accent', 'messages', 'page', 'headings', 'tools']

// Paint the project's color in the places chosen; everything else stays the app's own.
async function paint($: EngineInterface, current: Look): Promise<void> {
  try {
    if (current.isPlain) {
      await paintPlain($, current)

      return
    }
    const places = await readPlaces($)
    const c = current.color
    const { scenery, guest } = await readDrawn($, current.root, places)
    // Colors replace the person's whole app theme, so they go only with a place that needs them. The border, a backdrop and a
    // pet do without. The band, the icon, the footer and nudges are drawn by the mod, not by the theme.
    const isTinted = places.some(place => TINTED.includes(place))

    if (!isTinted && !places.includes('border') && scenery === undefined && guest === undefined) {
      await $.theme.clear()

      return
    }
    const page = places.includes('page')
    const gray = {
      light: { gray: { anchors: { 'surface-0': tone(c, 0.3, 0.94), 'surface-1': tone(c, 0.3, 0.96), 'surface-2': tone(c, 0.3, 0.98), 'text-primary': tone(c, 0.3, 0.12), 'text-secondary': tone(c, 0.2, 0.25), 'text-muted': tone(c, 0.15, 0.33) } } },
      dark: { gray: { anchors: { 'surface-0': tone(c, 0.25, 0.1), 'surface-1': tone(c, 0.25, 0.13), 'surface-2': tone(c, 0.25, 0.16), 'text-primary': tone(c, 0.2, 0.93) } } },
    }
    // The app works its own shades out of an accent. Pin them to the color as chosen instead: the fill
    // (switches, buttons) always, and the text (links, slash commands) in each mode where it can still be
    // read. The app drops a whole theme whose text is under 3:1, so try the most exact first and step down.
    // Shade 450 is the fill; the text shade is 600 in light mode and 300 in dark.
    const pins = (text?: number): Record<number, string> => (text === undefined ? { 450: c } : { 450: c, [text]: c })
    const headings = places.includes('headings')
    const build = (lightText: boolean, darkText: boolean, pinFill: boolean) =>
      makeColors({
        label: `Peacock: ${current.name}`,
        ...(places.includes('accent') ? { roles: { accent: c } } : {}),
        light: { ...(page ? gray.light : {}), roles: { ...(places.includes('accent') && pinFill ? { accent: { seed: c, stops: pins(lightText ? 600 : undefined) } } : {}) } },
        dark: { ...(page ? gray.dark : {}), roles: { ...(places.includes('accent') && pinFill ? { accent: { seed: c, stops: pins(darkText ? 300 : undefined) } } : {}) } },
      })
    const paints = (made: { problems: string[] }): boolean => !made.problems.some(line => line.startsWith("Desktop won't paint"))
    const tries: [boolean, boolean, boolean][] = [[true, true, true], [true, false, true], [false, true, true], [false, false, true], [false, false, false]]
    let theme = build(false, false, false).theme

    for (const [lightText, darkText, pinFill] of tries) {
      try {
        const made = build(lightText, darkText, pinFill)

        if (paints(made)) {
          theme = made.theme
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
      const shades = makeColors({ label: 'shade', roles: { pro: c } }).theme.inputs
      const { light, dark } = theme.inputs as { light: Record<string, string>; dark: Record<string, string> }
      // With the page tinted, the words sit on the tint, which can be darker in light mode than the plain page.
      const reads = (plain: string, tinted?: string): boolean => [plain, ...(page && tinted !== undefined ? [tinted] : [])].every(on => contrast(c, on) >= HEADING_BAR)
      theme.inputs = {
        ...theme.inputs,
        light: { ...theme.inputs.light, 'text-user-message': (reads(HEADING_ON.light, light['gray-10']) ? c : (shades.light?.['role-pro-600'] ?? c)) as `#${string}` },
        dark: { ...theme.inputs.dark, 'text-user-message': (reads(HEADING_ON.dark, dark['gray-850']) ? c : (shades.dark?.['role-pro-300'] ?? c)) as `#${string}` },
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
    // A pet by itself is a backdrop to the app too. The solid color is the page's as it looks there, so it doesn't show.
    // Claude's replies get it for the tool rows alone too: the app gives them this color by its name in any case.
    if ((scenery !== undefined || guest !== undefined) && (style.Heading !== undefined || style.ToolUse !== undefined)) {
      const { light, dark } = theme.inputs as { light: Record<string, string>; dark: Record<string, string> }
      const solid = pageOver({ light: light['gray-10'] ?? HEADING_ON.light, dark: dark['gray-850'] ?? HEADING_ON.dark }, c, scenery)
      theme.inputs = {
        ...theme.inputs,
        light: { ...theme.inputs.light, 'bg-assistant-message': solid.light },
        dark: { ...theme.inputs.dark, 'bg-assistant-message': solid.dark },
      }
      style.AssistantMessage = SOLID

      if (style.ToolUse !== undefined) {
        style.ToolUse = { ...style.ToolUse, ...SOLID }
      }
    }
    const styled = Object.keys(style).length > 0
    // The frost follows the scene, which sits behind the words. A pet by itself sets it.
    const level = (scenery ?? guest)?.strength
    const glass = level === undefined ? undefined : GLASS[level]
    // The backdrop rides in the same call as the colors: a later call replaces the whole theme.
    const backdrop = level === undefined ? {} : { backdrop: { scene: sceneName({ ...(scenery && { scenery }), ...(guest && { guest }), color: c }), ...(glass === undefined ? {} : { glass }) } }
    const colors = isTinted ? { colors: theme } : {}
    // A build that doesn't take a style or a backdrop throws: step down to what it takes, and with nothing left, to the app's own look.
    await $.theme
      .set({ ...colors, ...(styled ? { style } : {}), ...backdrop })
      .catch(() => $.theme.set({ ...colors, ...backdrop }))
      .catch(() => (isTinted ? $.theme.set(colors) : $.theme.clear()))
  } catch (error) {
    $.ui.log(`peacock: color not set: ${String(error)}`)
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

const signature = async ($: EngineInterface, current: Look): Promise<string> => JSON.stringify([current.root, current.color, current.glyph, current.isPlain === true, current.hasIcon === true, current.isStart === true, await $.store.get('start'), await readPlaces($), await readBackdrop($, current.root), await readPet($, current.root), await readFavorites($)])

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

// What is set right now, as one block: /peacock status shows it, and so does every command that changes something.
async function statusBlock($: EngineInterface): Promise<string> {
  const current = await resolveLook($)
  const paused = await isOff($)
  const lit = await savedPlaces($)
  const dark = (Object.keys(PLACES) as Place[]).filter(place => !lit.includes(place))
  const named = Object.keys(COLORS).find(name => COLORS[name as keyof typeof COLORS] === current.color)
  const icons = lit.includes('icon')
  const { scenery, guest } = await readDrawn($, current.root, lit)
  const behind = [...(scenery === undefined ? [] : [`Backdrop: ${scenery.scene}, ${scenery.strength}`]), ...(guest === undefined ? [] : [`Pet: ${petLabel(guest.pet)}, ${guest.strength}`])]
  const lines = [
    `- Color: ${current.isPlain ? 'none set for this project' : named === undefined ? current.color : `${named} (${current.color})`}${current.isStart ? ', the color every project starts with' : ''}${icons ? `${ICON_LABEL}${current.isPlain && !current.hasIcon ? 'none set' : current.glyph}` : ''}`,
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

/** Said when a project has no backdrop to show: what to pick, and why when the one it had is gone. */
const noScene = (project: string, gone?: string): string =>
  `${gone === undefined ? '' : `The ${gone} backdrop is gone. `}${project} has no backdrop yet: pick one with ${Object.keys(SCENES).map(scene => `/peacock backdrop ${scene}`).join(', ').replace(/, (?=[^,]*$)/, ' or ')}.`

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
    return { text: `${await iconBefore($, current)}${project}: color ${current.color}${current.isStart ? ', the one every project starts with. Choose its own with /peacock pick' : saved.color === undefined ? ', its automatic one. Choose another with /peacock pick' : ''}.\n\n${HELP}` }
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

    return { text: opened.isPlaced ? 'The board is ready in the side panel, under Peacock for Claude. Open the panel if it is closed.' : notShown('board', 'board', opened.reason) }
  }


  if (verb === 'pick') {
    await update($, tried, () => null)
    const opened = await openPanel($, PICKER, 'Peacock colors')

    return { text: opened.isPlaced ? 'The color list is ready in the side panel, under Peacock colors. Open the panel if it is closed, then click a color to use it in this project, or type any other in its box.' : `${notShown('color list', 'pick', opened.reason)} Or type a color's name after /peacock: ${Object.keys(COLORS).join(', ')}.` }
  }

  if (verb === 'off' || verb === 'on') {
    return { text: `That command is now /peacock ${verb === 'off' ? 'pause' : 'resume'}.` }
  }

  if (verb === 'auto') {
    const word = value.trim().toLowerCase()

    if (word === '') {
      return { text: (await isAuto($)) ? 'Automatic colors are on: every project has a color and icon, and no two get the same color while there are any left. /peacock auto off turns them off.' : `Automatic colors are off: ${(await hasStart($)) ? 'a project is blue until you set its color' : 'a project has a color only once you set one'}. /peacock auto on gives every project a color and icon.` }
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
    // The backdrop and the pet, with their strengths. The color and the icon are not part of a reset.
    const { color: _color, glyph: _glyph, isCleared: _isCleared, ...scenery } = saved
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
        const { scene: _scene, strength: _strength, pet: _pet, petStrength: _petStrength, ...kept } = saved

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
      ...(pet === undefined ? [] : [`/peacock pet ${pet.pet} ${pet.strength}`]),
      ...(extra.length > 0 ? [`/peacock show ${extra.join(' ')}`] : []),
      ...(hide.length > 0 ? [`/peacock hide ${hide.join(' ')}`] : []),
    ]

    return done($, `Peacock for Claude is back to how it starts${isMoved ? ', in every project' : ''}.${mine.length > 0 ? ` The ${sentence(mine)} of ${project} ${mine.length > 1 ? 'are' : 'is'} forgotten.` : ''} Colors, icons and favorites are kept.${back.length === 0 ? '' : ` To undo this: ${back.map(line => `\`${line}\``).join(', then ')}.`}`)
  }

  if (verb === 'clear') {
    const mine = savedWords(saved)

    if (mine.length === 0 && !current.isStart) {
      return { text: `There is nothing to clear: you have set nothing for ${project}.${(await isAuto($)) ? ' Its color is the automatic one. /peacock pick changes it, and /peacock auto off leaves a color only where you set one.' : ''}` }
    }
    const question =
      mine.length === 0
        ? `Clear the blue ${current.name} started with? It will have no color until you set one.`
        : `Forget everything you set for ${current.name}: its ${sentence(mine)}?${(await isAuto($)) ? ' Its color and icon will be the automatic ones.' : current.isStart ? ' The blue it started with goes too.' : ''} It cannot be undone.`

    if (!(await sure($, question, 'Clear this project'))) {
      return { text: 'Nothing was cleared.' }
    }
    // The yes was about what the question named. If another session changed it since, nothing is deleted.
    let isSame = true
    // Where projects start in blue, one with nothing saved is blue, so that this one was cleared has to be saved.
    const cleared: Saved | undefined = (await hasStart($)) ? { isCleared: true } : undefined
    await edit($, key, now => {
      isSame = JSON.stringify(now ?? {}) === JSON.stringify(saved)

      return isSame ? cleared : now
    })

    if (!isSame) {
      return { text: `Nothing was cleared: what is set for ${project} changed while the question was open. Run /peacock clear again to see what it would forget now.` }
    }
    await endHint($)
    const fresh = await apply($)
    await $.ui.invalidate('ui.render')

    return done($, mine.length === 0 ? `${project} has no color now. Every other project is unchanged.` : `Everything you set for ${project} is forgotten${fresh.isPlain ? ', so it has no color now' : `, and it has its automatic look again: ${await iconBefore($, fresh)}${fresh.color}`}. Your places and favorites are shared by every project, so they are kept.`)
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
    await editLook($, key, { color })
    await apply($)

    return done($, `${project} is now ${color !== picked || colorWord(value).startsWith('#') ? color : `${colorWord(value)} (${color})`}.${note} Every session in this project picks it up within 15 seconds.`)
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

  if ((verb === 'show' || verb === 'hide') && rest.length > 0 && rest.every(word => /^models?$/i.test(word))) {
    return { text: 'The board always shows each session\'s model. Nothing changed: /peacock board opens it.' }
  }

  if (verb === 'show' || verb === 'hide') {
    // The place a word names today, for a place that is gone too.
    const currentPlace = (word: string): Place | undefined => {
      const former = formerOf(word)

      return former === undefined ? placeOf(word) : FORMER[former]
    }
    // A change made while paused is saved like any other, and draws nothing until the person resumes. The reply says so.
    const paused = await isOff($)
    const places = await savedPlaces($)
    const list = (shown: Place[]): string => (Object.keys(PLACES) as Place[]).map(place => `- **${shown.includes(place) ? 'on' : 'off'}** \`${place}\`: ${PLACES[place]}`).join('\n')

    if (rest.length === 0) {
      return flagged($, `${paused ? `${UNTIL_RESUMED} Then this is where` : 'Where'} this project's color shows:\n\n${list(places)}\n\nChange it with /peacock show <place> or /peacock hide <place>. Several at once works: /peacock show messages page.`)
    }
    // All is every place. With other words beside it, it is not known which was meant, so nothing changes.
    const isAll = rest.length === 1 && rest[0]!.toLowerCase() === 'all'
    const unknown = isAll ? [] : rest.filter(word => placeOf(word) === undefined)

    if (unknown.length > 0 && unknown.every(word => formerOf(word) !== undefined)) {
      const gone = [...new Set(unknown.map(formerOf))]
      const why = [...(gone.includes('outline') ? ['The line around the band is part of border now, with the one around your messages.'] : []), ...(gone.includes('beside') ? ['The icon and name next to the message box are called footer now.'] : [])]

      return { text: `${why.join(' ')} Type /peacock ${verb} ${[...new Set(rest.map(currentPlace))].join(' ')}.` }
    }

    if (unknown.length > 0) {
      const meant = unknown.map(word => currentPlace(word) ?? nearest(word, [...Object.keys(PLACES), 'activity', 'details'])).filter(word => word !== undefined).map(word => (word === 'details' ? 'activity' : word))

      return { text: `Peacock can't color "${unknown.join(', ')}".${meant.length === 0 ? '' : ` Did you mean /peacock ${verb} ${meant.join(' ')}?`} The places are: ${Object.keys(PLACES).join(', ')}. Or /peacock ${verb} all for every place.` }
    }
    const named = isAll ? (Object.keys(PLACES) as Place[]) : [...new Set(rest.map(placeOf).filter(place => place !== undefined))]
    await editPlaces($, now => (Object.keys(PLACES) as Place[]).filter(place => (verb === 'show' ? now.includes(place) || named.includes(place) : now.includes(place) && !named.includes(place))))
    await apply($)
    await watchAsks($)
    await $.ui.invalidate('ui.render')
    const chosen = await readBackdrop($, current.root)
    const isBare = verb === 'show' && named.includes('backdrop') && chosen.scene === undefined
    const petless = verb === 'show' && named.includes('pet') && (await readPet($, current.root)) === undefined

    if (isAll && verb === 'hide') {
      return done($, `${paused ? 'Saved: every place is off, in every project, so nothing will show after /peacock resume either.' : 'Turned off every place, in every project, so nothing from Peacock for Claude shows now.'} Your colors and other choices are kept. ${places.length === 0 ? `/peacock show ${(await startPlaces($)).join(' ')} turns on the ones it starts with.` : `/peacock show ${places.join(' ')} turns on what was on.`}`)
    }

    return done($, `${paused ? 'Saved: turned' : 'Turned'} ${verb === 'show' ? 'on' : 'off'} ${isAll ? 'every place, in every project' : named.join(', ')}.${paused ? ` ${UNTIL_RESUMED}` : ''}${petless ? ` ${project} has no pet yet: pick one with /peacock pet cat, or see them all with /peacock pet.` : ''}${isBare ? ` ${noScene(project, chosen.gone)}` : ''}`)
  }

  // The cat and dog were once scenes, so /peacock backdrop cat still works. It leaves the backdrop alone.
  const wasScene = verb === 'backdrop' && isPet((rest[0] ?? '').toLowerCase())

  // As with show and hide, a pet or a backdrop picked while paused is saved and waits for the person to resume.
  const paused = (verb === 'pet' || verb === 'backdrop') && (await isOff($))
  const kept = (did: string): Promise<{ text: string }> => done($, paused ? `Saved. ${did} ${UNTIL_RESUMED}` : did)

  if (verb === 'pet' || wasScene) {
    // "red panda" and "red-panda" work too.
    const [first = '', second = '', ...extra] = rest.join(' ').toLowerCase().replace(/^red[ -]panda\b/, 'redpanda').split(' ')
    const places = await savedPlaces($)
    const mine = await readPet($, current.root)
    const isShowing = places.includes('pet')
    const choices = `Pets: ${Object.keys(PETS).map(pet => `\`${pet}\``).join(', ')}. Strengths: ${Object.keys(STRENGTHS).map(level => `\`${level}\``).join(', ')}.`

    if (first === '') {
      const state = mine === undefined ? `${project} has no pet yet.` : isShowing ? `The pet is on: ${petLabel(mine.pet)}, ${mine.strength}.` : `The pet is hidden. /peacock show pet brings back the ${petLabel(mine.pet)}.`

      return { text: `${state} It shows in the desktop app, not the terminal, VS Code or the mobile app yet.${paused ? ` ${UNTIL_RESUMED}` : ''}\n\n${choices}\n\nPick with /peacock pet <pet> or /peacock pet strength <level>.` }
    }
    if (first === 'off') {
      await editPlaces($, now => now.filter(place => place !== 'pet'))
      await apply($)
      await $.ui.invalidate('ui.render')

      return kept('Hid the pet. /peacock show pet brings it back.')
    }
    if (first === 'strength') {
      if (!isStrength(second) || extra.length > 0) {
        return { text: `Peacock doesn't know the strength "${[second, ...extra].join(' ')}". Use ${Object.keys(STRENGTHS).join(', ')}, such as /peacock pet strength medium.` }
      }
      if (mine === undefined) {
        return { text: `${project} has no pet yet. Pick one with its strength, such as /peacock pet dog ${second}.` }
      }
      await editLook($, key, { petStrength: second })
      await apply($)
      await $.ui.invalidate('ui.render')

      return kept(isShowing ? `The ${petLabel(mine.pet)} is now ${second}.` : `The ${petLabel(mine.pet)} will be ${second}. It is hidden: /peacock show pet brings it back.`)
    }
    if (!isPet(first) || (second !== '' && !isStrength(second)) || extra.length > 0) {
      const meant = nearest(first, [...Object.keys(PETS), 'strength', 'off'])

      return { text: `Peacock doesn't know the pet "${rest.join(' ')}".${meant === undefined || isPet(first) ? '' : ` Did you mean /peacock pet ${meant}?`} ${choices}` }
    }
    // A strength the person gave stays when they change pets. Without one, nothing is saved and the pet starts at bold.
    const strength = isStrength(second) ? second : (mine?.strength ?? DEFAULT_PET_STRENGTH)
    await editLook($, key, { pet: first, ...(isStrength(second) ? { petStrength: second } : {}) })
    await editPlaces($, now => (now.includes('pet') ? now : [...now, 'pet']))
    await apply($)
    await $.ui.invalidate('ui.render')

    return kept(`${wasScene ? `The ${petLabel(first)} is a pet now, so it leaves the backdrop alone. ` : ''}${project} now has a pet ${petLabel(first)}, ${strength}. It shows in the desktop app.${current.isPlain ? ' It is cyan until this project has a color, such as /peacock green.' : ''}`)
  }

  if (verb === 'backdrop') {
    const [first = '', second = '', ...extra] = rest.map(word => word.toLowerCase())
    const places = await savedPlaces($)
    const chosen = await readBackdrop($, current.root)
    const isShowing = places.includes('backdrop') && chosen.scene !== undefined
    const choices = `Scenes: ${Object.keys(SCENES).map(scene => `\`${scene}\``).join(', ')}. Strengths: ${Object.keys(STRENGTHS).map(level => `\`${level}\``).join(', ')}.`

    if (first === '') {
      const state = isShowing ? `The backdrop is on: ${chosen.scene}, ${chosen.strength}.` : chosen.scene === undefined ? noScene(project, chosen.gone) : `The backdrop is off. /peacock backdrop ${chosen.scene} turns it on.`

      return flagged($, `${state} It shows in the desktop app, not the terminal, VS Code or the mobile app yet.${paused ? ` ${UNTIL_RESUMED}` : ''}\n\n${choices}\n\nPick with /peacock backdrop <scene> or /peacock backdrop strength <level>.`)
    }
    if (first === 'off') {
      await editPlaces($, now => now.filter(place => place !== 'backdrop'))
      await apply($)
      await $.ui.invalidate('ui.render')

      return kept('Turned off the backdrop.')
    }
    if (first === 'strength') {
      if (!isStrength(second) || extra.length > 0) {
        return { text: `Peacock doesn't know the strength "${[second, ...extra].join(' ')}". Use ${Object.keys(STRENGTHS).join(', ')}, such as /peacock backdrop strength medium.` }
      }
      await editLook($, key, { strength: second })
      await apply($)
      await $.ui.invalidate('ui.render')

      return kept(isShowing ? `The backdrop is now ${second}.` : `The backdrop will be ${second}. ${chosen.scene === undefined ? noScene(project, chosen.gone) : `It is off: /peacock backdrop ${chosen.scene} turns it on.`}`)
    }
    if (GONE_SCENES.includes(first)) {
      return { text: `The ${first} backdrop is gone, so nothing changed. ${choices} Pick one with /peacock backdrop bubbles.` }
    }
    // The scene, and a strength after it if given: /peacock backdrop bubbles bold.
    if (!isScene(first) || (second !== '' && !isStrength(second)) || extra.length > 0) {
      const meant = nearest(first, [...Object.keys(SCENES), 'strength', 'off'])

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

      if (name === '') {
        return { text: `Give a name, such as /peacock favorite ${first} client work` }
      }
      if (first === 'save' && current.isPlain) {
        return { text: `${project} has no color to save yet. Set one first, such as /peacock blue.` }
      }
      const removed = own(favorites, name) ? favorites[name] : undefined

      if (first === 'remove' && removed === undefined) {
        return { text: `No favorite named "${name}".` }
      }
      if (first === 'remove' && !(await sure($, `Delete the favorite "${name}" (${removed})? It cannot be undone.`, 'Delete favorite'))) {
        return { text: 'Nothing was deleted.' }
      }
      if (first === 'save' && removed !== undefined && removed !== current.color && !(await sure($, `Replace the favorite "${name}" (${removed}) with this project's color (${current.color})? It cannot be undone.`, 'Replace favorite'))) {
        return { text: `Nothing was saved. "${name}" is still ${removed}.` }
      }
      // The yes was about the color in the question. If the name holds another one by now, nothing is replaced or deleted.
      let changed: string | undefined
      await edit($, 'favorites', saved => {
        const now = (saved ?? {}) as Record<string, string>
        const held = own(colorsIn(now), name) ? now[name] : undefined
        // Saving the color it already holds changes nothing, so that needs no question.
        changed = held !== removed && !(first === 'save' && held === current.color) ? held : undefined

        if (changed !== undefined) {
          return now
        }

        return first === 'save' ? { ...now, [name]: current.color } : Object.fromEntries(Object.entries(now).filter(([one]) => one !== name))
      })

      // The color list may be open, and it lists the favorites.
      await apply($)
      await $.ui.invalidate('ui.render')

      if (changed !== undefined) {
        return { text: `Nothing was ${first === 'save' ? 'saved' : 'deleted'}: another session just set "${name}" to ${changed}. Run it again to change that one.` }
      }

      return { text: first === 'save' ? `Saved ${current.color} as "${name}". Use it in any project with /peacock favorite ${name}.` : `Removed "${name}".` }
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
    // One command with two names: /preen is the short one, so it shares the description and the hint.
    await $.command.register({
      name: 'peacock',
      aliases: ['preen'],
      description: 'Color and icon for this project (/preen for short). Next word: help, status, color, pick, surprise, auto, favorite, show, hide, backdrop, pet, icon, board, ask, pause, resume, clear',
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

  on('tool.check', (_$, e, next) => {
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

  on('classic.PostToolUse', (_$, e, next) => {
    activity.done(e.tool_use_id, e.tool_name, e.tool_input, e.tool_response, e.agent_id)

    return next(e)
  })

  on('classic.PostToolUseFailure', (_$, e, next) => {
    activity.done(e.tool_use_id, e.tool_name, e.tool_input, { success: false }, e.agent_id)

    return next(e)
  })

  // Every call Claude made together has ended. One that was refused is heard only here.
  on('classic.PostToolBatch', (_$, e, next) => {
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

  // The next word, offered in the prompt box as it is typed, under either name of the command.
  on('prompt.autocomplete', async (_$, e, next) => {
    const theirs = await next(e)
    const typed = e.text.slice(0, e.cursor)
    const said = /^\/(peacock|preen)(?:\s+(.*))?$/.exec(typed)

    if (said === null) {
      return theirs
    }
    const words = (said[2] ?? '').split(/\s+/)

    // What follows a finished command is offered in the plural too. A word still being typed is left as it is.
    if (words.length > 1) {
      words[0] = commandOf(words[0]!)
    }
    const part = (words.at(-1) ?? '').toLowerCase()
    const starts = (names: readonly string[]): string[] => names.filter(name => name.startsWith(part) && name !== part)
    const mine =
      said[2] === undefined
        ? // Just the command so far: every next word, each written after it.
          Object.keys(NEXT).map(word => ({ text: `${typed} ${word}`, label: word, description: NEXT[word]! }))
        : words.length === 1
          ? [...starts(Object.keys(NEXT)).map(word => ({ text: word, description: NEXT[word]! })), ...starts(Object.keys(COLORS)).map(name => ({ text: name, description: COLORS[name as keyof typeof COLORS] }))]
          : words[0] === 'ask' && words.length === 2
            ? starts(['on', 'off']).map(word => ({ text: word, description: word === 'on' ? 'Claude runs the commands when you ask' : 'only you run the commands' }))
          : words[0] === 'auto'
            ? starts(['on', 'off']).map(word => ({ text: word, description: word === 'on' ? 'a color for every project' : 'only the projects you set' }))
            : words[0] === 'show' || words[0] === 'hide'
            ? [...starts(Object.keys(PLACES)).map(place => ({ text: place, description: PLACES[place as Place] })), ...(words.length === 2 ? starts(['all', 'activity']).map(word => ({ text: word, description: word === 'all' ? 'every place' : 'on the board, what each session is doing or asking' })) : [])]
            : words[0] === 'backdrop' && words.length === 2
            ? [...starts(Object.keys(SCENES)).map(scene => ({ text: scene, description: SCENES[scene as Scene] })), ...starts(['strength', 'off']).map(word => ({ text: word, description: word === 'strength' ? 'soft, medium or bold' : 'no backdrop' }))]
            : words[0] === 'pet' && words.length === 2
            ? [...starts(Object.keys(PETS)).map(pet => ({ text: pet, description: PETS[pet as Pet] })), ...starts(['strength', 'off']).map(word => ({ text: word, description: word === 'strength' ? 'soft, medium or bold' : 'hide it' }))]
            : words[0] === 'pet' && (words[1] === 'strength' || isPet(words[1] ?? '')) && words.length === 3
            ? starts(Object.keys(STRENGTHS)).map(level => ({ text: level, description: STRENGTHS[level as Strength] }))
            : words[0] === 'backdrop' && (words[1] === 'strength' || isScene(words[1] ?? '')) && words.length === 3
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
    const args = String((e as { args?: unknown }).args ?? '').trim().replace(/^\/?(peacock|preen)\b\s*/i, '')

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

    return turn
  }).catch(() => ({ deny: 'Peacock for Claude could not run that command.' }))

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
    const { scenery, guest, color } = wanted
    // Only a pet moves, and only in an ordinary session: a scene fills the window, and a thread has its own place.
    const spot = !isThread && guest !== undefined ? petSpot(guest.pet) : {}
    shown.pet = isThread ? undefined : guest?.pet
    shown.spot = JSON.stringify(spot)
    const source = scenery !== undefined ? sceneSvg(scenery.scene, scenery.strength, color, isThread, spot, guest) : guest !== undefined ? sceneSvg(guest.pet, guest.strength, color, isThread, spot) : undefined

    return source === undefined ? next(e) : <Svg source={source} alt={`${guest === undefined ? '' : `A ${petLabel(guest.pet)}`}${scenery === undefined ? '' : `${guest === undefined ? 'A' : ' on a'} ${scenery.scene} backdrop`} in the project's color`} isInteractive />
  })

  // A reply that names one color shows that color beside it, so the person sees what they chose.
  on('ui.render', { component: 'CommandOutput', props: { command: 'peacock' } }, async ($, shown, next) => {
    // The app can put the mod's name and a colon in front of a reply. The person just typed the command, so it is dropped.
    const e = { ...shown, props: { ...shown.props, text: shown.props.text.replace(/^peacock:\s*/, '') } }
    const { Box, Text } = $.ui.resolve(e)
    const [said = '', block] = e.props.text.split(STATUS_TITLE)
    // Only what the command says it did counts: the status block below it names the color again.
    const text = said.split('\n\n')[0] ?? ''
    const colors = new Set((text.match(/#[0-9a-f]{6}\b/gi) ?? []).map(color => color.toLowerCase()))
    // Help and "such as #b5179e" name a color only as an example.
    const dotted = colors.size === 1 && !text.includes('**') && !text.includes('such as')

    if (block === undefined) {
      return dotted ? (
        <Box flexDirection="row" gap={1}>
          <Text color={[...colors][0]!}>●</Text>
          {await next(e)}
        </Box>
      ) : (
        next(e)
      )
    }
    // The status is drawn here, not as markdown, so the color's line can carry a dot in that color.
    const rows = block.split('\n').filter(line => line.startsWith('- ')).map(line => line.slice(2))
    const did = said.trim()
    // What follows the title on its own line: the version, as "· 1.2.3".
    const release = (block.split('\n')[0] ?? '').trim()
    // The project's color, read from the status's own color line: the dot and the icon are drawn in it, or its words with icons hidden.
    const shade = /#[0-9a-f]{6}\b/i.exec(rows.find(row => row.startsWith('Color: ')) ?? '')?.[0]

    // The title is a heading, so it follows the project's color and the headings place as they are now, like the headings in Claude's
    // replies. The rows below it say what was set when they were printed, and keep that. Reading the look draws this again when it changes.
    const current = await read($, look)
    const title = current !== null && !current.isPlain && (await readPlaces($)).includes('headings') ? current.color : undefined

    return (
      <Box flexDirection="column" gap={1}>
        {/* No dot on what the command says it did: the status below shows the color beside its hex. */}
        {did !== '' && (await next({ ...e, props: { ...e.props, text: did } }))}
        <Box flexDirection="column">
          {/* Drawn here, in the project's color of now, while the headings place is on: the app drops a heading handed to it from this row, and a drawn line can't use the per-mode heading color, so it takes one that reads in both. */}
          <Box flexDirection="row" gap={1}>
            <Text bold color={title === undefined ? undefined : readableBoth(title)}>Peacock status</Text>
            {release !== '' && <Text dimColor>{release}</Text>}
          </Box>
          {rows.map(row => {
            const [label = '', ...rest] = row.split(': ')
            const [value, icon] = rest.join(': ').split(ICON_LABEL)

            return (
              <Box key={`status-${label}`} flexDirection="row" gap={1}>
                <Text>•</Text>
                {label === 'Color' && <Text>Color:</Text>}
                {/* The line has no icon while icons are hidden. Then there is no dot either, and the color's own words show it. */}
                {label === 'Color' && shade !== undefined && icon !== undefined && <Text color={shade}>●</Text>}
                {label === 'Color' && <Text color={icon === undefined && shade !== undefined ? readableBoth(shade, NAME_BAR) : undefined}>{value}</Text>}
                {label === 'Color' && icon !== undefined && <Text>· Icon:</Text>}
                {label === 'Color' && icon !== undefined && <Text color={shade}>{icon}</Text>}
                {label !== 'Color' && <Text>{row}</Text>}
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
              {current.isStart ? 'Projects start in blue. Type ' : 'This project got its color automatically. Type '}
              <Text bold>/peacock pick</Text>
              {current.isStart ? ' to give this one its own color.' : ' to choose another.'}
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
    const pet = e.surface === 'desktop' && places.includes('pet') ? (await readPet($, current.root))?.pet : undefined
    const guest = pet !== undefined && petSpot(pet).isAway ? pet : undefined
    const small = guest !== undefined && Svg !== undefined ? <Svg source={petSvg(guest, 'bold', current.isPlain ? PLAIN_PET : current.color)} alt={`A small ${petLabel(guest)}`} height={26} /> : undefined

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
            {icons && color !== undefined && !takesColor(current.glyph) && (
              <Box flexShrink={0}>
                <Text color={color}>●</Text>
              </Box>
            )}
            {icons && (
              <Box flexShrink={0}>
                <Text color={color}>{current.glyph}</Text>
              </Box>
            )}
            {/* The name takes the color, as on the board and a nudge. */}
            <Box flexShrink={NAME_FIRST} minWidth={Math.min(current.name.length, NAME_KEEPS)}>
              <Text bold color={color === undefined ? undefined : readableBoth(color, NAME_BAR)} wrap="truncate-end">
                {current.name}
              </Text>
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

  // The footer, beside the prompt: the icon in the color, and the project's name where it fits. It stays in view with the band off.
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
    const current = await read($, look)
    const icons = await isIcons($)

    if (current === null || (current.isPlain && !(current.hasIcon && icons)) || !(await readPlaces($)).includes('footer')) {
      return next(e)
    }
    const color = current.isPlain ? undefined : current.color
    const { Box, Text } = $.ui.resolve(e)
    // An emoji keeps its own colors, so a dot in the color goes beside it, as on the band.
    const hasDot = icons && color !== undefined && !takesColor(current.glyph)
    const icon = [...(hasDot ? [<Text color={color}>●</Text>] : []), ...(icons ? [<Text color={color}>{current.glyph}</Text>] : [])]
    // An emoji can take two columns. The icon, a blank, then the name. With icons hidden, the name is all there is.
    const iconColumns = icons ? (hasDot ? 2 : 0) + 2 : current.name.length
    const withName = icons ? iconColumns + 1 + current.name.length : iconColumns

    if (e.props.maxColumns < iconColumns) {
      return next(e)
    }

    return (
      <Box gap="sm">
        {icon}
        {e.props.maxColumns >= withName ? <Text color={color === undefined ? undefined : readableBoth(color, NAME_BAR)}>{current.name}</Text> : null}
      </Box>
    )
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

  // A box for any color, then colors to click: the grid, which holds the built-in ones too, and the person's favorites.
  on('ui.render', { component: 'Pane', requestId: PICKER }, async ($, e) => {
    const { Box, Button, Input, Text } = $.ui.resolve(e)
    const current = await read($, look)
    const favorites = await readFavorites($)

    const attempt = await read($, tried)
    const isPicked = (color: string): boolean => current !== null && !current.isPlain && current.color === color

    const choose = async (name: string, color: string): Promise<void> => {
      await update($, tried, () => null)
      const now = await resolveLook($)
      await editLook($, `look:${now.root}`, { color })
      await apply($)
      // Say so in the chat, as the typed command does.
      $.ui.log(`${now.name} is now ${name === color ? color : `${name} (${color})`}. Every session in this project picks it up within 15 seconds.`)
      // Then the status, on one line. Not by running /peacock status: Claude Code passes over a mod's own hooks when the
      // mod runs a command, so nothing would answer it.
      $.ui.log(`Status${version === '' ? '' : ` (${version})`}: ${(await statusBlock($)).split('\n').filter(line => line.startsWith('- ')).map(line => line.slice(2)).join(' · ')}`)
      // The choice is made, so the list has done its job.
      await $.ui.close({ id: PICKER }).catch(() => undefined)
    }
    const attemptColor = async (text: string): Promise<void> => {
      const color = typedColor(text)
      const mode = color === undefined || isPicked(color) ? undefined : goneIn(color)

      if (color !== undefined && mode === undefined) {
        await choose(colorWord(text), color)

        return
      }
      const next: Tried | null = text.trim() === '' ? null : { text, ...(color !== undefined && mode !== undefined && { hard: { color, mode, near: closest(color) } }) }
      await update($, tried, () => next)
    }
    // A filled block where a button can hold one, else a dot. A built-in color goes by its name, any other by its hex value.
    const isBlock = (e.surface === 'desktop' || e.surface === 'terminal') && (await hasCards($))
    const shade = (color: string) => {
      const name = Object.keys(COLORS).find(one => COLORS[one] === color)
      const props = {
        key: `shade-${color}`,
        plain: true,
        // Drawn nowhere a block or a dot is: it says which color this is to a screen reader.
        label: `${name === undefined ? color : `${name}, ${color}`}${isPicked(color) ? ' ✓' : ''}`,
        onPress: () => choose(name ?? color, color),
      } as const

      return isBlock ? (
        <Button {...props}>
          <Box width={SHADE_WIDTH} height={1} backgroundColor={color as `#${string}`} justifyContent="center">
            <Text bold color="#ffffff">{isPicked(color) ? '✓' : ' '}</Text>
          </Box>
        </Button>
      ) : (
        <Button {...props}>
          <Text color={color}>●</Text>{isPicked(color) ? '✓' : ''}
        </Button>
      )
    }
    const hard = attempt?.hard

    return (
      <Box flexDirection="column" gap="sm">
        <Box flexDirection="column">
          <Text bold>Any color</Text>
          <Input key="pick-any" placeholder="b5179e or slate" value={attempt?.text ?? ''} submitLabel="use" onSubmit={attemptColor} />
          {attempt !== null && hard === undefined && <Text>Peacock doesn't know that color. Type six digits or letters from a to f, such as b5179e, or a name: {Object.keys(COLORS).join(', ')}.</Text>}
        </Box>
        {hard !== undefined && (
          <Box flexDirection="column">
            <Text bold>{hard.color} is very hard to see in {hard.mode} mode.</Text>
            <Text>The closest color that shows in both is {hard.near}.</Text>
            <Box gap="sm" flexWrap="wrap">
              <Button key="pick-closest" variant="primary" onPress={() => choose(hard.near, hard.near)}>
                <Text color={hard.near}>●</Text> Use {hard.near}
              </Button>
              <Button key="pick-keep" onPress={() => choose(hard.color, hard.color)}>
                <Text color={hard.color}>●</Text> Keep {hard.color}
              </Button>
              <Button key="pick-cancel" onPress={() => update($, tried, () => null)}>Cancel</Button>
            </Box>
          </Box>
        )}
        <Box flexDirection="column">
          {SHADES.map(row => <Box key={`shades-${row[0]}`} flexWrap="wrap">{row.map(shade)}</Box>)}
        </Box>
        {Object.keys(favorites).length > 0 && (
          <Box flexDirection="column">
            <Text bold>Your favorites</Text>
            {Object.entries(favorites).map(([name, color]) => (
              <Button key={`pick-Your favorites-${name}`} onPress={() => choose(name, color)}>
                <Text color={color}>●</Text> {name}
                {isPicked(color) ? ' ✓' : ''}
              </Button>
            ))}
          </Box>
        )}
        <Text dimColor>Click a color to use it in this project. The list closes when you do.</Text>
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
      const named = row.isPlain ? undefined : readableBoth(row.color, NAME_BAR)
      // The part for other apps has no groups, so its rows say where to find each session and its status, unless details say it.
      const place = isElsewhere(row) ? [labels.get(row.id)?.where, ...(row.status === 'waiting' && isDetailed ? [] : [statusText(row)])].join(' · ') : undefined
      const after = isHere ? '(this session)' : title !== undefined && place !== undefined ? `· ${place}` : undefined
      const appId = canOpenRows && !isHere ? labels.get(row.id)?.appId : undefined
      const nameLine = (style: { bold?: boolean; dimColor?: boolean }) =>
        after !== undefined ? (
          // In a narrow panel the name is cut, and the words after it stay whole.
          <Box flexShrink={1} minWidth={0}>
            <Box flexShrink={1} minWidth={0}>
              <Text {...style} color={named} wrap="truncate-end">
                {row.name}
              </Text>
            </Box>
            <Box flexShrink={0}>
              {/* The app would drop a plain space here, and draws any gap wider than one. */}
              <Text {...(!isHere && { dimColor: true })}>{`\u00a0${after}`}</Text>
            </Box>
          </Box>
        ) : (
          <Text {...style} color={named} wrap="truncate-end">
            {row.name}
          </Text>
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
          nameLine({ dimColor: named === undefined })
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
      const body = (
        <Box key={`board-${row.id}`} alignItems="stretch" gap="sm" paddingX={EDGE} paddingY={rowRoom} {...(appId !== undefined && { width: '100%' })}>
          {/* The mark says the status and the name takes the color. The project's icon is left to the band and the footer. */}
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
        <Button key={`open-${row.id}`} plain label={`Open ${title === undefined ? '' : `${title}, `}${row.name}`} onPress={() => openBeside($, row.id, appId, row.name)}>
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

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Ask, Look, Row, Status } from '../types'
import { COLORS, colorWord, DEFAULT_PLACES, contrast, elapsedText, PLACES, autoLook, inReply, isPlace, nameOf, nearest, own, parseColor, parseGlyph, statusText, surpriseColor, takesColor, tone } from './identity'
import type { Place } from './identity'
import { Activity, readDoing } from './doing'
import { makeColors } from './make-colors.js'
import { appIdOf, canOpen, openBeside, readOpened } from './open'
import { CHAT_COLUMN, PETS, PET_EDGE, PET_WIDTH, PLAIN_PET, petLabel, petSvg, DEFAULT_PET_STRENGTH, DEFAULT_STRENGTH, GLASS, GONE_SCENES, SCENES, STRENGTHS, isPet, isScene, isStrength, parseSceneName, sceneName, sceneSvg } from './backdrop'
import type { Guest, Pet, Scene, Scenery, Spot, Strength } from './backdrop'
import type { BubbleProps } from './bubble'

const BOARD = 'peacock-board'
const PICKER = 'peacock-colors'
// The first word of every command, for guessing what a mistyped one meant.
const WORDS = ['help', 'status', 'color', 'pick', 'surprise', 'icon', 'auto', 'show', 'hide', 'backdrop', 'pet', 'favorites', 'favorite', 'board', 'ask', 'pause', 'resume', 'clear']
const BEAT_MS = 15_000
// The app draws a heading in a chosen color only when it stands out about this much from the page.
// Worked out by trying colors: the app does not publish the number.
const HEADING_BAR = 4.6
// A bright orange-red (#ff3d00) on the dark page measured 4.6 and was not drawn, so the dark side is held to a lighter gray.
const HEADING_ON = { light: '#f9f9f7', dark: '#2a2a28' }
const STALE_MS = 60_000
// The bar a line the mod draws itself must clear on both pages: it can't follow the mode, so it takes one color for both.
const DRAWN_BAR = 3

// The color for a line the mod draws itself: the color as chosen when it reads on both pages, else the
// design system's nearest shade of the same hue that does, else none (the app's own text color).
function readableBoth(c: string): string | undefined {
  const reads = (v: string) => contrast(v, HEADING_ON.light) >= DRAWN_BAR && contrast(v, HEADING_ON.dark) >= DRAWN_BAR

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
  pick: 'choose a color from a list',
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
  clear: "forget this project's color, icon, backdrop and pet",
}
const GROUPS: [string, [string, string][]][] = [
  ['Color', [
    ['/peacock color <name or #hex>', `set the color: ${Object.keys(COLORS).join(', ')}, or a hex such as #b5179e`],
    ['/peacock <name or #hex>', 'the same, shorter, such as /peacock blue'],
    ['/peacock pick', 'open a list of every color and click one'],
    ['/peacock surprise', 'a random color; run it again for another'],
    ['/peacock auto on', 'give every project a color and icon without asking, worked out from its folder. Off to begin with: a project has no color until you set one'],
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
    ['/peacock backdrop strength <level>', `how strong it draws: ${Object.keys(STRENGTHS).join(', ')}. Soft to begin with`],
    ['/peacock hide backdrop', 'turn it off; it is off to begin with'],
  ]],
  ['Pet', [
    ['/peacock pet', 'the pet this project has, and the choices'],
    ['/peacock pet <pet> [level]', `pick a pet and show it, on any backdrop or none: ${Object.keys(PETS).join(', ')}. Add a strength to set both, such as /peacock pet dog bold`],
    ['/peacock pet strength <level>', 'how strong it draws, apart from the backdrop. Bold to begin with'],
    ['/peacock hide pet', 'hide it; /peacock show pet brings it back'],
  ]],
  ['Favorites', [
    ['/peacock favorites', 'list your saved colors'],
    ['/peacock favorite save <name>', 'save the current color under a name'],
    ['/peacock favorite <name>', 'use a saved color in this project'],
    ['/peacock favorite remove <name>', 'delete a saved color'],
  ]],
  ['Ask Claude', [
    ['/peacock ask on', 'let Claude run these for you when you name Peacock, such as "make Peacock teal with a rocket icon". On to begin with'],
    ['/peacock ask off', 'Claude has to ask you to turn it back on first'],
    ['/peacock ask', 'whether it is on'],
  ]],
  ['Board and help', [
    ['/peacock board', 'open the board of every open session'],
    ['/peacock status', 'what is set right now: this project\'s color and icon, whether Peacock is paused, and which places are on'],
    ['/peacock', 'this project\'s icon and color, and this list'],
    ['/peacock help', 'this list'],
  ]],
  ['Undo', [
    ['/peacock pause', 'no Peacock colors anywhere: Claude looks as it did before Peacock, in every project. Your choices are kept'],
    ['/peacock resume', 'bring the colors back'],
    ['/peacock clear', 'forget everything you set for this project: its color, icon, backdrop and pet. The project has no color again, or its automatic one if /peacock auto is on'],
    ['/peacock clear all', 'delete everything Peacock has saved, in every project: colors, icons, backdrops, pets, places and favorites. Peacock is left paused; this cannot be undone'],
  ]],
]

const NOTES: Record<string, string> = { Places: 'A place is a part of the app that can take the project\'s color.' }

const HELP = 'Type `/peacock` or the shorter `/preen`: they are the same command.\n\n' + GROUPS.map(([title, rows]) => `**${title}**\n\n${NOTES[title] === undefined ? '' : `${NOTES[title]}\n\n`}${rows.map(([command, does]) => `- \`${command}\`: ${does}`).join('\n')}`).join('\n\n')

const look = atom({ plugin: 'peacock', key: 'look' } as const, null, { shape: 'look-1' })
const status = atom({ plugin: 'peacock', key: 'status' } as const, { status: 'idle' }, { shape: 'status-1' })
const rows = atom({ plugin: 'peacock', key: 'rows' } as const, [], { shape: 'rows-1' })
// Written at a check-in when a time on show has changed, so whatever shows it draws again.
const checkedAt = atom({ plugin: 'peacock', key: 'now' } as const, 0, { shape: 'now-1' })

// ---- TEST ONLY, not the feature: the pet's bubble. It answers three questions in the desktop app: does a bubble
// draw beside the prompt, move and hear a press; can it show another session's question and answer it; and does it
// hold in a narrow window. Off until /peacock bubble on. Everything it saves starts with "bubble:" and is deleted
// when the question is answered and at /peacock bubble off.
const asks = atom({ plugin: 'peacock', key: 'asks' } as const, [], { shape: 'asks-1' })
const BUBBLE_ON = 'bubble:on'
const BUBBLE_MS = 2_000
// The widest the bubble gets, and the narrowest it is still worth reading at, in character cells.
const BUBBLE_WIDE = 36
const BUBBLE_NARROW = 18
// Asks the person set aside with Later, or already answered from here. Gone when the session ends.
const later = new Set<string>()
// Where the test draws the bubble, so each can be tried in the app: a card in the band, with the app's own font and
// real buttons; a small pane the app seats in the corner; or floating beside the prompt, which takes neither.
type Where = 'band' | 'widget' | 'float'
const WHERES: readonly Where[] = ['band', 'widget', 'float']
let where: Where = 'band'
const BUBBLE_PANE = 'peacock-bubble'
// A made-up ask, so the bubble can be tried with one session open.
let demo: Ask | undefined
// The timer that looks for other sessions' asks, once it runs.
let stopWatch: { cancel: () => void } | undefined

const isBubbleOn = async ($: EngineInterface): Promise<boolean> => (await $.store.get(BUBBLE_ON).catch(() => undefined)) === true

const isOpenAsk = (value: unknown): value is Ask => {
  const ask = value as Ask

  return typeof value === 'object' && value !== null && typeof ask.id === 'string' && typeof ask.from === 'string' && typeof ask.name === 'string' && typeof ask.question === 'string' && typeof ask.at === 'number' && typeof ask.canAnswer === 'boolean' && Array.isArray(ask.options) && ask.options.every(one => typeof one === 'string')
}

// The question in lines of the bubble's width, three at most, the last ending in an ellipsis when there was more.
export function wrapLines(text: string, width: number, most = 3): string[] {
  const lines: string[] = []
  // Line breaks and runs of blanks become one blank. A word longer than a line is cut into pieces.
  const words = text.replace(/\s+/g, ' ').trim().split(' ').flatMap(word => word.match(new RegExp(`.{1,${Math.max(1, width)}}`, 'gu')) ?? [])

  for (const word of words) {
    const last = lines[lines.length - 1]

    if (last !== undefined && `${last} ${word}`.length <= width) {
      lines[lines.length - 1] = `${last} ${word}`
    } else {
      lines.push(word)
    }
  }
  if (lines.length > most) {
    const kept = lines.slice(0, most)

    kept[most - 1] = `${kept[most - 1]!.slice(0, Math.max(0, width - 1))}…`

    return kept
  }

  return lines
}

// Reads every other session's open question from the store, and draws again when what is on show changed.
async function watchAsks($: EngineInterface): Promise<void> {
  const found: Ask[] = []

  if (await isBubbleOn($)) {
    const now = await $.clock.now()

    for (const key of await $.store.keys()) {
      if (!key.startsWith('bubble:ask:')) {
        continue
      }
      const ask = await $.store.get(key)

      // One this session asked is its own dialog. One whose session stopped checking in was left by a crash.
      if (!isOpenAsk(ask) || ask.from === sessionId || later.has(ask.id)) {
        continue
      }
      const row = await $.store.get(`session:${ask.from}`)

      if (isRow(row) && Math.abs(now - row.at) <= STALE_MS) {
        found.push(ask)
      }
    }
  }
  if (demo !== undefined) {
    found.push(demo)
  }
  found.sort((a, b) => a.at - b.at)

  if (JSON.stringify(await read($, asks)) !== JSON.stringify(found)) {
    await update($, asks, () => found)
  }
  // The corner pane is there only while it has something to say.
  if (where === 'widget' && found.length > 0) {
    await $.ui.open({ id: BUBBLE_PANE, title: 'Peacock', placement: 'widget' }).catch(() => undefined)
  } else {
    await $.ui.close({ id: BUBBLE_PANE }).catch(() => undefined)
  }
}

// What a press in the bubble does. An answer is named by its place among the options on show, never by text a
// line sent, and only for the ask still on show: anything else answers nothing.
async function pressBubble($: EngineInterface, id: string, pick: number | 'later'): Promise<void> {
  const shown = (await read($, asks)).find(ask => ask.id === id)

  if (shown === undefined) {
    return
  }
  if (pick !== 'later') {
    const label = shown.canAnswer ? shown.options[pick] : undefined

    if (label === undefined) {
      return
    }
    if (shown.from === 'demo') {
      $.ui.toast(`Test bubble: you picked ${label}`)
    } else {
      await $.store.set(`bubble:answer:${shown.from}`, { id: shown.id, label })
      $.ui.toast(`Answered ${shown.name}: ${label}`)
    }
  }
  if (shown.from === 'demo') {
    demo = undefined
  }
  later.add(shown.id)
  await watchAsks($)
}

// TEST ONLY: the bubble as a card with the app's own font and real buttons, for the band and for the corner pane.
function bubbleCard($: EngineInterface, e: Parameters<EngineInterface['ui']['resolve']>[0], first: Ask, waited: string | undefined) {
  const { Box, Button, Text } = $.ui.resolve(e)

  return (
    <Box flexDirection="column" gap="sm" borderStyle="round" {...(first.color === undefined ? {} : { borderColor: first.color })} paddingX={1}>
      <Box gap="sm">
        <Text color={first.color}>●</Text>
        <Text bold>{first.name}</Text>
        <Text>needs your input</Text>
        {waited === undefined || waited === 'just now' ? null : <Text dimColor>{waited}</Text>}
      </Box>
      <Text>{first.question}</Text>
      <Box gap="sm" flexWrap="wrap">
        {first.options.map((label, index) =>
          // An answer that can't be pressed must not look as if it could: plain and dim.
          first.canAnswer ? (
            <Button key={`peacock-bubble-pick-${index}`} variant="primary" onPress={() => pressBubble($, first.id, index)}>
              {label}
            </Button>
          ) : (
            <Text dimColor>{label}</Text>
          ),
        )}
        <Button key="peacock-bubble-later" onPress={() => pressBubble($, first.id, 'later')}>
          Later
        </Button>
      </Box>
    </Box>
  )
}

// Starts looking, once, in a session where the test is on.
async function startWatch($: EngineInterface): Promise<void> {
  if (stopWatch === undefined && (await isBubbleOn($))) {
    stopWatch = $.clock.every(BUBBLE_MS, () => void watchAsks($).catch(() => undefined))
    await watchAsks($)
  }
}

// Turns the test off and deletes everything it saved, questions included.
async function endBubble($: EngineInterface): Promise<void> {
  stopWatch?.cancel()
  stopWatch = undefined
  demo = undefined
  where = 'band'
  later.clear()

  for (const key of await $.store.keys()) {
    if (key.startsWith('bubble:')) {
      await $.store.delete(key)
    }
  }
  await update($, asks, () => [])
}
// ---- End of the test's own part. ----

// How a status and its time are drawn, the same on the board and in the band. No colors: next to the projects' own colors
// they read as another project's. One that needs you is at full strength, and the rest are quiet.
const statusLook = (s: Status): { dimColor?: boolean } => (s.status === 'waiting' ? {} : { dimColor: true })

type Saved = { color?: string; glyph?: string; scene?: string; strength?: string; pet?: string; petStrength?: string }

// What the person set for a project, in words, so that clear asks about all it will delete. Each saved field has its
// word here: a new field without one doesn't type-check.
const SAVED_AS: Record<keyof Saved, string> = { color: 'color', glyph: 'icon', scene: 'backdrop', strength: 'backdrop', pet: 'pet', petStrength: 'pet' }

function savedWords(saved: Saved): string[] {
  // A cat or dog saved as the scene, from when they were scenes, is a pet and its strength is the pet's.
  const wasScene = typeof saved.scene === 'string' && isPet(saved.scene)
  const words = (Object.keys(SAVED_AS) as (keyof Saved)[]).filter(field => saved[field] !== undefined).map(field => (wasScene && SAVED_AS[field] === 'backdrop' ? 'pet' : SAVED_AS[field]))

  return [...new Set(words)]
}

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && typeof (value as Row).id === 'string' && typeof (value as Row).at === 'number'

// A line the board can draw. One that lacks something, from a damaged file, is left out.
const isWholeRow = (row: Row): boolean => typeof row.name === 'string' && typeof row.color === 'string' && parseColor(row.color) !== undefined && typeof row.glyph === 'string'

// The board's order. A status this version doesn't know, saved by a newer one, reads as idle, so it sorts as idle.
const rank = (row: Row): number => (row.status === 'waiting' ? 0 : row.status === 'busy' ? 1 : 2)

let sessionId = ''
// What this session is doing, from its own events.
let activity = new Activity()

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

/** Save a value worked out from the one saved now. Undefined deletes it. */
function edit($: EngineInterface, key: string, change: (now: unknown) => unknown): Promise<void> {
  const turn = saving.then(async () => {
    const next = change(await $.store.get(key))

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
const editLook = ($: EngineInterface, key: string, change: Saved): Promise<void> => edit($, key, now => ({ ...(now as Saved | undefined), ...change }))

/** Turn places on or off and keep the others as they are. */
const editPlaces = ($: EngineInterface, change: (places: Place[]) => Place[]): Promise<void> =>
  edit($, 'places', now => {
    const places = change(placesIn(now))

    return places.includes('icon') ? places : [...places, NO_ICON]
  })

// The choices that cover every project, next to each project's own under look:<folder>.
const SHARED = ['places', 'favorites', 'auto', 'off', 'ask', 'details']
const isChoice = (key: string): boolean => key.startsWith('look:') || SHARED.includes(key)
// Whether a choice from another copy's file has the shape it should: one that doesn't must not take a healthy one's place.
const isSound = (key: string, value: unknown): boolean =>
  key === 'places' ? Array.isArray(value) : key.startsWith('look:') || key === 'favorites' ? typeof value === 'object' && value !== null && !Array.isArray(value) : typeof value === 'boolean'

async function resolveLook($: EngineInterface): Promise<Look> {
  const repo = await $.session.repo().catch(() => null)
  const root = repo?.root ?? (await $.session.cwd())
  const saved = ((await $.store.get(`look:${root}`)) ?? {}) as Saved
  const auto = autoLook(root)

  // A saved value is used only when it is a color or an icon: anything else falls back to the automatic one.
  const color = typeof saved.color === 'string' ? parseColor(saved.color) : undefined
  const glyph = typeof saved.glyph === 'string' ? parseGlyph(saved.glyph) : undefined

  // A project has a color once the person sets one for it, or when they turned automatic looks on. Until then it is
  // plain: no color is drawn for it anywhere. An icon they chose still shows, and brings no color nobody picked.
  const isPlain = color === undefined && !(await isAuto($))

  return { name: nameOf(root), root, color: color ?? auto.color, glyph: glyph ?? auto.glyph, ...(isPlain ? { isPlain: true as const, ...(glyph === undefined ? {} : { hasIcon: true as const }) } : {}) }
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
  let moved = false

  for (const key of await $.store.keys()) {
    const saved = key.startsWith('look:') ? (((await $.store.get(key)) ?? {}) as Saved) : {}

    if (typeof saved.scene === 'string' && isPet(saved.scene) && saved.pet === undefined) {
      await editLook($, key, { pet: saved.scene, petStrength: levelOf(saved.strength) })
      moved = true
    }
  }
  const places = await savedPlaces($)

  if (moved && places.includes('backdrop') && !places.includes('pet')) {
    await editPlaces($, now => (now.includes('pet') ? now : [...now, 'pet']))
  }
}

// Which places show the color: the person's choice, the same in every project.
// The icon place came after people had saved their lists, and it is on to begin with. So a list without it means on,
// and hiding it saves this mark in the list. Versions from before the place pass over the mark.
const NO_ICON = 'no-icon'

function placesIn(saved: unknown): Place[] {
  if (!Array.isArray(saved)) {
    return DEFAULT_PLACES
  }

  return (Object.keys(PLACES) as Place[]).filter(place => (place === 'icon' ? !saved.includes(NO_ICON) : saved.includes(place)))
}

const savedPlaces = async ($: EngineInterface): Promise<Place[]> => placesIn(await $.store.get('places'))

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

// What tells two sessions in one project apart: each one's title, or when it started if it has none yet. Claude Code
// keeps a small file for each open session. The docs don't describe it, so anything unexpected means no label. The
// board reads them as it draws, and nothing here is saved.
async function readLabels($: EngineInterface): Promise<Map<string, { label: string; appId?: string }>> {
  const labels = new Map<string, { label: string; appId?: string }>()
  const config = await configFolder($)

  if (config === undefined) {
    return labels
  }
  const newest = new Map<string, number>()
  const today = new Date(await $.clock.now()).toDateString()

  for (const file of await $.fs.list(`${config}/sessions`).catch(() => [])) {
    if (!/^\d+\.json$/.test(file.name)) {
      continue
    }
    try {
      const { sessionId: id, name, nameSource, startedAt, hostSessionId } = JSON.parse(await $.fs.read(`${config}/sessions/${file.name}`)) as Record<string, unknown>

      // A session that crashed leaves its file behind, so one that was resumed can have two. The later start is the live one.
      if (typeof id !== 'string' || typeof startedAt !== 'number' || Number.isNaN(new Date(startedAt).getTime()) || startedAt < (newest.get(id) ?? -Infinity)) {
        continue
      }
      // `derived` is a name made from the folder's, which says nothing the row doesn't.
      const title = typeof name === 'string' && nameSource !== 'derived' ? [...name.replace(/[\s\p{C}]+/gu, ' ').trim()].slice(0, TITLE_MAX).join('') : ''
      const start = new Date(startedAt)
      const started = start.toDateString() === today ? start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : start.toLocaleDateString([], { month: 'short', day: 'numeric' })
      newest.set(id, startedAt)
      // The desktop app's id for the session, which opening it takes. A session in a terminal has none.
      labels.set(id, { label: title || `started ${started}`, appId: appIdOf(hostSessionId) })
    } catch {
      // A file cut short while it is being written. The next draw reads it whole.
    }
  }

  return labels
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
  const settled = new Set<unknown>([...(await $.store.keys()), ...(Array.isArray(brought) ? brought : [])])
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
      if (!settled.has(key) && isChoice(key) && isSound(key, value)) {
        await $.store.set(key, value)
        settled.add(key)
      }
    }
  }
  const isFile = (name: unknown): boolean => files.some(file => file.name === name)

  await $.store.set('brought', isWhole ? true : [...settled].filter(one => isFile(one) || isChoice(String(one))))
}

// Whether every project gets a color and icon without the person setting one. Off unless they turn it on. Saved under 'auto'.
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

// Whether each session saves what it is doing for the board to show. Off unless the person turns it on. Saved under 'details'.
async function hasDetails($: EngineInterface): Promise<boolean> {
  return (await $.store.get('details')) === true
}

// Save this session's line again when what it is doing changed after its status did. Nothing to do while details are off.
async function retell($: EngineInterface): Promise<void> {
  try {
    if (await hasDetails($)) {
      await beat($)
    }
  } catch (error) {
    $.ui.log(`peacock: board line not saved: ${String(error)}`)
  }
}

// Whether this session turned the details on within the last minute, and how often it changed them.
const JUST_ON_MS = 60_000
let isJustOn = false
let presses = 0

// Turn the board's details on or off, for every session. Off deletes what is saved at once, and each session leaves its
// line out from its next check-in.
async function setDetails($: EngineInterface, isOn: boolean): Promise<void> {
  await $.store.set('details', isOn)
  // The board says it worked where the button was, for a minute. The latest press decides.
  const press = ++presses
  isJustOn = isOn

  if (isOn) {
    $.clock.after(JUST_ON_MS, () => {
      if (press === presses) {
        isJustOn = false
        void $.ui.invalidate('ui.render')
      }
    })
  }

  if (!isOn) {
    for (const key of await $.store.keys()) {
      const row = key.startsWith('session:') ? await $.store.get(key) : undefined

      if (isRow(row) && row.doing !== undefined) {
        const { doing: _dropped, ...kept } = row
        await $.store.set(key, kept)
      }
    }
  }
  await beat($)
  await $.ui.invalidate('ui.render')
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

// Paint the project's color in the places chosen; everything else stays the app's own.
async function paint($: EngineInterface, current: Look): Promise<void> {
  try {
    if (current.isPlain) {
      await paintPlain($, current)

      return
    }
    const places = await readPlaces($)
    const c = current.color
    // The band and the icon are drawn by the mod, not by the theme.
    const inApp = places.some(place => place !== 'band' && place !== 'icon')

    if (!inApp) {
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
    const style: { Heading?: { color: 'text-user-message' }; ToolUse?: { color: 'text-user-message' }; UserMessage?: { borderColor?: `#${string}`; borderWidth?: number; color?: 'text-primary' } } = {}

    if (headings || places.includes('tools')) {
      // Words in a heading or a tool row need a color for each mode, and the mod is never told the mode. The app has four color names a
      // theme may give per mode; this borrows the one for the words in your bubbles, and hands those words back
      // to the app's own text color. Each mode gets the color as chosen where such words can be read in it, and
      // the design system's shade of the same hue where it can't.
      const shades = makeColors({ label: 'shade', roles: { pro: c } }).theme.inputs
      theme.inputs = {
        ...theme.inputs,
        light: { ...theme.inputs.light, 'text-user-message': (contrast(c, HEADING_ON.light) >= HEADING_BAR ? c : (shades.light?.['role-pro-600'] ?? c)) as `#${string}` },
        dark: { ...theme.inputs.dark, 'text-user-message': (contrast(c, HEADING_ON.dark) >= HEADING_BAR ? c : (shades.dark?.['role-pro-300'] ?? c)) as `#${string}` },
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
    const styled = Object.keys(style).length > 0
    // The backdrop rides in the same call as the colors: a later call replaces the whole theme.
    const { scenery, guest } = await readDrawn($, current.root, places)
    // The frost follows the scene, which sits behind the words. A pet by itself sets it.
    const level = (scenery ?? guest)?.strength
    const glass = level === undefined ? undefined : GLASS[level]
    const backdrop = level === undefined ? {} : { backdrop: { scene: sceneName({ ...(scenery && { scenery }), ...(guest && { guest }), color: c }), ...(glass === undefined ? {} : { glass }) } }
    // A build that doesn't take a style or a backdrop throws: step down to what it takes.
    await $.theme
      .set({ colors: theme, ...(styled ? { style } : {}), ...backdrop })
      .catch(() => $.theme.set({ colors: theme, ...backdrop }))
      .catch(() => $.theme.set({ colors: theme }))
  } catch (error) {
    $.ui.log(`peacock: color not set: ${String(error)}`)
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
  const isDetailed = await hasDetails($)
  // The agents matter only once Claude's own turn is over and the session is still busy.
  const doing = isDetailed ? activity.now(state, state.status === 'busy' ? await $.agent.list().catch(() => []) : []) : undefined
  const mine: Row = { ...current, ...state, canTell: true, ...(doing === undefined ? {} : { doing }), id: sessionId, at: now }
  await $.store.set(`session:${sessionId}`, mine)

  const seen: Row[] = []

  for (const key of await $.store.keys()) {
    if (!key.startsWith('session:')) {
      continue
    }
    const row = await $.store.get(key)

    if (!isRow(row) || !(Math.abs(now - row.at) <= STALE_MS)) {
      // A session that stopped checking in has closed or crashed. One from the future was written before the clock was set back.
      await $.store.delete(key)
      continue
    }
    if (isWholeRow(row)) {
      const { doing: saved, ...line } = row
      const theirs = isDetailed ? readDoing(saved) : undefined
      seen.push(theirs === undefined ? line : { ...line, doing: theirs })
    }
  }
  // Of the sessions that need the person, the longest wait comes first. One with no start time goes after those.
  const start = (row: Row): number => (row.status !== 'waiting' ? 0 : elapsedText(row.since, now) === undefined ? Infinity : row.since!)
  seen.sort((a, b) => rank(a) - rank(b) || (start(a) === start(b) ? 0 : start(a) - start(b)) || a.name.localeCompare(b.name))
  // Only when a time on show would change, so the band isn't drawn again at every check-in for nothing.
  const last = await read($, checkedAt)

  if (seen.some(row => elapsedText(row.since, last) !== elapsedText(row.since, now))) {
    await update($, checkedAt, () => now)
  }
  await update($, rows, () => seen)
}

// What this session last drew, so the timer can tell when another session changed it.
let drawn = ''

// What the app says about the chat's part of the window, in columns: how wide it is, and the free room beside the
// message box. It doesn't say how wide the window is or whether a side panel is open, so a pet is placed from these.
const chat = { now: 0, room: 0 }
// The pet the backdrop last drew, and where, so a spot that has since changed can be drawn again.
const shown: { pet?: Pet; spot: string } = { spot: '' }
// The room beside the message box stops about 16 points short of the box. Measured in the app at four widths.
const ROOM_PAD = 16
// How far a pet sits from the message box.
const PET_GAP = 12

// Where the pet goes in an ordinary session. The app frosts the chat, so the only clear place is the gap to the
// right of the message box, which a side panel or a smaller window makes narrower. With room for it at full size,
// the pet sits there, next to the box. Without, it is `away`: the backdrop draws none, and a small one sits in the
// band, or by itself on top of the message box when the band is off. It reads only what the app last said, so
// anything that shows a pet can ask it.
function petSpot(scene: Pet): Spot {
  if (chat.now === 0) {
    return {}
  }
  const pane = Math.round(chat.now * CHAT_COLUMN)
  const gap = Math.round(chat.room * CHAT_COLUMN) + ROOM_PAD

  return gap >= PET_WIDTH[scene] + PET_GAP + PET_EDGE ? { left: pane - gap + PET_GAP, pane } : { isAway: true }
}

const signature = async ($: EngineInterface, current: Look): Promise<string> => JSON.stringify([current.root, current.color, current.glyph, current.isPlain === true, current.hasIcon === true, await readPlaces($), await readBackdrop($, current.root), await readPet($, current.root)])

async function apply($: EngineInterface): Promise<Look> {
  const current = await resolveLook($)
  await update($, look, () => current)
  await paint($, current)
  drawn = await signature($, current)
  await beat($)

  return current
}

// Every beat: pick up a color, icon, place or on/off change made in another session, then check in.
async function sync($: EngineInterface): Promise<void> {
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
    `- Color: ${current.isPlain ? 'none set for this project' : named === undefined ? current.color : `${named} (${current.color})`}${icons ? `${ICON_LABEL}${current.isPlain && !current.hasIcon ? 'none set' : current.glyph}` : ''}`,
    // Said only when it is on: off is how Peacock starts.
    ...((await isAuto($)) ? ['- Automatic colors: on for every project'] : []),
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
const noColor = (icons: boolean): string => `**⚠️ This project has no color, so some changes won't show until you set one.** Try \`/peacock green\`, or \`/peacock pick\` to choose from a list. Only ${icons ? 'an icon or a pet' : 'a pet'} shows without a color.`

// Puts that line above a reply. Not while Peacock is paused or every place is off: then a color wouldn't show either.
const flagged = async ($: EngineInterface, text: string): Promise<{ text: string }> => ({ text: (await resolveLook($)).isPlain && (await readPlaces($)).some(place => place !== 'icon') ? `${noColor(await isIcons($))}\n\n${text}` : text })

// A command that changed something says what it did, then shows the status.
const done = async ($: EngineInterface, did: string): Promise<{ text: string }> => flagged($, `${did}\n\n${await statusBlock($)}`)

/** Said when a project has no backdrop to show: what to pick, and why when the one it had is gone. */
const noScene = (project: string, gone?: string): string =>
  `${gone === undefined ? '' : `The ${gone} backdrop is gone. `}${project} has no backdrop yet: pick one with ${Object.keys(SCENES).map(scene => `/peacock backdrop ${scene}`).join(', ').replace(/, (?=[^,]*$)/, ' or ')}.`

/** For a color with other words around it: asks which was meant, naming each color typed. Undefined when there is none. */
const whichColor = (words: string[]): string | undefined => {
  const typed = words.map(word => colorWord(word.replace(/[,.;:!?]+$/, ''))).filter(word => parseColor(word) !== undefined)
  // Four is plenty to choose from, and keeps the reply short whatever was typed.
  const commands = [...new Set(typed)].slice(0, 4).map(color => `/peacock ${color}`)

  if (words.length < 2 || commands.length === 0) {
    return undefined
  }

  return commands.length === 1
    ? `Did you mean ${commands[0]}? Type the color with no other words.`
    : `A project has one color at a time. Did you mean ${commands.slice(0, -1).join(', ')} or ${commands.at(-1)}?`
}

// Everything /peacock does, by the words after it: typed by the person, or run by Claude's tool.
async function runPeacock($: EngineInterface, args: string): Promise<{ text: string }> {
  const words = args.trim().split(/\s+/)
  // A bare color works too: /peacock blue is /peacock color blue.
  const [verb = '', ...rest] = parseColor(words[0] ?? '') !== undefined && words.length === 1 ? ['color', ...words] : words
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
      return flagged($, `To give every project a color without asking, use /peacock auto on.\n\n${HELP}`)
    }
    return { text: `${await iconBefore($, current)}${project}: color ${current.color}.\n\n${HELP}` }
  }

  if (verb === 'status') {
    return flagged($, await statusBlock($))
  }

  if (verb === 'help') {
    return { text: HELP }
  }

  if (verb === 'board') {
    await beat($)
    const opened = await $.ui.open({ id: BOARD, title: 'Peacock', focus: true })

    return { text: opened.isPlaced ? 'The board is ready in the side panel, under Peacock. Open the panel if it is closed.' : `The board could not be shown here: ${opened.reason}` }
  }

  // TEST ONLY: the pet's bubble.
  if (verb === 'bubble') {
    const word = value.trim().toLowerCase()

    if (word === 'on') {
      await $.store.set(BUBBLE_ON, true)
      await startWatch($)

      return { text: 'The bubble test is on, on this computer. While another session asks a question, its text and options are saved here so this session can show them; they are deleted when it is answered. /peacock bubble off turns the test off and deletes what is left.' }
    }
    if (word === 'off') {
      await endBubble($)

      return { text: 'The bubble test is off, and everything it saved is deleted.' }
    }
    const [first, second] = word.split(/\s+/)

    if (first === 'demo' && (second === undefined || WHERES.includes(second as Where))) {
      where = (second as Where | undefined) ?? 'band'
      demo = { id: `demo-${await $.clock.now()}`, from: 'demo', name: 'mobile', color: COLORS.purple, question: 'Which simulator should I use for the screenshots?', options: ['iPhone 16', 'iPad Air'], canAnswer: true, at: await $.clock.now() }
      await watchAsks($)

      return { text: `A made-up question from a project called mobile is showing ${where === 'band' ? 'above the message box, with buttons' : where === 'widget' ? 'in a small pane, which the desktop app seats in a corner of the chat' : 'in a bubble floating above the message box on the right'}. Press an answer, or Later. To try another spot: /peacock bubble demo band, /peacock bubble demo widget or /peacock bubble demo float.` }
    }

    return { text: 'Test only. /peacock bubble on, /peacock bubble off, or /peacock bubble demo, which takes band, widget or float after it.' }
  }

  if (verb === 'pick') {
    const opened = await $.ui.open({ id: PICKER, title: 'Peacock colors', focus: true })

    return { text: opened.isPlaced ? 'The color list is ready in the side panel, under Peacock colors. Open the panel if it is closed, then click a color to use it in this project.' : `The color list could not be shown here: ${opened.reason}. Type a name instead: ${Object.keys(COLORS).join(', ')}.` }
  }

  if (verb === 'off' || verb === 'on') {
    return { text: `That command is now /peacock ${verb === 'off' ? 'pause' : 'resume'}.` }
  }

  if (verb === 'auto') {
    const word = value.trim().toLowerCase()

    if (word === '') {
      return { text: (await isAuto($)) ? 'Automatic colors are on: every project has a color and icon, worked out from its folder. /peacock auto off turns them off.' : 'Automatic colors are off: a project has a color only once you set one. /peacock auto on gives every project a color and icon.' }
    }
    if (word !== 'on' && word !== 'off') {
      return { text: `Peacock doesn't know "auto ${value.trim()}". Use /peacock auto on or /peacock auto off.` }
    }
    await $.store.set('auto', word === 'on')
    await apply($)
    await $.ui.invalidate('ui.render')

    return done($, word === 'on' ? 'Automatic colors are on: every project now has a color and icon, worked out from its folder. The ones you set keep yours.' : 'Automatic colors are off: only the projects you set have a color.')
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
    if (!(await sure($, 'Clear everything Peacock has saved, in every project? That is every color, icon, backdrop and pet you chose, your places and your favorites. It cannot be undone.', 'Clear everything'))) {
      return { text: 'Nothing was cleared.' }
    }
    for (const one of await $.store.keys()) {
      // Whether Claude may run commands stays as the person set it.
      if (!one.startsWith('session:') && one !== 'ask') {
        await $.store.delete(one)
      }
    }
    await $.store.set('off', true)
    // What was cleared here must not come back from another copy.
    await $.store.set('brought', true)
    await apply($)
    await $.ui.invalidate('ui.render')

    return done($, 'Everything Peacock saved is cleared: every project\'s color, icon, backdrop and pet, your places and your favorites. Peacock is paused, so Claude looks as it did before Peacock. /peacock resume starts fresh.')
  }

  if (verb === 'clear') {
    const mine = savedWords(saved)

    if (mine.length === 0) {
      return { text: `There is nothing to clear: you have set nothing for ${project}.` }
    }
    if (!(await sure($, `Forget everything you set for ${current.name}: its ${mine.join(', ').replace(/, ([^,]*)$/, ' and $1')}?${(await isAuto($)) ? ' Its color and icon will be the automatic ones.' : ''} It cannot be undone.`, 'Clear this project'))) {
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
    const fresh = await apply($)
    await $.ui.invalidate('ui.render')

    return done($, `Everything you set for ${project} is forgotten${fresh.isPlain ? ', so it has no color now' : `, and it has its automatic look again: ${await iconBefore($, fresh)}${fresh.color}`}. Your places and favorites are shared by every project, so they are kept.`)
  }

  if (verb === 'color') {
    const color = parseColor(value)

    if (color === undefined) {
      const which = whichColor(rest)

      if (which !== undefined) {
        return { text: which }
      }
      const meant = nearest(value, Object.keys(COLORS))

      return { text: `Peacock doesn't know the color "${value.trim()}".${meant === undefined ? '' : ` Did you mean /peacock color ${meant}?`} Give a color name (${Object.keys(COLORS).join(', ')}) or a hex such as #b5179e. /peacock pick lists them all to click.` }
    }
    await editLook($, key, { color })
    await apply($)

    return done($, `${project} is now ${colorWord(value)}${value.trim().startsWith('#') ? '' : ` (${color})`}. Every session in this project picks it up within 15 seconds.`)
  }

  if (verb === 'show' || verb === 'hide') {
    if (await isOff($)) {
      return { text: 'Peacock is paused, so nothing shows anywhere. /peacock resume brings it back.' }
    }
    const places = await savedPlaces($)
    const list = (shown: Place[]): string => (Object.keys(PLACES) as Place[]).map(place => `- **${shown.includes(place) ? 'on' : 'off'}** \`${place}\`: ${PLACES[place]}`).join('\n')

    if (rest.length === 0) {
      return flagged($, `Where this project's color shows:\n\n${list(places)}\n\nChange it with /peacock show <place> or /peacock hide <place>. Several at once works: /peacock show messages page.`)
    }
    // All is every place. With other words beside it, it is not known which was meant, so nothing changes.
    const isAll = rest.length === 1 && rest[0]!.toLowerCase() === 'all'
    const unknown = isAll ? [] : rest.filter(word => !isPlace(word.toLowerCase()))

    if (unknown.length > 0) {
      const meant = unknown.map(word => nearest(word, Object.keys(PLACES))).filter(word => word !== undefined)

      return { text: `Peacock can't color "${unknown.join(', ')}".${meant.length === 0 ? '' : ` Did you mean /peacock ${verb} ${meant.join(' ')}?`} The places are: ${Object.keys(PLACES).join(', ')}. Or /peacock ${verb} all for every place.` }
    }
    const named = isAll ? (Object.keys(PLACES) as Place[]) : rest.map(word => word.toLowerCase()).filter(isPlace)
    await editPlaces($, now => (Object.keys(PLACES) as Place[]).filter(place => (verb === 'show' ? now.includes(place) || named.includes(place) : now.includes(place) && !named.includes(place))))
    await apply($)
    await $.ui.invalidate('ui.render')
    const chosen = await readBackdrop($, current.root)
    const isBare = verb === 'show' && named.includes('backdrop') && chosen.scene === undefined
    const petless = verb === 'show' && named.includes('pet') && (await readPet($, current.root)) === undefined

    if (isAll && verb === 'hide') {
      return done($, `Turned off every place, in every project, so nothing from Peacock for Claude shows now. Your colors and other choices are kept. ${places.length === 0 ? '/peacock show accent band icon turns on the three it starts with.' : `/peacock show ${places.join(' ')} turns on what was on.`}`)
    }

    return done($, `Turned ${verb === 'show' ? 'on' : 'off'} ${isAll ? 'every place, in every project' : named.join(', ')}.${petless ? ` ${project} has no pet yet: pick one with /peacock pet cat, or see them all with /peacock pet.` : ''}${isBare ? ` ${noScene(project, chosen.gone)}` : ''}`)
  }

  // The cat and dog were once scenes, so /peacock backdrop cat still works. It leaves the backdrop alone.
  const wasScene = verb === 'backdrop' && isPet((rest[0] ?? '').toLowerCase())

  if (verb === 'pet' || wasScene) {
    // "red panda" and "red-panda" work too.
    const [first = '', second = '', ...extra] = rest.join(' ').toLowerCase().replace(/^red[ -]panda\b/, 'redpanda').split(' ')
    const places = await savedPlaces($)
    const mine = await readPet($, current.root)
    const isShowing = places.includes('pet')
    const choices = `Pets: ${Object.keys(PETS).map(pet => `\`${pet}\``).join(', ')}. Strengths: ${Object.keys(STRENGTHS).map(level => `\`${level}\``).join(', ')}.`

    if (first === '') {
      const state = mine === undefined ? `${project} has no pet yet.` : isShowing ? `The pet is on: ${petLabel(mine.pet)}, ${mine.strength}.` : `The pet is hidden. /peacock show pet brings back the ${petLabel(mine.pet)}.`

      return { text: `${state} It shows in the desktop app, not the terminal, VS Code or the mobile app yet.\n\n${choices}\n\nPick with /peacock pet <pet> or /peacock pet strength <level>.` }
    }
    if (await isOff($)) {
      return { text: 'Peacock is paused, so nothing shows anywhere. /peacock resume brings it back.' }
    }
    if (first === 'off') {
      await editPlaces($, now => now.filter(place => place !== 'pet'))
      await apply($)
      await $.ui.invalidate('ui.render')

      return done($, 'Hid the pet. /peacock show pet brings it back.')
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

      return done($, isShowing ? `The ${petLabel(mine.pet)} is now ${second}.` : `The ${petLabel(mine.pet)} will be ${second}. It is hidden: /peacock show pet brings it back.`)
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

    return done($, `${wasScene ? `The ${petLabel(first)} is a pet now, so it leaves the backdrop alone. ` : ''}${project} now has a pet ${petLabel(first)}, ${strength}. It shows in the desktop app.${current.isPlain ? ' It is cyan until this project has a color, such as /peacock green.' : ''}`)
  }

  if (verb === 'backdrop') {
    const [first = '', second = '', ...extra] = rest.map(word => word.toLowerCase())
    const places = await savedPlaces($)
    const chosen = await readBackdrop($, current.root)
    const isShowing = places.includes('backdrop') && chosen.scene !== undefined
    const choices = `Scenes: ${Object.keys(SCENES).map(scene => `\`${scene}\``).join(', ')}. Strengths: ${Object.keys(STRENGTHS).map(level => `\`${level}\``).join(', ')}.`

    if (first === '') {
      const state = isShowing ? `The backdrop is on: ${chosen.scene}, ${chosen.strength}.` : chosen.scene === undefined ? noScene(project, chosen.gone) : `The backdrop is off. /peacock backdrop ${chosen.scene} turns it on.`

      return flagged($, `${state} It shows in the desktop app, not the terminal, VS Code or the mobile app yet.\n\n${choices}\n\nPick with /peacock backdrop <scene> or /peacock backdrop strength <level>.`)
    }
    if (await isOff($)) {
      return { text: 'Peacock is paused, so nothing shows anywhere. /peacock resume brings it back.' }
    }
    if (first === 'off') {
      await editPlaces($, now => now.filter(place => place !== 'backdrop'))
      await apply($)
      await $.ui.invalidate('ui.render')

      return done($, 'Turned off the backdrop.')
    }
    if (first === 'strength') {
      if (!isStrength(second) || extra.length > 0) {
        return { text: `Peacock doesn't know the strength "${[second, ...extra].join(' ')}". Use ${Object.keys(STRENGTHS).join(', ')}, such as /peacock backdrop strength medium.` }
      }
      await editLook($, key, { strength: second })
      await apply($)
      await $.ui.invalidate('ui.render')

      return done($, isShowing ? `The backdrop is now ${second}.` : `The backdrop will be ${second}. ${chosen.scene === undefined ? noScene(project, chosen.gone) : `It is off: /peacock backdrop ${chosen.scene} turns it on.`}`)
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

    return done($, `${project} now has the ${first} backdrop, ${strength}. It shows in the desktop app.`)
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
      return { text: 'Give one character, such as /peacock icon ★' }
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
    sessionId = await $.session.id()
    activity = new Activity()
    // One command with two names: /preen is the short one, so it shares the description and the hint.
    await $.command.register({
      name: 'peacock',
      aliases: ['preen'],
      description: 'Color and icon for this project (/preen for short). Next word: help, status, color, pick, surprise, auto, favorite, show, hide, backdrop, pet, icon, board, ask, pause, resume, clear',
      argumentHint: '[help | status | color | pick | surprise | auto | favorite | show | hide | backdrop | pet | icon | board | ask | pause | resume | clear]',
    })
    // The app keeps each command's hint for the session; ask it to read them again so a renamed or new command shows its own.
    await $.ui.invalidate('command.describe')
    // A file that can't be read is left for the next session to try.
    await bringOver($).catch(() => undefined)
    await movePets($).catch(error => $.ui.log(`peacock: pets not carried over: ${String(error)}`))
    // Without a version the status shows just its title.
    version = await readVersion($).catch(() => '')
    // A session starts out idle, from now. One that already has a start time, as after an update of the mod, keeps it.
    const startedAt = await $.clock.now()
    await update($, status, was => ({ ...was, since: was.since ?? startedAt }))
    await apply($)
    $.clock.every(BEAT_MS, () => {
      void sync($).catch(error => $.ui.log(String(error)))
      // TEST ONLY: a session open before the bubble test was turned on starts looking at its next check-in.
      void startWatch($).catch(() => undefined)
    })
    await startWatch($).catch(() => undefined)

    return next(e)
  })

  on('session.state', async ($, e, next) => {
    const at = await $.clock.now()
    // The time starts over only when the status itself changes, not when the same one is reported again.
    if (e.status !== 'waiting') {
      activity.answered()
    }
    await update($, status, was => ({ status: e.status, ...(e.waitingFor === undefined ? {} : { waitingFor: e.waitingFor }), since: was.status === e.status ? (was.since ?? at) : at }))
    // A full look, not only a check-in: the session may have moved to its project since the last one.
    await sync($).catch(error => $.ui.log(String(error)))

    return next(e)
  })

  // What this session is doing, for its line on the board. Each of these only watches: the answer is always the one
  // beneath. An agent's own calls are left out, because the session's line is about the session.
  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) {
      activity.start()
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
    activity.done(e.tool_use_id, e.tool_name, e.tool_input, e.tool_response)

    return next(e)
  })

  on('classic.PostToolUseFailure', (_$, e, next) => {
    activity.done(e.tool_use_id, e.tool_name, e.tool_input, { success: false })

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
    if (sessionId !== '') {
      await $.store.delete(`session:${sessionId}`).catch(() => undefined)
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
            ? [...starts(Object.keys(PLACES)).map(place => ({ text: place, description: PLACES[place as Place] })), ...(words.length === 2 ? starts(['all']).map(word => ({ text: word, description: 'every place' })) : [])]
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
    await listTool($)

    return next(e)
  })

  on('command.run', { command: 'peacock' }, ($, e) => runPeacock($, e.args))

  // Claude's calls run one at a time: two changes made at once would each save over the other.
  let last: Promise<unknown> = Promise.resolve()

  on('tool.run', { tool: 'mcp__peacock__peacock' }, async ($, e) => {
    const args = String((e as { args?: unknown }).args ?? '').trim().replace(/^\/?(peacock|preen)\b\s*/i, '')

    if (/^(ask|clear\s+all)\b/i.test(args)) {
      return { deny: 'Only the person can run /peacock ask and /peacock clear all: ask them to type it.' }
    }
    const turn = last.then(async () => {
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

  // TEST ONLY: while the model's question waits in this session, its text and options are in the store for the other
  // sessions' bubbles, and an answer one of them saves there ends the wait. Only a question the model asked: never the
  // mod's own "are you sure?", and never a permission prompt, which is no question.
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    if (sessionId === '' || next.origin.plugin !== 'engine' || !(await isBubbleOn($))) {
      return next(e)
    }
    type Asked = { question?: unknown; options?: { label?: unknown }[]; multiSelect?: unknown; kind?: unknown }
    const questions = (e as unknown as { questions?: Asked[] }).questions
    const first = Array.isArray(questions) ? questions[0] : undefined

    if (first === undefined || typeof first.question !== 'string') {
      return next(e)
    }
    const question = first.question
    const options = (Array.isArray(first.options) ? first.options : []).map(one => one?.label).filter((label): label is string => typeof label === 'string')
    // One question with one pick is all a press can answer. Anything else shows, and is answered in its own session.
    const canAnswer = questions!.length === 1 && first.multiSelect !== true && (first.kind === undefined || first.kind === 'choice') && options.length > 0
    const at = await $.clock.now()
    const id = e.tool_use_id ?? `ask-${at}`
    const askKey = `bubble:ask:${sessionId}`
    const answerKey = `bubble:answer:${sessionId}`
    const current = await read($, look)
    const ask: Ask = { id, from: sessionId, name: current?.name ?? 'A session', ...(current === null || current.isPlain ? {} : { color: current.color }), question, options, canAnswer, at }
    let timer: { cancel: () => void } | undefined

    try {
      await $.store.delete(answerKey)
      await $.store.set(askKey, ask)
      const asked = next(e)
      // Once another session has answered, the dialog is ended and its own result no longer counts.
      asked.catch(() => undefined)
      const elsewhere = new Promise<string>(resolve => {
        timer = $.clock.every(1_000, () => {
          void $.store
            .get(answerKey)
            .then(answer => {
              const given = answer as { id?: unknown; label?: unknown } | undefined

              // Only one of the options as asked, for this ask: nothing else typed into the store answers it.
              if (canAnswer && given?.id === id && typeof given.label === 'string' && options.includes(given.label)) {
                resolve(given.label)
              }
            })
            .catch(() => undefined)
        })
      })
      const won = await Promise.race([asked.then(result => ({ result })), elsewhere.then(label => ({ label }))])

      if ('result' in won) {
        return won.result
      }
      $.ui.toast(`Answered from another session: ${won.label}`)

      return { result: { questions, answers: { [question]: won.label } } } as never
    } finally {
      timer?.cancel()
      await $.store.delete(askKey).catch(() => undefined)
      await $.store.delete(answerKey).catch(() => undefined)
    }
  })

  // TEST ONLY: a press in the bubble. An option saves the answer for the session that asked; Later hides it here.
  on('ui.message', async ($, e, next) => {
    const data = e.data as { bubble?: unknown; id?: unknown } | null

    if (!e.module.endsWith('bubble.tsx') || typeof data !== 'object' || data === null || typeof data.id !== 'string') {
      return next(e)
    }
    const index = /^peacock-bubble-pick-(\d+)$/.exec(e.element)?.[1]

    // Which line was pressed says what it means: what the line itself sent is not trusted.
    if (data.bubble === 'pick' && index !== undefined) {
      await pressBubble($, data.id, Number(index))
    } else if (data.bubble === 'later' && e.element === 'peacock-bubble-later') {
      await pressBubble($, data.id, 'later')
    }

    return {}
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
    // The project's color, read from the status's own color line: the dot and the icon are drawn in it.
    const shade = /#[0-9a-f]{6}\b/i.exec(rows.find(row => row.startsWith('Color: ')) ?? '')?.[0]

    const titled = (rows.find(row => row.startsWith('Places on: ')) ?? '').slice(11).split(', ').includes('headings')

    return (
      <Box flexDirection="column" gap={1}>
        {/* No dot on what the command says it did: the status below shows the color beside its hex. */}
        {did !== '' && (await next({ ...e, props: { ...e.props, text: did } }))}
        <Box flexDirection="column">
          {/* Drawn here, in the project's color, when the headings place is on: the app drops a heading handed to it from this row, and a drawn line can't use the per-mode heading color, so it takes one that reads in both. */}
          <Box flexDirection="row" gap={1}>
            <Text bold color={titled && shade !== undefined ? readableBoth(shade) : undefined}>Peacock status</Text>
            {release !== '' && <Text dimColor>{release}</Text>}
          </Box>
          {rows.map(row => {
            const [label = '', ...rest] = row.split(': ')
            const [value, icon] = rest.join(': ').split(ICON_LABEL)

            return (
              <Box key={`status-${label}`} flexDirection="row" gap={1}>
                <Text>•</Text>
                {label === 'Color' && <Text>Color:</Text>}
                {label === 'Color' && shade !== undefined && <Text color={shade}>●</Text>}
                {label === 'Color' && <Text>{value}</Text>}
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

  // TEST ONLY: the card above the band's row. A hook of its own around the band's, whose code is left as it is.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const first = (await read($, asks))[0]

    if (where !== 'band' || first === undefined || e.props.hasSurvey || e.props.isCollapsed) {
      return next(e)
    }
    const { Box } = $.ui.resolve(e)

    return (
      <Box flexDirection="column" gap="sm">
        {bubbleCard($, e, first, elapsedText(first.at, await read($, checkedAt)))}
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
    const outline = places.includes('outline') ? ({ borderStyle: 'round', borderColor: current.color } as const) : {}

    return (
      <Box gap="sm" backgroundColor="transparent" {...outline}>
        {color !== undefined && (!icons || !takesColor(current.glyph)) && <Text color={color}>●</Text>}
        {icons && <Text color={color}>{current.glyph}</Text>}
        <Text bold>{current.name}</Text>
        <Box flexShrink={now.status === 'waiting' ? 1 : 0}>
          <Text {...statusLook(now)}>{statusText(now)}</Text>
        </Box>
        {/* In a narrow window the name and what it needs wrap; one word and the time stay whole. */}
        {lasted !== undefined && (
          <Box flexShrink={0}>
            <Text {...statusLook(now)} tabular>
              {lasted}
            </Text>
          </Box>
        )}
        {/* The color's value, always in view and out of the way: the smallest text size, dimmed. */}
        {color !== undefined && (
          <Text dimColor size="caption">
            {color}
          </Text>
        )}
        {small !== undefined && <Box flexGrow={1} />}
        {small}
      </Box>
    )
  })

  // TEST ONLY: the same card in a small pane, which the desktop app seats in a corner of the chat.
  on('ui.render', { component: 'Pane', requestId: BUBBLE_PANE }, async ($, e) => {
    const first = (await read($, asks))[0]
    const { Text } = $.ui.resolve(e)

    return first === undefined ? <Text dimColor>No session needs you.</Text> : bubbleCard($, e, first, elapsedText(first.at, await read($, checkedAt)))
  })

  // TEST ONLY: the bubble. A hook of its own around the marker's, so the marker's code is left as it is.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    // TEST ONLY: the bubble floats from this spot, above the prompt, at the right edge of the chat.
    const first = (await read($, asks))[0]
    const table = $.ui.resolve(e)
    const Frame = table.Box
    // The phone and VS Code have no such region, and don't draw this spot.
    const Client = 'Client' in table ? table.Client : undefined
    const width = Math.min(BUBBLE_WIDE, e.props.floatColumns - 4)

    if (where !== 'float' || first === undefined || Client === undefined || width < BUBBLE_NARROW) {
      return next(e)
    }
    // How tall it may get. The app wraps the words itself and its lines come out shorter than the width asked for,
    // so this counts on the long side: a bubble left out is better than one cut in half.
    const height = 2 + wrapLines(first.question, width - 8, 99).length + first.options.length

    if (e.props.floatRows < height + 2) {
      return next(e)
    }
    const { Text } = table
    const waited = elapsedText(first.at, await read($, checkedAt))
    // One line each, so a long answer is cut, never wrapped onto a second row.
    const short = (label: string): string => (label.length > width - 8 ? `${label.slice(0, Math.max(1, width - 9))}…` : label)
    const part = (key: string, props: BubbleProps, columns: number) => <Client key={`peacock-bubble-${key}`} module="./bubble.tsx" props={props} width={columns} height={1} />

    return (
      <Frame>
        {await next(e)}
        <Frame position="absolute" anchor="above" right={0} width={width} flexDirection="column" borderStyle="round" {...(first.color === undefined ? {} : { borderColor: first.color })} backgroundColor="userMessageBackground" paddingX={1}>
          <Frame gap="sm">
            {part('dot', { part: 'dot', id: first.id, ...(first.color === undefined ? {} : { color: first.color }) }, 1)}
            <Text bold>{`${first.name} needs your input${waited === undefined || waited === 'just now' ? '' : ` · ${waited}`}`}</Text>
          </Frame>
          <Text>{first.question}</Text>
          {first.options.map((label, index) =>
            // An answer that can't be pressed must not look as if it could: plain and dim.
            first.canAnswer ? part(`pick-${index}`, { part: 'pick', id: first.id, label: short(label) }, width - 4) : <Text dimColor>{short(label)}</Text>,
          )}
          {part('later', { part: 'later', id: first.id, label: 'Later' }, width - 4)}
        </Frame>
      </Frame>
    )
  })

  // A quiet marker beside the prompt: the icon in the color, and the project's name where it fits. It stays in view with the band off.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    // This spot is told how wide the chat is, which the backdrop isn't. When that changes, the backdrop draws again.
    if (e.surface === 'desktop' && e.props.floatColumns > 0 && (e.props.floatColumns !== chat.now || e.props.maxColumns !== chat.room)) {
      chat.now = e.props.floatColumns
      chat.room = e.props.maxColumns

      // Only a pet has a place to change. A scene by itself, or none, is left as it is.
      if (shown.pet !== undefined) {
        void $.ui.invalidate('ui.render')
        $.clock.after(300, () => void settle($, 3).catch(() => undefined))
      }
    }
    const current = await read($, look)
    const icons = await isIcons($)

    if (current === null || (current.isPlain && !(current.hasIcon && icons)) || !(await readPlaces($)).includes('beside')) {
      return next(e)
    }
    const color = current.isPlain ? undefined : current.color
    const { Box, Text } = $.ui.resolve(e)
    // An emoji keeps its own colors, so a dot in the color goes beside it, as on the band. With icons hidden it stands alone.
    const hasDot = color !== undefined && (!icons || !takesColor(current.glyph))
    const icon = [...(hasDot ? [<Text color={color}>●</Text>] : []), ...(icons ? [<Text color={color}>{current.glyph}</Text>] : [])]
    // An emoji can take two columns. The icon, a blank, then the name.
    const iconColumns = !icons ? 1 : (hasDot ? 2 : 0) + 2
    const withName = iconColumns + 1 + current.name.length

    if (e.props.maxColumns < iconColumns) {
      return next(e)
    }

    return (
      <Box gap="sm">
        {icon}
        {e.props.maxColumns >= withName ? <Text color={color}>{current.name}</Text> : null}
      </Box>
    )
  })

  // Every color as a button, so nobody types a name: the built-in ones, then the person's favorites.
  on('ui.render', { component: 'Pane', requestId: PICKER }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const current = await read($, look)
    const favorites = await readFavorites($)

    const choose = async (name: string, color: string): Promise<void> => {
      const now = await resolveLook($)
      await editLook($, `look:${now.root}`, { color })
      await apply($)
      // Say so in the chat, as the typed command does.
      $.ui.log(`${now.name} is now ${name} (${color}). Every session in this project picks it up within 15 seconds.`)
      // Then the status, on one line. Not by running /peacock status: Claude Code passes over a mod's own hooks when the
      // mod runs a command, so nothing would answer it.
      $.ui.log(`Status${version === '' ? '' : ` (${version})`}: ${(await statusBlock($)).split('\n').filter(line => line.startsWith('- ')).map(line => line.slice(2)).join(' · ')}`)
      // The choice is made, so the list has done its job.
      await $.ui.close({ id: PICKER }).catch(() => undefined)
    }
    const group = (title: string, colors: [string, string][]) => (
      <Box flexDirection="column">
        <Text bold>{title}</Text>
        {colors.map(([name, color]) => (
          <Button key={`pick-${title}-${name}`} onPress={() => choose(name, color)}>
            <Text color={color}>●</Text> {name}
            {current !== null && !current.isPlain && current.color === color ? ' ✓' : ''}
          </Button>
        ))}
      </Box>
    )

    return (
      <Box flexDirection="column" gap="sm">
        {group('Colors', Object.entries(COLORS))}
        {Object.keys(favorites).length > 0 && group('Your favorites', Object.entries(favorites))}
        <Text dimColor>Click a color to use it in this project. The list closes when you do.</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: BOARD }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const list = await read($, rows)
    const isDetailed = await hasDetails($)
    const now = await read($, checkedAt)
    const paused = await isOff($)
    // Two groups: the sessions whose project has a look, then the ones with none set.
    const icons = await isIcons($)
    const isBare = (row: Row): boolean => row.isPlain === true && !(row.hasIcon && icons)
    const lit = list.filter(row => !isBare(row))
    const plain = list.filter(isBare)
    const labels = await readLabels($)
    const canOpenRows = e.surface === 'desktop' && list.some(row => row.id !== sessionId && labels.get(row.id)?.appId !== undefined) && (await canOpen($))
    const lastOpened = canOpenRows ? await readOpened($) : null
    const line = (row: Row) => {
      // The session the board is open in is filled across, like the selected row of a list, and says so in words for when
      // the color can't be seen. Black or white goes on top, whichever reads better. With no color set, the fill is the
      // app's own text color.
      const isHere = row.id === sessionId
      const ink = !isHere ? undefined : row.isPlain ? 'inverseText' : contrast(row.color, '#000000') > contrast(row.color, '#ffffff') ? '#000000' : '#ffffff'
      const quiet = isHere ? { color: ink } : { dimColor: true }
      // The status and its time: no color of their own, and on the fill the same ink as the rest.
      const said = isHere ? quiet : statusLook(row)
      const lasted = elapsedText(row.since, now)
      const { label, appId } = labels.get(row.id) ?? {}

      return (
        <Box key={`board-${row.id}`} gap="sm" alignItems="flex-start" paddingX={1} {...(isHere && { backgroundColor: row.isPlain ? 'text' : row.color })}>
          {/* A project with no color set is listed plainly: its icon in no color, or a small dot where one would be.
              With icons hidden, a dot in the project's color takes the icon's place. */}
          {icons && !row.isPlain && !isHere && !takesColor(row.glyph) && <Text color={row.color}>●</Text>}
          {isBare(row) ? <Text {...quiet}>·</Text> : <Text color={ink ?? (row.isPlain ? undefined : row.color)}>{icons ? row.glyph : '●'}</Text>}
          {/* No wider than the row, so a long title is cut inside the fill and not past it. */}
          <Box flexDirection="column" flexGrow={1} minWidth={0}>
            <Box columnGap="sm" flexWrap="wrap">
              {/* One run of text, so a long name wraps in a narrow panel and the words stay right after it. */}
              {isHere ? (
                <Text color={ink}>
                  <Text bold>{row.name}</Text> (this session)
                </Text>
              ) : (
                <Text>{row.name}</Text>
              )}
              {/* The status and its time stay together: beside the name, or on the line below it in a narrow panel. The
                  times line up at the right edge. */}
              <Box gap="sm" flexGrow={1} justifyContent="space-between">
                <Box flexShrink={row.status === 'waiting' ? 1 : 0}>
                  <Text {...said}>{statusText(row)}</Text>
                </Box>
                {lasted !== undefined && (
                  <Box flexShrink={0}>
                    <Text {...said} tabular>
                      {lasted}
                    </Text>
                  </Box>
                )}
              </Box>
            </Box>
            {label !== undefined && (
              <Box flexDirection="column">
                {/* The button is on the title's line, at the right, so it adds no line and the title gives way to it. */}
                <Box gap="sm" justifyContent="space-between" alignItems="center">
                  <Box flexShrink={1} minWidth={0}>
                    <Text {...quiet} wrap="truncate-end">
                      {label}
                    </Text>
                  </Box>
                  {canOpenRows && !isHere && appId !== undefined && (
                    <Box flexShrink={0}>
                      <Button key={`open-${row.id}`} label="Open →" dimColor onPress={() => openBeside($, row.id, appId, row.name)} />
                    </Box>
                  )}
                </Box>
                {lastOpened?.id === row.id && <Text>{lastOpened.text}</Text>}
              </Box>
            )}
            {/* What it is doing, at full strength: the title above says what the session is about, and this says what is
                happening now. A question is shown whole, because the person may answer from it. Anything else stops after two lines. */}
            {row.doing !== undefined && (
              <Text color={ink} {...(row.status !== 'waiting' && { maxLines: 2 })}>
                {row.doing.text}
              </Text>
            )}
            {/* A session with no line says why, so turning this on always shows something on every row. */}
            {isDetailed && row.doing === undefined && (
              <Text {...quiet}>{row.canTell ? 'Its line appears within 15 seconds.' : 'Opened before the update. Type /reload-plugins in it to see what it is doing.'}</Text>
            )}
            {row.doing?.question !== undefined && row.doing.question.options.length > 0 && (
              <Text {...quiet}>
                {row.doing.question.multi ? 'Possible answers, pick any: ' : 'Possible answers: '}
                {row.doing.question.options.join(' · ')}
              </Text>
            )}
            {row.doing?.question?.more !== undefined && <Text {...quiet}>{`Then ${row.doing.question.more} more question${row.doing.question.more === 1 ? '' : 's'}`}</Text>}
          </Box>
        </Box>
      )
    }
    // The one button on the board. It sits at the top, where a long board can't hide it, until the person has used it.
    // After that it stays out of the way at the bottom, where it turns the details off and on again.
    const isOffer = !isDetailed && (await $.store.get('details')) === undefined
    const turn = list.length > 0 && (
      <Box flexDirection="column" alignItems="flex-start">
        <Button
          key="board-details"
          label={isDetailed ? 'Hide session activity' : 'Show session activity'}
          onPress={() => setDetails($, !isDetailed)}
        />
        {!isDetailed && <Text dimColor>Says under each name what that session is doing or asking. Saves that line in a file on this computer while the session is open.</Text>}
      </Box>
    )
    const group = (title: string, members: Row[]) =>
      members.length > 0 && (
        // Space between the rows, so it's clear where each one starts and ends. Rows with details are taller and get more.
        <Box flexDirection="column" gap={isDetailed ? 'md' : 'sm'}>
          <Text dimColor>{title}</Text>
          {members.map(line)}
        </Box>
      )

    return (
      <Box flexDirection="column" gap="lg">
        {list.length === 0 && <Text dimColor>No sessions have checked in yet.</Text>}
        {isOffer ? turn : null}
        {isDetailed && isJustOn && <Text>Session activity is on. The line under each name says what that session is doing.</Text>}
        {/* While Peacock is paused nothing is colored anywhere, so the first group says so. */}
        {group(paused ? 'Peacock paused' : 'Peacock on', lit)}
        {group('Peacock off', plain)}
        {isOffer ? null : turn}
        <Text dimColor>Sessions check in every 15 seconds.</Text>
      </Box>
    )
  })
}
